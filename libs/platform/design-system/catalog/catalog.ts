import { html, nothing, render } from 'lit';
import '../src/styles/theme.css';
import '../src/button';
import '../src/field';
import '../src/card';
import '../src/alert';
import '../src/menu-item';
import '../src/icon';
import '../src/app-header';
import '../src/bottom-navigation';
import '../src/bottom-navigation-item';
import {
   catalog,
   componentIds,
   foundations,
   latin,
   persian,
   mark
} from './catalog-data';
import { createPlayground } from './playground';
import type { ComponentKey } from './types/catalog.types';
import { glyph } from './glyph';
import './catalog.css';

const root = document.getElementById('catalog') ?? document.body;
const scheme = matchMedia('(prefers-color-scheme: dark)');
function stored(key: string) {
   try {
      return localStorage.getItem(`bon3-catalog-${key}`);
   } catch {
      return null;
   }
}
function save(key: string, value: string) {
   try {
      localStorage.setItem(`bon3-catalog-${key}`, value);
   } catch {
      /* Private browsing still supports session preferences. */
   }
}
const savedLanguage = stored('language');
let language =
   savedLanguage === 'fa' || savedLanguage === 'en'
      ? savedLanguage
      : navigator.language.toLowerCase().startsWith('fa')
        ? 'fa'
        : 'en';
const savedTheme = stored('theme');
let theme =
   savedTheme === 'dark' || savedTheme === 'light'
      ? savedTheme
      : scheme.matches
        ? 'dark'
        : 'light';
