import { css } from 'lit';

export const foundation = css`
   :host {
      box-sizing: border-box;
      font-family: var(--b3-font, inherit);
      color: var(--b3-text, inherit);
   }
   *,
   *::before,
   *::after {
      box-sizing: inherit;
   }
   [hidden],
   :host([hidden]) {
      display: none;
   }
   button {
      font: inherit;
      color: inherit;
      cursor: pointer;
   }
   button:focus-visible {
      outline: 3px solid var(--b3-focus, #26619c);
      outline-offset: 3px;
   }
   button:disabled {
      cursor: default;
   }
   @media (forced-colors: active) {
      button:focus-visible {
         outline-color: Highlight;
      }
   }
`;

export function defineElement(
   name: string,
   constructor: CustomElementConstructor
): void {
   if (!customElements.get(name)) customElements.define(name, constructor);
}
