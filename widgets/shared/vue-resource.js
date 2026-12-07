import { h, onScopeDispose, ref } from 'vue';
import { requestBank, words } from './format';

export function useBankList(host, path, key, locale) {
   const items = ref([]);
   const loading = ref(true);
   const failed = ref(false);
   let revision = 0;
   async function load() {
      const current = ++revision;
      loading.value = true;
      failed.value = false;
      try {
         const response = await requestBank(host, path);
         if (current === revision) items.value = response[key];
      } catch {
         if (current === revision) failed.value = true;
      } finally {
         if (current === revision) loading.value = false;
      }
   }
   onScopeDispose(() => {
      revision++;
   });
   void load();
   function render(content, emptyText) {
      if (loading.value)
         return h(
            'p',
            { class: 'notice', role: 'status' },
            words(locale, 'در حال دریافت اطلاعات…', 'Loading…')
         );
      if (failed.value)
         return [
            h(
               'p',
               { class: 'notice', role: 'alert' },
               words(
                  locale,
                  'دریافت اطلاعات ناموفق بود.',
                  'Could not load your information.'
               )
            ),
            h(
               'button',
               { class: 'retry', onClick: load },
               words(locale, 'تلاش دوباره', 'Try again')
            )
         ];
      return items.value.length
         ? content(items.value)
         : h('p', { class: 'notice' }, emptyText);
   }
   return { items, render };
}
