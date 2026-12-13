import { createRegistrySampleServer } from './registry-samples.mjs';

const server = createRegistrySampleServer();
server.listen(4328, '127.0.0.1', () =>
   console.log('Registry sample services listening at http://127.0.0.1:4328')
);
process.once('SIGINT', () => server.close());
process.once('SIGTERM', () => server.close());
