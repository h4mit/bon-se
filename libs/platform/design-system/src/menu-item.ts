import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

/** Presentational content for a native link or button supplied by the host. */
export class Bon3MenuItem extends LitElement {
   static override properties = {
      label: { type: String },
      compact: { type: Boolean, reflect: true }
   };
   declare label: string;
   declare compact: boolean;
   constructor() {
      super();
      this.label = '';
      this.compact = false;
   }
   static override styles = [
      foundation,
      css`
         :host {
            display: block;
            height: 100%;
         }
         .item {
            min-block-size: 4.5rem;
            height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            padding: 0.625rem;
            border-radius: var(--b3-radius, 0.625rem);
            color: var(--b3-text, inherit);
         }
         .icon {
            display: grid;
            place-items: center;
            color: var(--b3-primary, #26619c);
         }
         ::slotted([slot='icon']) {
            max-inline-size: 2.5rem;
            max-block-size: 2.5rem;
         }
         :host([compact]) .item {
            flex-direction: row;
            justify-content: start;
            padding-inline: 0.875rem;
            min-block-size: 3rem;
         }
         .label {
            font-size: 0.875rem;
            font-weight: 550;
            line-height: 1.45;
            overflow-wrap: anywhere;
         }
      `
   ];
   protected override render() {
      return html`<div part="item" class="item">
         <span class="icon"><slot name="icon"></slot></span
         ><span class="label">${this.label}<slot></slot></span>
      </div>`;
   }
}
defineElement('bon3-menu-item', Bon3MenuItem);
