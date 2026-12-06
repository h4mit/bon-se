import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

/** Place inside a labelled nav landmark. The application owns the selected route. */
export class Bon3BottomNavigation extends LitElement {
   static override styles = [
      foundation,
      css`
         :host {
            display: block;
            background: var(--b3-surface, white);
            border-block-start: 1px solid var(--b3-border, #cbd5e1);
         }
         .items {
            display: flex;
            align-items: stretch;
            justify-content: space-around;
            padding: 0.25rem 0.375rem;
         }
         ::slotted(bon3-bottom-navigation-item) {
            flex: 1 1 0;
            min-inline-size: 0;
         }
      `
   ];
   protected override render() {
      return html`<div part="items" class="items"><slot></slot></div>`;
   }
}
defineElement('bon3-bottom-navigation', Bon3BottomNavigation);
