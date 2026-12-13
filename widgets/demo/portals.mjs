import { bankPages } from './bank-pages.mjs';

const standardPages = Object.fromEntries(
   bankPages.map(page => [page.key, page])
);
const { dashboard: overview, activity, profile } = standardPages;
const pockets = {
   key: 'pockets',
   fa: 'پاکت‌ها',
   en: 'Pockets',
   symbol: 'pocket',
   iconId: 'ba300000-0000-4000-8000-000000000006',
   rows: [['pockets']]
};
const privileges = {
   key: 'privileges',
   fa: 'مزایا',
   en: 'Privileges',
   symbol: 'diamond',
   iconId: 'ba300000-0000-4000-8000-000000000007',
   rows: [['privileges']]
};

const banks = [
   {
      id: 'bon3-bank',
      host: 'bank.localhost',
      names: { fa: 'بن سه بانک', en: 'Bon3 Bank' },
      slogans: {
         fa: 'سرعت، پایداری، یکپارچگی',
         en: 'Speed, Stability, Integration'
      },
      theme: 'light',
      registration: true,
      colors: {
         primary: '#26619c',
         accent: '#729df5',
         bg: '#f8fafc',
         surface: '#ffffff',
         ink: '#172942',
         muted: '#50627a',
         line: '#d5dfeb'
      },
      pages: bankPages
   },
   {
      id: 'bon3-neo',
      host: 'neo.localhost',
      names: { fa: 'نئو بن سه', en: 'Bon3 Neo' },
      slogans: {
         fa: 'بانکداری روزمره و پس‌انداز هدفمند',
         en: 'Everyday banking and savings goals'
      },
      theme: 'light',
      registration: true,
      colors: {
         primary: '#2342b9',
         accent: '#a9f2c8',
         bg: '#f2f5fa',
         surface: '#ffffff',
         ink: '#14234a',
         muted: '#475a74',
         line: '#d9e2ef'
      },
      pages: [
         {
            ...overview,
            fa: 'نئو بن سه',
            en: 'Bon3 Neo',
            rows: [['pockets'], ['pulse'], ['activity']]
         },
         pockets,
         activity,
         profile
      ]
   },
   {
      id: 'bon3-onyx',
      host: 'onyx.localhost',
      names: { fa: 'اونیکس', en: 'Onyx Private' },
      slogans: {
         fa: 'بانکداری خصوصی و باشگاه مشتریان',
         en: 'Private banking and members’ club'
      },
      theme: 'dark',
      registration: false,
      colors: {
         primary: '#e5c27d',
         accent: '#f0d69c',
         bg: '#11110f',
         surface: '#1d1c18',
         ink: '#f5efdf',
         muted: '#c4b9a1',
         line: '#494338'
      },
      pages: [
         {
            ...overview,
            fa: 'باشگاه اونیکس',
            en: 'Onyx Club',
            rows: [['membership'], ['privileges'], ['activity']]
         },
         privileges,
         activity,
         profile
      ]
   }
];

export const portals = banks.map(portal => ({
   ...portal,
   widgetKeys: [
      ...new Set(['auth', ...portal.pages.flatMap(page => page.rows.flat())])
   ]
}));
export const iconAsset = page => '/api/assets/' + page.iconId;
export function portalMenus(portal, locale) {
   return portal.pages.map((page, order) => ({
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
