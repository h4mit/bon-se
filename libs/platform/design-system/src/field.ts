import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

/** Label, input and hint stay in the same DOM tree, including inside Angular forms. */
export class Bon3Field extends LitElement {
   static override styles = [
      foundation,
      css`
         :host {
            display: grid;
            gap: 0.375rem;
         }
         ::slotted([slot='label']) {
            color: var(--b3-text, inherit);
            font-weight: 600;
            font-size: 0.875rem;
         }
         ::slotted(input),
         ::slotted(select),
         ::slotted(textarea) {
            box-sizing: border-box;
            min-inline-size: 0;
            inline-size: 100%;
            min-block-size: var(--field-height-small, 2.75rem);
            padding: 0.625rem 0.875rem;
            border: 1px solid var(--b3-border, #cbd5e1);
            border-radius: var(--b3-radius, 0.625rem);
            background: var(--b3-surface, white);
            color: var(--b3-text, #10243b);
            font: inherit;
         }
         ::slotted(:focus-visible) {
            outline: 2px solid var(--b3-focus, #26619c);
            outline-offset: 2px;
         }
         ::slotted([aria-invalid='true']) {
            border-color: var(--b3-danger, #a41d3e);
         }
         ::slotted([slot='hint']),
         ::slotted([slot='help']) {
            color: var(--b3-muted, #485e73);
            font-size: 0.8125rem;
            line-height: 1.5;
         }
      `
   ];
   protected override render() {
      return html`<slot name="label"></slot><slot></slot
         ><slot name="hint"></slot><slot name="help"></slot>`;
   }
}
defineElement('bon3-field', Bon3Field);
