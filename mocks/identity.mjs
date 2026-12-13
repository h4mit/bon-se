import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { inTransaction } from './database.mjs';
import { ApiError } from './http.mjs';
import { seedHoldings } from './ledger.mjs';
import { isClubMember } from './club.mjs';
import { startSession } from './sessions.mjs';

const derive = promisify(scrypt);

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

export async function register(db, req, body, portalId = 'bon3-bank') {
   if (portalId === 'bon3-onyx') throw new ApiError(403, 'membership_required');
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
      return startSession(db, req, user, portalId);
   });
}

export async function login(db, req, body, portalId = 'bon3-bank') {
   const { phone, password } = credentials(body);
   const record = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
   const derived = await derive(password, record?.salt ?? Buffer.alloc(16), 64);
   if (!record || !timingSafeEqual(derived, record.digest))
      throw new ApiError(401, 'invalid_credentials');
   const { id, name } = record;
   return inTransaction(db, () => {
      if (portalId === 'bon3-onyx' && !isClubMember(db, id))
         throw new ApiError(403, 'membership_required');
      return startSession(db, req, { id, phone, name }, portalId);
   });
}
