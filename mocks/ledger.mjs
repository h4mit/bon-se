import { randomUUID } from 'node:crypto';

const entries = [
   [0, 'واریز حقوق', 'income', 483_000_000, 18],
   [1, 'واریز به سپرده', 'savings', 169_000_000, 15],
   [0, 'فروشگاه مواد غذایی', 'groceries', -16_850_000, 11],
   [0, 'خرید پوشاک', 'shopping', -13_200_000, 8],
   [0, 'تاکسی اینترنتی', 'transport', -1_750_000, 6],
   [0, 'رستوران', 'dining', -7_400_000, 4],
   [0, 'سوپرمارکت محله', 'groceries', -8_300_000, 2],
   [0, 'شارژ کارت مترو', 'transport', -950_000, 1]
];

export function seedHoldings(db, owner) {
   const ids = [randomUUID(), randomUUID()];
   const account = db.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?)');
   account.run(ids[0], owner, 'حساب روزمره', '3821');
   account.run(ids[1], owner, 'سپرده پس‌انداز', '6140');
   const card = db.prepare(
      'INSERT INTO cards(id, account_id, title, last4) VALUES (?, ?, ?, ?)'
   );
   card.run(randomUUID(), ids[0], 'کارت روزمره', '7219');
   card.run(randomUUID(), ids[1], 'کارت پس‌انداز', '3824');
   const transaction = db.prepare(
      'INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?)'
   );
   const now = Date.now();
   for (const [index, title, category, amount, days] of entries) {
      const stamp = new Date(now - days * 86_400_000).toISOString();
      transaction.run(randomUUID(), ids[index], title, category, amount, stamp);
   }
}

export function accounts(db, owner) {
   return db
      .prepare(
         `
      SELECT a.id, a.title, a.last4, 'IRR' AS currency, coalesce(sum(t.amount), 0) AS balance
      FROM accounts a LEFT JOIN transactions t ON t.account_id = a.id
      WHERE a.user_id = ? GROUP BY a.id ORDER BY a.rowid
   `
      )
      .all(owner);
}

export function transactions(db, owner) {
   return db
      .prepare(
         `
      SELECT t.id, a.id AS accountId, t.title, t.category, t.amount, t.occurred_at AS occurredAt
      FROM transactions t JOIN accounts a ON t.account_id = a.id
      WHERE a.user_id = ? ORDER BY t.occurred_at DESC, t.id
   `
      )
      .all(owner);
}

export function spending(db, owner) {
   return db
      .prepare(
         `
      SELECT t.category, -sum(t.amount) AS amount FROM transactions t
      JOIN accounts a ON t.account_id = a.id WHERE a.user_id = ? AND t.amount < 0
      GROUP BY t.category ORDER BY amount DESC, t.category
   `
      )
      .all(owner);
}

export function cards(db, owner) {
   return db
      .prepare(
         `
      SELECT c.id, a.id AS accountId, c.title, c.last4, c.frozen
      FROM cards c JOIN accounts a ON a.id = c.account_id WHERE a.user_id = ?
      ORDER BY a.rowid, c.rowid
   `
      )
      .all(owner)
      .map(card => ({ ...card, frozen: Boolean(card.frozen) }));
}

export function freezeCard(db, owner, id, frozen) {
   const result = db
      .prepare(
         `
      UPDATE cards SET frozen = ? WHERE id = ? AND account_id IN
      (SELECT id FROM accounts WHERE user_id = ?)
      RETURNING id, account_id AS accountId, title, last4
   `
      )
      .get(Number(frozen), id, owner);
   return result && { ...result, frozen };
}
