import type { LocalizedMessage } from '@bon3/control-contracts';
import { STORAGE_ERROR_MESSAGES } from './storage-error-messages';

export const SUCCESS_MESSAGE: LocalizedMessage = {
   fa: 'عملیات با موفقیت انجام شد.',
   en: 'Operation completed successfully.'
};

/** Localized message per API error code. */
export const ERROR_MESSAGES: Record<string, LocalizedMessage> = {
   bad_request: {
      fa: 'درخواست درست ارسال نشد. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'Something went wrong with your request. Refresh the page and try again.'
   },
   validation_failed: {
      fa: 'بعضی از اطلاعات درست وارد نشده‌اند. بخش‌های قرمز را بررسی کنید.',
      en: 'Some information is not entered correctly. Check the fields marked in red.'
   },
   unauthorized: {
      fa: 'برای ادامه، وارد حساب کاربری خود شوید.',
      en: 'Please sign in to continue.'
   },
   forbidden: {
      fa: 'اجازهٔ انجام این کار را ندارید.',
      en: 'You are not allowed to do this.'
   },
   not_found: {
      fa: 'چیزی که دنبالش بودید پیدا نشد.',
      en: 'We could not find what you were looking for.'
   },
   conflict: {
      fa: 'این تغییر با اطلاعات فعلی جور درنمی‌آید. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'This change does not fit the current information. Refresh the page and try again.'
   },
   revision_conflict: {
      fa: 'این اطلاعات در این فاصله تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'This information changed in the meantime. Refresh the page and try again.'
   },
   administrative_actor_invalid: {
      fa: 'برای این کار باید دوباره وارد پنل مدیریت شوید.',
      en: 'Please sign in to the admin panel again to do this.'
   },
   administrative_audit_failed: {
      fa: 'این تغییر ذخیره نشد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'This change was not saved. Try again in a moment.'
   },
   internal_server_error: {
      fa: 'مشکلی پیش آمد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'Something went wrong. Try again in a moment.'
   },
   missing_refresh_token: {
      fa: 'مدتی است از حساب خود استفاده نکرده‌اید. دوباره وارد شوید.',
      en: 'You have been away for a while. Please sign in again.'
   },
   missing_token: {
      fa: 'برای ادامه، وارد حساب کاربری خود شوید.',
      en: 'Please sign in to continue.'
   },
   token_expired: {
      fa: 'مدتی است از حساب خود استفاده نکرده‌اید. دوباره وارد شوید.',
      en: 'You have been away for a while. Please sign in again.'
   },
   invalid_token: {
      fa: 'لطفاً دوباره وارد حساب کاربری خود شوید.',
      en: 'Please sign in again.'
   },
   keycloak_auth_failed: {
      fa: 'احراز هویت ناموفق بود. اطلاعات ورود یا کد تأیید را بررسی کنید.',
      en: 'Authentication failed. Check your credentials or verification code.'
   },
   keycloak_auth_conflict: {
      fa: 'این تغییر با اطلاعات حساب تداخل دارد.',
      en: 'This change conflicts with an existing account.'
   },
   control_login_failed: {
      fa: 'شماره موبایل یا رمز عبور درست نیست.',
      en: 'The phone number or password is not correct.'
   },
   control_setup_completed: {
      fa: 'پنل مدیریت قبلاً راه‌اندازی شده است. از صفحهٔ ورود وارد شوید.',
      en: 'The admin panel is already set up. Please sign in from the login page.'
   },
   control_access_denied: {
      fa: 'حساب شما اجازهٔ ورود به پنل مدیریت را ندارد.',
      en: 'Your account is not allowed to enter the admin panel.'
   },
   control_project_missing: {
      fa: 'ورود به پنل مدیریت فعلاً ممکن نیست. با پشتیبانی تماس بگیرید.',
      en: 'Signing in to the admin panel is not possible right now. Please contact support.'
   },
   invalid_control_challenge: {
      fa: 'زمان ورود تمام شد. دوباره از اول وارد شوید.',
      en: 'Your sign-in timed out. Please start again.'
   },
   keycloak_rate_limited: {
      fa: 'چند بار پشت سر هم تلاش کردید. چند دقیقه صبر کنید و دوباره امتحان کنید.',
      en: 'You tried several times in a row. Wait a few minutes and try again.'
   },
   auth_rate_limited: {
      fa: 'چند بار پشت سر هم تلاش کردید. چند دقیقه صبر کنید و دوباره امتحان کنید.',
      en: 'You tried several times in a row. Wait a few minutes and try again.'
   },
   rate_limit_unavailable: {
      fa: 'ورود فعلاً ممکن نیست. چند لحظه بعد دوباره امتحان کنید.',
      en: 'Signing in is not possible right now. Try again in a moment.'
   },
   invalid_login_challenge: {
      fa: 'زمان ورود تمام شد. دوباره از اول وارد شوید.',
      en: 'Your sign-in timed out. Please start again.'
   },
   missing_registration_challenge: {
      fa: 'زمان ثبت‌نام تمام شد. دوباره از اول شروع کنید.',
      en: 'Your sign-up timed out. Please start again.'
   },
   invalid_registration_challenge: {
      fa: 'زمان ثبت‌نام تمام شد. دوباره از اول شروع کنید.',
      en: 'Your sign-up timed out. Please start again.'
   },
   password_confirmation_mismatch: {
      fa: 'رمز عبور و تکرار آن یکی نیستند. دوباره وارد کنید.',
      en: 'The two passwords are not the same. Please type them again.'
   },
   keycloak_request_rejected: {
      fa: 'اطلاعات وارد شده پذیرفته نشد. آن را بررسی کنید و دوباره امتحان کنید.',
      en: 'The information you entered was not accepted. Check it and try again.'
   },
   invalid_portal_project: {
      fa: 'این صفحه درست باز نشده است. صفحه را تازه کنید.',
      en: 'This page did not open correctly. Please refresh it.'
   },
   missing_password_reset_challenge: {
      fa: 'زمان بازیابی رمز عبور تمام شد. دوباره از اول شروع کنید.',
      en: 'Your password reset timed out. Please start again.'
   },
   missing_username_forgot_challenge: {
      fa: 'زمان بازیابی نام کاربری تمام شد. دوباره از اول شروع کنید.',
      en: 'Your username recovery timed out. Please start again.'
   },
   invalid_username_forgot_challenge: {
      fa: 'زمان بازیابی نام کاربری تمام شد. دوباره از اول شروع کنید.',
      en: 'Your username recovery timed out. Please start again.'
   },
   invalid_password_reset_challenge: {
      fa: 'زمان بازیابی رمز عبور تمام شد. دوباره از اول شروع کنید.',
      en: 'Your password reset timed out. Please start again.'
   },
   keycloak_reset_token_missing: {
      fa: 'بازیابی رمز عبور کامل نشد. دوباره از اول شروع کنید.',
      en: 'Your password reset could not be finished. Please start again.'
   },
   upstream_token_invalid: {
      fa: 'نشست شما دیگر معتبر نیست. دوباره وارد شوید.',
      en: 'Your session is no longer valid. Please sign in again.'
   },
   upstream_token_missing: {
      fa: 'برای ادامه وارد حساب کاربری خود شوید.',
      en: 'Please sign in to continue.'
   },
   upstream_auth_rejected: {
      fa: 'هویت شما تأیید نشد. دوباره وارد شوید.',
      en: 'We could not verify your identity. Please sign in again.'
   },
   upstream_scope_forbidden: {
      fa: 'اجازهٔ انجام این کار را ندارید.',
      en: 'You do not have permission to do this.'
   },
   upstream_audience_forbidden: {
      fa: 'اجازهٔ دسترسی به این سرویس را ندارید.',
      en: 'You do not have access to this service.'
   },
   upstream_gateway_error: {
      fa: 'سرویس فعلاً در دسترس نیست. کمی بعد دوباره امتحان کنید.',
      en: 'The service is unavailable right now. Please try again shortly.'
   },
   keycloak_token_missing: {
      fa: 'ورود کامل نشد. دوباره امتحان کنید.',
      en: 'Signing in could not be finished. Please try again.'
   },
   keycloak_not_configured: {
      fa: 'ورود فعلاً ممکن نیست. با پشتیبانی تماس بگیرید.',
      en: 'Signing in is not possible right now. Please contact support.'
   },
   invalid_keycloak_token: {
      fa: 'لطفاً دوباره وارد حساب کاربری خود شوید.',
      en: 'Please sign in again.'
   },
   permission_denied: {
      fa: 'اجازهٔ انجام این کار را ندارید.',
      en: 'You are not allowed to do this.'
   },
   kyc_required: {
      fa: 'برای استفاده از این بخش، اول احراز هویت خود را کامل کنید.',
      en: 'To use this, please finish verifying your identity first.'
   },
   kyc_level_forbidden: {
      fa: 'این بخش با سطح احراز هویت فعلی شما باز نمی‌شود.',
      en: 'This is not available at your current verification level.'
   },
   page_forbidden: {
      fa: 'اجازهٔ دیدن این صفحه را ندارید.',
      en: 'You are not allowed to see this page.'
   },
   portal_service_forbidden: {
      fa: 'این بخش فعلاً در دسترس نیست.',
      en: 'This part is not available right now.'
   },
   portal_context_missing: {
      fa: 'لطفاً دوباره وارد حساب کاربری خود شوید.',
      en: 'Please sign in again.'
   },
   portal_context_mismatch: {
      fa: 'شما در حساب دیگری وارد شده‌اید. خارج شوید و دوباره وارد شوید.',
      en: 'You are signed in to a different account. Sign out and sign in again.'
   },
   csrf_invalid: {
      fa: 'صفحه مدتی باز مانده است. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'This page has been open for a while. Refresh it and try again.'
   },
   invalid_lang: {
      fa: 'این زبان پشتیبانی نمی‌شود.',
      en: 'This language is not supported.'
   },
   invalid_portal: {
      fa: 'آدرس صفحه درست نیست.',
      en: 'The page address is not correct.'
   },
   invalid_page: {
      fa: 'آدرس صفحه درست نیست.',
      en: 'The page address is not correct.'
   },
   expected_version_required: {
      fa: 'صفحه را تازه کنید و دوباره ذخیره کنید.',
      en: 'Refresh the page and save again.'
   },
   page_changed: {
      fa: 'کس دیگری هم‌زمان این صفحه را تغییر داده است. صفحه را تازه کنید و تغییرات خود را دوباره انجام دهید.',
      en: 'Someone else changed this page at the same time. Refresh it and make your changes again.'
   },
   page_version_conflict: {
      fa: 'این صفحه در این فاصله تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'This page changed in the meantime. Refresh it and try again.'
   },
   page_not_found: {
      fa: 'این صفحه پیدا نشد.',
      en: 'This page was not found.'
   },
   proxy_not_found: {
      fa: 'این بخش پیدا نشد.',
      en: 'This part was not found.'
   },
   proxy_inactive: {
      fa: 'این بخش فعلاً غیرفعال است.',
      en: 'This part is turned off right now.'
   },
   proxy_method_not_allowed: {
      fa: 'این کار در این بخش امکان‌پذیر نیست.',
      en: 'This action is not possible here.'
   },
   proxy_target_invalid: {
      fa: 'این بخش فعلاً در دسترس نیست. با پشتیبانی تماس بگیرید.',
      en: 'This part is not available right now. Please contact support.'
   },
   proxy_query_param_not_allowed: {
      fa: 'درخواست درست ارسال نشد. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'Something went wrong with your request. Refresh the page and try again.'
   },
   proxy_upstream_failed: {
      fa: 'این بخش فعلاً جواب نمی‌دهد. چند لحظه بعد دوباره امتحان کنید.',
      en: 'This part is not responding right now. Try again in a moment.'
   },
   proxy_upstream_timeout: {
      fa: 'جواب خیلی طول کشید. چند لحظه بعد دوباره امتحان کنید.',
      en: 'This is taking too long. Try again in a moment.'
   },
   proxy_response_too_large: {
      fa: 'اطلاعات این بخش بیش از حد بزرگ است و باز نمی‌شود.',
      en: 'This information is too large to open.'
   },
   portal_not_found: {
      fa: 'این پورتال پیدا نشد.',
      en: 'This portal was not found.'
   },
   portal_domain_conflict: {
      fa: 'این آدرس (دامنه) قبلاً برای پورتال دیگری ثبت شده است. آدرس دیگری بنویسید.',
      en: 'This web address is already used by another portal. Please enter a different one.'
   },
   portal_is_not_active: {
      fa: 'این پورتال فعلاً خاموش است.',
      en: 'This portal is turned off right now.'
   },
   portal_channel_denied: {
      fa: 'این پورتال روی این دستگاه باز نمی‌شود.',
      en: 'This portal does not open on this device.'
   },
   invalid_channel: {
      fa: 'این صفحه درست باز نشده است. صفحه را تازه کنید.',
      en: 'This page did not open correctly. Please refresh it.'
   },
   untrusted_channel_header: {
      fa: 'این صفحه درست باز نشده است. صفحه را تازه کنید.',
      en: 'This page did not open correctly. Please refresh it.'
   },
   channel_disabled: {
      fa: 'این پورتال روی این دستگاه فعلاً خاموش است.',
      en: 'This portal is turned off on this device right now.'
   },
   channel_origin_denied: {
      fa: 'این صفحه از این آدرس باز نمی‌شود.',
      en: 'This page cannot be opened from this address.'
   },
   section_not_found: {
      fa: 'این بخش از صفحه پیدا نشد. صفحه را تازه کنید.',
      en: 'This part of the page was not found. Please refresh it.'
   },
   slot_not_found: {
      fa: 'این جایگاه در صفحه پیدا نشد. صفحه را تازه کنید.',
      en: 'This spot on the page was not found. Please refresh it.'
   },
   empty_layout: {
      fa: 'صفحهٔ خالی را نمی‌شود منتشر کرد. اول حداقل یک ویجت اضافه کنید.',
      en: 'An empty page cannot be published. Add at least one widget first.'
   },
   empty_layout_section: {
      fa: 'یکی از بخش‌های صفحه خالی است. در آن ویجت یا دسته‌بندی بگذارید یا حذفش کنید.',
      en: 'One part of the page is empty. Add a widget or category to it, or remove it.'
   },
   invalid_icon_file: {
      fa: 'این فایل را نمی‌شود آیکون کرد. یک تصویر SVG، PNG یا WEBP انتخاب کنید.',
      en: 'This file cannot be used as an icon. Choose an SVG, PNG or WEBP image.'
   },
   invalid_logo_file: {
      fa: 'این فایل را نمی‌شود لوگو کرد. یک تصویر SVG، PNG یا WEBP انتخاب کنید.',
      en: 'This file cannot be used as a logo. Choose an SVG, PNG or WEBP image.'
   },
   invalid_auth_asset_key: {
      fa: 'این تصویر برای صفحهٔ ورود قابل استفاده نیست.',
      en: 'This image cannot be used on the sign-in page.'
   },
   invalid_auth_asset_file: {
      fa: 'این فایل برای صفحهٔ ورود قابل استفاده نیست. تصویر دیگری انتخاب کنید.',
      en: 'This file cannot be used on the sign-in page. Choose another image.'
   },
   invalid_widget_artifact: {
      fa: 'فایل ویجت سالم نیست. فایل درست را دوباره بارگذاری کنید.',
      en: 'The widget file is broken. Please upload the correct file again.'
   },
   authentication_widget_release_invalid: {
      fa: 'فایل‌های ویجت ورود کامل نیستند. همهٔ فایل‌ها را دوباره بارگذاری کنید.',
      en: 'The sign-in widget files are incomplete. Please upload all of them again.'
   },
   authentication_widget_too_large: {
      fa: 'فایل ویجت ورود خیلی بزرگ است. حداکثر ۱۰۰ کیلوبایت مجاز است.',
      en: 'The sign-in widget file is too large. The limit is 100 KB.'
   },
   portal_auth_widget_invalid: {
      fa: 'ویجت ورودی که انتخاب کردید آماده نیست. ویجت دیگری انتخاب کنید.',
      en: 'The sign-in widget you chose is not ready. Please choose another one.'
   },
   authentication_widget_unavailable: {
      fa: 'ورود فعلاً ممکن نیست. چند لحظه بعد دوباره امتحان کنید.',
      en: 'Signing in is not possible right now. Try again in a moment.'
   },
   service_contract_not_found: {
      fa: 'این سرویس پیدا نشد. صفحه را تازه کنید.',
      en: 'This service was not found. Please refresh the page.'
   },
   service_not_found: {
      fa: 'این سرویس پیدا نشد. صفحه را تازه کنید.',
      en: 'This service was not found. Please refresh the page.'
   },
   service_exists: {
      fa: 'سرویسی با همین نام قبلاً ساخته شده است. نام دیگری انتخاب کنید.',
      en: 'A service with this name already exists. Please choose another name.'
   },
   service_key_reserved: {
      fa: 'این نام قابل استفاده نیست. نام دیگری انتخاب کنید.',
      en: 'This name cannot be used. Please choose another name.'
   },
   service_url_required: {
      fa: 'آدرس سرویس را بنویسید.',
      en: 'Please enter the service address.'
   },
   service_widget_unknown: {
      fa: 'بعضی از ویجت‌هایی که انتخاب کردید هنوز بارگذاری نشده‌اند.',
      en: 'Some of the widgets you chose have not been uploaded yet.'
   },
   service_has_widgets: {
      fa: 'این سرویس را ویجت‌ها استفاده می‌کنند و فعلاً حذف نمی‌شود. اول آن را از ویجت‌ها جدا کنید.',
      en: 'Widgets use this service, so it cannot be deleted yet. Remove it from those widgets first.'
   },
   widget_used_in_services: {
      fa: 'این ویجت به یک سرویس وصل است. اول آن را از سرویس جدا کنید، بعد تغییرش دهید یا حذفش کنید.',
      en: 'This widget is connected to a service. Disconnect it first, then change or delete it.'
   },
   widget_used_in_pages: {
      fa: 'این ویجت در یک صفحه استفاده شده است. اول آن را از صفحه بردارید.',
      en: 'This widget is used on a page. Remove it from the page first.'
   },
   widget_used_for_authentication: {
      fa: 'این ویجت صفحهٔ ورود یک پورتال است و حذف نمی‌شود. اول ویجت ورود دیگری برای آن پورتال انتخاب کنید.',
      en: 'This widget is the sign-in page of a portal and cannot be deleted. Choose another sign-in widget for that portal first.'
   },
   widget_used_in_service_menu: {
      fa: 'این ویجت در منوی خدمات است. اول آن را از منو بردارید.',
      en: 'This widget is in the services menu. Remove it from the menu first.'
   },
   page_used_in_service_menu: {
      fa: 'این صفحه در منوی خدمات است. اول آن را از منو بردارید.',
      en: 'This page is in the services menu. Remove it from the menu first.'
   },
   page_used_in_action_bar: {
      fa: 'صفحهٔ دیگری از نوار بالای خود به این صفحه لینک داده است. اول آن لینک را بردارید.',
      en: 'Another page links to this page from its top bar. Remove that link first.'
   },
   resource_deletion_in_progress: {
      fa: 'این مورد در حال حذف شدن است. چند لحظه صبر کنید.',
      en: 'This item is being deleted. Please wait a moment.'
   },
   resource_deletion_changed: {
      fa: 'وضعیت این مورد تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
      en: 'This item has changed. Refresh the page and try again.'
   },
   widget_deletion_in_progress: {
      fa: 'نسخهٔ دیگری از این ویجت در حال حذف شدن است. چند لحظه صبر کنید.',
      en: 'Another version of this widget is being deleted. Please wait a moment.'
   },
   page_action_target_not_found: {
      fa: 'صفحه‌ای که دکمهٔ نوار بالا به آن می‌رود دیگر وجود ندارد. صفحهٔ دیگری انتخاب کنید.',
      en: 'The page that a top bar button opens no longer exists. Choose another page.'
   },
   page_widget_not_found: {
      fa: 'یکی از ویجت‌های این صفحه دیگر وجود ندارد. آن را از صفحه بردارید.',
      en: 'One of the widgets on this page no longer exists. Remove it from the page.'
   },
   service_menu_page_required: {
      fa: 'برای این گزینهٔ منو یک صفحه انتخاب کنید.',
      en: 'Please choose a page for this menu item.'
   },
   service_unavailable: {
      fa: 'فعلاً نمی‌توانیم این کار را انجام دهیم. چند لحظه بعد دوباره امتحان کنید.',
      en: 'We cannot do this right now. Try again in a moment.'
   },
   gateway_timeout: {
      fa: 'جواب خیلی طول کشید. چند لحظه بعد دوباره امتحان کنید.',
      en: 'This is taking too long. Try again in a moment.'
   },
   tabular_file_missing: {
      fa: 'فایلی انتخاب نشده است. یک فایل xlsx یا csv انتخاب کنید.',
      en: 'No file was chosen. Choose an xlsx or csv file.'
   },
   tabular_file_unsupported: {
      fa: 'این نوع فایل پشتیبانی نمی‌شود. فایل را با قالب xlsx یا csv ذخیره کنید.',
      en: 'This file type is not supported. Save the file as xlsx or csv.'
   },
   tabular_file_too_large: {
      fa: 'این فایل خیلی بزرگ است. ردیف‌ها یا ستون‌های اضافه را حذف کنید.',
      en: 'This file is too large. Remove extra rows or columns.'
   },
   tabular_file_invalid: {
      fa: 'این فایل خوانده نشد. آن را دوباره در Excel ذخیره کنید و دوباره امتحان کنید.',
      en: 'This file could not be read. Save it again in Excel and try again.'
   },
   tabular_file_empty: {
      fa: 'این فایل هیچ ردیفی ندارد.',
      en: 'This file has no rows.'
   },
   tabular_file_too_many_rows: {
      fa: 'تعداد ردیف‌های این فایل بیش از حد مجاز است.',
      en: 'This file has too many rows.'
   },
   tabular_file_too_many_columns: {
      fa: 'تعداد ستون‌های این فایل بیش از حد مجاز است.',
      en: 'This file has too many columns.'
   },
   tabular_file_number_precision_lost: {
      fa: 'Excel بخشی از رقم‌های یک عدد طولانی را گرد کرده است. قالب ستون شماره حساب را Text کنید، شماره‌ها را دوباره وارد کنید و فایل را دوباره بارگذاری کنید.',
      en: 'Excel has rounded the digits of a long number. Format the account number column as Text, enter the numbers again and upload the file again.'
   },
   tabular_file_rate_limited: {
      fa: 'چند فایل پشت سر هم فرستادید. یک دقیقه صبر کنید و دوباره امتحان کنید.',
      en: 'You sent several files in a row. Wait a minute and try again.'
   },
   ...STORAGE_ERROR_MESSAGES
};
