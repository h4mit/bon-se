import { LitElement, css, html } from 'lit';
import { defineElement, foundation } from './shared.js';

export class Bon3AppHeader extends LitElement {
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
            background: var(--b3-surface, white);
            color: var(--b3-text, #10243b);
         }
         header {
            min-block-size: 3.75rem;
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
            align-items: center;
            gap: 0.625rem;
            padding-inline: 1rem;
         }
         .start {
            justify-self: start;
            min-inline-size: 0;
         }
         .end {
            justify-self: end;
            min-inline-size: 0;
         }
         h1 {
            margin: 0;
            font-size: 1.125rem;
            line-height: 1.4;
            text-align: center;
            font-weight: 650;
            text-overflow: ellipsis;
            white-space: nowrap;
            overflow: hidden;
            max-inline-size: min(48vw, 30rem);
         }
      `
   ];
   protected override render() {
      return html`<header part="header">
         <div class="start"><slot name="start"></slot></div>
         <div>${this.heading ? html`<h1>${this.heading}</h1>` : ''}</div>
         <div class="end"><slot name="end"></slot></div>
      </header>`;
   }
}
defineElement('bon3-app-header', Bon3AppHeader);
