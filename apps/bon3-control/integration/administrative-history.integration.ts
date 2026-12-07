import assert from 'node:assert/strict';
import mongoose, { Schema } from 'mongoose';
import type { AuthClaims } from '@bon3/control-contracts';
import { AdministrativeHistoryService } from '../src/app/shared/administrative-operation/service/administrative-history.service';
import {
   AdministrativeAuditEntity,
   AdministrativeAuditSchema
} from '../src/app/shared/administrative-operation/schema/administrative-audit.schema';

async function run(): Promise<void> {
   const uri = process.env.MONGODB_TEST_URI;
   if (!uri || !new URL(uri).pathname.startsWith('/bon3_history_test_')) {
      throw new Error(
         'Use an isolated bon3_history_test_ replica-set database'
      );
   }
   mongoose.set('transactionAsyncLocalStorage', true);
   const db = await mongoose.createConnection(uri).asPromise();
   try {
      assert(db.name.startsWith('bon3_history_test_'));
      const audits = db.model(
         AdministrativeAuditEntity.name,
         AdministrativeAuditSchema
      );
      const users = db.model('HistoryTestUser', new Schema({ value: String }));
      await Promise.all([audits.init(), users.init()]);
      const service = new AdministrativeHistoryService(audits);
      const claims = {
         subject: '507f1f77bcf86cd799439011',
         authSource: 'control'
      } as AuthClaims;
      await service.controlUserChange(claims, 'user.create', async () => ({
         id: (await users.create({ value: 'persisted' })).id
      }));
      await assert.rejects(
         service.controlUserChange(claims, 'user.update', async () => {
            await users.updateOne({}, { value: 'should-rollback' });
            return { id: 'x'.repeat(257) };
         })
      );
      assert.equal((await users.findOne().lean())?.value, 'persisted');
      assert.equal(await audits.countDocuments(), 1);
      const sample = {
         actorType: 'control-user',
         actorId: claims.subject,
         targetType: 'page',
         targetId: 'home',
         action: 'page.update',
         portalName: 'alpha'
      };
      await audits.insertMany(
         Array.from({ length: 52 }, () => ({ ...sample }))
      );
      await audits.create({ ...sample, portalName: 'beta' });
      const filters = {
         actorId: claims.subject,
         targetType: 'page',
         targetId: 'home',
         action: 'page.update',
         portalName: 'alpha'
      };
      const first = await service.search(filters);
      assert.equal(first.entries.length, 50);
      assert(first.next);
      const second = await service.search({ ...filters, before: first.next });
      assert.equal(second.entries.length, 2);
      assert.equal(second.next, undefined);
      assert.equal(
         new Set([...first.entries, ...second.entries].map(entry => entry.id))
            .size,
         52
      );
      const userChanges = await service.search({ action: 'user.create' });
      assert.equal(userChanges.entries.length, 1);
      assert.equal(userChanges.entries[0].actorId, claims.subject);
   } finally {
      if (db.name.startsWith('bon3_history_test_')) await db.dropDatabase();
      await db.close();
   }
}

void run().catch(error => {
   console.error(error);
   process.exitCode = 1;
});
