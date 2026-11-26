import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, readFile, realpath, statfs } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

const host = process.env.HARBOR_HOST || '127.0.0.1';
const port = Number(process.env.HARBOR_PORT || 4173);
const qb = new URL(process.env.QB_URL || 'http://127.0.0.1:8080').origin;
const root = await realpath(process.env.DOWNLOAD_ROOT || resolve('downloads'));
const index = await readFile(new URL('./index.html', import.meta.url));
const password = process.env.HARBOR_PASSWORD;
const publicURL = process.env.HARBOR_PUBLIC_URL && new URL(process.env.HARBOR_PUBLIC_URL);
const webOrigin = process.env.HARBOR_WEB_ORIGIN;
const firebaseKey = process.env.FIREBASE_WEB_API_KEY;
const localOnly = ['127.0.0.1', '::1'].includes(host);
if (!process.env.QB_PASSWORD || ((!localOnly || publicURL) && !password)) {
  throw new Error('Set QB_PASSWORD. Remote access also requires HARBOR_PASSWORD.');
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

let session;
function login() {
  session ??= (async () => {
    const response = await fetch(qb + '/api/v2/auth/login', {
      method: 'POST',
      headers: { Referer: qb },
      signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        username: process.env.QB_USER || 'admin',
        password: process.env.QB_PASSWORD,
      }),
    });
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    if (!response.ok || !cookie) throw new RequestError(502, 'qBittorrent sign-in failed. Check its Web UI credentials.');
    return cookie;
  })().catch(error => {
    session = undefined;
    throw error;
  });
  return session;
}

async function requestQB(path, body, retry = true) {
  const current = login();
  const response = await fetch(qb + '/api/v2/torrents/' + path, {
    method: body ? 'POST' : 'GET',
    body,
    headers: { Cookie: await current, Referer: qb },
    signal: AbortSignal.timeout(10000),
  });
  if ((response.status === 403 || response.status === 401) && retry) {
    if (session === current) session = undefined;
    return requestQB(path, body, false);
  }
  if (!response.ok) throw new RequestError(502, 'qBittorrent rejected the request (HTTP ' + response.status + ').');
  return response;
}

async function verifyFirebaseToken(token) {
  if (!firebaseKey) throw new RequestError(503, 'Firebase access is not configured on this host.');
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + firebaseKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new RequestError(401, 'Sign in to Swarm and reconnect this host.');
  return response.json();
}

async function qbJSON(path) {
  return (await requestQB(path)).json();
}

async function bodyBytes(req, limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) {
      req.resume();
      throw new RequestError(413, 'Submission is too large.');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function add(req) {
  const type = req.headers['content-type']?.split(';')[0];
  const form = new FormData();
  form.set('savepath', root);
  form.set('autoTMM', 'false');
  form.set('stopped', 'false');
  if (type === 'application/json') {
    let value;
    try {
      value = JSON.parse(await bodyBytes(req, 32 * 1024))?.url;
      if (typeof value !== 'string' || /[\r\n]/.test(value)) throw new Error();
      const link = new URL(value);
      if (!['magnet:', 'http:', 'https:'].includes(link.protocol) || link.username || link.password) throw new Error();
      if (link.protocol === 'magnet:' && !link.searchParams.getAll('xt').some(xt => /^urn:(btih|btmh):/i.test(xt))) throw new Error();
      form.set('urls', link.href);
    } catch (error) {
      if (error instanceof RequestError) throw error;
      throw new RequestError(400, 'Enter a valid magnet or HTTP(S) torrent URL.');
    }
  } else if (type === 'application/x-bittorrent') {
    const bytes = await bodyBytes(req, 16 * 1024 * 1024);
    if (bytes[0] !== 100) throw new RequestError(400, 'Select a valid .torrent file.');
    form.set('torrents', new Blob([bytes], { type }), 'upload.torrent');
  } else {
    throw new RequestError(415, 'Submit a link or a .torrent file.');
  }
  const response = await requestQB('add', form);
  if (/fails/i.test(await response.text())) throw new RequestError(400, 'qBittorrent could not add this torrent.');
}

function inside(parent, child) {
  const path = relative(parent, child);
  return path && !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep);
}

