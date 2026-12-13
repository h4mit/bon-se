import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openBankDatabase } from './database.mjs';
import { enrollClubMember } from './club.mjs';

const [phone] = process.argv.slice(2);
if (!/^09\d{9}$/.test(phone ?? ''))
   throw new Error('Supply a registered local mobile number.');
const filename =
   process.env.BANK_DEMO_DB ||
   fileURLToPath(new URL('../tmp/bon3-bank/demo.sqlite', import.meta.url));
if (!existsSync(filename))
   throw new Error('Local demo database does not exist.');
const db = openBankDatabase(filename);
try {
   const result = enrollClubMember(db, phone);
   console.log(
      result.enrolled
         ? 'Onyx membership activated.'
         : 'Onyx membership is already active.'
   );
} finally {
   db.close();
}
