import { html } from 'lit';
import { catalog, componentIds, mark } from './catalog-data';
import { glyph } from './glyph';
import { renderPreview } from './component-preview';
import type {
   ComponentKey,
   PlaygroundContext,
   PreviewState
} from './types/catalog.types';

export function catalogOverview(
   state: PreviewState,
   context: PlaygroundContext
) {
   const { tr, localized, title } = context;
   function componentCard(id: ComponentKey) {
      const entry = catalog[id];
      return html`<article class="component-card">
         <div
            class="card-specimen specimen-${id}"
            aria-hidden="true"
            inert
            dir=${state.rtl ? 'rtl' : 'ltr'}
         >
            ${renderPreview(id, state, context, true)}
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
               <span>Bon3 / ${tr('Symbol', 'نشان')}</span><span>272 × 182</span>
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
