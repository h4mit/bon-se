import { DatabaseSync } from 'node:sqlite';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function openBankDatabase(filename) {
   if (filename !== ':memory:') {
      mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
      closeSync(openSync(filename, 'a', 0o600));
   }
   const db = new DatabaseSync(filename);
   try {
      db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
      return db;
   } catch (error) {
      db.close();
      throw error;
   }
}

export function inTransaction(db, operation) {
   db.exec('BEGIN IMMEDIATE');
   try {
      const result = operation();
      db.exec('COMMIT');
      return result;
   } catch (error) {
      db.exec('ROLLBACK');
      throw error;
   }
}
