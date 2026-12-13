import { inTransaction } from './database.mjs';
import { ApiError } from './http.mjs';

const goals = [
   { id: 'travel', title: 'travel', target: 35_000_000, saved: 12_500_000 },
   { id: 'reserve', title: 'reserve', target: 90_000_000, saved: 45_000_000 }
];

export function pockets(db, owner) {
   const rows = db
      .prepare('SELECT pocket_id, saved FROM pocket_balances WHERE user_id = ?')
      .all(owner);
   const balances = new Map(rows.map(row => [row.pocket_id, row.saved]));
   return goals.map(goal => ({
      ...goal,
      saved: balances.get(goal.id) ?? goal.saved
   }));
}

export function contribute(db, owner, id, { amount, expectedSaved }) {
   if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      (expectedSaved !== undefined &&
         (!Number.isSafeInteger(expectedSaved) || expectedSaved < 0))
   )
      throw new ApiError(400, 'invalid_input');
   return inTransaction(db, () => {
      const goal = pockets(db, owner).find(item => item.id === id);
      if (!goal) throw new ApiError(404, 'not_found');
      if (expectedSaved !== undefined && expectedSaved !== goal.saved)
         throw new ApiError(409, 'stale_goal');
      if (amount > goal.target - goal.saved)
         throw new ApiError(409, 'goal_limit');
      db.prepare(
         `
         INSERT INTO pocket_balances(user_id, pocket_id, saved) VALUES (?, ?, ?)
         ON CONFLICT(user_id, pocket_id) DO UPDATE SET saved = excluded.saved
      `
      ).run(owner, id, goal.saved + amount);
      return pockets(db, owner);
   });
}

export function pulse(db, owner) {
   return db
      .prepare(
         `
      WITH RECURSIVE days(day) AS (
         SELECT date('now', '-6 days') UNION ALL
         SELECT date(day, '+1 day') FROM days WHERE day < date('now')
      ), totals AS (
         SELECT substr(t.occurred_at, 1, 10) AS day,
            sum(max(t.amount, 0)) AS credit, sum(max(-t.amount, 0)) AS debit
         FROM accounts a JOIN transactions t ON t.account_id = a.id
         WHERE a.user_id = ? AND t.occurred_at >= date('now','-6 days')
            AND t.occurred_at < date('now','+1 day')
         GROUP BY day
      )
      SELECT days.day, coalesce(credit, 0) AS credit, coalesce(debit, 0) AS debit
      FROM days LEFT JOIN totals USING(day) ORDER BY days.day
   `
      )
      .all(owner);
}
