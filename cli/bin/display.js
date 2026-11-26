import { stripVTControlCharacters } from 'node:util';

const useColor = Boolean(process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb');
const ascii = Boolean(process.env.SWARM_ASCII || process.env.TERM === 'dumb');
const ansi = (code, value) => useColor ? `\x1b[${code}m${value}\x1b[0m` : value;

export const color = {
  accent: value => ansi('38;5;118', value),
  muted: value => ansi('38;5;245', value),
  good: value => ansi('38;5;114', value),
  warn: value => ansi('38;5;221', value),
  bad: value => ansi('38;5;203', value),
  bold: value => ansi('1', value),
};

export const mark = ascii ? ['[S]', 'SWARM'] : ['▰ ▰', 'SWARM'];

export function clean(value) {
  return stripVTControlCharacters(String(value)).replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');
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
export function progressBar(percent, width = 24, frame = 0, animated = false) {
  const filled = Math.floor(Math.max(0, Math.min(1, percent)) * width);
  const complete = ascii ? '#' : '━';
  const empty = ascii ? '-' : '─';
  let bar = complete.repeat(filled) + empty.repeat(width - filled);
  if (animated && filled < width) {
    const head = Math.min(width - 1, Math.max(0, filled + frame % Math.max(1, width - filled)));
    bar = bar.slice(0, head) + (ascii ? '>' : '▰') + bar.slice(head + 1);
  }
  return color.accent(bar);
}
export function row(t, frame = 0, animated = false) {
  const percent = Math.max(0, Math.min(1, Number(t.progress) || 0));
  const busy = !/stopped|paused|error|missingFiles/i.test(t.state) && percent < 1;
  const states = {
    metaDL: 'Finding metadata', forcedMetaDL: 'Finding metadata',
    stalledDL: 'Waiting for peers', downloading: 'Downloading', forcedDL: 'Downloading',
    stalledUP: 'Seeding', uploading: 'Seeding', queuedDL: 'Queued', queuedUP: 'Queued to seed',
    pausedDL: 'Paused', pausedUP: 'Paused', checkingDL: 'Checking files', checkingUP: 'Checking files',
    error: 'Error', missingFiles: 'Files missing',
  };
  const label = percent === 1 ? 'Complete' : clean(states[t.state] || t.state || 'Unknown');
  const stateLabel = /error|missing/i.test(label) ? color.bad(label) : percent === 1 ? color.good(label) : busy ? color.warn(label) : color.muted(label);
  const symbol = busy && animated ? (ascii ? ['|', '/', '-', '\\'][frame % 4] : '⠋⠙⠹⠸⠼⠴⠦⠧'[frame % 8]) : percent === 1 ? (ascii ? 'OK' : '✓') : '·';
  const peers = `${Number(t.num_seeds) || 0} seeds · ${Number(t.num_leechs) || 0} peers`;
  const speed = `${bytes(Number(t.dlspeed) || 0)}/s`;
  const total = t.total_size ? bytes(Number(t.total_size)) : 'size unknown';
  const detail = [peers, speed, busy ? `ETA ${eta(Number(t.eta))}` : null].filter(Boolean).join('  ·  ');
  const columns = Math.max(40, process.stdout.columns || 80);
  const nameLimit = Math.max(14, columns - 22);
  const name = clean(t.name);
  const shortName = name.length > nameLimit ? name.slice(0, nameLimit - 1) + '…' : name;
  const barWidth = Math.max(8, Math.min(24, columns - 45));
  const compactDetail = columns < 70 ? `${speed}${busy ? '  ·  ETA ' + eta(Number(t.eta)) : ''}` : detail;
  return `${busy && animated ? color.accent(symbol) : percent === 1 ? color.good(symbol) : color.muted(symbol)} ${color.bold(shortName)}  ${color.muted('[' + clean(t.hash).slice(0, 8) + ']')}\n  ${progressBar(percent, barWidth, frame, busy && animated)}  ${(percent * 100).toFixed(1)}%  ${stateLabel}\n  ${bytes(Number(t.completed) || 0)} / ${total}  ·  ${compactDetail}${percent === 1 ? '\n  ' + color.muted(clean(t.content_path || t.save_path || '')) : ''}`;
}
