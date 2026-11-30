#!/usr/bin/env node
import {input,password,select,confirm} from '@inquirer/prompts';
import {mkdir,readFile,writeFile,rename,stat,statfs} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile,spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {promisify} from 'node:util';
import {ascii,banner,bytes,clean,color,row,screenTerminal,spinner,tick} from './display.js';
import {watchTransfers} from './watch.js';
import pkg from '../package.json' with {type:'json'};

const args = process.argv.slice(2);
const noAnimation = args.includes('--no-animation') || process.env.SWARM_NO_ANIMATION === '1';
const [command, ...commandArgs] = args.filter(arg => arg !== '--no-animation');
const liveTerminal = screenTerminal && Boolean(process.stdin.isTTY);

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
class EngineError extends Error {
  constructor(message, reason, options) {
    super(message, options);
    this.reason = reason;
  }
}
async function request(url, {signal, timeout = 15000, ...options} = {}) {
  const deadline = AbortSignal.timeout(timeout);
  try {
    return await fetch(url, {
      redirect: 'error', ...options,
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    });
  } catch (cause) {
    throw new EngineError('Cannot reach '+new URL(url).origin+'. Check that the service is running and its Web UI is enabled.', 'unreachable', {cause});
  }
}
function cookie(response) {return response.headers.getSetCookie()[0]?.split(';')[0];}
function interactive() {if(!process.stdin.isTTY) throw Error('This command needs an interactive terminal. Run swarm --help for scripted options.');}
async function step(message, action) {
  if (!screenTerminal || noAnimation) {
    console.log(message + '...');
    return action();
  }
  let frame = 0;
  const draw = () => process.stdout.write('\r\x1b[2K' + spinner(frame++) + ' ' + message);
  draw();
  const timer = setInterval(draw, 90);
  try {
    const value = await action();
    process.stdout.write('\r\x1b[2K' + color.good(tick) + ' ' + message + '\n');
    return value;
  } catch (error) {
    process.stdout.write('\r\x1b[2K');
    throw error;
  } finally {
    clearInterval(timer);
  }
}
async function engineVersion(origin, session) {
  const headers = {Referer: origin};
  if (session) headers.Cookie = session;
  const response = await request(origin + '/api/v2/app/version', {headers, redirect:'manual', timeout: 3000});
  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel();
    return null;
  }
  if (response.ok && /^v\d+\.\d+\.\d+/.test((await response.text()).trim())) return true;
  if (!response.bodyUsed) await response.body?.cancel();
  throw new EngineError('The address responded without a valid qBittorrent version. Check the Web UI address.', 'response');
}
const canStartLocal = origin => ['darwin','win32'].includes(process.platform) && localEngine(origin) && origin.startsWith('http:');
async function openWindowsEngine() {
  const roots = [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']];
  if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, 'Programs'));
  for (const root of new Set(roots.filter(Boolean))) {
    const exe = join(root, 'qBittorrent', 'qbittorrent.exe');
    if (!(await stat(exe).catch(() => null))?.isFile()) continue;
    const child = spawn(exe, [], {detached:true, stdio:'ignore'});
    await once(child, 'spawn');
    child.unref();
    return;
  }
  throw Error('qBittorrent was not found in the standard Windows install folders. Open it manually or run swarm install-engine.');
}
async function startLocalEngine(origin) {
  await step('Opening qBittorrent', async () => {
    if (process.platform === 'win32') return openWindowsEngine();
    try {
      await runFile('/usr/bin/open', ['-g', '-a', 'qBittorrent'], {timeout: 5000});
    } catch {
      throw Error('macOS could not open qBittorrent. Check that the app is installed and can be opened from Applications.');
    }
  });
  await step('Waiting for the Web UI', async () => {
    const deadline = performance.now() + 10000;
    while (performance.now() < deadline) {
      try { return await engineVersion(origin); }
      catch (error) { if (error.reason !== 'unreachable') throw error; }
      await sleep(300);
    }
    throw Error(`qBittorrent was opened, but ${origin} did not respond. In qBittorrent Settings → Web UI, enable the Web UI and verify its address and port.`);
  });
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
async function setup({useSavedAddress = false} = {}) {
  const savedOrigin = config.qb || defaultEngine;
  const origin = endpoint((useSavedAddress ? savedOrigin : process.env.SWARM_QB_URL) ||
    (process.stdin.isTTY ? await input({message:'qBittorrent Web UI address', default:savedOrigin}) : savedOrigin));
  try {
    await step('Checking the Web UI at ' + origin, () => engineVersion(origin));
  } catch (error) {
    if (error.reason !== 'unreachable' || !canStartLocal(origin)) throw error;
    await startLocalEngine(origin);
  }

  if (origin === config.qb && config.qbSession && !process.env.QB_USER && !process.env.QB_PASSWORD) {
    const valid = await step('Checking your saved session', () => engineVersion(origin, config.qbSession));
    if (valid) {
      console.log('Transfer engine connected using your saved session.');
      return;
    }
    console.log('The saved qBittorrent session expired. Sign in again.');
  }

  if (!process.env.QB_PASSWORD && !process.stdin.isTTY) {
    throw Error('Run swarm setup in a terminal to enter the qBittorrent Web UI password. For scripts, set QB_PASSWORD.');
  }
  const username=process.env.QB_USER || (process.stdin.isTTY ? await input({message:'qBittorrent username',default:'admin'}) : 'admin');
  const secret=process.env.QB_PASSWORD || await password({message:'qBittorrent Web UI password',mask:'*'});
  const session = await step('Signing in to qBittorrent', async () => {
    const response = await request(origin+'/api/v2/auth/login', {
      method:'POST', headers:{Referer:origin}, body:new URLSearchParams({username,password:secret}),
    });
    const session = cookie(response);
    await response.body?.cancel();
    if (!response.ok || !session) throw Error('qBittorrent sign-in failed. Check the Web UI username and password.');
    return session;
  });
  config.qb = origin;
  config.qbSession = session;
  await save();
  console.log('Transfer engine connected.');
}

async function qb(path, {body, signal, timeout = body ? 15000 : 4000} = {}) {
  if (!config.qbSession || !config.qb) {
    throw new EngineError('Run swarm setup to connect your transfer engine.', 'setup');
  }
  const origin = endpoint(config.qb);
  const response = await request(origin + '/api/v2/torrents/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {Cookie: config.qbSession, Referer: origin},
    body, signal, timeout,
  });
  if (response.ok) return response;
  await response.body?.cancel();
  if ([401, 403].includes(response.status)) {
    throw new EngineError('Engine session expired. Sign in again with swarm setup.', 'auth');
  }
  if (path === 'add' && [409, 415].includes(response.status)) {
    throw Error('The engine could not add this source. It may already be in the queue or be an invalid torrent.');
  }
  throw new EngineError('Engine returned HTTP ' + response.status, 'response');
}
async function torrentRows(path, signal) {
  const response = await qb(path, {signal});
  const rows = await response.json().catch(() => null);
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object')) {
    throw new EngineError('The engine returned an unexpected transfer response. Check the Web UI address.', 'response');
  }
  return rows;
}
const list = signal => torrentRows('info', signal);
const trackers = (hash, signal) => torrentRows('trackers?' + new URLSearchParams({hash}), signal);

