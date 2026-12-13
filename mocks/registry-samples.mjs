import { createServer } from 'node:http';
import services from '../libs/control/contracts/src/lib/registry-demo-services.json' with { type: 'json' };
import { accounts, seedHoldings, transactions } from './ledger.mjs';
import { openBankDatabase } from './database.mjs';
import { enrollClubMember, privileges } from './club.mjs';
import { pockets } from './neo.mjs';
import { ApiError, checkOrigin, respond } from './http.mjs';

const owner = 'registry-sample';
const readers = {
   accounts: db => ({ accounts: accounts(db, owner) }),
   transactions: db => ({ transactions: transactions(db, owner) }),
   pockets: db => ({ pockets: pockets(db, owner) }),
   privileges: db => privileges(db, owner)
};
const routes = new Map(
   Object.entries(services).map(([key, field]) => [
      '/api/' + key + '/1/sample',
      readers[field]
   ])
);

function openSamplePortfolio() {
   const db = openBankDatabase(':memory:');
   try {
      db.prepare(
         "INSERT INTO users(id, phone, name, salt, digest) VALUES (?, ?, ?, X'', X'')"
      ).run(owner, owner, 'مشتری نمونه');
      seedHoldings(db, owner);
      enrollClubMember(db, owner);
      db.exec('PRAGMA query_only = ON');
      return db;
   } catch (error) {
      db.close();
      throw error;
   }
}

export function createRegistrySampleServer() {
   const db = openSamplePortfolio();
   const server = createServer((req, res) => {
      if (req.headers.host !== '127.0.0.1:' + req.socket.localPort)
         return respond(res, 421, { error: 'invalid_host' });
      const read = routes.get(req.url);
      if (!read) return respond(res, 404, { error: 'not_found' });
      if (req.method !== 'GET') {
         res.setHeader('Allow', 'GET');
         return respond(res, 405, { error: 'method_not_allowed' });
      }
      try {
         checkOrigin(req);
         return respond(res, 200, read(db));
      } catch (error) {
         if (error instanceof ApiError)
            return respond(res, error.status, { error: error.message });
         return respond(res, 500, { error: 'sample_unavailable' });
      }
   });
   server.once('close', () => db.close());
   return server;
}
