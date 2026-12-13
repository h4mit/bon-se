export const examples = [
   {
      label: 'control.docs.example_request',
      hint: 'control.docs.request_hint',
      filename: 'accounts.js',
      code: `async function loadAccounts(widgetHost) {
  const { accounts } = await widgetHost.request({
    serviceKey: 'bon3-bank-demo',
    version: '1',
    path: '/accounts',
    method: 'GET'
  });
  return accounts;
}`
   },
   {
      label: 'control.docs.example_element',
      hint: 'control.docs.element_hint',
      filename: 'widget.js',
      code: `const tag = 'b3w-summary';
const id = 'summary-1.0.0';

class Summary extends HTMLElement {
  connectedCallback() {
    this.textContent = 'Bon3';
  }
}
if (!customElements.get(tag)) {
  customElements.define(tag, Summary);
}

const registry = (window.Bon3Widgets ??= {});
(registry.widgets ??= {})[id] = tag;
(registry.ready ??= {})[id] = Promise.resolve();`
   }
];
