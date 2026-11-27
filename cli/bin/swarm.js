#!/usr/bin/env node
import {input,password,select,confirm} from '@inquirer/prompts';
import {mkdir,readFile,writeFile,rename,stat,statfs} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile,spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {promisify} from 'node:util';
import {clean,row,color,mark,bytes} from './display.js';

const dir = process.env.SWARM_CONFIG_DIR || join(process.env.LOCALAPPDATA || homedir(),'.swarm');
const file = join(dir,'config.json');
const defaultEngine = 'http://127.0.0.1:8080';
const localEngine = value => ['localhost','127.0.0.1','[::1]'].includes(new URL(value).hostname);
const runFile = promisify(execFile);
let config = {};
try { config = JSON.parse(await readFile(file,'utf8')); }
catch(e) { if (e.code !== 'ENOENT') throw Error('Cannot read '+file); }
async function save() {
  await mkdir(dir,{recursive:true,mode:0o700});
  const tmp = file+'.'+randomUUID();
  await writeFile(tmp,JSON.stringify(config),{mode:0o600});
  await rename(tmp,file);
}
function endpoint(value) {
  const u = new URL(value);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(u.hostname))) throw Error('Use HTTPS for remote servers, or HTTP on localhost.');
  if (u.username || u.password || u.search || u.hash || u.pathname !== '/') throw Error('Enter the server origin without a path or credentials.');
  return u.origin;
}
async function request(url,options={}) {
  try { return await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)}); }
  catch {throw Error('Cannot reach '+new URL(url).origin+'. Check that the service is running and its Web UI is enabled.');}
}
function cookie(response) {return response.headers.getSetCookie()[0]?.split(';')[0];}
function interactive() {if(!process.stdin.isTTY) throw Error('This command needs an interactive terminal. Run swarm --help for scripted options.');}
async function engineVersion(origin, session) {
  const headers = {Referer: origin};
  if (session) headers.Cookie = session;
  const response = await fetch(origin + '/api/v2/app/version', {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(1000),
  });
  if (response.ok) return (await response.text()).trim();
  await response.body?.cancel();
  return '';
}
async function startLocalEngine(origin) {
  const reachable = () => engineVersion(origin).then(() => true, () => false);
  if (await reachable()) return;

  console.log('Opening qBittorrent and waiting for its Web UI…');
  try {
    await runFile('/usr/bin/open', ['-g', '-a', 'qBittorrent'], {timeout: 5000});
  } catch {
    throw Error('macOS could not open qBittorrent. Check that the app is installed and can be opened from Applications.');
  }

  const deadline = performance.now() + 10000;
  while (performance.now() < deadline) {
    if (await reachable()) return;
    await sleep(300);
  }
  throw Error(`qBittorrent was opened, but ${origin} did not respond. In qBittorrent Settings → Web UI, enable the Web UI and verify its address, port, and HTTP/HTTPS setting.`);
}
async function account(action) {
  const site=endpoint(process.env.SWARM_SITE||config.site||'http://127.0.0.1:4280');
  const firebaseKey=process.env.SWARM_FIREBASE_API_KEY||config.firebaseKey||(await (async()=>{const r=await request(site+'/api/cli/config');if(!r.ok)throw Error('Could not load Firebase project settings.');return (await r.json()).apiKey})());
  config.firebaseKey=firebaseKey;
  let body={};
  if(['signup','login'].includes(action)){
    interactive();
    body.email=await input({message:'Swarm account email'});
    body.password=await password({message:action==='signup'?'Choose a password (12+ characters)':'Account password',mask:'*'});
    const r=await request(site+'/api/cli/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(data.error||'Could not authenticate with Swarm.');
    config.site=site;config.refreshToken=data.refreshToken;
    await save();
    console.log('Signed in as '+clean(data.email));
    return;
  }
  if(action==='logout'){
    delete config.refreshToken;await save();console.log('Signed out.');return;
  }
  if(!config.refreshToken)throw Error('Sign in first with swarm login.');
  const r=await request('https://securetoken.googleapis.com/v1/token?key='+firebaseKey,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:config.refreshToken})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error('Session expired. Run swarm login.');
  config.refreshToken=data.refresh_token;await save();
  const user=await request('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:data.id_token})});
  const profile=await user.json();
  if(!user.ok)throw Error('Could not verify Firebase account.');
  console.log(clean(profile.users?.[0]?.email||'Signed in'));
}
async function setup() {
  const savedOrigin = config.qb || defaultEngine;
  const origin = endpoint(process.env.SWARM_QB_URL || (process.stdin.isTTY
    ? await input({message:'qBittorrent Web UI address', default:savedOrigin})
    : savedOrigin));
  if (process.platform === 'darwin' && localEngine(origin) && origin.startsWith('http:')) {
    await startLocalEngine(origin);
  }

  if (origin === config.qb && config.qbSession && !process.env.QB_USER && !process.env.QB_PASSWORD) {
    const version = await engineVersion(origin, config.qbSession).catch(() => '');
    if (/^v\d+\.\d+\.\d+/.test(version)) {
      console.log('Transfer engine connected using your saved session.');
      return;
    }
  }

  if (!process.env.QB_PASSWORD && !process.stdin.isTTY) {
    throw Error('Run swarm setup in a terminal to enter the qBittorrent Web UI password. For scripts, set QB_PASSWORD.');
  }
  const username=process.env.QB_USER || (process.stdin.isTTY ? await input({message:'qBittorrent username',default:'admin'}) : 'admin');
  const secret=process.env.QB_PASSWORD || await password({message:'qBittorrent Web UI password',mask:'*'});
  const r=await request(origin+'/api/v2/auth/login',{method:'POST',headers:{Referer:origin},body:new URLSearchParams({username,password:secret})});
  if(!r.ok || !cookie(r)) throw Error('qBittorrent sign-in failed. Check the Web UI username and password.');
  config.qb=origin; config.qbSession=cookie(r); await save();
  console.log('Transfer engine connected.');
}
async function qb(path,body) {
  if(!config.qbSession || !config.qb) throw Error('Run swarm setup to connect your transfer engine.');
  const r=await request(endpoint(config.qb)+'/api/v2/torrents/'+path,{method:body?'POST':'GET',headers:{Cookie:config.qbSession,Referer:config.qb},body});
  if(!r.ok) throw Error(r.status===403 || r.status===401?'Engine session expired. Run swarm setup.':'Engine returned HTTP '+r.status);
  return r;
}
async function add(source) {
  if(!source) {interactive();source=await input({message:'Magnet, torrent URL or .torrent file path'});}
  const form=new FormData();
  if (/^(magnet:|https?:\/\/)/i.test(source)) {
    const u=new URL(source);
    if(/[\r\n]/.test(source) || u.username || u.password || (u.protocol==='magnet:' && !u.searchParams.getAll('xt').some(x=>/^urn:(btih|btmh):/i.test(x)))) throw Error('Invalid torrent link.');
    form.set('urls',source);
  } else {
    if(extname(source).toLowerCase()!=='.torrent' || (await stat(source)).size>16*1024*1024) throw Error('Choose a .torrent file up to 16 MiB.');
    form.set('torrents',new Blob([await readFile(source)]),'transfer.torrent');
  }
  form.set('stopped','false');
  if(/fails/i.test(await (await qb('add',form)).text())) throw Error('The engine rejected this source.');
  console.log('Submitted. Downloads are saved by your qBittorrent host.');
}
async function list() {return (await qb('info')).json();}
const banner = `${color.accent(mark[0])}  ${color.bold('SWARM')}`;
async function checkEngine() {
  if (!process.stdout.isTTY) return list();
  const frames = process.env.SWARM_ASCII ? ['|', '/', '-', '\\'] : ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧'];
  let frame = 0;
  const timer = setInterval(() => {
    process.stdout.write(`\r  Engine    ${color.accent(frames[frame++ % frames.length])} Checking qBittorrent…`);
  }, 90);
  try { return await list(); }
  finally { clearInterval(timer); process.stdout.write('\r\x1b[2K'); }
}
async function home() {
  console.log(`\n${banner}  ${color.muted('TRANSFER CONSOLE')}`);
  console.log(color.muted('────────────────────────────────────────────────────────'));
  let rows = null;
  let engineStatus = color.bad('● Offline');
  if (config.qb && config.qbSession) {
    try { rows = await checkEngine(); engineStatus = color.good('● Connected'); }
    catch { engineStatus = color.warn('● Needs attention'); }
  } else engineStatus = color.muted('○ Not connected');
  const active = rows?.filter(t => Number(t.progress) < 1 && !/paused|stopped|error|missingFiles/i.test(t.state)).length ?? 0;
  console.log(`  Engine    ${engineStatus}${config.qb ? color.muted('  ' + clean(new URL(config.qb).host)) : ''}`);
  console.log(`  Account   ${config.refreshToken ? color.good('● Signed in') : color.muted('○ Signed out')}`);
  console.log(`  Transfers ${rows ? `${active} active  ·  ${rows.length} total` : color.muted('Connect engine to see queue')}`);
  let storage = 'Managed by qBittorrent';
  if (rows && config.qb && localEngine(config.qb)) {
    try {
      const origin = endpoint(config.qb);
      const response = await request(origin + '/api/v2/app/preferences', { headers: { Cookie: config.qbSession, Referer: origin } });
      if (response.ok) {
        const savePath = (await response.json()).save_path;
        if (savePath) {
          const disk = await statfs(savePath);
          storage = `${bytes(disk.bavail * disk.bsize)} free  ·  ${clean(savePath)}`;
        }
      }
    } catch { /* Path may be on another volume or unavailable to this CLI host. */ }
  }
  console.log(`  Storage   ${color.muted(storage)}`);
  console.log(color.muted('────────────────────────────────────────────────────────') + '\n');
}
async function transfers(watch) {
  let frame=0;
  const live=watch && process.stdout.isTTY;
  try {
    if(live) process.stdout.write('\x1b[?1049h\x1b[?25l');
    do {
      const rows=await list();
      if(live) process.stdout.write('\x1b[H\x1b[J');
      console.log(`${banner}  ${color.muted('/')}  ${color.bold('TRANSFERS')}\n\n${(rows.map(t=>row(t,frame,live)).join('\n\n') || 'Queue empty. Use swarm add.')}${live?'\n\n'+color.muted('Ctrl+C to leave. Downloads continue.'):''}`);
      if(live) {frame++;await sleep(1000);}
    } while(live);
  } finally {if(live) restore();}
}
function restore(){process.stdout.write('\x1b[?25h\x1b[?1049l');}
async function install() {
  if(process.platform!=='win32') throw Error('Automatic engine installation uses Windows winget. Install qBittorrent on this host, then run swarm setup.');
  interactive();
  if(!await confirm({message:'Install qBittorrent using Windows Package Manager?'})) return;
  const result=spawnSync('winget.exe',['install','--exact','--id','qBittorrent.qBittorrent'],{stdio:'inherit'});
  if(result.error || result.status!==0) throw Error('winget did not finish successfully. Check Windows App Installer or install qBittorrent from qbittorrent.org.');
  console.log('Open qBittorrent → Tools → Options → Web UI. Enable the Web UI, set its password, then run swarm setup.');
}
async function run(cmd,args) {
  if(cmd==='setup') return setup();
  if(cmd==='install-engine') return install();
  if(['signup','login','logout','whoami'].includes(cmd)) return account(cmd==='whoami'?'me':cmd);
  if(cmd==='add') {await add(args[0]);return transfers(true);}
  if(cmd==='watch'||cmd==='list') return transfers(cmd==='watch');
  if(cmd==='--version'||cmd==='-v') return console.log('0.1.0');
  if(cmd==='--help'||cmd==='-h') return console.log(banner+'   /   Torrent console\n\nswarm                     Interactive menu\nswarm install-engine      Install qBittorrent on Windows\nswarm setup               Connect the transfer engine\nswarm signup | login | logout | whoami\nswarm add <source>        Add torrent file, HTTP(S) URL or magnet and watch\nswarm watch | list        Live view or single snapshot');
  if(cmd) throw Error('Unknown command. Run swarm --help.');
  interactive();
  while(true) {
    await home();
    const group = await select({message:'Choose a workspace',choices:[
      {name:'Transfers',value:'transfers',description:'Add, review, or monitor downloads'},
      {name:'Account',value:'account',description:'Sign in and manage your Swarm account'},
      {name:'Setup',value:'setup',description:'Connect qBittorrent or install the Windows engine'},
      {name:'Exit',value:'exit',description:'Close Swarm; transfers continue in qBittorrent'},
    ]});
    if(group==='exit') return;
    const groups = {
      transfers:[
        {name:'View transfer queue',value:'list',description:'See progress, state, peers, and speed'},
        {name:'Watch transfers live',value:'watch',description:'Refresh progress and ETA every second'},
        {name:'Add a transfer',value:'add',description:'Paste a magnet, HTTPS link, or .torrent path'},
        {name:'Back to home',value:'back'},
      ],
      account:[
        {name:config.refreshToken?'Account status':'Log in',value:config.refreshToken?'whoami':'login',description:config.refreshToken?'Check the signed-in account':'Sign in to Swarm'},
        {name:'Create an account',value:'signup',description:'Create a Swarm account'},
        ...(config.refreshToken?[{name:'Log out',value:'logout',description:'Remove this device session'}]:[]),
        {name:'Back to home',value:'back'},
      ],
      setup:[
        {name:config.qb?'Reconnect transfer engine':'Connect transfer engine',value:'setup',description:process.platform==='darwin'?'Open qBittorrent if needed and connect to its Web UI':'Link Swarm to the qBittorrent Web UI'},
        ...(process.platform==='win32'?[{name:'Install Windows engine',value:'install-engine',description:'Install qBittorrent with winget'}]:[]),
        {name:'Back to home',value:'back'},
      ],
    };
    const action = await select({message:`${group[0].toUpperCase()+group.slice(1)}  ·  choose an action`,choices:groups[group]});
    if(action==='back') continue;
    try {await run(action,[]);} catch(e){if(e.name==='ExitPromptError') throw e;console.error(color.bad(clean(e.message)));}
  }
}
process.once('SIGINT',()=>{if(process.stdout.isTTY)restore();process.exit(0);});
try {await run(process.argv[2],process.argv.slice(3));}
catch(e){if(e.name!=='ExitPromptError'){console.error('Swarm: '+clean(e.message));process.exitCode=1;}}