async function add(source) {
  if(!source) {interactive();source=await input({message:'Magnet, torrent URL or .torrent file path'});}
  const form=new FormData();
  if (/^(magnet:|https?:\/\/)/i.test(source)) {
    const u=new URL(source);
    if(/[\r\n]/.test(source) || u.username || u.password || (u.protocol==='magnet:' && !u.searchParams.getAll('xt').some(x=>/^urn:(btih|btmh):/i.test(x)))) throw Error('Invalid torrent link.');
    form.set('urls',source);
  } else {
    if(extname(source).toLowerCase()!=='.torrent' || (await stat(source)).size>16*1024*1024) throw Error('Choose a .torrent file up to 16 MiB.');
    form.set('torrents',new Blob([await readFile(source)], {type:'application/x-bittorrent'}),'transfer.torrent');
  }
  form.set('stopped','false');
  const tag = liveTerminal ? 'swarm-cli-' + randomUUID() : null;
  if (tag) form.set('tags', tag);
  const response = await qb('add', {body:form});
  const body = await response.text();
  if (/^Fails\.?$/i.test(body.trim())) throw Error('The engine rejected this source.');
  console.log('Submitted. Downloads are saved by your qBittorrent host.');
  if (!tag) return null;

  // New servers return IDs for immediate imports. The tag also covers older
  // responses and delayed URL imports, without guessing from queue order.
  let ids;
  if (response.headers.get('content-type')?.includes('application/json')) {
    try { ids = JSON.parse(body)?.added_torrent_ids; }
    catch { /* The submission tag can still identify the transfer. */ }
  }
  return {
    matches: transfer => (Array.isArray(ids) && ids.includes(transfer.hash)) ||
      (transfer.tags || '').split(',').some(value => value.trim() === tag),
    onFound: () => {
      void qb('deleteTags', {body:new URLSearchParams({tags:tag}), timeout:3000})
        .then(result => result.body?.cancel()).catch(() => {});
    },
  };
}

