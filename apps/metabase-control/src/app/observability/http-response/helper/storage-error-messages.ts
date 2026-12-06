import type { LocalizedMessage } from '@metabase-workspace/control/contracts';

export const STORAGE_ERROR_MESSAGES: Record<string, LocalizedMessage> = {
   storage_file_empty: {
      fa: 'این فایل خالی است. فایل دیگری انتخاب کنید.',
      en: 'This file is empty. Please choose another file.'
   },
   invalid_storage_asset_id: {
      fa: 'این فایل پیدا نشد.',
      en: 'This file was not found.'
   },
   storage_object_not_found: {
      fa: 'این فایل پیدا نشد.',
      en: 'This file was not found.'
   },
   storage_object_too_large: {
      fa: 'این فایل خیلی بزرگ است. فایل کوچک‌تری انتخاب کنید.',
      en: 'This file is too large. Please choose a smaller file.'
   },
   object_storage_unavailable: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. چند لحظه بعد دوباره امتحان کنید.',
      en: 'We cannot save or open files right now. Try again in a moment.'
   },
   metadoc_timeout: {
      fa: 'بارگذاری فایل خیلی طول کشید. دوباره امتحان کنید.',
      en: 'The file is taking too long. Please try again.'
   },
   metadoc_dns_failed: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. چند لحظه بعد دوباره امتحان کنید.',
      en: 'We cannot save or open files right now. Try again in a moment.'
   },
   metadoc_connection_failed: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. چند لحظه بعد دوباره امتحان کنید.',
      en: 'We cannot save or open files right now. Try again in a moment.'
   },
   metadoc_tls_failed: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. چند لحظه بعد دوباره امتحان کنید.',
      en: 'We cannot save or open files right now. Try again in a moment.'
   },
   metadoc_upstream_error: {
      fa: 'فایل ذخیره نشد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'The file was not saved. Try again in a moment.'
   },
   metadoc_request_rejected: {
      fa: 'این فایل پذیرفته نشد. فایل دیگری انتخاب کنید.',
      en: 'This file was not accepted. Please choose another file.'
   },
   metadoc_authentication_failed: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. با پشتیبانی تماس بگیرید.',
      en: 'We cannot save or open files right now. Please contact support.'
   },
   metadoc_rate_limited: {
      fa: 'چند فایل پشت سر هم فرستادید. کمی صبر کنید و دوباره امتحان کنید.',
      en: 'You sent several files in a row. Wait a little and try again.'
   },
   metadoc_invalid_response: {
      fa: 'فایل ذخیره نشد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'The file was not saved. Try again in a moment.'
   },
   metadoc_api_key_missing: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. با پشتیبانی تماس بگیرید.',
      en: 'We cannot save or open files right now. Please contact support.'
   },
   metadoc_configuration_invalid: {
      fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. با پشتیبانی تماس بگیرید.',
      en: 'We cannot save or open files right now. Please contact support.'
   },
   storage_metadata_persistence_failed: {
      fa: 'فایل ذخیره نشد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'The file was not saved. Try again in a moment.'
   }
};