async function download(req, url, hash, res) {
  const fileIndex = url.searchParams.get('index') ?? '';
  if (!/^\d+$/.test(fileIndex)) throw new RequestError(400, 'Invalid file index.');
  const [torrents, files] = await Promise.all([qbJSON('info?hashes=' + hash), qbJSON('files?hash=' + hash)]);
  const torrent = torrents[0];
  const file = files.find(item => item.index === Number(fileIndex));
  if (!torrent || !file) throw new RequestError(404, 'File not found.');
  if (file.progress < 1) throw new RequestError(409, 'This file is still downloading.');
  // The content path follows a single-file torrent rename and the root of a multi-file torrent.
  const content = torrent.content_path;
  if (!content) throw new RequestError(404, 'File path unavailable.');
  const candidates = [
    files.length === 1 ? content : resolve(dirname(content), file.name),
    resolve(torrent.save_path, file.name),
  ];
  for (const candidate of candidates) {
    const actual = await realpath(candidate).catch(error => {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    });
    if (!actual || !inside(root, actual)) continue;
    const handle = await open(actual, 'r');
    try {
      const stats = await handle.stat();
      if (!stats.isFile() || stats.size !== file.size) continue;
      const name = encodeURIComponent(basename(file.name)).replace(/['()*]/g, char =>
        '%' + char.charCodeAt(0).toString(16).toUpperCase());
      const headers = {
        'Content-Type': 'application/octet-stream',
        'Content-Length': stats.size,
        'Content-Disposition': "attachment; filename*=UTF-8''" + name,
        'Accept-Ranges': 'bytes',
      };
      let start = 0;
      let end = stats.size - 1;
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (match && (match[1] || match[2])) {
          start = match[1] ? Number(match[1]) : Math.max(0, stats.size - Number(match[2]));
          if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
        }
        if (!match || !(match[1] || match[2]) || start > end) {
          res.setHeader('Content-Range', 'bytes */' + stats.size);
          throw new RequestError(416, 'Requested byte range unavailable.');
        }
        headers['Content-Range'] = `bytes ${start}-${end}/${stats.size}`;
        headers['Content-Length'] = end - start + 1;
      }
      res.writeHead(range ? 206 : 200, headers);
      if (!stats.size) return res.end();
      return await pipeline(createReadStream(actual, { fd: handle.fd, autoClose: false, start, end }), res);
    } finally {
      await handle.close();
    }
  }
  throw new RequestError(404, 'Completed file unavailable inside DOWNLOAD_ROOT.');
}

function authorized(req) {
  if (!password) return true;
  const expected = Buffer.from('Basic ' + Buffer.from('harbor:' + password).toString('base64'));
  const actual = Buffer.from(req.headers.authorization || '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  try {
    const origin = req.headers.origin;
    const allowedOrigins = [webOrigin, 'http://localhost:4280', 'http://127.0.0.1:4280'].filter(Boolean);
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Range');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Accept-Ranges, Content-Range');
    }
    if (req.method === 'OPTIONS') {
      if (!origin || !allowedOrigins.includes(origin)) throw new RequestError(403, 'This website origin is not allowed.');
      return res.writeHead(204).end();
    }
    const authority = req.headers.host || '';
    const allowedHosts = ['localhost:' + port, '127.0.0.1:' + port, '[::1]:' + port];
    if (publicURL) allowedHosts.push(publicURL.host);
    if (!allowedHosts.includes(authority)) throw new RequestError(403, 'Unrecognized host.');
    const url = new URL(req.url, 'http://localhost');
    if (origin && (url.pathname.startsWith('/api/') || url.pathname === '/download')) {
      if (!allowedOrigins.includes(origin)) throw new RequestError(403, 'This website origin is not allowed.');
      const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      if (!token) throw new RequestError(401, 'Sign in to Swarm first.');
      await verifyFirebaseToken(token);
    } else if (!authorized(req)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Harbor Fetch"');
      return json(res, 401, { error: 'Sign in to Harbor Fetch.' });
    }
    if (req.method === 'POST' && url.pathname === '/api/add') {
      await add(req);
      return json(res, 200, { ok: true });
    }
    if (req.method !== 'GET') throw new RequestError(405, 'Method not allowed.');
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(index);
    }
    if (url.pathname === '/api/transfers') {
      const [items, disk] = await Promise.all([qbJSON('info'), statfs(root).catch(() => null)]);
      const transfers = items.filter(item => item.save_path &&
        (resolve(item.save_path) === root || inside(root, resolve(item.save_path))))
        .map(({ hash, name, progress, dlspeed, downloaded, total_size, state }) =>
          ({ hash, name, progress, dlspeed, downloaded, total_size, state }));
      return json(res, 200, { transfers, freeBytes: disk ? disk.bavail * disk.bsize : null });
    }
    if (['/api/files', '/download'].includes(url.pathname)) {
      const hash = url.searchParams.get('hash') ?? '';
      if (!/^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(hash)) throw new RequestError(400, 'Invalid torrent hash.');
      if (url.pathname === '/download') return await download(req, url, hash, res);
      const [matches, files] = await Promise.all([qbJSON('info?hashes=' + hash), qbJSON('files?hash=' + hash)]);
      const path = matches[0]?.save_path;
      if (!path || (resolve(path) !== root && !inside(root, resolve(path)))) throw new RequestError(404, 'Torrent not found.');
      return json(res, 200, { files });
    }
    throw new RequestError(404, 'Page not found.');
  } catch (error) {
    if (res.headersSent) return res.destroy();
    if (!(error instanceof RequestError)) console.error(error);
    json(res, error.status || 502, { error: error.status ? error.message : 'Could not reach qBittorrent or read its files.' });
  }
}).listen(port, host, () => console.log('Harbor Fetch listening at http://' + host + ':' + port));
