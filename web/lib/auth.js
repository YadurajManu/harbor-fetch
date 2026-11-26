import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';

const derive = promisify(scrypt);
const lifetime = 60 * 60 * 24 * 7;
const digest = value => createHash('sha256').update(value).digest('hex');
let database;

function db() {
  if (!database) {
    const directory = process.env.SWARM_DATA_DIR || join(process.cwd(), '.data');
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    database = new DatabaseSync(join(directory, 'accounts.sqlite'));
    database.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, salt TEXT NOT NULL, verifier TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(identity TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    `);
  }
  return database;
}

export async function authenticate(email, password, signup) {
  const now = Date.now();
  const storage = db();
  storage.prepare('DELETE FROM attempts WHERE expires <= ?').run(now);
  const attempt = storage.prepare('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(identity) DO UPDATE SET count=count+1 RETURNING count').get(digest(email), now + 900000);
  if (attempt.count > 12) return 'slow';
  const user = storage.prepare('SELECT salt,verifier FROM users WHERE email=?').get(email);
  const salt = signup || !user ? randomBytes(16).toString('hex') : user.salt;
  const key = await derive(password, salt, 64);
  if (signup) {
    const result = storage.prepare('INSERT OR IGNORE INTO users VALUES (?,?,?)').run(email, salt, key.toString('hex'));
    if (!result.changes) return 'unavailable';
  } else if (!user || !timingSafeEqual(key, Buffer.from(user.verifier, 'hex'))) {
    return 'invalid';
  }
  const jar = await cookies();
  const token = randomBytes(32).toString('hex');
  storage.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(now, digest(jar.get('swarm_session')?.value || ''));
  storage.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), email, now + lifetime * 1000);
  storage.prepare('DELETE FROM attempts WHERE identity=?').run(digest(email));
  jar.set('swarm_session', token, { httpOnly:true, secure:process.env.NODE_ENV === 'production', sameSite:'lax', path:'/', maxAge:lifetime });
  return null;
}

export async function currentEmail() {
  const token = (await cookies()).get('swarm_session')?.value;
  if (!token) return null;
  return db().prepare('SELECT email FROM sessions WHERE token=? AND expires>?').get(digest(token), Date.now())?.email;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get('swarm_session')?.value;
  if (token) db().prepare('DELETE FROM sessions WHERE token=?').run(digest(token));
  jar.delete('swarm_session');
}
