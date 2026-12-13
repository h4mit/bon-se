const stage = document.querySelector('#stage');
const mount = document.querySelector('#mount');
const status = document.querySelector('#status');
const { key, element, framework, portal, runtime, solo } = stage.dataset;
const locale = document.documentElement.lang === 'en' ? 'en' : 'fa';
const text = (fa, en) => (locale === 'fa' ? fa : en);

async function request({ serviceKey, version, path, method = 'GET', body }) {
   if (
      serviceKey !== 'bon3-bank-demo' ||
      version !== '1' ||
      !/^\/[\w-]+(?:\/[\w-]+)?$/.test(path) ||
      !['GET', 'PATCH', 'POST'].includes(method)
   )
      throw new Error('Unsupported widget request');
   const response = await fetch('/preview-api/' + key + path, {
      method,
      credentials: 'omit',
      ...(body === undefined
         ? {}
         : {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
           })
   });
   if (!response.ok)
      throw new Error('Widget request failed: ' + response.status);
   return response.status === 204 ? undefined : response.json();
}

function showRestart(message) {
   const restart = document.createElement('button');
   restart.type = 'button';
   restart.textContent = text('بارگذاری دوباره', 'Reload preview');
   restart.addEventListener('click', () => location.reload());
   status.hidden = false;
   status.textContent = message;
   mount.replaceChildren(restart);
}

function wireAuth(widget) {
   const applyRoute = () => {
      widget.widgetConfig = {
         initialRoute: location.hash === '#register' ? '/register' : '/login',
         presentation: { registrationEnabled: true }
      };
   };
   widget.addEventListener('widget-route-change', event => {
      const route = event.detail?.route;
      if (route !== '/register' && route !== '/login') return;
      history.pushState(null, '', '#' + route.slice(1));
      applyRoute();
      widget.shadowRoot?.querySelector('[aria-current]')?.focus();
   });
   window.addEventListener('popstate', applyRoute);
   applyRoute();
}

async function defineElement() {
   if (framework === 'Angular') await import(runtime);
   await import('/bank-widgets/' + key + '.js');
   if (!customElements.get(element)) {
      const releases = Object.entries(window.Bon3Widgets?.ready ?? {});
      const release = releases.find(([id]) =>
         id.startsWith('bon3-bank-' + key + '-')
      );
      if (release) await release[1];
   }
   if (!customElements.get(element)) throw new Error('Widget did not register');
}

async function mountWidget() {
   mount.setAttribute('aria-busy', 'true');
   await defineElement();
   const widget = document.createElement(element);
   widget.widgetHost = { version: '1', request };
   widget.widgetContext = {
      portalName: portal,
      locale,
      dir: document.documentElement.dir
   };
   if (key === 'auth') wireAuth(widget);
   if (key === 'profile') {
      widget.addEventListener('widget-event', event => {
         if (
            event.detail?.type !== 'navigate' ||
            event.detail.route !== 'login'
         )
            return;
         if (solo === 'true') {
            showRestart(
               text(
                  'از نمایهٔ نمونه خارج شدید.',
                  'You signed out of the sample profile.'
               )
            );
         } else {
            location.assign('/widgets/auth');
         }
      });
   }
   mount.replaceChildren(widget);
   status.hidden = true;
}

mountWidget()
   .catch(() => {
      showRestart(
         text('بارگذاری این ویجت انجام نشد.', 'This widget could not load.')
      );
   })
   .finally(() => mount.removeAttribute('aria-busy'));
