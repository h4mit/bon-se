import type { ComponentKey } from './types/catalog.types';

export const mark = new URL(
   '../../../../logos/Bon3-Symbol.svg',
   import.meta.url
).href;
export const latin = new URL(
   '../../../../logos/Bon3-Latin.svg',
   import.meta.url
).href;
export const persian = new URL(
   '../../../../logos/Bon3-Persian.svg',
   import.meta.url
).href;
export const catalog = {
   button: {
      title: ['Button', 'دکمه'],
      group: ['Actions', 'اقدامات'],
      glyph: 'cursor',
      detail: [
         'Trigger an action, confirm a choice or move a task forward.',
         'اجرای یک اقدام، تأیید انتخاب یا رفتن به گام بعد.'
      ],
      attrs: [
         ['variant', 'primary · secondary · ghost · danger'],
         ['disabled', 'boolean'],
         ['bon3-press', 'event']
      ],
      sample: '<bon3-button variant="primary">Continue</bon3-button>'
   },
   field: {
      title: ['Field', 'فیلد فرم'],
      group: ['Forms', 'فرم‌ها'],
      glyph: 'field',
      detail: [
         'Connect a visible label and helpful instructions to a native form control.',
         'عنوان قابل‌مشاهده و راهنما را به کنترل بومی فرم متصل کنید.'
      ],
      attrs: [
         ['label', 'slot'],
         ['default', 'slot · input, textarea, select'],
         ['hint', 'slot']
      ],
      sample:
         '<bon3-field>\n  <label slot="label" for="amount">Amount</label>\n  <input id="amount" inputmode="decimal" aria-describedby="amount-hint">\n  <span slot="hint" id="amount-hint">Enter the transfer amount.</span>\n</bon3-field>'
   },
   alert: {
      title: ['Alert', 'پیام وضعیت'],
      group: ['Feedback', 'بازخورد'],
      glyph: 'alert',
      detail: [
         'Explain the outcome of an action and what the user can do next.',
         'نتیجهٔ یک اقدام و قدم بعدی را به کاربر نشان دهید.'
      ],
      attrs: [
         ['variant', 'info · success · warning · error'],
         ['closable', 'boolean'],
         ['close-label', 'string'],
         ['bon3-close', 'event']
      ],
      sample:
         '<bon3-alert variant="success" closable close-label="Dismiss">Transfer complete</bon3-alert>'
   },
   card: {
      title: ['Card', 'کارت'],
      group: ['Layout', 'چیدمان'],
      glyph: 'card',
      detail: [
         'Group a balance, account details or related actions in one surface.',
         'موجودی، جزئیات حساب یا اقدام‌های مرتبط را در یک سطح کنار هم قرار دهید.'
      ],
      attrs: [
         ['heading', 'string'],
         ['default / actions', 'slots']
      ],
      sample:
         '<bon3-card heading="Available balance">\n  <strong>12,450.00</strong>\n  <small>USD</small>\n</bon3-card>'
   },
   'menu-item': {
      title: ['Menu item', 'گزینهٔ منو'],
      group: ['Navigation', 'ناوبری'],
      glyph: 'list',
      detail: [
         'Pair a destination with a label and an optional leading icon.',
         'مقصد را با عنوان و یک آیکن اختیاری نمایش دهید.'
      ],
      attrs: [
         ['label', 'string'],
         ['compact', 'boolean'],
         ['icon', 'slot']
      ],
      sample:
         '<a href="#accounts">\n  <bon3-menu-item label="Accounts">\n    <bon3-icon slot="icon" name="grid"></bon3-icon>\n  </bon3-menu-item>\n</a>'
   },
   'app-header': {
      title: ['App header', 'سربرگ برنامه'],
      group: ['Navigation', 'ناوبری'],
      glyph: 'header',
      detail: [
         'Orient users to the current page and its available actions.',
         'عنوان صفحه و اقدامات در دسترس آن را مشخص کنید.'
      ],
      attrs: [
         ['heading', 'string'],
         ['start / end', 'slots']
      ],
      sample:
         '<bon3-app-header heading="Accounts">\n  <bon3-icon slot="start" name="grid"></bon3-icon>\n</bon3-app-header>'
   },
   'bottom-navigation': {
      title: ['Bottom navigation', 'ناوبری پایین'],
      group: ['Navigation', 'ناوبری'],
      glyph: 'navigation',
      detail: [
         'Keep primary destinations within reach on a compact screen.',
         'مقصدهای اصلی را در صفحه‌های کوچک در دسترس نگه دارید.'
      ],
      attrs: [['default', 'slot · bon3-bottom-navigation-item']],
      sample:
         '<bon3-bottom-navigation>\n  <bon3-bottom-navigation-item label="Home" selected></bon3-bottom-navigation-item>\n  <bon3-bottom-navigation-item label="Activity"></bon3-bottom-navigation-item>\n</bon3-bottom-navigation>'
   },
   'bottom-navigation-item': {
      title: ['Navigation item', 'مقصد ناوبری'],
      group: ['Navigation', 'ناوبری'],
      glyph: 'destination',
      detail: [
         'Identify a destination and communicate the current selection.',
         'یک مقصد را مشخص کنید و وضعیت انتخاب آن را نشان دهید.'
      ],
      attrs: [
         ['label', 'string'],
         ['selected', 'boolean'],
         ['icon', 'slot'],
         ['bon3-select', 'event']
      ],
      sample:
         '<bon3-bottom-navigation-item label="Home" selected>\n  <bon3-icon slot="icon" name="grid"></bon3-icon>\n</bon3-bottom-navigation-item>'
   },
   icon: {
      title: ['Icon', 'آیکن'],
      group: ['Foundations', 'مبانی'],
      glyph: 'shapes',
      detail: [
         'Communicate an action or destination with a shared visual vocabulary.',
         'اقدام یا مقصد را با نشانه‌های بصری مشترک معرفی کنید.'
      ],
      attrs: [['name', 'string']],
      sample: '<bon3-icon name="grid"></bon3-icon>'
   }
} as const;

export const componentIds = Object.keys(catalog) as ComponentKey[];
export const foundations = [
   ['--b3-primary', 'Primary', 'رنگ اصلی'],
   ['--b3-surface', 'Surface', 'سطح'],
   ['--b3-text', 'Text', 'متن'],
   ['--b3-muted', 'Muted text', 'متن فرعی'],
   ['--b3-border', 'Border', 'حاشیه'],
   ['--b3-canvas', 'Canvas', 'پس‌زمینه']
] as const;
