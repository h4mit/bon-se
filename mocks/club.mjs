import { inTransaction } from './database.mjs';
import { ApiError } from './http.mjs';

const benefits = [
   { id: 'lounge', kind: 'lounge', cost: 1400 },
   { id: 'concierge', kind: 'concierge', cost: 2600 },
   { id: 'dining', kind: 'dining', cost: 1700 }
];

export function isClubMember(db, userId) {
   return Boolean(
      db.prepare('SELECT 1 FROM club_members WHERE user_id = ?').get(userId)
   );
}

export function enrollClubMember(db, phone) {
   return inTransaction(db, () => {
      const user = db
         .prepare('SELECT id FROM users WHERE phone = ?')
         .get(phone);
      if (!user) throw new ApiError(404, 'account_not_found');
      const result = db
         .prepare(
            'INSERT INTO club_members(user_id, points) VALUES (?, 4800) ON CONFLICT(user_id) DO NOTHING'
         )
         .run(user.id);
      return { enrolled: result.changes === 1 };
   });
}

export function membership(db, owner) {
   const member = db
      .prepare(
         `
      SELECT u.name, m.points, 'onyx' AS tier
      FROM club_members m JOIN users u ON u.id = m.user_id WHERE m.user_id = ?
   `
      )
      .get(owner);
   if (!member) throw new ApiError(403, 'membership_required');
   return member;
}

export function privileges(db, owner) {
   const { points } = membership(db, owner);
   const rows = db
      .prepare('SELECT privilege_id FROM club_redemptions WHERE user_id = ?')
      .all(owner);
   const redeemed = new Set(rows.map(row => row.privilege_id));
   return {
      points,
      privileges: benefits.map(item => ({
         ...item,
         redeemed: redeemed.has(item.id)
      }))
   };
}

export function redeemPrivilege(db, owner, id) {
   const benefit = benefits.find(item => item.id === id);
   if (!benefit) throw new ApiError(404, 'not_found');
   return inTransaction(db, () => {
      const member = membership(db, owner);
      const saved = db
         .prepare(
            'INSERT INTO club_redemptions(user_id, privilege_id) VALUES (?, ?) ON CONFLICT DO NOTHING'
         )
         .run(owner, id);
      if (saved.changes) {
         if (member.points < benefit.cost)
            throw new ApiError(409, 'insufficient_points');
         db.prepare(
            'UPDATE club_members SET points = points - ? WHERE user_id = ?'
         ).run(benefit.cost, owner);
      }
      return privileges(db, owner);
   });
}
