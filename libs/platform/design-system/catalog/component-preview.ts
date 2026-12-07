import { html, nothing } from 'lit';
import { fieldPreview } from './field-preview';
import { glyph } from './glyph';
import type {
   ComponentKey,
   PlaygroundContext,
   PreviewState
} from './types/catalog.types';

export function renderPreview(
   key: ComponentKey,
   state: PreviewState,
   { update, tr }: PlaygroundContext,
   miniature = false
) {
   const p = (fa: string, en: string) => (state.rtl ? fa : en);
   if (key === 'field')
      return fieldPreview(p, miniature, state.invalidField, invalid => {
         state.invalidField = invalid;
         update();
      });
   if (key === 'card')
      return html`<bon3-card
         class="sample-balance"
         heading=${p('موجودی قابل برداشت', 'Available balance')}
         ><strong><bdi>${p('۱۲٬۴۵۰٫۰۰', '12,450.00')}</bdi></strong>
         <small>${p('دلار', 'USD')}</small></bon3-card
      >`;
   if (key === 'button')
      return html`<div class="button-demo">
         <bon3-button
            variant=${state.variant || 'primary'}
            ?disabled=${state.disabled}
            @bon3-press=${() => {
               state.acknowledged = true;
               update();
            }}
            >${p('ادامه', 'Continue')}</bon3-button
         >
         ${miniature ? html`<bon3-button variant="secondary">${p('انصراف', 'Cancel')}</bon3-button>` : nothing}
      </div>`;
   if (key === 'alert')
      return state.acknowledged && !miniature
         ? html`<button
              class="text-button"
              @click=${() => {
                 state.acknowledged = false;
                 update();
              }}
           >
              ${glyph('reset', 15)}${tr('Show alert', 'نمایش دوبارهٔ پیام')}
           </button>`
         : html`<bon3-alert
              variant=${miniature ? 'success' : state.variant || 'success'}
              ?closable=${!miniature}
              close-label=${p('بستن پیام', 'Dismiss alert')}
              @bon3-close=${() => {
                 state.acknowledged = true;
                 update();
              }}
              >${p('انتقال وجه انجام شد.', 'Transfer complete.')}</bon3-alert
           >`;
   if (key === 'menu-item')
      return html`<a
         class="sample-menu"
         href="#menu-item"
         @click=${(e: Event) => {
            if (!miniature) {
               e.preventDefault();
               state.acknowledged = true;
               update();
            }
         }}
         ><bon3-menu-item
            label=${p('حساب‌ها', 'Accounts')}
            ?compact=${state.disabled}
            ><bon3-icon name="grid" slot="icon"></bon3-icon></bon3-menu-item
      ></a>`;
   if (key === 'app-header')
      return html`<div class="sample-header">
         <bon3-app-header heading=${p('حساب‌ها', 'Accounts')}
            ><bon3-icon slot="start" name="grid"></bon3-icon
         ></bon3-app-header>
      </div>`;
   if (key === 'icon')
      return html`<span class="sample-icon"
         ><bon3-icon name=${state.variant || 'grid'}></bon3-icon
      ></span>`;
   const destinations = [
      p('خانه', 'Home'),
      p('فعالیت', 'Activity'),
      p('پروفایل', 'Profile')
   ];
   return html`<nav
      aria-label=${p('ناوبری نمونه', 'Example navigation')}
      class="sample-navigation"
   >
      <bon3-bottom-navigation>
         ${(key === 'bottom-navigation-item'
            ? destinations.slice(0, 2)
            : destinations
         ).map(
            (name, index) =>
               html`<bon3-bottom-navigation-item
                  label=${name}
                  ?selected=${state.navSelected === index}
                  @bon3-select=${() => {
                     state.navSelected = index;
                     update();
                  }}
                  ><bon3-icon
                     name=${['home', 'transfer', 'user'][index]}
                     slot="icon"
                  ></bon3-icon
               ></bon3-bottom-navigation-item>`
         )}
      </bon3-bottom-navigation>
   </nav>`;
}
