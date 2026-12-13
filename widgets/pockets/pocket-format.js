const names = {
   travel: ['سفر بعدی', 'Next trip'],
   reserve: ['ذخیرهٔ روز مبادا', 'Rainy-day fund']
};

export function parseAmount(raw) {
   const digits = raw
      .trim()
      .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0))
      .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660))
      .replace(/[٬,]/g, '');
   return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

export function pocketName(item, t) {
   return names[item.title] ? t(...names[item.title]) : item.title;
}
