/** 0 reads only when the page opens and when the user returns to the tab. */
export const ACTION_BAR_BADGE_REFRESH_OPTIONS = [
   { value: 0, label: 'فقط هنگام باز شدن صفحه' },
   { value: 30, label: 'هر ۳۰ ثانیه' },
   { value: 60, label: 'هر ۱ دقیقه' },
   { value: 300, label: 'هر ۵ دقیقه' }
] as const;
