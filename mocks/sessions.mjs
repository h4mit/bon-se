import { createHash, randomBytes } from 'node:crypto';
import { isClubMember } from './club.mjs';

const cookieName = 'bon3_bank_demo';
const lifetime = 8 * 60 * 60;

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

export function sessionFor(db, req, portalId = 'bon3-bank') {
   const user = db
      .prepare(
         `
      SELECT u.id, u.phone, u.name, s.csrf AS csrfToken FROM users u
      JOIN sessions s ON u.id = s.user_id
      LEFT JOIN session_portals p ON p.token_hash = s.token_hash
      WHERE s.token_hash = ? AND s.expires > ? AND coalesce(p.portal_id, 'bon3-bank') = ?
   `
      )
      .get(sessionHash(req), Date.now(), portalId);
   if (!user || (portalId === 'bon3-onyx' && !isClubMember(db, user.id)))
      return { user: null, csrfToken: null };
   const { csrfToken, ...identity } = user;
   return { user: identity, csrfToken };
}

export function startSession(db, req, user, portalId) {
   removeSession(db, req, portalId);
   db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
   const token = randomBytes(32).toString('base64url');
   const csrfToken = randomBytes(24).toString('base64url');
   const hash = digest(token);
   db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run(
      hash,
      user.id,
      csrfToken,
      Date.now() + lifetime * 1000
   );
   db.prepare('INSERT INTO session_portals VALUES (?, ?)').run(hash, portalId);
   return {
      cookies: sessionCookies(req, token, csrfToken, lifetime),
      body: { user, csrfToken }
   };
}

function removeSession(db, req, portalId) {
   db.prepare(
      `
      DELETE FROM sessions WHERE token_hash = ? AND
      coalesce((SELECT p.portal_id FROM session_portals p
         WHERE p.token_hash = sessions.token_hash), 'bon3-bank') = ?
   `
   ).run(sessionHash(req), portalId);
}

export function endSession(db, req, portalId) {
   removeSession(db, req, portalId);
   return sessionCookies(req, '', '', 0);
}
