import { html, nothing } from 'lit';
import { catalog, componentIds, mark } from './catalog-data';
import { glyph } from './glyph';
import type { ComponentKey, PlaygroundContext } from './types/catalog.types';

export function createPlayground(
   initialRtl: boolean,
   { tr, localized, title, update, codePanel, pageIntro }: PlaygroundContext
) {
   let variant = '';
   let previewRtl = initialRtl;
   let disabled = false;
   let acknowledged = false;
   let navSelected = 0;
   let exampleKind: 'app' | 'widget' = 'app';
   function resetPreview() {
      variant = '';
      disabled = false;
      acknowledged = false;
      navSelected = 0;
      exampleKind = 'app';
   }
   function previewText(fa: string, en: string) {
      return previewRtl ? fa : en;
   }
   function demo(key: ComponentKey, miniature = false) {
      const p = previewText;
      if (key === 'field')
         return html`<bon3-field class="sample-field"
            ><label slot="label" for="sample-amount"
               >${p('مبلغ', 'Amount')}</label
            ><input
               id="sample-amount"
               inputmode="decimal"
               placeholder=${p('۰٫۰۰', '0.00')}
               aria-describedby=${miniature ? nothing : 'sample-hint'}
            />${miniature ? nothing : html`<span slot="hint" id="sample-hint">${p('مبلغ انتقال را وارد کنید.', 'Enter the transfer amount.')}</span>`}</bon3-field
         >`;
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
               variant=${variant || 'primary'}
               ?disabled=${disabled}
               @bon3-press=${() => {
                  acknowledged = true;
                  update();
               }}
               >${p('ادامه', 'Continue')}</bon3-button
            >
            ${miniature ? html`<bon3-button variant="secondary">${p('انصراف', 'Cancel')}</bon3-button>` : nothing}
         </div>`;
      if (key === 'alert')
         return acknowledged && !miniature
            ? html`<button
                 class="text-button"
                 @click=${() => {
                    acknowledged = false;
                    update();
                 }}
              >
                 ${glyph('reset', 15)}${tr('Show alert', 'نمایش دوبارهٔ پیام')}
              </button>`
            : html`<bon3-alert
                 variant=${miniature ? 'success' : variant || 'success'}
                 ?closable=${!miniature}
                 close-label=${p('بستن پیام', 'Dismiss alert')}
                 @bon3-close=${() => {
                    acknowledged = true;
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
                  acknowledged = true;
                  update();
               }
            }}
            ><bon3-menu-item
               label=${p('حساب‌ها', 'Accounts')}
               ?compact=${disabled}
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
            ><bon3-icon name=${variant || 'grid'}></bon3-icon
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
                     ?selected=${navSelected === index}
                     @bon3-select=${() => {
                        navSelected = index;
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
   function componentCard(id: ComponentKey) {
      const entry = catalog[id];
      return html`<article class="component-card">
         <div
            class="card-specimen specimen-${id}"
            aria-hidden="true"
            inert
            dir=${previewRtl ? 'rtl' : 'ltr'}
         >
            ${demo(id, true)}
         </div>
         <div class="card-caption">
            <div>
               <p class="category">${localized(entry.group)}</p>
               <h3><a href="#${id}">${title(id)}</a></h3>
            </div>
            <span class="card-arrow" aria-hidden="true"
               >${glyph('diagonal', 17)}</span
            >
         </div>
      </article>`;
   }
   function overview() {
      return html`<section class="hero">
            <div class="hero-copy">
               <p class="overline">
                  <span></span>${tr('Web components', 'وب‌کامپوننت‌ها')}
               </p>
               <h1>${tr('Bon3 design system', 'سیستم طراحی بن‌سه')}</h1>
               <p>
                  ${tr('Components, tokens and patterns for building Bon3 banking experiences.', 'کامپوننت‌ها، توکن‌ها و الگوهای ساخت تجربه‌های بانکی بن‌سه.')}
               </p>
               <a href="#guides" class="hero-link"
                  >${tr('Get started', 'شروع کار')}${glyph('arrow', 17)}</a
               >
            </div>
            <figure class="blueprint">
               <div class="measure-frame"><i></i><i></i><i></i><i></i></div>
               <div class="blueprint-mark" aria-hidden="true">
                  <img class="mark-shadow" src=${mark} alt="" /><img
                     class="mark-face"
                     src=${mark}
                     alt=""
                  />
               </div>
               <figcaption>
                  <span>Bon3 / ${tr('Symbol', 'نشان')}</span
                  ><span>272 × 182</span>
               </figcaption>
            </figure>
         </section>
         <div class="section-heading">
            <div>
               <h2>${tr('Components', 'کامپوننت‌ها')}</h2>
            </div>
            <span class="count"
               >${new Intl.NumberFormat(tr('en', 'fa')).format(componentIds.length)}
               ${tr('components', 'کامپوننت')}</span
            >
         </div>
         <div class="card-grid">${componentIds.map(componentCard)}</div>`;
   }
   function exampleSource(id: ComponentKey) {
      const extra: string[] = [];
      if (
         [
            'menu-item',
            'app-header',
            'bottom-navigation-item',
            'bottom-navigation'
         ].includes(id)
      )
         extra.push('icon');
      if (id === 'bottom-navigation') extra.push('bottom-navigation-item');
      const names = [id, ...extra];
      const loader =
         exampleKind === 'app'
            ? names
                 .map(name => `import '@bon3/design-system/${name}';`)
                 .join('\n')
            : `await window.Bon3WidgetRuntime.ensureComponents([\n${names
                 .map(name => `  'bon3-${name}'`)
                 .join(',\n')}\n]);`;
      return `${loader}\n\n${catalog[id].sample}`;
   }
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
                                .value=${variant || options[0]}
                                @change=${(event: Event) => {
                                   variant = (event.target as HTMLSelectElement)
                                      .value;
                                   acknowledged = false;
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
                                .checked=${disabled}
                                @change=${(event: Event) => {
                                   disabled = (event.target as HTMLInputElement)
                                      .checked;
                                   update();
                                }}
                             />${id === 'button' ? tr('Disabled', 'غیرفعال') : tr('Compact', 'فشرده')}</label
                          >`
                        : nothing
                  }
               </div>
               <button
                  @click=${() => {
                     previewRtl = !previewRtl;
                     update();
                  }}
                  aria-label=${tr('Switch preview direction', 'تغییر جهت پیش‌نمایش')}
               >
                  ${glyph('language', 15)}<bdi
                     >${previewRtl ? 'RTL' : 'LTR'}</bdi
                  >
               </button>
            </div>
            <div
               class="live-stage"
               dir=${previewRtl ? 'rtl' : 'ltr'}
               lang=${previewRtl ? 'fa' : 'en'}
            >
               ${demo(id)}
            </div>
            <p class="event-feedback" role="status">
               ${acknowledged && id !== 'alert' ? tr('Action received.', 'اقدام دریافت شد.') : nothing}
            </p>
         </section>
         <div class="section-heading small">
            <h2>${tr('Usage', 'نحوهٔ استفاده')}</h2>
            <div class="switch">
               ${(['app', 'widget'] as const).map(
                  kind =>
                     html`<button
                        aria-pressed=${exampleKind === kind}
                        @click=${() => {
                           exampleKind = kind;
                           update();
                        }}
                     >
                        ${kind === 'app' ? tr('Application', 'برنامه') : tr('Widget', 'ویجت')}
                     </button>`
               )}
            </div>
         </div>
         ${codePanel(exampleSource(id), tr('Registration and markup', 'ثبت و نشانه‌گذاری'))}
         <h2 class="block-title">${tr('API reference', 'مرجع API')}</h2>
         <div class="api-table">
            <table>
               <thead>
                  <tr>
                     <th>${tr('Name', 'نام')}</th>
                     <th>${tr('Values or type', 'مقدار یا نوع')}</th>
                  </tr>
               </thead>
               <tbody>
                  ${entry.attrs.map(
                     ([name, values]) =>
                        html`<tr>
                           <td><code>${name}</code></td>
                           <td><bdi>${values}</bdi></td>
                        </tr>`
                  )}
               </tbody>
            </table>
         </div>`;
   }

   return {
      componentPage,
      overview,
      resetPreview,
      setDirection(rtl: boolean) {
         previewRtl = rtl;
      }
   };
}
