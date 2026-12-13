import { Readable } from 'node:stream';
import { widgets } from '../demo/catalog.mjs';
import { createPreviewData } from './data.mjs';

const host = '127.0.0.1:4330';

export async function fixture(t, env = {}) {
   const data = await createPreviewData(env);
   t.after(data.close);
   return async (
      key,
      route,
      method = 'GET',
      body,
      headers = {},
      address = '127.0.0.1'
   ) => {
      const path = route.startsWith('/')
         ? route
         : '/preview-api/' + key + '/' + route;
      const req = Readable.from(
         body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
      );
      Object.assign(req, {
         method,
         url: path,
         socket: { remoteAddress: address },
         headers: {
            host,
            origin: 'http://' + host,
            'content-type': 'application/json',
            ...headers
         }
      });
      const res = {
         headers: {},
         setHeader(name, value) {
            this.headers[name] = value;
         },
         end(raw) {
            this.body = raw && JSON.parse(raw);
         }
      };
      await data.api(
         req,
         res,
         widgets.find(widget => widget.key === key),
         path
      );
      return res;
   };
}
