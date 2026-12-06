import { LitElement, css, html, nothing } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3BottomNavigationItem extends LitElement {
   static override properties = {
      label: { type: String },
      selected: { type: Boolean, reflect: true }
   };
   declare label: string;
   declare selected: boolean;
   constructor() {
      super();
      this.label = '';
      this.selected = false;
   }
   static override styles = [
      foundation,
      css`
         :host {
            display: inline-flex;
         }
         button {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 0.25rem;
            inline-size: 100%;
            min-block-size: 3.25rem;
            padding: 0.375rem 0.25rem;
            color: var(--b3-muted, #485e73);
            background: transparent;
            border: none;
            border-radius: 0.625rem;
         }
         button:focus-visible {
            outline-offset: -2px;
         }
         .icon {
            display: grid;
            place-items: center;
            border-radius: 2rem;
            padding: 0.1875rem 0.875rem;
         }
         :host([selected]) button {
            color: var(--b3-primary, #26619c);
            font-weight: 700;
         }
         :host([selected]) .icon,
         button:hover .icon {
            background: color-mix(
               in srgb,
               var(--b3-primary, #26619c) 12%,
               transparent
            );
         }
         .label {
            max-inline-size: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: 0.75rem;
            line-height: 1.35;
         }
      `
   ];
   private select(): void {
      this.dispatchEvent(
         new CustomEvent('bon3-select', { bubbles: true, composed: true })
      );
   }
   protected override render() {
      return html`<button
         type="button"
         part="button"
         aria-current=${this.selected ? 'page' : nothing}
         @click=${this.select}
      >
         <span class="icon" aria-hidden="true"><slot name="icon"></slot></span
         ><span class="label">${this.label}</span>
      </button>`;
   }
}
defineElement('bon3-bottom-navigation-item', Bon3BottomNavigationItem);
