import { contribute, pockets, pulse } from './neo.mjs';
import { membership, privileges, redeemPrivilege } from './club.mjs';
import { readJson, respond } from './http.mjs';

export async function specialtyRoute(db, owner, portalId, req, res, route) {
   if (portalId === 'bon3-neo') {
      if (req.method === 'GET' && route === 'pockets')
         return respond(res, 200, { pockets: pockets(db, owner) });
      if (req.method === 'GET' && route === 'pulse')
         return respond(res, 200, { days: pulse(db, owner) });
      if (req.method === 'PATCH' && /^pockets\/[\w-]+$/.test(route))
         return respond(res, 200, {
            pockets: contribute(
               db,
               owner,
               route.slice('pockets/'.length),
               await readJson(req)
            )
         });
   }
   if (portalId === 'bon3-onyx') {
      if (req.method === 'GET' && route === 'membership')
         return respond(res, 200, { membership: membership(db, owner) });
      if (req.method === 'GET' && route === 'privileges')
         return respond(res, 200, privileges(db, owner));
      if (req.method === 'POST' && /^privileges\/[\w-]+$/.test(route)) {
         await readJson(req);
         return respond(
            res,
            200,
            redeemPrivilege(db, owner, route.slice('privileges/'.length))
         );
      }
   }
   return respond(res, 404, { error: 'not_found' });
}
