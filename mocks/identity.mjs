import {
   createHash,
   randomBytes,
   randomUUID,
   scrypt,
   timingSafeEqual
} from 'node:crypto';
import { promisify } from 'node:util';
import { inTransaction } from './database.mjs';
import { ApiError } from './http.mjs';
import { seedHoldings } from './ledger.mjs';

const derive = promisify(scrypt);
const cookieName = 'bon3_bank_demo';
const lifetime = 8 * 60 * 60;

function credentials(body) {
   const phone =
      typeof body.phone === 'string'
         ? body.phone
              .trim()
              .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
              .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
              .replace(/^(?:\+98|0098)/, '0')
         : '';
   if (
      !/^09\d{9}$/.test(phone) ||
      typeof body.password !== 'string' ||
      body.password.length < 8 ||
      body.password.length > 128
   ) {
      throw new ApiError(400, 'invalid_input');
   }
   return { phone, password: body.password };
}

function sessionHash(req) {
   const token = (req.headers.cookie ?? '')
      .split(';')
      .map(part => part.trim())
      .find(part => part.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
   return typeof token === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(token)
      ? digest(token)
      : '';
}

function digest(value) {
   return createHash('sha256').update(value).digest('hex');
}

function sessionCookies(req, token, csrfToken, age) {
   const secure = req.socket.encrypted ? '; Secure' : '';
   const scope = `Path=/; SameSite=Strict; Max-Age=${age}${secure}`;
   return [
      `${cookieName}=${token}; HttpOnly; ${scope}`,
      `b3_csrf=${csrfToken}; ${scope}`
   ];
}

export function sessionFor(db, req) {
   const user = db
      .prepare(
         `
      SELECT u.id, u.phone, u.name, s.csrf AS csrfToken FROM users u
      JOIN sessions s ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?
   `
      )
      .get(sessionHash(req), Date.now());
   if (!user) return { user: null, csrfToken: null };
   const { csrfToken, ...identity } = user;
   return { user: identity, csrfToken };
}

function startSession(db, req, user) {
   db.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires <= ?').run(
      sessionHash(req),
      Date.now()
   );
   const token = randomBytes(32).toString('base64url');
   const csrfToken = randomBytes(24).toString('base64url');
   db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run(
      digest(token),
      user.id,
      csrfToken,
      Date.now() + lifetime * 1000
   );
   return {
      cookies: sessionCookies(req, token, csrfToken, lifetime),
      body: { user, csrfToken }
   };
}

export async function register(db, req, body) {
   const { phone, password } = credentials(body);
   const name = typeof body.name === 'string' ? body.name.trim() : '';
   if (name.length < 2 || name.length > 80)
      throw new ApiError(400, 'invalid_input');
   const salt = randomBytes(16);
   const key = await derive(password, salt, 64);
   return inTransaction(db, () => {
      const user = { id: randomUUID(), phone, name };
      const insert = db
         .prepare(
            'INSERT INTO users VALUES (?, ?, ?, ?, ?) ON CONFLICT(phone) DO NOTHING'
         )
         .run(user.id, phone, name, salt, key);
      if (!insert.changes) throw new ApiError(409, 'phone_registered');
      seedHoldings(db, user.id);
      return startSession(db, req, user);
   });
}

export async function login(db, req, body) {
   const { phone, password } = credentials(body);
   const record = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
   const derived = await derive(password, record?.salt ?? Buffer.alloc(16), 64);
   if (!record || !timingSafeEqual(derived, record.digest))
      throw new ApiError(401, 'invalid_credentials');
   const { id, name } = record;
   return inTransaction(db, () => startSession(db, req, { id, phone, name }));
}

export function endSession(db, req) {
   db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(
      sessionHash(req)
   );
   return sessionCookies(req, '', '', 0);
}