async function home() {
  const origin = endpoint(config.qb || defaultEngine);
  console.log(`\n${banner}  ${color.muted('TRANSFER CONSOLE')}`);
  const rule = (ascii ? '-' : '─').repeat(Math.min(56, process.stdout.columns || 56));
  console.log(color.muted(rule));
  let rows;
  let status = 'Sign-in required';
  let action = 'Sign in to qBittorrent';
  try {
    await step('Checking qBittorrent', async () => {
      if (config.qb && config.qbSession) {
        rows = await list();
        status = 'Connected';
        action = null;
      } else {
        await engineVersion(origin);
      }
    });
  } catch (error) {
    if (error.reason === 'auth') {
      status = 'Session expired';
      action = 'Sign in again';
    } else if (error.reason === 'unreachable') {
      status = 'Web UI unreachable';
      action = canStartLocal(origin) ? 'Start qBittorrent' : 'Reconnect engine';
    } else {
      status = 'Unexpected Web UI response';
      action = 'Check engine address';
    }
  }
  const active = rows?.filter(t => Number(t.progress) < 1 && !/paused|stopped|error|missingFiles/i.test(t.state)).length;
  console.log(`  Engine    ${rows ? color.good(status) : color.warn(status)}  ${color.muted(new URL(origin).host)}`);
  console.log(`  Account   ${config.refreshToken ? color.good('Signed in') : color.muted('Signed out')}`);
  console.log(`  Transfers ${rows ? `${active} active | ${rows.length} total` : color.muted('Queue unavailable')}`);
  let storage = 'Managed by qBittorrent';
  if (rows && localEngine(origin)) {
    try {
      const response = await request(origin + '/api/v2/app/preferences', {
        headers: {Cookie: config.qbSession, Referer: origin}, timeout: 2500,
      });
      if (response.ok) {
        const savePath = (await response.json()).save_path;
        if (savePath) {
          const disk = await statfs(savePath);
          storage = `${bytes(disk.bavail * disk.bsize)} free | ${clean(savePath)}`;
        }
      } else await response.body?.cancel();
    } catch { /* The save path may be outside this CLI host. */ }
  }
  console.log(`  Storage   ${color.muted(storage)}`);
  console.log(color.muted(rule) + '\n');
  return {action, changeAddress: action === 'Check engine address'};
}

async function transfers(watch, submission) {
  if (watch && liveTerminal) {
    return watchTransfers({list, trackers, submission, animated: !noAnimation});
  }
  const rows = await list();
  console.log(`${banner}  /  TRANSFERS\n\n${rows.map(transfer => row(transfer, {columns:process.stdout.columns || 80})).join('\n\n') || 'Queue empty. Use swarm add.'}`);
}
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
  if(cmd==='add') return transfers(true, await add(args[0]));
  if(cmd==='watch'||cmd==='list') return transfers(cmd==='watch');
  if(cmd==='--version'||cmd==='-v') return console.log(pkg.version);
  if(cmd==='--help'||cmd==='-h') return console.log(`${banner}  /  Transfer console

swarm                     Interactive menu
swarm install-engine      Install qBittorrent on Windows
swarm setup               Connect the transfer engine
swarm signup | login | logout | whoami
swarm add <source>        Add a torrent file, URL, or magnet and watch it
swarm watch | list        Live view or single snapshot
--no-animation            Disable terminal animations`);
  if(cmd) throw Error('Unknown command. Run swarm --help.');
  interactive();
  while(true) {
    const {action: recovery, changeAddress} = await home();
    const group = await select({message:'Choose a workspace',choices:[
      ...(recovery ? [{name:recovery,value:'recover',description:'Connect the transfer engine'}] : []),
      {name:'Transfers',value:'transfers',description:'Add, review, or monitor downloads'},
      {name:'Account',value:'account',description:'Sign in and manage your Swarm account'},
      {name:'Setup',value:'setup',description:'Connect qBittorrent or install the Windows engine'},
      {name:'Exit',value:'exit',description:'Close Swarm; transfers continue in qBittorrent'},
    ]});
    if(group==='exit') return;
    if(group==='recover') {
      try { await setup({useSavedAddress: !changeAddress}); }
      catch (error) {
        if (error.name === 'ExitPromptError') throw error;
        console.error(color.bad(clean(error.message)));
      }
      continue;
    }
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
        {name:config.qb?'Change engine address or sign in':'Connect transfer engine',value:'setup',description:'Link Swarm to the qBittorrent Web UI'},
        ...(process.platform==='win32'?[{name:'Install Windows engine',value:'install-engine',description:'Install qBittorrent with winget'}]:[]),
        {name:'Back to home',value:'back'},
      ],
    };
    const action = await select({message:`${group[0].toUpperCase()+group.slice(1)}  ·  choose an action`,choices:groups[group]});
    if(action==='back') continue;
    try {await run(action,[]);} catch(e){if(e.name==='ExitPromptError') throw e;console.error(color.bad(clean(e.message)));}
  }
}
try {await run(command, commandArgs);}
catch(e){if(e.name!=='ExitPromptError'){console.error('Swarm: '+clean(e.message));process.exitCode=1;}}
