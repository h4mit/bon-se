import assert from 'node:assert/strict';
import { Schema, createConnection, type Model } from 'mongoose';
import { AdministrativeAuditRepositoryImpl } from '../src/app/shared/administrative-operation/repository/administrative-audit.repository.impl';
import {
   AdministrativeAuditEntity,
   AdministrativeAuditSchema
} from '../src/app/shared/administrative-operation/schema/administrative-audit.schema';
import { AdministrativeOperationService } from '../src/app/shared/administrative-operation/service/administrative-operation.service';
import type { AdministrativeRevisionWrite } from '../src/app/shared/administrative-operation/types/administrative-operation.types';
import type { RevisionedDocument } from './types/revisioned-document.types';

const TEST_DATABASE_PREFIX = 'metabase_ref03_test_';

function requiredMongoUri(): string {
   const value = process.env['MONGODB_TEST_URI'];
   if (!value) {
      throw new Error(
         'MONGODB_TEST_URI must point to an isolated MongoDB replica set'
      );
   }
   const databaseName = decodeURIComponent(new URL(value).pathname.slice(1));
   if (!databaseName.startsWith(TEST_DATABASE_PREFIX)) {
      throw new Error(
         `MONGODB_TEST_URI database must start with ${TEST_DATABASE_PREFIX}`
      );
   }
   return value;
}

const mongoUri = requiredMongoUri();
const claims = {
   authSource: 'control' as const,
   subject: '507f1f77bcf86cd799439011',
   phone: '09121234567',
   roles: ['admin'],
   permissions: ['pages.write'],
   exp: 1
};
const audit = {
   action: 'page.publish',
   targetType: 'page',
   targetId: 'home',
   expectedRevision: 2
};

function atomicWrite(
   model: Model<RevisionedDocument>,
   name: string
): AdministrativeRevisionWrite<RevisionedDocument> {
   return async ({ expectedRevision, session, targetId }) => {
      const updated = await model.findOneAndUpdate(
         { targetId, revision: expectedRevision },
         { $set: { name }, $inc: { revision: 1 } },
         { returnDocument: 'after', session }
      );
      return updated
         ? {
              value: updated.toObject(),
              resultingRevision: updated.revision
           }
         : null;
   };
}

async function run(): Promise<void> {
   const connection = await createConnection(mongoUri, {
      serverSelectionTimeoutMS: 5_000
   }).asPromise();
   if (!connection.name.startsWith(TEST_DATABASE_PREFIX)) {
      await connection.close();
      throw new Error(
         `MONGODB_TEST_URI database must start with ${TEST_DATABASE_PREFIX}`
      );
   }
   const documents = connection.model<RevisionedDocument>(
      'Ref03RevisionedDocument',
      new Schema<RevisionedDocument>({
         name: { type: String, required: true },
         revision: { type: Number, required: true },
         targetId: { type: String, required: true }
      })
   );
   const audits = connection.model(
      AdministrativeAuditEntity.name,
      AdministrativeAuditSchema
   );
   const service = new AdministrativeOperationService(
      connection,
      new AdministrativeAuditRepositoryImpl(audits)
   );
   await Promise.all([documents.createCollection(), audits.createCollection()]);
   await Promise.all([documents.init(), audits.init()]);
   const reset = async (): Promise<void> => {
      await Promise.all([documents.deleteMany({}), audits.deleteMany({})]);
      await documents.create([
         { name: 'before', revision: 2, targetId: 'home' },
         { name: 'other-before', revision: 2, targetId: 'other' }
      ]);
   };

   try {
      await reset();
      const result = await service.execute(
         claims,
         audit,
         atomicWrite(documents, 'after')
      );
      assert.equal(result.name, 'after');
      assert.equal(result.revision, 3);
      assert.deepEqual(
         await documents
            .findOne({ targetId: 'home' })
            .lean()
            .then(value => ({
               name: value?.name,
               revision: value?.revision
            })),
         { name: 'after', revision: 3 }
      );
      assert.deepEqual(
         await documents
            .findOne({ targetId: 'other' })
            .lean()
            .then(value => ({
               name: value?.name,
               revision: value?.revision
            })),
         { name: 'other-before', revision: 2 }
      );
      assert.deepEqual(
         await audits
            .findOne({ targetId: 'home' })
            .lean()
            .then(value => ({
               action: value?.action,
               expectedRevision: value?.expectedRevision,
               resultingRevision: value?.resultingRevision
            })),
         {
            action: 'page.publish',
            expectedRevision: 2,
            resultingRevision: 3
         }
      );

      await reset();
      await assert.rejects(
         service.execute(
            claims,
            { ...audit, action: 'x'.repeat(129) },
            atomicWrite(documents, 'must-roll-back')
         ),
         { code: 'administrative_audit_failed' }
      );
      assert.deepEqual(
         await documents
            .findOne({ targetId: 'home' })
            .lean()
            .then(value => ({
               name: value?.name,
               revision: value?.revision
            })),
         { name: 'before', revision: 2 }
      );
      assert.equal(await audits.countDocuments(), 0);

      await reset();
      await assert.rejects(
         service.execute(claims, audit, () =>
            Promise.reject(new Error('write failed'))
         ),
         /write failed/
      );
      assert.equal(await audits.countDocuments(), 0);

      await reset();
      await service.execute(claims, audit, atomicWrite(documents, 'first'));
      await assert.rejects(
         service.execute(claims, audit, atomicWrite(documents, 'second')),
         { code: 'revision_conflict' }
      );
      assert.deepEqual(
         await documents
            .findOne({ targetId: 'home' })
            .lean()
            .then(value => ({
               name: value?.name,
               revision: value?.revision
            })),
         { name: 'first', revision: 3 }
      );
      assert.equal(await audits.countDocuments(), 1);
   } finally {
      try {
         await Promise.all([
            documents.collection.drop(),
            audits.collection.drop()
         ]);
      } finally {
         await connection.close();
      }
   }
}

void run();
