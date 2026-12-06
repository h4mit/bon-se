import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createConnection, Types } from 'mongoose';
import type { Logger } from '@nestjs/common';
import { firstValueFrom, filter, timeout } from 'rxjs';
import { CommunicationBus } from '../src/app/communications/service/communication-bus.service';
import { CommunicationOutbox } from '../src/app/communications/service/communication-outbox.service';
import type { CommunicationOwner } from '../src/app/communications/types/communications.types';
import { CommunicationRepositoryImpl } from '../src/app/communications/repository/communication.repository.impl';
import {
   CommunicationEntity,
   CommunicationSchema,
   CommunicationCounterEntity,
   CommunicationCounterSchema
} from '../src/app/communications/schema/communication.schema';
import {
   AuthSessionEntity,
   AuthSessionSchema
} from '../src/app/auth/schema/auth-session.schema';

async function verifyRedis(
   repository: CommunicationRepositoryImpl,
   owner: CommunicationOwner,
   namespace: string
): Promise<void> {
   const url = process.env.COMMUNICATIONS_TEST_REDIS_URL;
   if (url) {
      process.env.REDIS_URL = url;
      process.env.METABASE_ENVIRONMENT = namespace;
      const logger = { warn: () => undefined } as unknown as Logger;
      const first = new CommunicationBus(logger);
      const second = new CommunicationBus(logger);
      try {
         await Promise.all([first.onModuleInit(), second.onModuleInit()]);
         const received = [first, second].map(bus =>
            firstValueFrom(
               bus.changes.pipe(
                  filter(key => key === bus.key(owner)),
                  timeout(5000)
               )
            )
         );
         const outbox = new CommunicationOutbox(repository, first, logger);
         await outbox.flush();
         await Promise.all(received);
         assert.equal((await repository.pending()).length, 0);
         await outbox.flush();
         process.stdout.write(
            'communications integration: real Redis fanout to two instances and outbox acknowledgement passed\n'
         );
      } finally {
         first.onApplicationShutdown();
         second.onApplicationShutdown();
      }
   }
}

async function main(): Promise<void> {
   // Always use an isolated, task-owned database. Never load deployment env files.
   const uri = process.env.COMMUNICATIONS_TEST_MONGO_URI;
   if (!uri)
      throw new Error(
         'COMMUNICATIONS_TEST_MONGO_URI is required and must address a disposable replica set'
      );
   const database = `metabase_communications_test_${randomUUID().replaceAll('-', '')}`;
   const connection = await createConnection(uri, {
      dbName: database,
      serverSelectionTimeoutMS: 5000
   }).asPromise();
   try {
      const events = connection.model(
         CommunicationEntity.name,
         CommunicationSchema
      );
      const counters = connection.model(
         CommunicationCounterEntity.name,
         CommunicationCounterSchema
      );
      const sessions = connection.model(
         AuthSessionEntity.name,
         AuthSessionSchema
      );
      await events.init();
      await counters.init();
      await sessions.init();
      const repository = new CommunicationRepositoryImpl(
         connection,
         events,
         counters,
         sessions
      );
      const owner = {
         userId: String(new Types.ObjectId()),
         portalName: 'partner'
      };
      const input = {
         type: 'chat.message.created' as const,
         data: {
            text: 'سلام',
            conversationId: 'bot-a',
            sender: 'user' as const
         },
         idempotencyKey: 'message-a'
      };
      const sent = await Promise.all(
         Array.from({ length: 8 }, () => repository.append(owner, input))
      );
      assert.equal(new Set(sent.map(item => item.id)).size, 1);
      assert.equal(await events.countDocuments(), 1);
      await assert.rejects(
         repository.append(owner, {
            ...input,
            data: { ...input.data, text: 'different' }
         }),
         /idempotency_key_reused/
      );
      await Promise.all(
         Array.from({ length: 8 }, (_, i) =>
            repository.append(owner, {
               ...input,
               idempotencyKey: `message-${i}`
            })
         )
      );
      const page = await repository.list(owner, 0);
      assert.deepEqual(
         page.items.map(item => item.cursor),
         Array.from({ length: 9 }, (_, i) => i + 1)
      );
      assert.equal(
         (await repository.list({ ...owner, portalName: 'another' }, 0)).items
            .length,
         0
      );
      assert.equal(
         (
            await repository.list(
               { ...owner, userId: String(new Types.ObjectId()) },
               0
            )
         ).items.length,
         0
      );
      assert.equal((await repository.list(owner, 5)).items[0]?.cursor, 6);
      assert.equal(
         (await repository.list(owner, 0, 'chat.message.created', 'bot-b'))
            .items.length,
         0
      );
      const notification = await repository.append(owner, {
         type: 'notification.created',
         data: { title: 'Update', text: 'New notification' },
         idempotencyKey: 'notice-01'
      });
      await Promise.all([
         repository.markRead(owner, notification.id),
         repository.markRead(owner, notification.id)
      ]);
      assert.equal(
         (await repository.list(owner, 0, 'notification.read')).items.length,
         1
      );
      assert.ok(
         (await repository.list(owner, 0, 'notification.created')).items[0]
            ?.readAt
      );
      await assert.rejects(
         repository.markRead(
            { ...owner, portalName: 'another' },
            notification.id
         ),
         /notification_not_found/
      );
      const pending = await repository.pending();
      assert.equal(pending.length, 11);
      await repository.published(notification.id);
      assert.equal((await repository.pending()).length, 10);
      // Kill/restart of an application does not lose committed replay or pending outbox records.
      const restarted = new CommunicationRepositoryImpl(
         connection,
         events,
         counters,
         sessions
      );
      assert.equal((await restarted.list(owner, 9)).items.length, 2);
      assert.equal((await restarted.pending()).length, 10);
      await verifyRedis(repository, owner, database);
      process.stdout.write(
         'communications integration: concurrency, isolation, replay, idempotency, read state and durable outbox passed\n'
      );
   } finally {
      await connection.dropDatabase();
      await connection.close();
   }
}
void main().catch(error => {
   process.stderr.write(`${String(error)}\n`);
   process.exitCode = 1;
});
