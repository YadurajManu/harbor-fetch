import {emitKeypressEvents} from 'node:readline';
import {banner, clean, color, detailSummary, row, shorten, trackerSummary} from './display.js';

const trackerInterval = 5000;

export async function watchTransfers({list, trackers, submission, animated}) {
  const {stdin, stdout} = process;
  const controller = new AbortController();
  const {signal} = controller;
  const wasRaw = stdin.isRaw;
  const wasPaused = stdin.isPaused();
  const wasFlowing = stdin.readableFlowing === true;
  let rows = [];
  let selectedHash;
  let showingDetails = false;
  let awaitingSubmission = Boolean(submission);
  let autoFocus = awaitingSubmission;
  let trackerData;
  let trackerOffset = 0;
  let lastUpdate;
  let queueError;
  let previousLines = [];
  let frame = 0;
  let polling;
  let animation;
  let finish;
  const closed = new Promise(resolve => { finish = resolve; });

  function draw() {
    if (signal.aborted) return;
    const columns = stdout.columns || 80;
    const height = stdout.rows || 24;
    const selected = rows.find(transfer => transfer.hash === selectedHash);
    const lines = [`${banner}  /  ${showingDetails ? 'TRANSFER DETAILS' : 'TRANSFERS'}`, ''];
    if (queueError) {
      const snapshot = lastUpdate ? ` (last update ${lastUpdate.toLocaleTimeString()})` : '';
      lines.push(color.warn(shorten(queueError + snapshot, columns)));
    } else if (awaitingSubmission) {
      lines.push('Submitted. Waiting for qBittorrent to show the transfer.');
    }
    const footer = showingDetails ? 'Up / Down  Scroll   Esc  Queue   Q  Close' : 'Up / Down  Select   Enter  Details   Q  Close';
    const available = Math.max(0, height - lines.length - 2);
    const body = [];
    if (selected && showingDetails) {
      body.push(...row(selected, {frame, animated, columns}).split('\n'));
      body.push(shorten(detailSummary(selected), columns));
      body.push('', color.bold('TRACKERS'));
      if (!trackerData) body.push('Checking trackers…');
      else if (trackerData.error) body.push(color.warn(shorten(trackerData.error, columns)));
      else if (!trackerData.rows.length) body.push('No trackers listed.');
      else {
        const room = Math.max(1, available - body.length - 1);
        const start = Math.min(trackerOffset, Math.max(0, trackerData.rows.length - room));
        trackerOffset = start;
        const trackersToShow = trackerData.rows.slice(start, start + room);
        for (const tracker of trackersToShow) body.push(shorten(trackerSummary(tracker), columns));
        if (trackersToShow.length < trackerData.rows.length) {
          body.push(color.muted(`${start + 1}-${start + trackersToShow.length} of ${trackerData.rows.length} trackers`));
        }
      }
    } else if (rows.length) {
      const rowHeight = columns >= 44 ? 4 : 3;
      const pageSize = Math.max(1, Math.floor((available - 1) / rowHeight));
      const index = rows.findIndex(transfer => transfer.hash === selectedHash);
      const start = Math.floor(Math.max(0, index) / pageSize) * pageSize;
      for (const transfer of rows.slice(start, start + pageSize)) {
        body.push(...row(transfer, {frame, animated, columns, selected: transfer.hash === selectedHash, showPath: false}).split('\n'));
      }
      if (rows.length > pageSize) body.push(color.muted(`  ${index + 1} of ${rows.length} transfers`));
    } else if (!queueError && !awaitingSubmission) {
      body.push(lastUpdate ? 'Queue empty. Use swarm add.' : 'Loading transfers…');
    }
    lines.push(...body.slice(0, available), '', color.muted(shorten(footer, columns)));
    const visible = lines.length > height ? [...lines.slice(0, height - 1), lines.at(-1)] : lines;
    let output = '';
    for (let i = 0; i < Math.max(visible.length, previousLines.length); i++) {
      if (visible[i] !== previousLines[i]) output += `\x1b[${i + 1};1H\x1b[2K${visible[i] || ''}`;
    }
    if (output) stdout.write(output);
    previousLines = visible;
  }

  let trackerRequest;
  function refreshTrackers() {
    if (!showingDetails || !selectedHash || signal.aborted || trackerRequest) return;
    if (trackerData && Date.now() - trackerData.at < trackerInterval) return;
    const hash = selectedHash;
    trackerRequest = Promise.resolve().then(() => trackers(hash, signal)).then(
      rows => ({rows, at: Date.now()}),
      error => ({error: 'Tracker details unavailable: ' + clean(error.message), at: Date.now()}),
    ).then(result => {
      if (showingDetails && selectedHash === hash) trackerData = result;
      draw();
    }).finally(() => {
      trackerRequest = undefined;
      if (selectedHash !== hash) refreshTrackers();
    });
  }

  async function refreshQueue() {
    try {
      const nextRows = await list(signal);
      if (signal.aborted) return;
      const byHash = new Map(nextRows.map(transfer => [transfer.hash, transfer]));
      // Keep the prior display order when the API changes its sort order.
      rows = rows.flatMap(transfer => {
        if (!byHash.has(transfer.hash)) return [];
        const latest = byHash.get(transfer.hash);
        byHash.delete(transfer.hash);
        return [latest];
      }).concat([...byHash.values()]);
      const added = awaitingSubmission && rows.find(submission.matches);
      if (added) {
        awaitingSubmission = false;
        submission.onFound();
        if (autoFocus) {
          selectedHash = added.hash;
          showingDetails = true;
          trackerData = undefined;
          trackerOffset = 0;
        }
      }
      if (!rows.some(transfer => transfer.hash === selectedHash)) {
        selectedHash = rows[0]?.hash;
        showingDetails = false;
        trackerData = undefined;
      }
      queueError = undefined;
      lastUpdate = new Date();
    } catch (error) {
      if (signal.aborted) return;
      queueError = clean(error.message);
    }
    if (signal.aborted) return;
    draw();
    refreshTrackers();
    polling = setTimeout(refreshQueue, 1000);
  }

  function keypress(value, key = {}) {
    if (value?.toLowerCase() === 'q' || (key.ctrl && key.name === 'c')) return finish();
    if (key.name === 'return' && selectedHash) {
      autoFocus = false;
      showingDetails = !showingDetails;
      trackerData = undefined;
      trackerOffset = 0;
    } else if (key.name === 'escape' && showingDetails) {
      showingDetails = false;
    } else if (showingDetails && ['up', 'down'].includes(key.name)) {
      trackerOffset = Math.max(0, trackerOffset + (key.name === 'up' ? -1 : 1));
    } else if (rows.length && ['up', 'down'].includes(key.name)) {
      autoFocus = false;
      const index = rows.findIndex(transfer => transfer.hash === selectedHash);
      const next = Math.max(0, Math.min(rows.length - 1, index + (key.name === 'up' ? -1 : 1)));
      selectedHash = rows[next].hash;
    } else return;
    draw();
    refreshTrackers();
  }

  function resize() {
    previousLines = [];
    stdout.write('\x1b[H\x1b[J');
    draw();
  }

  try {
    stdin.setRawMode(true);
    emitKeypressEvents(stdin);
    stdin.on('keypress', keypress);
    stdin.resume();
    stdout.on('resize', resize);
    process.once('SIGINT', finish);
    process.once('SIGTERM', finish);
    stdout.write('\x1b[?1049h\x1b[?25l\x1b[?7l');
    draw();
    void refreshQueue();
    if (animated) animation = setInterval(() => {
      if (!rows.some(transfer => /^(?:forcedMeta|meta)DL$/.test(transfer.state))) return;
      frame++;
      draw();
    }, 120);
    await closed;
  } finally {
    controller.abort();
    clearTimeout(polling);
    clearInterval(animation);
    process.off('SIGTERM', finish);
    process.off('SIGINT', finish);
    stdout.off('resize', resize);
    stdin.off('keypress', keypress);
    stdin.setRawMode(wasRaw);
    if (wasPaused || !wasFlowing) stdin.pause();
    stdout.write('\x1b[?7h\x1b[?25h\x1b[?1049l');
  }
}
