import { createServer } from 'node:http';
import { widgets } from '../demo/catalog.mjs';
import { createPreviewData } from './data.mjs';
import { previewFile } from './files.mjs';
import { page } from './view.mjs';

export async function startPreview(
   key,
   portOverride = process.env.WIDGET_PREVIEW_PORT
) {
   const selected = widgets.find(widget => widget.key === key);
   if (key !== undefined && !selected)
      throw new Error('Unknown widget: ' + key);
   const port = Number(
      portOverride ?? (selected ? 4340 + widgets.indexOf(selected) : 4330)
   );
   if (!Number.isInteger(port) || port < 0 || port > 65535)
      throw new Error('Invalid preview port');
   const available = selected ? [selected] : widgets;
   const hostname = (selected?.key ?? 'widgets') + '.localhost';
   const data = await createPreviewData();
   const server = createServer(async (req, res) => {
      const send = (status, type, content) => {
         res.writeHead(status, {
            'content-type': type,
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
            'referrer-policy': 'no-referrer'
         });
         res.end(req.method === 'HEAD' ? undefined : content);
      };
      try {
         const host = hostname + ':' + server.address().port;
         if (req.headers.host !== host)
            return send(421, 'text/plain', 'Unexpected host');
         const path = new URL(req.url, 'http://' + host).pathname;
         if (
            path.startsWith('/preview-api/') ||
            path.startsWith('/demo-api/')
         ) {
            const apiKey = path.startsWith('/demo-api/')
               ? 'auth'
               : path.split('/')[2];
            const widget = available.find(item => item.key === apiKey);
            if (widget) return await data.api(req, res, widget, path);
         } else if (['GET', 'HEAD'].includes(req.method)) {
            const widget = available.find(
               item => path === '/widgets/' + item.key
            );
            if (path === '/' || path === '/widgets' || widget)
               return send(
                  200,
                  'text/html; charset=utf-8',
                  page(available, widget ?? selected, !!selected)
               );
            const file = await previewFile(path, available);
            if (file) return send(200, ...file);
         } else {
            return send(405, 'text/plain', 'Method not allowed');
         }
         return send(404, 'text/plain', 'Not found');
      } catch (error) {
         if (error.code === 'ENOENT')
            return send(404, 'text/plain', 'Not found');
         console.error(error.message);
         return send(503, 'text/plain', 'Preview unavailable');
      }
   });
   server.once('close', data.close);
   await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
   }).catch(error => {
      data.close();
      throw error;
   });
   return {
      server,
      url: 'http://' + hostname + ':' + server.address().port + '/'
   };
}

if (import.meta.main) {
   if (process.argv.length > 3) throw new Error('Pass at most one widget key');
   const { url } = await startPreview(process.argv[2]);
   console.log(url);
}
