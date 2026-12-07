import panelCss from './auth.css';
import formCss from './fields.css';
import { copy } from './copy.js';
import { authView } from './view.js';
import { authenticate, readCredentials } from './submit.js';

class BankDemoAuth extends HTMLElement {
   #locale = 'fa';
   #mode = 'login';
   #register = true;
   #route;
   #pending;
   #dom = this.attachShadow({ mode: 'open' });

   constructor() {
      super();
      this.#dom.addEventListener('click', event => this.#click(event));
      this.#dom.addEventListener('submit', event => this.#submit(event));
      this.#dom.addEventListener('input', event => {
         event.target.setCustomValidity('');
         this.#dom.querySelector('.feedback').textContent = '';
      });
   }

   set widgetContext(context) {
      const locale = context?.locale === 'en' ? 'en' : 'fa';
      if (this.#locale !== locale) {
         this.#locale = locale;
         this.#draw();
      }
   }

   set widgetConfig(config) {
      const route = config?.initialRoute;
      const register = config?.presentation?.registrationEnabled !== false;
      const mode =
         register && /^\/?register\/?$/.test(route) ? 'register' : 'login';
      if (this.#route !== route || this.#register !== register) {
         this.#route = route;
         const changed = mode !== this.#mode || this.#register !== register;
         this.#register = register;
         this.#mode = mode;
         if (changed) this.#draw();
      }
   }

   connectedCallback() {
      this.#draw();
   }

   disconnectedCallback() {
      this.#pending?.abort();
      this.#pending = undefined;
      this.#dom.replaceChildren();
   }

   #draw() {
      if (!this.isConnected) return;
      this.#pending?.abort();
      this.#pending = undefined;
      this.setAttribute('role', 'group');
      this.setAttribute('aria-label', copy[this.#locale].bank);
      this.#dom.innerHTML = authView(this.#locale, this.#mode, this.#register);
      const style = document.createElement('style');
      style.textContent = panelCss + formCss;
      this.#dom.prepend(style);
   }

   #emit(name, detail) {
      this.dispatchEvent(
         new CustomEvent(name, { detail, bubbles: true, composed: true })
      );
   }

   #click(event) {
      const button = event.target.closest('button');
      if (!button || this.#pending) return;
      const mode = button.dataset.mode;
      if (mode && mode !== this.#mode) {
         if (!this.widgetHost) {
            this.#mode = mode;
            this.#draw();
            this.#dom.querySelector('[aria-current]').focus();
         }
         this.#emit('widget-route-change', { route: '/' + mode });
      }
      const key = button.dataset.field;
      if (key) {
         const input = this.#dom.getElementById(key);
         const show = input.type === 'password';
         input.type = show ? 'text' : 'password';
         button.classList.toggle('revealed', show);
         const text = copy[this.#locale];
         button.setAttribute(
            'aria-label',
            (show ? text.hide : text.show) + ' · ' + text[key]
         );
      }
   }

   async #submit(event) {
      event.preventDefault();
      if (this.#pending) return;
      const form = event.target;
      const text = copy[this.#locale];
      const registering = this.#mode === 'register';
      const payload = readCredentials(form, registering, text);
      if (!payload) return;
      const request = new AbortController();
      this.#pending = request;
      const button = form.querySelector('.submit');
      const feedback = form.querySelector('.feedback');
      feedback.textContent = '';
      button.disabled = true;
      button.textContent = text.wait;
      try {
         await authenticate(this.#mode, payload, request.signal);
         if (this.#pending === request) {
            form.reset();
            this.#dom.querySelector('.status').textContent = text.signedIn;
            this.#emit('widget-event', {
               type: 'navigate',
               route: 'dashboard'
            });
            this.#emit('bank-authenticated');
         }
      } catch (error) {
         if (!request.signal.aborted) {
            feedback.textContent = Object.hasOwn(text, error.message)
               ? text[error.message]
               : text.failed;
         }
      } finally {
         if (this.#pending === request) {
            this.#pending = undefined;
            button.disabled = false;
            button.textContent = registering ? text.create : text.submit;
         }
      }
   }
}

if (!customElements.get('b3w-bank-demo-auth')) {
   customElements.define('b3w-bank-demo-auth', BankDemoAuth);
}
