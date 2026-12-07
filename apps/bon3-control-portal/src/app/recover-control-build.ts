const recoveryKey = 'bon3_control_build_recovery';

export function isChunkLoadFailure(error: unknown, base: string): boolean {
   if (!(error instanceof TypeError)) return false;
   if (error.message === 'Importing a module script failed.') return true;
   const match =
      /^(?:Failed to fetch dynamically imported module|error loading dynamically imported module): (https?:\/\/\S+)$/i.exec(
         error.message
      );
   if (!match) return false;
   try {
      const asset = new URL(match[1]);
      return (
         asset.origin === new URL(base).origin &&
         /^[a-z][a-z0-9-]*-[A-Za-z0-9_-]{8}\.m?js$/.test(
            asset.pathname.split('/').pop() ?? ''
         ) &&
         new URL('.', asset).href === new URL('.', base).href
      );
   } catch {
      return false;
   }
}

function mainEntry(doc: Document, base: URL): string | undefined {
   for (const script of doc.querySelectorAll('script[type="module"][src]')) {
      const url = new URL(script.getAttribute('src') ?? '', base);
      const name = url.pathname.split('/').pop() ?? '';
      if (
         new URL('.', url).href === base.href &&
         /^main(?:-[\w-]+)?\.js$/.test(name)
      )
         return name;
   }
   return undefined;
}

export async function recoverControlBuild(
   doc: Document,
   route: string,
   signal: AbortSignal
): Promise<boolean> {
   try {
      const view = doc.defaultView;
      if (!view || signal.aborted) return false;
      const base = new URL('.', doc.baseURI);
      const destination = new URL(route, base);
      if (
         destination.origin !== view.location.origin ||
         base.origin !== destination.origin ||
         !destination.pathname.startsWith(base.pathname) ||
         /^\/(?:api|assets)(?:\/|$)/.test(
            destination.pathname.slice(base.pathname.length - 1)
         )
      )
         return false;
      const current = mainEntry(doc, base);
      if (!current) return false;
      const response = await view.fetch(new URL('index.html', base), {
         cache: 'no-store',
         mode: 'same-origin',
         redirect: 'error',
         signal
      });
      if (
         !response.ok ||
         !response.headers.get('content-type')?.startsWith('text/html')
      )
         return false;
      const fresh = new DOMParser().parseFromString(
         await response.text(),
         'text/html'
      );
      const next = fresh.querySelector('mcp-root') && mainEntry(fresh, base);
      if (!next || next === current || next === 'main.js' || signal.aborted)
         return false;
      const recent = view.sessionStorage.getItem(recoveryKey)?.split(':');
      if (
         recent &&
         (recent[0] === next || Date.now() - Number(recent[1]) < 60000)
      )
         return false;
      view.sessionStorage.setItem(recoveryKey, `${next}:${Date.now()}`);
      view.location.replace(destination.href);
      return true;
   } catch {
      return false;
   }
}
