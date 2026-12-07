import { html } from 'lit';
import { catalog } from './catalog-data';
import type {
   ComponentKey,
   PlaygroundContext,
   PreviewState
} from './types/catalog.types';

function exampleSource(id: ComponentKey, kind: 'app' | 'widget') {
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
      kind === 'app'
         ? names.map(name => `import '@bon3/design-system/${name}';`).join('\n')
         : `await window.Bon3WidgetRuntime.ensureComponents([\n${names
              .map(name => `  'bon3-${name}'`)
              .join(',\n')}\n]);`;
   return `${loader}\n\n${catalog[id].sample}`;
}

export function componentReference(
   id: ComponentKey,
   state: PreviewState,
   { tr, update, codePanel }: PlaygroundContext
) {
   const entry = catalog[id];
   return html`<div class="section-heading small">
         <h2>${tr('Usage', 'نحوهٔ استفاده')}</h2>
         <div class="switch">
            ${(['app', 'widget'] as const).map(
               kind =>
                  html`<button
                     aria-pressed=${state.exampleKind === kind}
                     @click=${() => {
                        state.exampleKind = kind;
                        update();
                     }}
                  >
                     ${kind === 'app' ? tr('Application', 'برنامه') : tr('Widget', 'ویجت')}
                  </button>`
            )}
         </div>
      </div>
      ${codePanel(exampleSource(id, state.exampleKind), tr('Registration and markup', 'ثبت و نشانه‌گذاری'))}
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
