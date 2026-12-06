import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3Button extends LitElement {
   static override properties = {
      variant: { type: String, reflect: true },
      disabled: { type: Boolean, reflect: true }
   };
   declare variant: 'primary' | 'secondary' | 'ghost' | 'danger';
   declare disabled: boolean;
   constructor() {
      super();
      this.variant = 'primary';
      this.disabled = false;
   }

   static override styles = [
      foundation,
      css`
         :host {
            display: inline-block;
         }
         button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            min-block-size: 2.75rem;
            padding: 0.55rem 1.125rem;
            border: 1px solid transparent;
            border-radius: var(--b3-radius, 0.625rem);
            background: var(--b3-primary, #26619c);
            color: var(--b3-on-primary, white);
            font-weight: 650;
            line-height: 1.35;
         }
         :host([variant='secondary']) button,
         :host([variant='ghost']) button {
            color: var(--b3-primary, #26619c);
            background: transparent;
         }
         :host([variant='secondary']) button {
            border-color: var(--b3-border, #cbd5e1);
         }
         :host([variant='danger']) button {
            background: #a41d3e;
            color: white;
         }
         button:hover:enabled {
            box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / 8%);
         }
         button:active:enabled {
            box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / 14%);
         }
         button:disabled {
            opacity: 0.48;
         }
      `
   ];

   private press(): void {
      if (!this.disabled)
         this.dispatchEvent(
            new CustomEvent('bon3-press', { bubbles: true, composed: true })
         );
   }
   protected override render() {
      return html`<button
         part="button"
         type="button"
         @click=${this.press}
         ?disabled=${this.disabled}
      >
         <slot></slot>
      </button>`;
   }
}
defineElement('bon3-button', Bon3Button);
