import { stripVTControlCharacters } from 'node:util';

export function clean(value) {
  return stripVTControlCharacters(String(value)).replace(/[\x00-\x1f\x7f-\x9f]/g,' ');
}
export function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return '?';
  const units = ['B','KiB','MiB','GiB','TiB'];
  let i = 0;
  while(n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return n.toFixed(i ? 1 : 0) + ' ' + units[i];
}
export function eta(seconds) {
  if (!(seconds > 0 && seconds < 8640000)) return 'estimating';
  if (seconds < 60) return Math.ceil(seconds) + 's';
  if (seconds < 3600) return Math.ceil(seconds/60) + 'm';
  return Math.floor(seconds/3600) + 'h ' + Math.floor(seconds%3600/60) + 'm';
}
export function row(t, frame=0) {
  const percent = Math.max(0,Math.min(1,t.progress || 0));
  const filled = Math.floor(percent*20);
  const busy = !/stopped|paused|error|missingFiles/i.test(t.state) && percent < 1;
  const state = ({metaDL:'Finding metadata',forcedMetaDL:'Finding metadata',stalledDL:'Waiting for peers',downloading:'Downloading',forcedDL:'Downloading'})[t.state] || t.state;
  const label = percent === 1 ? 'Complete' : clean(state);
  const mark = busy ? '⠋⠙⠹⠸⠼⠴⠦⠧'[frame%8] : percent === 1 ? '✓' : '·';
  return mark+' '+clean(t.name)+'  ['+clean(t.hash).slice(0,8)+']\n  '+ '━'.repeat(filled)+'─'.repeat(20-filled)+'  '+(percent*100).toFixed(1)+'%  '+label+'\n  '+bytes(t.completed)+' / '+(t.total_size ? bytes(t.total_size) : '?')+'   ↓ '+bytes(t.dlspeed)+'/s'+(busy ? '   ETA '+eta(t.eta) : '')+(percent === 1 ? '\n  '+clean(t.content_path || t.save_path || '') : '');
}
