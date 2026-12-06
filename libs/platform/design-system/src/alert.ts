import { LitElement, css, html, nothing } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3Alert extends LitElement {
   static override properties = {
      variant: { type: String, reflect: true },
      closable: { type: Boolean, reflect: true },
      closeLabel: { type: String, attribute: 'close-label' }
   };
   declare variant: 'info' | 'success' | 'warning' | 'error';
   declare closable: boolean;
   declare closeLabel: string;
   constructor() {
      super();
      this.variant = 'info';
      this.closable = false;
      this.closeLabel = 'Close';
   }

   static override styles = [
      foundation,
      css`
         :host {
            display: block;
            --tone: var(--b3-info, #1c5792);
         }
         :host([variant='success']) {
            --tone: var(--b3-success, #166845);
         }
         :host([variant='warning']) {
            --tone: var(--b3-warning, #795209);
         }
         :host([variant='error']) {
            --tone: var(--b3-danger, #a41d3e);
         }
         .notice {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.625rem 0.875rem;
            background: color-mix(
               in srgb,
               var(--tone) 8%,
               var(--b3-surface, white)
            );
            border: 1px solid
               color-mix(in srgb, var(--tone) 28%, var(--b3-border, #ddd));
            border-inline-start: 0.25rem solid var(--tone);
            border-radius: var(--b3-radius, 0.625rem);
            line-height: 1.5;
         }
         .mark {
            color: var(--tone);
            font-weight: 700;
            font-size: 1rem;
         }
         .message {
            flex: 1;
         }
         button {
            display: grid;
            place-items: center;
            min-width: 2.75rem;
            height: 2.75rem;
            border: none;
            border-radius: 0.4rem;
            background: transparent;
            font-size: 1.25rem;
         }
         button:hover {
            background: color-mix(in srgb, var(--tone) 12%, transparent);
         }
      `
   ];

   private close(): void {
      this.dispatchEvent(
         new CustomEvent('bon3-close', { bubbles: true, composed: true })
      );
   }
   protected override render() {
      const mark = { info: 'ⓘ', success: '✓', warning: '!', error: '!' };
      return html`<div
         part="notice"
         class="notice"
         role=${this.variant === 'error' ? 'alert' : 'status'}
      >
         <span class="mark" aria-hidden="true">${mark[this.variant]}</span>
         <span class="message"><slot></slot></span>
         ${this.closable ? html`<button type="button" part="close" aria-label=${this.closeLabel} @click=${this.close}>×</button>` : nothing}
      </div>`;
   }
}
defineElement('bon3-alert', Bon3Alert);
