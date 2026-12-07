import commonCss from './widget.css';

export function defineWidget(id, css, mount) {
   const tag = `b3w-${id}`;
   if (!customElements.get(tag)) {
      customElements.define(
         tag,
         class extends HTMLElement {
            #host = null;
            #locale = 'fa';
            #cleanup;
            #body;

            constructor() {
               super();
               const shadow = this.attachShadow({ mode: 'open' });
               const style = document.createElement('style');
               style.textContent = commonCss + css;
               this.#body = document.createElement('div');
               shadow.append(style, this.#body);
            }

            set widgetHost(value) {
               if (value !== this.#host) {
                  this.#host = value;
                  this.#render();
               }
            }

            get widgetHost() {
               return this.#host;
            }

            set widgetContext(value) {
               const locale = value?.locale?.startsWith('en') ? 'en' : 'fa';
               if (locale !== this.#locale) {
                  this.#locale = locale;
                  this.#render();
               }
            }

            connectedCallback() {
               this.#render();
            }

            disconnectedCallback() {
               this.#cleanup?.();
               this.#cleanup = undefined;
            }

            #render() {
               if (this.isConnected) {
                  this.disconnectedCallback();
                  this.#body.dir = this.#locale === 'fa' ? 'rtl' : 'ltr';
                  this.#body.lang = this.#locale;
                  if (this.#host)
                     this.#cleanup = mount(
                        this.#body,
                        this.#host,
                        this.#locale
                     );
               }
            }
         }
      );
   }
   const releaseId = `${id}-${__BON3_BANK_RELEASE__}`;
   const registry = (window.Bon3Widgets ??= {});
   (registry.widgets ??= {})[releaseId] = tag;
   (registry.ready ??= {})[releaseId] = Promise.resolve();
}
