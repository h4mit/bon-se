import { html, nothing } from 'lit';
import { catalog } from './catalog-data';
import { catalogOverview } from './catalog-overview';
import { renderPreview } from './component-preview';
import { componentReference } from './component-reference';
import { glyph } from './glyph';
import type {
   ComponentKey,
   PlaygroundContext,
   PreviewState
} from './types/catalog.types';

function initialState(rtl: boolean): PreviewState {
   return {
      rtl,
      variant: '',
      disabled: false,
      acknowledged: false,
      navSelected: 0,
      invalidField: false,
      exampleKind: 'app'
   };
}

export function createPlayground(
   initialRtl: boolean,
   context: PlaygroundContext
) {
   const { tr, localized, update, pageIntro } = context;
   const state = initialState(initialRtl);
   function componentPage(id: ComponentKey) {
      const entry = catalog[id];
      const options =
         id === 'button'
            ? ['primary', 'secondary', 'ghost', 'danger']
            : id === 'alert'
              ? ['success', 'info', 'warning', 'error']
              : id === 'icon'
                ? ['grid', 'home', 'card', 'transfer', 'user']
                : [];
      return html`${pageIntro(id, localized(entry.detail), localized(entry.group))}
         <h2 class="block-title">${tr('Live preview', 'پیش‌نمایش زنده')}</h2>
         <section class="playground">
            <div class="preview-tools">
               <div>
                  ${
                     options.length
                        ? html`<label
                             >${id === 'icon' ? tr('Name', 'نام') : tr('Variant', 'گونه')}<select
                                .value=${state.variant || options[0]}
                                @change=${(event: Event) => {
                                   state.variant = (
                                      event.target as HTMLSelectElement
                                   ).value;
                                   state.acknowledged = false;
                                   update();
                                }}
                             >
                                ${options.map(name => html`<option value=${name}>${name}</option>`)}
                             </select></label
                          >`
                        : nothing
                  }
                  ${
                     id === 'button' || id === 'menu-item'
                        ? html`<label
                             ><input
                                type="checkbox"
                                .checked=${state.disabled}
                                @change=${(event: Event) => {
                                   state.disabled = (
                                      event.target as HTMLInputElement
                                   ).checked;
                                   update();
                                }}
                             />${id === 'button' ? tr('Disabled', 'غیرفعال') : tr('Compact', 'فشرده')}</label
                          >`
                        : nothing
                  }
               </div>
               <button
                  @click=${() => {
                     state.rtl = !state.rtl;
                     update();
                  }}
                  aria-label=${tr('Switch preview direction', 'تغییر جهت پیش‌نمایش')}
               >
                  ${glyph('language', 15)}<bdi
                     >${state.rtl ? 'RTL' : 'LTR'}</bdi
                  >
               </button>
            </div>
            <div
               class="live-stage"
               dir=${state.rtl ? 'rtl' : 'ltr'}
               lang=${state.rtl ? 'fa' : 'en'}
            >
               ${renderPreview(id, state, context)}
            </div>
            <p class="event-feedback" role="status">
               ${state.acknowledged && id !== 'alert' ? tr('Action received.', 'اقدام دریافت شد.') : nothing}
            </p>
         </section>
         ${componentReference(id, state, context)}`;
   }

   return {
      componentPage,
      overview: () => catalogOverview(state, context),
      resetPreview() {
         Object.assign(state, initialState(state.rtl));
      },
      setDirection(rtl: boolean) {
         state.rtl = rtl;
      }
   };
}
