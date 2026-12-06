/**
 * Where each portal palette token is used, shown next to the token in the palette
 * editor. The same table is in the widget kit skill (`metabase-widget-developer`)
 * so widget developers pick the same token for the same job.
 */
const TOKEN_DESCRIPTIONS: Record<string, string> = {
   '--color-primary':
      'رنگ اصلی برند (همان primary-500): دکمهٔ اصلی، لینک، تب و آیتم فعال، حلقهٔ focus و نوار پیشرفت در پورتال، ویجت‌ها و همهٔ کامپوننت‌های Teyf.',
   '--color-secondary':
      'رنگ مکمل برند (همان secondary-500): تأکید دوم، مثل radio انتخاب‌شده و پس‌زمینهٔ آیکون منو.',
   '--color-accent':
      'رنگ تأکید برای برجسته‌سازی در پنل مدیریت. کامپوننت‌های Teyf از آن استفاده نمی‌کنند.',
   '--color-bg':
      'زمینهٔ کل صفحهٔ پورتال پشت کارت‌ها و ویجت‌ها (gradient پوسته و صفحهٔ ورود). ویجت‌ها زمینهٔ خودشان را نمی‌گذارند و همین دیده می‌شود.',
   '--color-surface':
      'زمینهٔ کارت، پنل، فیلد فرم، dropdown، drawer و dialog؛ هر چیزی که روی زمینهٔ صفحه قرار می‌گیرد.',
   '--surface-secondary':
      'سطح ثانویه: hover ردیف لیست و دکمه، ردیف انتخاب‌شده و زمینهٔ فیلد غیرفعال.',
   '--text-primary':
      'متن اصلی: عنوان، متن بدنه و مقدار فیلدها در ویجت‌ها و کامپوننت‌های Teyf.',
   '--text-secondary':
      'متن ثانویه: label فیلد، توضیح، زیرنویس و تاریخ. کم‌رنگ‌ترین رنگی که برای متن خواندنی مجاز است.',
   '--text-muted':
      'placeholder و متن غیرفعال. باید روی surface کنتراست ۴٫۵ داشته باشد (روشن ‎#64748B‎)؛ برای label و توضیح از text-secondary استفاده شود.',
   '--border':
      'کادر فیلدها، کارت‌ها و جداکننده‌ها در ویجت‌ها و کامپوننت‌های Teyf.',
   '--border-light':
      'کادر و جداکنندهٔ کم‌رنگ: خط بین ردیف‌های لیست، دور avatar و skeleton.',
   '--color-border':
      'کادر صفحات پنل و پوستهٔ پورتال. کامپوننت‌های Teyf و ویجت‌ها کادر را از --border می‌خوانند؛ هر دو را هم‌رنگ نگه دارید.',
   '--color-text':
      'متن اصلی صفحات پنل و پوستهٔ پورتال (قدیمی). ویجت‌ها و Teyf از --text-primary استفاده می‌کنند.',
   '--color-muted':
      'متن کم‌رنگ صفحات پنل و پوستهٔ پورتال (قدیمی). ویجت‌ها و Teyf از --text-secondary استفاده می‌کنند.',
   '--brand-primary': 'رنگ برند در منوی پنل مدیریت و دسته‌بندی خدمات.',
   '--brand-gradient':
      'gradient برند: پس‌زمینهٔ لوگو در پوسته و بنر بالای صفحه.',
   '--color-error':
      'خطا (همان error-500): متن و کادر فیلد نامعتبر، پیام خطا، alert و badge خطا و دکمهٔ حذف.',
   '--color-warning':
      'هشدار (همان warning-500): alert و badge هشدار و نوار پیشرفت در حالت هشدار.',
   '--color-info': 'اطلاع‌رسانی (همان info-500): alert و badge اطلاعاتی.',
   '--color-success':
      'موفقیت (همان success-500): alert و badge موفق، آیکون و نتیجهٔ تراکنش موفق در پورتال، ویجت‌ها و Teyf.',
   '--text-on-primary':
      'متن و آیکون روی زمینهٔ رنگی (دکمهٔ اصلی، badge و radio پررنگ، tooltip). در حالت روشن و تاریک یکی است؛ روشن بماند.',
   '--color-scrim':
      'تیرهٔ ثابت: پرده و پس‌زمینهٔ دوربین، سایه‌ها و متن روی زمینه‌های روشن وضعیت (هشدار، اطلاع). در حالت روشن و تاریک یکی است؛ تیره بماند.',
   '--teyf-field-height-small': 'ارتفاع فیلدهای فرم Teyf در اندازهٔ small.',
   '--teyf-field-height-medium':
      'ارتفاع فیلدهای فرم Teyf در اندازهٔ medium (پیش‌فرض).',
   '--teyf-field-height-large': 'ارتفاع فیلدهای فرم Teyf در اندازهٔ large.'
};

const PALETTE_ROLES: Record<string, string> = {
   primary: 'طیف رنگ برند',
   secondary: 'طیف رنگ مکمل (منو، پلاک خودرو، radio)',
   neutral:
      'طیف خاکستری؛ پایهٔ متن، کادر و زمینه (تغییر آن text-* و border را عوض نمی‌کند؛ آن‌ها جدا تنظیم می‌شوند). در حالت تاریک برعکس می‌شود: ۵۰ تیره و ۹۰۰ روشن است، پس برای سفید یا مشکی ثابت از text-on-primary و color-scrim استفاده شود',
   error: 'طیف خطا',
   warning: 'طیف هشدار',
   info: 'طیف اطلاع‌رسانی',
   success: 'طیف موفقیت'
};

// Teyf darkens the 50-200 tints only inside its own components and utility classes.
const DARK_TINT =
   'در حالت تاریک فقط داخل کامپوننت‌های Teyf خودکار تیره می‌شود؛ ویجت مستقیم از آن زمینه نسازد.';

const STEP_USES: Record<string, string> = {
   '50': `روشن‌ترین tint: زمینهٔ کارت یا ردیف انتخاب‌شده و alert. ${DARK_TINT}`,
   '100': `tint خیلی روشن: زمینهٔ دکمه و badge نوع soft و گزینهٔ انتخاب‌شده. ${
      DARK_TINT
   }`,
   '200': `tint روشن: کادر حالت انتخاب و زمینهٔ نوار پیشرفت. ${DARK_TINT}`,
   '300': 'کادر و آیکون کم‌تأکید.',
   '400': 'آیکون و نشانگر فعال روی زمینهٔ تیره (نوار پایین، تقویم).',
   '500': 'رنگ اصلی همین طیف: دکمه، لینک، آیکون و نشانگر.',
   '600': 'hover دکمه و لینک؛ متن همین رنگ روی زمینهٔ روشن.',
   '700': 'حالت فشرده (active) دکمه؛ متن پررنگ همین رنگ.',
   '800': 'متن و عنوان با کنتراست بالا (مثل رسید).',
   '900': 'تیره‌ترین: متن روی tint روشن همین طیف.'
};

/** A Persian note on where `token` is used, or a hint for a custom token. */
export function describeThemeToken(token: string): string {
   const known = TOKEN_DESCRIPTIONS[token];
   if (known) return known;

   const step = /^--color-([a-z]+)-(\d+)$/.exec(token);
   const role = step && PALETTE_ROLES[step[1]];
   const use = step && STEP_USES[step[2]];
   if (role && use) return `${role}؛ ${use}`;

   return 'توکن سفارشی: فقط جایی اثر دارد که ویجت یا صفحه‌ای مستقیم از آن استفاده کند.';
}
