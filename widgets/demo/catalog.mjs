export const portalId = 'bon3-bank';
export const releaseVersion = '1.0.0';

export const widgets = [
   {
      key: 'auth',
      title: 'ورود و ثبت‌نام',
      element: 'b3w-bank-demo-auth',
      entry: 'auth/index.js',
      kind: 'authentication'
   },
   {
      key: 'accounts',
      title: 'حساب‌ها و موجودی',
      element: 'b3w-bon3-bank-accounts',
      framework: 'Angular'
   },
   {
      key: 'activity',
      title: 'تاریخچه تراکنش‌ها',
      element: 'b3w-bon3-bank-activity',
      entry: 'activity/index.jsx',
      framework: 'React'
   },
   {
      key: 'spending',
      title: 'تحلیل هزینه‌ها',
      element: 'b3w-bon3-bank-spending',
      entry: 'spending/index.js',
      framework: 'Vue'
   },
   {
      key: 'cards',
      title: 'مدیریت کارت',
      element: 'b3w-bon3-bank-cards',
      entry: 'cards/index.js',
      framework: 'Vue'
   },
   {
      key: 'profile',
      title: 'پروفایل',
      element: 'b3w-bon3-bank-profile',
      entry: 'profile/index.jsx',
      framework: 'React'
   }
];

export const pages = [
   {
      key: 'dashboard',
      fa: 'نمای کلی',
      en: 'Overview',
      symbol: 'home',
      iconId: 'ba300000-0000-4000-8000-000000000001',
      rows: [['accounts'], ['cards'], ['activity'], ['spending']]
   },
   {
      key: 'activity',
      fa: 'تراکنش‌ها',
      en: 'Transactions',
      symbol: 'list',
      iconId: 'ba300000-0000-4000-8000-000000000002',
      rows: [['activity']]
   },
   {
      key: 'spending',
      fa: 'هزینه‌ها',
      en: 'Spending',
      symbol: 'chart',
      iconId: 'ba300000-0000-4000-8000-000000000003',
      rows: [['spending']]
   },
   {
      key: 'cards',
      fa: 'کارت‌ها',
      en: 'Cards',
      symbol: 'card',
      iconId: 'ba300000-0000-4000-8000-000000000004',
      rows: [['cards']]
   },
   {
      key: 'profile',
      fa: 'حساب کاربری',
      en: 'Profile',
      symbol: 'user',
      iconId: 'ba300000-0000-4000-8000-000000000005',
      rows: [['profile']]
   }
];

export function iconAsset(page) {
   return `/api/assets/${page.iconId}`;
}

export function portalMenus(locale) {
   return pages.map((page, order) => ({
      key: page.key,
      category: 'pages',
      route: page.key,
      icon: iconAsset(page),
      iconType: 'static',
      label: page[locale],
      order,
      widgetId: '',
      methods: [],
      queryParams: []
   }));
}
