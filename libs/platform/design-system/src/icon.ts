import { LitElement, css, html, svg } from 'lit';
import { defineElement } from './shared.js';

const icons = {
   grid: svg`<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
   home: svg`<path d="m3 10 9-7 9 7v10H15v-6H9v6H3z"/>`,
   card: svg`<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 15h4"/>`,
   transfer: svg`<path d="M3 7h16m-4-4 4 4-4 4M21 17H5m4 4-4-4 4-4"/>`,
   user: svg`<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>`
};

export class Bon3Icon extends LitElement {
   static override properties = { name: { type: String } };
   declare name: keyof typeof icons;
   constructor() {
      super();
      this.name = 'grid';
   }
   static override styles = css`
      :host {
         display: inline-flex;
         inline-size: 1.25em;
         block-size: 1.25em;
         flex: none;
      }
      svg {
         width: 100%;
         height: 100%;
      }
   `;
   protected override render() {
      return html`<svg
         viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.7"
         stroke-linecap="round"
         stroke-linejoin="round"
         aria-hidden="true"
         focusable="false"
      >
         ${icons[this.name] ?? icons.grid}
      </svg>`;
   }
}
defineElement('bon3-icon', Bon3Icon);
