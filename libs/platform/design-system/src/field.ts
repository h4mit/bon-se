import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3Field extends LitElement {
   static override styles = [
      foundation,
      css`
         :host {
            display: grid;
            min-inline-size: 0;
            align-content: start;
            gap: 0.375rem;
            text-align: start;
         }
         slot {
            display: contents;
         }
         ::slotted([slot='label']) {
            color: var(--b3-text, #10243b);
            font-size: 0.9375rem;
            font-weight: 600;
            line-height: 1.5;
         }
         ::slotted(input),
         ::slotted(select),
         ::slotted(textarea) {
            box-sizing: border-box;
            inline-size: 100%;
            min-inline-size: 0;
            min-block-size: max(2.75rem, var(--field-height-small, 2.75rem));
            margin: 0;
            padding-block: 0.625rem;
            padding-inline: 0.875rem;
            border: 1px solid var(--b3-field-border, #788899);
            border-radius: var(--b3-radius, 0.625rem);
            background: var(--b3-surface, white);
            color: var(--b3-text, #10243b);
            font: inherit;
            line-height: 1.5;
         }
         ::slotted([aria-invalid='true']) {
            border-color: var(--b3-danger, #a41d3e);
         }
         ::slotted(:focus-visible) {
            outline: 3px solid var(--b3-focus, #26619c);
            outline-offset: 2px;
         }
         ::slotted([slot='hint']),
         ::slotted([slot='help']),
         ::slotted([slot='error']) {
            margin: 0;
            color: var(--b3-muted, #485e73);
            font-size: 0.875rem;
            line-height: 1.5;
            overflow-wrap: anywhere;
         }
         ::slotted([slot='error']) {
            color: var(--b3-danger, #a41d3e);
         }
         ::slotted([slot='hint']:empty),
         ::slotted([slot='help']:empty),
         ::slotted([slot='error']:empty) {
            display: none;
         }
         @media (forced-colors: active) {
            ::slotted(:focus-visible) {
               outline-color: Highlight;
            }
         }
      `
   ];
   protected override render() {
      return html`<slot name="label"></slot><slot></slot
         ><slot name="hint"></slot><slot name="help"></slot
         ><slot name="error"></slot>`;
   }
}
defineElement('bon3-field', Bon3Field);