let route = routeFromHash();
let drawerOpen = false;
let search = '';
let copiedSource = '';
let selectedSource = '';
let copyTimer: ReturnType<typeof setTimeout> | undefined;
function tr(en: string, fa: string) {
   return language === 'fa' ? fa : en;
}
function localized(pair: readonly [string, string]) {
   return tr(pair[0], pair[1]);
}
function title(id: string) {
   if (isComponent(id)) return localized(catalog[id].title);
   if (id === 'foundations') return tr('Foundations', 'مبانی طراحی');
   if (id === 'guides') return tr('Getting started', 'شروع کار');
   return tr('Overview', 'نمای کلی');
}
function isComponent(id: string): id is ComponentKey {
   return Object.hasOwn(catalog, id);
}
function routeFromHash() {
   const id = location.hash.slice(1);
   return isComponent(id) || id === 'foundations' || id === 'guides'
      ? id
      : 'overview';
}
function openPage() {
   route = routeFromHash();
   playground.resetPreview();
   copiedSource = '';
   selectedSource = '';
   if (copyTimer !== undefined) clearTimeout(copyTimer);
   drawerOpen = false;
   search = '';
   update();
   window.scrollTo({ top: 0 });
   document
      .querySelector<HTMLElement>('#content')
      ?.focus({ preventScroll: true });
}
window.addEventListener('hashchange', openPage);
scheme.addEventListener('change', () => {
   if (!stored('theme')) {
      theme = scheme.matches ? 'dark' : 'light';
      update();
   }
});
function toggleLanguage() {
   language = language === 'fa' ? 'en' : 'fa';
   playground.setDirection(language === 'fa');
   save('language', language);
   update();
}
function toggleTheme() {
   theme = theme === 'light' ? 'dark' : 'light';
   save('theme', theme);
   update();
}
function focusSearch() {
   drawerOpen = true;
   update();
   document.querySelector<HTMLInputElement>('#search')?.focus();
}
window.addEventListener('keydown', event => {
   if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      focusSearch();
   } else if (
      event.key === 'Tab' &&
      drawerOpen &&
      matchMedia('(max-width: 760px)').matches
   ) {
      const links = Array.from(
         document.querySelectorAll<HTMLElement>(
            '#search,#catalog-nav .nav-link'
         )
      );
      const first = links[0],
         last = links.at(-1);
      if (event.shiftKey && document.activeElement === first) {
         event.preventDefault();
         last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
         event.preventDefault();
         first?.focus();
      }
   } else if (event.key === 'Escape') {
      const restoreTrigger = drawerOpen;
      drawerOpen = false;
      search = '';
      update();
      if (restoreTrigger)
         document.querySelector<HTMLButtonElement>('#nav-toggle')?.focus();
   }
});
function navLink(id: string, name: string, icon: string) {
   return html`<a
      href="#${id}"
      aria-current=${route === id ? 'page' : nothing}
      class="nav-link"
      @click=${() => {
         if (id === route) {
            drawerOpen = false;
            search = '';
            update();
         }
      }}
   >
      ${glyph(icon, 17)}<span>${name}</span></a
   >`;
}
function sidebar() {
   const entries = ['overview', 'foundations', 'guides', ...componentIds];
   const found = entries.filter(id =>
      [id, title(id), ...(isComponent(id) ? catalog[id].title : [])].some(
         name => name.toLowerCase().includes(search.trim().toLowerCase())
      )
   );
   const sections: [string, string[]][] = search.trim()
      ? [[tr('Results', 'نتیجه‌ها'), found]]
      : [
           [
              tr('Design system', 'سیستم طراحی'),
              ['overview', 'foundations', 'guides']
           ],
           [tr('Components', 'کامپوننت‌ها'), componentIds]
        ];
   return html`<aside
      id="catalog-nav"
      class="sidebar ${drawerOpen ? 'opened' : ''}"
      aria-label=${tr('Documentation navigation', 'فهرست مستندات')}
   >
      <a class="brand" href="#overview" aria-label="Bon3"
         ><img src=${language === 'fa' ? persian : latin} alt="Bon3"
      /></a>
      <div class="sidebar-inner">
         <label class="search-box"
            >${glyph('search', 16)}
            <input
               id="search"
               type="search"
               placeholder=${tr('Find a page…', 'جست‌وجوی صفحه…')}
               aria-label=${tr('Find a documentation page', 'جست‌وجو در مستندات')}
               .value=${search}
               @input=${(event: Event) => {
                  search = (event.target as HTMLInputElement).value;
                  update();
               }}
               @keydown=${(event: KeyboardEvent) => {
                  if (event.key === 'Enter' && found.length) {
                     location.hash = found[0];
                     openPage();
                  }
               }}
            />
            <kbd dir="ltr"
               >${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd
            ></label
         >
         <nav>
            ${sections.map(
               ([label, ids]) =>
                  html`<section>
                     <h2>${label}</h2>
                     ${ids.map(id => navLink(id, title(id), isComponent(id) ? catalog[id].glyph : ({ overview: 'overview', foundations: 'foundation', guides: 'book' }[id] ?? 'book')))}
                     ${!ids.length ? html`<p class="subtle">${tr('No matching pages.', 'صفحه‌ای پیدا نشد.')}</p>` : nothing}
                  </section>`
            )}
         </nav>
      </div>
   </aside>`;
}
function toolbar() {
   return html`<header class="toolbar">
      <button
         id="nav-toggle"
         class="icon-only mobile-toggle"
         aria-label=${tr('Toggle navigation', 'نمایش فهرست')}
         aria-controls="catalog-nav"
         aria-expanded=${drawerOpen}
         @click=${() => {
            drawerOpen = !drawerOpen;
            update();
            if (drawerOpen)
               document.querySelector<HTMLInputElement>('#search')?.focus();
         }}
      >
         ${glyph(drawerOpen ? 'close' : 'menu')}
      </button>
      <a class="mobile-brand" href="#overview" aria-label="Bon3"
         ><img src=${mark} alt=""
      /></a>
      <div class="crumb">
         <span>${tr('Design system', 'سیستم طراحی')}</span
         ><span aria-hidden="true">/</span><strong>${title(route)}</strong>
      </div>
      <div class="toolbar-actions">
         <button @click=${toggleLanguage} lang=${tr('fa', 'en')}>
            ${glyph('language', 16)}${tr('فارسی', 'English')}
         </button>
         <span class="divider"></span
         ><button
            class="icon-only"
            title=${theme === 'dark' ? tr('Use light theme', 'پوستهٔ روشن') : tr('Use dark theme', 'پوستهٔ تیره')}
            aria-label=${theme === 'dark' ? tr('Use light theme', 'پوستهٔ روشن') : tr('Use dark theme', 'پوستهٔ تیره')}
            @click=${toggleTheme}
         >
            ${glyph(theme === 'dark' ? 'sun' : 'moon')}
         </button>
      </div>
   </header>`;
}
async function copy(source: string, event: Event) {
   const code = (event.currentTarget as HTMLButtonElement)
      .closest('.code-sample')
      ?.querySelector('code');
   try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(source);
      copiedSource = source;
      selectedSource = '';
   } catch {
      if (code) {
         const range = document.createRange();
         range.selectNodeContents(code);
         const selection = getSelection();
         selection?.removeAllRanges();
         selection?.addRange(range);
         selectedSource = source;
      }
   }
   update();
   if (copyTimer !== undefined) clearTimeout(copyTimer);
   copyTimer = setTimeout(() => {
      copiedSource = '';
      selectedSource = '';
      update();
   }, 1800);
}
function codePanel(source: string, label: string) {
   return html`<section class="code-sample">
      <header>
         <span>${glyph('code', 15)}${label}</span
         ><button @click=${(event: Event) => void copy(source, event)}>
            ${glyph(copiedSource === source ? 'check' : 'copy', 15)}<span
               aria-live="polite"
               >${copiedSource === source ? tr('Copied', 'کپی شد') : selectedSource === source ? tr('Text selected', 'متن انتخاب شد') : tr('Copy', 'کپی')}</span
            >
         </button>
      </header>
      <pre dir="ltr"><code>${source}</code></pre>
   </section>`;
}
function pageIntro(id: string, descr: string, group: string) {
   return html`<p class="overline"><span></span>${group}</p>
      <h1 class="page-title">${title(id)}</h1>
      <p class="intro">${descr}</p>`;
}
function foundationsPage() {
   return html`${pageIntro('foundations', tr('Semantic color tokens, typography and brand assets shared by the portal and its widgets.', 'رنگ‌های معنایی، تایپوگرافی و دارایی‌های برند مشترک میان پورتال و ویجت‌ها.'), tr('Reference', 'راهنما'))}
      <h2 class="block-title">${tr('Color tokens', 'توکن‌های رنگ')}</h2>
      <div class="swatch-grid">
         ${foundations.map(
            ([token, en, fa]) =>
               html`<div class="swatch">
                  <div style=${`background:var(${token})`}></div>
                  <strong>${tr(en, fa)}</strong><code>${token}</code>
               </div>`
         )}
      </div>
      <h2 class="block-title">${tr('Brand assets', 'دارایی‌های برند')}</h2>
      <div class="brand-grid">
         ${[
            [latin, tr('Latin wordmark', 'لوگوتایپ لاتین')],
            [persian, tr('Persian wordmark', 'لوگوتایپ فارسی')],
            [mark, tr('Symbol', 'نشان')]
         ].map(
            ([url, label]) =>
               html`<a class="brand-asset" download href=${url}
                  ><img src=${url} alt="" /><span
                     >${label} ${glyph('diagonal', 16)}</span
                  ></a
               >`
         )}
      </div>
      <h2 class="block-title">
         ${tr('Typography and direction', 'تایپوگرافی و جهت')}
      </h2>
      <div class="type-sample">
         <p lang="en" dir="ltr">Account activity</p>
         <p lang="fa" dir="rtl">گردش حساب</p>
      </div>
      <p class="body-copy">
         ${tr('Set lang and dir on the document. Use logical spacing properties so labels, icons and navigation follow the reading direction.', 'زبان و جهت را با lang و dir روی سند مشخص کنید. برای فاصله‌گذاری از ویژگی‌های منطقی CSS استفاده کنید تا متن، آیکن و ناوبری با جهت خواندن هماهنگ شوند.')}
      </p>`;
}
function guidesPage() {
   return html`${pageIntro('guides', tr('Use the same Lit elements in an application or a separately released portal widget.', 'همین عناصر Lit را در برنامه یا ویجت مستقل پورتال به کار بگیرید.'), tr('Integration', 'یکپارچه‌سازی'))}
      <h2 class="block-title">${tr('Application', 'برنامه')}</h2>
      <p class="body-copy">
         ${tr('Load the shared theme once in your host, then import each element your page renders.', 'پوستهٔ مشترک را یک‌بار در میزبان بارگذاری کنید. سپس عناصر مورد استفادهٔ صفحه را وارد کنید.')}
      </p>
      ${codePanel('import \'@bon3/design-system/button\';\n\n<bon3-button variant="primary">Continue</bon3-button>', tr('Application entry', 'ورودی برنامه'))}
      <h2 class="block-title">${tr('Independent widget', 'ویجت مستقل')}</h2>
      <p class="body-copy">
         ${tr('Ask the host runtime to register the elements before the widget renders. The host shares one component definition and theme across the page.', 'پیش از نمایش ویجت، ثبت عناصر را به runtime میزبان بسپارید. یک تعریف کامپوننت و یک پوسته در صفحه مشترک است.')}
      </p>
      ${codePanel("await window.Bon3WidgetRuntime.ensureComponents(['bon3-button']);", tr('Widget runtime v3', 'Runtime ویجت نسخهٔ ۳'))}
      <h2 class="block-title">${tr('Accessibility', 'دسترس‌پذیری')}</h2>
      <ul class="guidance">
         <li>
            ${tr('Give controls a visible name. Supply close-label in the user’s language for a dismissible alert.', 'برای کنترل‌ها نام قابل‌مشاهده بگذارید. متن close-label پیام قابل‌بستن را به زبان کاربر بنویسید.')}
         </li>
         <li>
            ${tr('Keep links for destinations and buttons for actions. Verify focus and keyboard order in both reading directions.', 'برای مقصدها از لینک و برای اقدام‌ها از دکمه استفاده کنید. فوکوس و ترتیب حرکت صفحه‌کلید را در هر دو جهت بررسی کنید.')}
         </li>
      </ul>`;
}
function update() {
   document.documentElement.lang = language;
   document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
   document.documentElement.dataset.theme = theme;
   document.documentElement.style.colorScheme = theme;
   document.title = `${title(route)} · Bon3 Design System`;
   render(
      html`<a
            href="#content"
            class="skip"
            @click=${(e: Event) => {
               e.preventDefault();
               document.querySelector<HTMLElement>('#content')?.focus();
            }}
            >${tr('Skip to content', 'رفتن به محتوا')}</a
         >
         ${sidebar()}${
            drawerOpen
               ? html`<button
                    class="scrim"
                    aria-label=${tr('Close navigation', 'بستن فهرست')}
                    @click=${() => {
                       drawerOpen = false;
                       update();
                       document
                          .querySelector<HTMLButtonElement>('#nav-toggle')
                          ?.focus();
                    }}
                 ></button>`
               : nothing
         }
         <div class="workspace">
            ${toolbar()}
            <main id="content" tabindex="-1">
               ${isComponent(route) ? playground.componentPage(route) : route === 'guides' ? guidesPage() : route === 'foundations' ? foundationsPage() : playground.overview()}
            </main>
            <footer>
               <span>${tr('Bon3 design system', 'سیستم طراحی بن‌سه')}</span
               ><a href="#foundations"
                  >${tr('Brand assets', 'دارایی‌های برند')}
                  ${glyph('diagonal', 14)}</a
               >
            </footer>
         </div>`,
      root
   );
}
const playground = createPlayground(language === 'fa', {
   tr,
   localized,
   title,
   update,
   codePanel,
   pageIntro
});
update();
