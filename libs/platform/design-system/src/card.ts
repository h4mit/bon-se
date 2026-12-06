import { LitElement, css, html, nothing } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3Card extends LitElement {
   static override properties = { heading: { type: String } };
   declare heading: string;
   constructor() {
      super();
      this.heading = '';
   }
   static override styles = [
      foundation,
      css`
         :host {
            display: block;
         }
         .surface {
            padding: clamp(1rem, 3vw, 1.5rem);
            background: var(--b3-surface, white);
            border: 1px solid var(--b3-border, #cbd5e1);
            border-radius: calc(var(--b3-radius, 0.625rem) * 1.5);
         }
         h2 {
            margin: 0 0 0.75rem;
            font-size: 1.125rem;
            line-height: 1.45;
            font-weight: 650;
         }
         ::slotted([slot='actions']) {
            margin-block-start: 1rem;
         }
      `
   ];
   protected override render() {
      return html`<div class="surface" part="surface">
         ${this.heading ? html`<h2>${this.heading}</h2>` : nothing} <slot></slot
         ><slot name="actions"></slot>
      </div>`;
   }
}
defineElement('bon3-card', Bon3Card);
