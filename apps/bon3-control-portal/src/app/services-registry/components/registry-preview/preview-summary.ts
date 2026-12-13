const names = new Set(['travel', 'reserve', 'lounge', 'concierge', 'dining']);
const amounts = {
   accounts: 'balance',
   transactions: 'amount',
   pockets: 'saved',
   privileges: 'cost'
} as const;

export function previewSummary(
   data: Record<string, unknown> | undefined,
   locale: string,
   translate: (key: string) => string
) {
   if (!data) return null;
   const format = new Intl.NumberFormat(locale);
   const money = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'IRR',
      maximumFractionDigits: 0
   });
   for (const [field, amountKey] of Object.entries(amounts)) {
      const items = data[field];
      if (!Array.isArray(items)) continue;
      const rows = items
         .slice(0, 3)
         .flatMap((item: Record<string, unknown>) => {
            if (!item || typeof item !== 'object') return [];
            const name = item['title'] ?? item['kind'];
            const amount = item[amountKey];
            if (typeof name !== 'string' || typeof amount !== 'number')
               return [];
            return [
               {
                  label: names.has(name)
                     ? translate(`control.services.preview.${name}`)
                     : name,
                  value:
                     field === 'privileges'
                        ? `${format.format(amount)} ${translate(
                             'control.services.preview.points'
                          )}`
                        : money.format(amount)
               }
            ];
         });
      return { count: format.format(items.length), rows };
   }
   return null;
}
