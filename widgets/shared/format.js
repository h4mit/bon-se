const numberFormats = {
   fa: new Intl.NumberFormat('fa-IR'),
   en: new Intl.NumberFormat('en')
};
const dates = {
   fa: new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }),
   en: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
};
const categories = {
   groceries: ['خواربار', 'Groceries'],
   transport: ['رفت‌وآمد', 'Transport'],
   dining: ['غذا و کافه', 'Dining'],
   shopping: ['خرید', 'Shopping'],
   income: ['درآمد', 'Income'],
   savings: ['پس‌انداز', 'Savings']
};

export function number(value, locale) {
   return numberFormats[locale].format(value);
}
export function date(value, locale) {
   return dates[locale].format(new Date(value));
}
export function category(key, locale) {
   return categories[key]?.[locale === 'fa' ? 0 : 1] ?? key;
}
export function words(locale, fa, en) {
   return locale === 'fa' ? fa : en;
}
export function rial(locale) {
   return words(locale, 'ریال', 'IRR');
}
export function requestBank(host, path, method = 'GET', body) {
   return host.request({
      serviceKey: 'bon3-bank-demo',
      version: '1',
      path,
      method,
      ...(body ? { body } : {})
   });
}
