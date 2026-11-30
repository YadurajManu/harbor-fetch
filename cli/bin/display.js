import {stripVTControlCharacters} from 'node:util';

export const screenTerminal = Boolean(process.stdout.isTTY && process.env.TERM !== 'dumb');
const useColor = screenTerminal && !process.env.NO_COLOR;
export const ascii = Boolean(process.env.SWARM_ASCII || !screenTerminal);
const ansi = (code, value) => useColor ? `\x1b[${code}m${value}\x1b[0m` : value;

export const color = {
  accent: value => ansi('38;5;118', value),
  muted: value => ansi('38;5;245', value),
  good: value => ansi('38;5;114', value),
  warn: value => ansi('38;5;221', value),
  bad: value => ansi('38;5;203', value),
  bold: value => ansi('1', value),
};

export const banner = `${color.accent(ascii ? '[S]' : '▰ ▰')}  ${color.bold('SWARM')}`;
export const dot = ascii ? ' | ' : ' · ';
export const tick = ascii ? 'OK' : '✓';
export function spinner(frame) {
  const frames = ascii ? ['|', '/', '-', '\\'] : [...'⠋⠙⠹⠸⠼⠴⠦⠧'];
  return color.accent(frames[frame % frames.length]);
}

export function clean(value) {
  return stripVTControlCharacters(String(value ?? '')).replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');
}

export function shorten(value, width) {
  const chars = [...clean(value)];
  if (chars.length <= width) return chars.join('');
  return chars.slice(0, Math.max(0, width - 3)).join('') + '...'.slice(0, width);
}

export function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return '?';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return n.toFixed(i ? 1 : 0) + ' ' + units[i];
}

export function eta(seconds) {
  if (!(seconds > 0 && seconds < 8640000)) return 'estimating';
  if (seconds < 60) return Math.ceil(seconds) + 's';
  if (seconds < 3600) return Math.ceil(seconds / 60) + 'm';
  return Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds % 3600 / 60) + 'm';
}

export function progressBar(progress, width = 24) {
  const filled = Math.floor(Math.max(0, Math.min(1, progress)) * width);
  return color.accent((ascii ? '#' : '━').repeat(filled)) + color.muted((ascii ? '-' : '─').repeat(width - filled));
}

const states = {
  metaDL: 'Finding metadata', forcedMetaDL: 'Finding metadata',
  stalledDL: 'Waiting for peers', downloading: 'Downloading', forcedDL: 'Downloading',
  stalledUP: 'Seeding', uploading: 'Seeding', forcedUP: 'Seeding',
  queuedDL: 'Queued', queuedUP: 'Queued to seed',
  pausedDL: 'Paused', pausedUP: 'Paused', stoppedDL: 'Stopped', stoppedUP: 'Stopped',
  checkingDL: 'Checking files', checkingUP: 'Checking files', checkingResumeData: 'Checking resume data',
  allocating: 'Allocating disk space', moving: 'Moving files',
  error: 'Error', missingFiles: 'Files missing',
};

export function transferStatus(transfer) {
  const progress = Math.max(0, Math.min(1, Number(transfer.progress) || 0));
  const metadata = transfer.state === 'metaDL' || transfer.state === 'forcedMetaDL';
  const downloading = ['downloading', 'forcedDL'].includes(transfer.state);
  const label = downloading && transfer.dlspeed === 0
    ? 'Awaiting data'
    : states[transfer.state] || clean(transfer.state) || 'Unknown';
  return {progress, metadata, downloading, label};
}

const isCount = value => Number.isInteger(value) && value >= 0;
export function peerSummary(transfer) {
  const {num_seeds: seeds, num_leechs: peers} = transfer;
  if (seeds === 0 && peers === 0) return 'No connected peers';
  if (!isCount(seeds) && !isCount(peers)) return 'Connected peer count unknown';
  return [isCount(seeds) ? `${seeds} seeds` : 'seeds unknown', isCount(peers) ? `${peers} leechers` : 'leechers unknown'].join(dot) + ' connected';
}

export function row(transfer, {frame = 0, animated = false, columns = 80, selected = false, showPath = true} = {}) {
  const {progress, metadata, downloading, label} = transferStatus(transfer);
  const complete = progress === 1;
  const symbol = metadata && animated ? spinner(frame) : complete ? color.good(tick) : ascii ? '-' : '·';
  const stateLabel = ['error', 'missingFiles'].includes(transfer.state) ? color.bad(label) : color.bold(label);
  const name = shorten(transfer.name, Math.max(4, columns - 20));
  const hash = clean(transfer.hash).slice(0, 8);
  const maxWidth = Math.max(6, Math.min(24, columns - 36));
  const progressText = metadata ? stateLabel : `${progressBar(progress, maxWidth)}  ${(progress * 100).toFixed(1)}%  ${stateLabel}`;
  const size = transfer.size > 0 ? transfer.size : transfer.total_size;
  const speed = `${bytes(transfer.dlspeed)}/s down`;
  const metrics = [speed, `${bytes(transfer.upspeed)}/s up`];
  if (downloading && transfer.dlspeed > 0) metrics.push(`ETA ${eta(transfer.eta)}`);
  const amount = metadata || !(size > 0) ? 'Size unknown' : `${bytes(transfer.completed)} / ${bytes(size)}`;
  const path = clean(transfer.content_path || transfer.save_path);
  const prefix = selected ? color.accent('>') : ' ';
  return [
    `${prefix} ${symbol} ${color.bold(name)}  ${color.muted('[' + hash + ']')}`,
    `    ${progressText}`,
    `    ${[amount, ...metrics].join(dot)}`,
    ...(columns >= 44 ? [`    ${peerSummary(transfer)}`] : []),
    ...(showPath && complete && path ? [`    ${path}`] : []),
  ].join('\n');
}

export function trackerSummary(tracker) {
  let name;
  try { name = new URL(tracker.url).hostname; }
  catch { name = clean(tracker.url); }
  const message = clean(tracker.msg);
  const timedOut = tracker.status === 4 && /timed?\s*out|timeout/i.test(message);
  const states = ['Disabled', 'Not contacted yet', 'Working', 'Updating', 'Error'];
  const status = timedOut ? 'Tracker timed out' : states[tracker.status] || 'Status unknown';
  const seeds = isCount(tracker.num_seeds) ? `${tracker.num_seeds} seeds` : 'Seed count unknown';
  return [name, status, seeds, message].filter(Boolean).join(dot);
}

export function detailSummary(transfer) {
  return [peerSummary(transfer), isCount(transfer.num_complete)
    ? `${transfer.num_complete} seeds reported in swarm`
    : 'Seed count unknown'].join(dot);
}
