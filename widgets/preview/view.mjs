import { portals } from '../demo/portals.mjs';
import {
   RUNTIME_ID,
   RUNTIME_VERSION
} from '../../tools/widget-runtime/runtime-version.mts';

const runtime = '/widget-runtime/' + RUNTIME_ID + '-' + RUNTIME_VERSION + '.js';
const catalogTitle = 'کتابخانهٔ ویجت‌ها';
const framework = widget => widget.framework || 'Web Component';
const tenants = key =>
   portals.filter(portal => portal.widgetKeys.includes(key));

function technology(widget) {
   const name = framework(widget);
   return `<bdi class="tech" lang="en" data-tech="${name}">${name}</bdi>`;
}

function header(widget, solo) {
   const home = solo && widget ? '/widgets/' + widget.key : '/widgets';
   const back =
      widget && !solo
         ? '<a class="back" href="/widgets">همهٔ ویجت‌ها <span aria-hidden="true">←</span></a>'
         : '';
   return `<header class="topbar"><nav class="wrap bar" aria-label="ناوبری اصلی">
      <a class="brand" href="${home}" aria-label="بن سه، محیط توسعهٔ ویجت‌ها">
         <img src="/assets/logo.svg" width="38" height="32" alt="">
         <img src="/logos/Bon3-Persian.svg" width="68" height="28" alt="">
      </a><span class="product">توسعهٔ ویجت‌ها</span>${back}</nav></header>`;
}

function library(list) {
   const rows = list
      .map(widget => {
         const names = tenants(widget.key)
            .map(portal => portal.names.fa)
            .join('، ');
         return `<tr><th scope="row"><a class="open" href="/widgets/${widget.key}">
         <span>${widget.title}</span><code>${widget.key}</code></a>
         <small class="mobile-portals">${names}</small></th>
         <td>${technology(widget)}</td><td class="tenants">${names}</td>
         <td class="launch"><a href="/widgets/${widget.key}" aria-label="اجرای ${widget.title}">
            اجرا <span aria-hidden="true">←</span></a></td></tr>`;
      })
      .join('');
   return `<main class="wrap" id="main"><div class="intro"><h1>${catalogTitle}</h1>
      <p>ویجت را انتخاب کنید تا اجرای مستقل، فناوری و کد منبع آن را ببینید.</p></div>
      <div class="surface"><table aria-label="ویجت‌های بانکی"><thead><tr>
      <th scope="col">ویجت</th><th scope="col">فناوری</th><th class="tenants" scope="col">پورتال‌ها</th>
      <th class="launch" scope="col">پیش‌نمایش</th></tr></thead><tbody>${rows}</tbody></table></div></main>`;
}

function tenantStyle(colors) {
   return Object.entries({ ...colors, paper: colors.surface })
      .map(([key, value]) => '--bank-' + key + ':' + value)
      .join(';');
}

function detail(widget, solo) {
   const portal = tenants(widget.key)[0];
   const name = portal.names.fa;
   const source = widget.entry || 'accounts/accounts.ts';
   const command = 'npm --prefix widgets run dev -- ' + widget.key;
   return `<main class="wrap" id="main"><div class="intro"><h1>${widget.title}</h1>
      <p>پیش‌نمایش مستقل با داده‌های نمونهٔ ${name}</p></div>
      <div class="detail"><div class="surface demo"><div class="section-title">
      <h2>اجرای ویجت</h2>${technology(widget)}</div>
      <section id="stage" aria-label="${widget.title}" data-key="${widget.key}" data-element="${widget.element}"
         data-portal="${portal.id}" data-bank-demo="${portal.id}" data-name="${name}" data-theme="${portal.theme}"
         data-framework="${framework(widget)}" data-runtime="${runtime}" data-solo="${solo}"
         style="${tenantStyle(portal.colors)}"><div id="mount"></div>
         <p id="status" role="status">در حال بارگذاری ویجت…</p></section></div>
      <aside class="surface dev"><h2>توسعهٔ مستقل</h2>
      <dl><dt>فایل منبع</dt><dd><a class="source" href="/source/${widget.key}"><code>widgets/${source}</code></a></dd>
      <dt>نام المان</dt><dd><code>${widget.element}</code></dd>
      <dt>اجرا از ریشهٔ پروژه</dt><dd><pre dir="ltr"><code>${command}</code></pre></dd></dl></aside>
      </div></main>`;
}

export function page(list, widget, solo = false) {
   const title = widget?.title || catalogTitle;
   return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>${title} | بن سه</title><link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
      <link rel="stylesheet" href="/preview.css"></head><body>
      <a class="skip" href="#main">رفتن به محتوا</a>${header(widget, solo)}
      ${widget ? detail(widget, solo) : library(list)}
      ${widget ? '<script type="module" src="/client.js"></script>' : ''}</body></html>`;
}
