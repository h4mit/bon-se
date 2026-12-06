import { MongoClient } from 'mongodb';

const host = process.env['MONGODB_REPLICA_HOST'] ?? 'mongo:27017';
const client = new MongoClient(`mongodb://${host}/admin?directConnection=true`, {
   serverSelectionTimeoutMS: 1_000
});
const deadline = Date.now() + 30_000;

while (Date.now() < deadline) {
   try {
      await client.connect();
      const admin = client.db('admin');
      try {
         await admin.command({
            replSetInitiate: {
               _id: 'rs0',
               members: [{ _id: 0, host }]
            }
         });
      } catch (error) {
         if (!(error instanceof Error) || !error.message.includes('already initialized')) {
            throw error;
         }
      }
      while (Date.now() < deadline) {
         const hello = await admin.command({ hello: 1 });
         if (hello['isWritablePrimary'] === true) {
            await client.close();
            process.exit(0);
         }
         await new Promise(resolve => setTimeout(resolve, 250));
      }
   } catch {
      await client.close().catch(() => undefined);
      await new Promise(resolve => setTimeout(resolve, 500));
   }
}

throw new Error('MongoDB replica set did not become writable within 30 seconds');
