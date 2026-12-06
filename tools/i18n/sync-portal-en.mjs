#!/usr/bin/env node

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import prettier from 'prettier';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceFile = resolve(root, 'apps/portal-shell/src/locale/messages.xlf');
const targetFile = resolve(
   root,
   'apps/portal-shell/src/locale/messages.en.xlf'
);
const runtimeTargetFile = resolve(
   root,
   'libs/platform/core/src/lib/i18n/constants/messages-en.generated.ts'
);
// The runtime messages also serve the Control Portal, whose texts (`control.*`
// in libs/platform/core) are extracted only into its own source XLIFF.
const controlSourceFile = resolve(
   root,
   'apps/bon3-control-portal/src/locale/messages.xlf'
);

const phrases = {
   'control.docs.title': 'Build a widget for Bon3',
   'control.layouts.aria': 'Bon3 page builder',
   'control.services.subtitle': 'Register, edit, and manage the availability of portal services.',
   'control.services.title': 'Bon3 service registry',
   'control.dashboard.subtitle': 'Manage portal pages, connected services, and widget releases from one workspace.',
   'control.dashboard.tools': 'Portal management tools',
   'control.nav.pages': 'Pages',
   'control.nav.layouts': 'Page builder',
   'control.nav.layouts_hint': 'Arrange page layouts and widget slots.',
   'control.nav.service_registry': 'Service registry',
   'control.nav.widget_releases': 'Widget releases',
   'control.nav.widget_releases_hint': 'Manage widget artifacts and rollouts.',
   'control.nav.widget_docs': 'Widget guide',
   'control.nav.widget_docs_hint': 'Build and connect widgets.',
   'control.portals.selector': 'Active portal',
   'control.portals.no_portal_selected': 'Select a portal to manage its pages.',
   'control.portals.status': 'Status',
   'control.portals.status.active': 'Active',
   'control.portals.status.inactive': 'Inactive',
   'control.portals.status.paused': 'Paused',
   'control.portals.status.archived': 'Archived',
   'control.portals.lang': 'Default language',
   'control.portals.lang.fa': 'Persian',
   'control.portals.lang.en': 'English',
   'control.dashboard.title': 'Bon3 operations dashboard',
   'control.dashboard.eyebrow': 'Bon3 Control',
   'control.dashboard.aria': 'Bon3 Control dashboard',
   'control.login.eyebrow': 'Bon3 Control',
   'control.login.subtitle': 'Sign in securely to Bon3 Control.',
   'control.login.title': 'Bon3 Control',
   'control.login.brand_mark': 'B3',
   'control.login.brand_aria': 'Bon3 Control branding',
   'control.nav.service_menu_hint': 'Manage the portal service menu',
   'control.nav.service_registry_hint': 'Manage Bon3 services',
   'control.nav.services_hint': 'Manage Bon3 services',
   'control.desktop_lock.title': 'Bon3 Control is available on desktop only',
   'control.sidebar.aria': 'Bon3 Control sidebar',
   'control.brand.tagline': 'Speed, Stability, Integration',
   'control.brand.name': 'Bon3 Control',
   'control.brand.logo_alt': 'Bon3 logo',
   'portal.intro.logo-alt': 'Bon3',
   'admin.title': 'Bon3 administration dashboard',
   'pwa.heading': 'Bon3 app installation settings',
   'pwa.eyebrow': 'Bon3',
   'shell.topbar.subtitle': 'Speed, Stability, Integration',
   'shell.brand.name': 'Bon3',
   'intent.action_bar_badge.description': 'Show a count or dot on the page top bar buttons',
   'control.release.invalid_metadata': 'The widget version file is broken. Please upload the correct file again.',
   'control.login.failed': 'Could not sign in. Check your phone number and password.',
   'control.api.load_error': 'Could not load the information. Refresh the page and try again.',
   'control.users.load_error': 'Could not load the user list. Please refresh the page.',
   'control.users.save_error': 'The user was not saved. Please try again.',
   'control.services.category.save_error': 'The category was not saved. Please try again.',
   'control.services.category.delete_error': 'The category was not deleted. Please try again.',
   'control.services.category.edit_widget_feature': 'Edit service',
   'control.services.category.save_widget_feature': 'Save service',
   'control.services.category.edit_service': 'Edit',
   'control.services.category.disabled': 'Disabled',
   'control.services.category.coming_soon': 'Coming soon',
   'control.services.delete_error_has_widgets': 'This service cannot be deleted because these widgets use it',
   'control.layouts.icon_failed': 'The icon was not uploaded. Please try again.',
   'control.layouts.permissions_load_error': 'Could not load the access list. Please refresh the page.',
   'control.layouts.create_failed': 'The new page was not created. Please try again.',
   'control.layouts.background_failed': 'The background image was not uploaded. Please try again.',
   'control.layouts.background_image_error': 'This image cannot be used. Please choose another one.',
   'control.portals.load_failed': 'Could not load the portals. Please refresh the page.',
   'control.portals.save_failed': 'The portal settings were not saved. Please try again.',
   'control.portals.delete': 'Delete portal',
   'control.portals.delete_confirm': 'Are you sure you want to delete this portal?',
   'control.portals.delete_conflict': 'This portal still has related data. Remove it first.',
   'control.portals.delete_success': 'Portal deleted.',
   'control.portals.cancel': 'Cancel',
   'control.portals.logo_failed': 'The logo was not uploaded. Please try again.',
   'control.portals.favicon_failed': 'The browser tab icon was not uploaded. Please try again.',
   'control.pages.error.used_in_service_menu': 'This page is in the services menu. Remove it from the menu first.',
   'control.pages.error.used_in_action_bar': 'Another page links to this page from its top bar. Remove that link first.',
   'control.widgets.error.used_for_authentication': 'This widget is the sign-in page of a portal and cannot be deleted. Choose another sign-in widget for that portal first.',
   'control.widgets.error.used_in_pages': 'This widget is used on a page. Remove it from the page first.',
   'control.widgets.error.used_in_service_menu': 'This widget is in the services menu. Remove it from the menu first.',
   'control.widgets.error.used_in_services': 'This widget is connected to a service. Disconnect it first, then change or delete it.',
   'validation.invalid': 'This value is not correct. Please check it.',
   'error.unexpected': 'Something went wrong. Please try again.',
   'error.http.0': 'You are not connected to the internet. Check your connection and try again.',
   'error.http.400': 'Something went wrong with your request. Refresh the page and try again.',
   'error.http.401': 'Please sign in again.',
   'error.http.403': 'You are not allowed to do this.',
   'error.http.404': 'We could not find what you were looking for.',
   'error.http.408': 'This is taking too long. Please try again.',
   'error.http.409': 'This change does not fit the current information. Refresh the page and try again.',
   'error.http.422': 'Some information is not entered correctly. Please check the form.',
   'error.http.429': 'You tried several times in a row. Wait a little and try again.',
   'error.http.500': 'Something went wrong. Try again in a moment.',
   'error.http.5xx': 'We cannot do this right now. Try again in a moment.',
   'error.http.unknown': 'Something went wrong. If it happens again, contact support (code :status:).',
   'shell.external_service.not_found': 'This part was not found',
   'auth.credentials_invalid': 'The username or password is not correct.',
   'auth.service_unavailable': 'Signing in is not possible right now. Try again in a moment.',
   'auth.request_failed': 'That did not work. Please try again.',
   'auth.challenge_missing': 'Your sign-in timed out. Please sign in again.',
   'auth.registration.identity-invalid': 'This phone number is not registered to this national code. Enter a number that is in your own name.',
   'auth.biometric.title': 'Biometric sign-in',
   'auth.biometric.reason': 'Verify your identity to continue signing in',
   'auth.biometric.cancel': 'Cancel',
   'auth.session-unavailable.title': 'Could not load your account',
   'auth.session-unavailable.description': 'We cannot load your account information right now. Check your internet connection and try again.',
   'auth.session-unavailable.retry': 'Try again',
   'transfers.form.heading': 'Card to card',
   'transfers.form.amount-label': 'Amount',
   'transfers.result.success':
      'Transfer completed - Reference: :ref: - Listeners: :count:',
   'dashboard.hero.eyebrow': 'Digital banking today',
   'dashboard.hero.title': 'All your financial activity in one secure app',
   'dashboard.hero.description':
      'Bon3 publishes this page while widgets, services, and access are managed in the control portal.',
   'dashboard.hero.metric': 'Mobile-first and PWA ready',
   'dashboard.actions.title': 'Quick actions',
   'dashboard.widgets.title': 'Account overview',
   'kyc.required.title': 'Complete identity verification',
   'kyc.required.description':
      'This service will remain unavailable until you complete identity verification.',
   'kyc.required.current-stage': 'Your current stage',
   'kyc.required.stage.not-started':
      'Identity verification has not started',
   'kyc.required.stage.registered':
      'Registration complete; identity verification is pending',
   'kyc.required.stage.verified': 'Identity verification complete',
   'kyc.required.back': 'Back to dashboard',
   'kyc.forbidden.title': 'Access restricted',
   'kyc.forbidden.description':
      'This feature is not available for your current identity verification level.',
   'widget.account_balance.title': 'Account balances',
   'widget.account_balance.total_label': 'Total balance',
   'widget.account_balance.currency': 'IRR',
   'widget.quick_stats.title': 'Quick statistics',
   'widget.recent_transactions.title': 'Recent transactions',
   'widget.recent_transactions.empty': 'No transactions found',
   'widget.mobile_topup.title': 'Buy mobile credit',
   'widget.mobile_topup.phone_placeholder': 'Mobile number',
   'widget.mobile_topup.phone_aria': 'Mobile number',
   'widget.mobile_topup.submit': 'Buy :amount: IRR credit for :operator:',
   'widget.mobile_topup.meta':
      'Supports Irancell, MCI, and Rightel mobile operators',
   'loading.default': 'Processing...',
   'loading.fetch_data': 'Loading data...',
   'validation.required': 'This field is required.',
   'validation.minlength': 'At least :requiredLength: characters are required.',
   'validation.maxlength': 'At most :requiredLength: characters are allowed.',
   'validation.min': 'The minimum allowed value is :min:.',
   'validation.max': 'The maximum allowed value is :max:.',
   'validation.email': 'Enter a valid email address.',
   'validation.pattern': 'The entered value has an invalid format.',
   'validation.cardNumber': 'The card number must contain 16 digits.',
   'settings.subtitle': 'Shared base settings for all application modules',
   'settings.locale.active': 'The selected language matches the active build',
   'settings.locale.reload_required':
      'The application reloads to activate the selected language',
   'shell.service-menu.empty': 'No services are currently available.',
   'intent.transfer_completed.description':
      'Refresh the dashboard after a transfer',
   'intent.transfer_execute.description': 'Execute a card-to-card transfer',
   'intent.settings_changed.description': 'Notify global settings changes',
   'layout.slot.empty': 'This section has not been configured.',
   'layout.widget.unavailable':
      "Just a moment! We'll be right back.",
   'layout.widget.forbidden': "You don't have access to this section.",
   'page.forbidden.title': "You don't have access to this page",
   'page.forbidden.description':
      'Your account has not been granted access to this page.',
   'control.layouts.slot_permissions': 'Required widget permissions',
   'control.layouts.permissions_placeholder': 'No permission restriction',
   'control.layouts.permissions_search': 'Search permissions',
   'control.layouts.permissions_empty':
      'This portal catalog has no permissions.',
   'control.layouts.permissions_unknown':
      'This permission is not in the portal catalog; remove it or define it in Metapod.',
   'control.pages.preview_no_domain':
      'This portal has no domain; add one in portal management to preview its pages.',
   'control.release.service_keys': 'Services the widget calls',
   'control.release.service_keys_placeholder': 'Choose from the service registry',
   'control.release.service_keys_search': 'Search services',
   'control.release.service_keys_empty':
      'No service found; register it in the service registry first.',
   'control.release.service_keys_unknown':
      'This service is not in the registry; register or remove it before saving.',
   'control.services.refreshes_session': 'Changes the user verification level',
   'control.services.refreshes_session_hint':
      'For identity and KYC services: after each successful change through this service the user access and level are reloaded, so pages and menus update at once.',
   'control.services.description_fa': 'Persian description (optional)',
   'control.services.description_en': 'English description (optional)',
   'control.services.methods_invalid':
      'Methods must be GET, POST, PUT, PATCH or DELETE, separated by commas.',
   'control.services.target_missing':
      'This service has no target address; edit it to add one.',
   'control.layouts.icon': 'Page icon',
   'control.layouts.icon_upload': 'Upload page icon',
   'control.layouts.page_icon_file_error':
      'Unsupported page icon format. Choose a valid image or .lottie file.',
   'control.layouts.icon_success': 'Icon uploaded successfully.',
   'control.layouts.icon_preview_failed':
      'Icon preview is unavailable. You can choose another file.',
   'control.layouts.icon_hint':
      'Supported page icon formats: SVG, PNG, WebP, and .lottie',
   'control.layouts.icon_preview_alt': 'Icon preview',
   'control.layouts.delete': 'Remove',
   'layout.page.unavailable.title': 'This page could not be loaded',
   'layout.page.unavailable.description': 'The content may not have been published yet, or the connection may be temporarily unavailable. Please try again shortly.',
   'layout.page.unavailable.retry': 'Try again',
   'pwa.subtitle':
      'Manage installation, offline behavior, service-worker versions, and caching policies.',
   'pwa.status.production_only': 'Available in production builds only',
   'pwa.cache.app_shell.detail':
      'Core UI, routes, styles, and bootstrap files with safe prefetching',
   'pwa.cache.runtime.detail':
      'Tenant settings and feature flags using a freshness strategy',
   'pwa.cache.assets.detail':
      'Icons, manifests, and low-risk public assets loaded lazily',
   'pwa.capability.standalone': 'Standalone startup with portal branding',
   'pwa.capability.install': 'Installable on mobile and desktop',
   'pwa.capability.update':
      'Controlled updates without interrupting the user session',
   'pwa.capability.cache':
      'Separate caching policies for sensitive data and public assets',
   'admin.subtitle':
      'Unified monitoring for the control plane, widgets, and infrastructure',
   'admin.login.subtitle': 'Authenticate to access the control plane'
};

const words = {
   account_balance: 'Account balance',
   action: 'Action',
   actions: 'Quick actions',
   activate: 'Activate',
   active: 'Active',
   analytics: 'Analytics event',
   amount: 'Amount',
   aria: 'Accessible navigation',
   back: 'Back',
   balance: 'Balance',
   bill: 'Bill',
   binding: 'Binding',
   cache: 'Cache',
   card: 'Card',
   card_to_card: 'Card to card',
   cardNumber: 'Card number',
   check: 'Check for updates',
   checking: 'Checking',
   col_amount: 'Amount',
   col_date: 'Date',
   col_desc: 'Description',
   col_type: 'Type',
   connection: 'Connection',
   credit: 'Credit',
   currency: 'Currency',
   current_title: 'Current account',
   daily_tx: 'Today transactions',
   dashboard: 'Dashboard',
   debit: 'Debit',
   delete: 'Delete',
   desc_fee: 'Service fee',
   desc_interest: 'Deposit interest',
   desc_payment: 'Bill payment',
   desc_transfer_in: 'Incoming card transfer',
   desc_transfer_out: 'Outgoing card transfer',
   dest_card_label: 'Destination card',
   enabled: 'Enabled in production',
   errors: 'Service errors',
   external_service: 'External service',
   fa: 'Persian',
   feature: 'Feature',
   fetch: 'Load',
   font_family: 'Font',
   font_scale: 'Font size',
   heading: 'Heading',
   health: 'Health status',
   install: 'Install',
   installed: 'Installed',
   integrity: 'Integrity',
   label: 'Label',
   last_check: 'Last check',
   last_error: 'Last error code',
   latest: 'Up to date',
   light: 'Light',
   locale: 'Language',
   logs: 'Event logs',
   metric: 'Metric',
   monthly_expense: 'Monthly expenses',
   monthly_income: 'Monthly income',
   nav: 'Navigation',
   next: 'Next',
   not_checked: 'Not checked yet',
   not_found: 'Not found',
   offline: 'Offline',
   online: 'Online',
   operator: 'Operator',
   owner: 'Owner',
   platform_settings: 'Platform settings',
   portal_name: 'Portal name',
   previous: 'Previous',
   proxy: 'Service proxy',
   pwa_config: 'PWA settings',
   query_params: 'Query parameters',
   quick_stats: 'Quick statistics',
   ready: 'Ready',
   recent_transactions: 'Recent transactions',
   refresh: 'Refresh',
   risk_normal: 'Normal',
   risk_status: 'Risk status',
   role: 'Access role',
   save: 'Save',
   service_id: 'Service ID',
   settings: 'Global settings',
   short_deposit_title: 'Short-term deposit',
   source_card_label: 'Source card',
   standalone: 'Standalone',
   submit: 'Submit',
   submit_button: 'Transfer',
   theme: 'Theme',
   title: 'Title',
   topbar: 'Top bar',
   toman: 'Toman',
   transfer: 'Transfer',
   transfers: 'Card to card',
   update: 'Update',
   version: 'Version',
   viewer: 'Viewer',
   waiting: 'Waiting for browser',
   warn: 'Needs attention',
   widget_binding: 'Widget and service binding',
   widget_id: 'Widget ID',
   widget_version: 'Widget version',
   worker: 'Service worker'
};

const source = readFileSync(sourceFile, 'utf8');
// English already chosen for a unit wins over a generated guess: the portal
// XLIFF first, then the runtime messages (which also hold Control texts).
const existing = new Map([
   ...existingRuntimeMessages(),
   ...(existsSync(targetFile)
      ? existingTargets(readFileSync(targetFile, 'utf8'))
      : new Map())
]);
const units = transUnits(source).map(unit => translateUnit(unit, existing));
const portalIds = new Set(units.map(unitId));
// Control texts get only a real translation (a phrase above or one already
// chosen); without one they keep the Persian source rather than a guess.
const controlUnits = existsSync(controlSourceFile)
   ? transUnits(readFileSync(controlSourceFile, 'utf8'))
        .filter(unit => !portalIds.has(unitId(unit)))
        .filter(unit => phrases[unitId(unit)] ?? existing.has(unitId(unit)))
        .map(unit => translateUnit(unit, existing))
   : [];

const output = `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file source-language="fa" target-language="en" datatype="plaintext" original="ng2.template">
    <body>
${units.map(unit => indent(unit, 6)).join('\n\n')}
    </body>
  </file>
</xliff>
`;

writeFileSync(targetFile, output, 'utf8');
const runtimeMessages = Object.fromEntries(existingRuntimeMessages());
for (const unit of [...units, ...controlUnits]) {
      const id = unitId(unit);
      const target = unit.match(/<target[^>]*>([\s\S]*?)<\/target>/)?.[1] ?? '';
      runtimeMessages[id] = decodeXml(target.replace(/<[^>]+>/g, '').trim());
}
const runtimeContent =
   `// Generated by tools/i18n/sync-portal-en.mjs.\n` +
   `// prettier-ignore\n` +
   `export const EN_MESSAGES: Readonly<Record<string, string>> = ${JSON.stringify(runtimeMessages, null, 3)};\n`;
writeFileSync(
   runtimeTargetFile,
   await prettier.format(runtimeContent, {
      ...(await prettier.resolveConfig(runtimeTargetFile)),
      filepath: runtimeTargetFile
   }),
   'utf8'
);
console.log(
   `Synchronized ${units.length} portal and ${controlUnits.length} Control English translations.`
);

function transUnits(xlf) {
   return [...xlf.matchAll(/<trans-unit[\s\S]*?<\/trans-unit>/g)].map(
      match => match[0]
   );
}

function unitId(unit) {
   return unit.match(/\sid="([^"]+)"/)?.[1] ?? '';
}

/** Preserve existing translations from the generated TypeScript object. */
function existingRuntimeMessages() {
   if (!existsSync(runtimeTargetFile)) return new Map();
   const file = readFileSync(runtimeTargetFile, 'utf8');
   const source = ts.createSourceFile(
      runtimeTargetFile,
      file,
      ts.ScriptTarget.Latest,
      true
   );
   const declaration = source.statements
      .filter(ts.isVariableStatement)
      .flatMap(statement => [...statement.declarationList.declarations])
      .find(item => item.name.getText(source) === 'EN_MESSAGES');
   if (!declaration || !ts.isObjectLiteralExpression(declaration.initializer)) {
      throw new Error('Generated EN_MESSAGES is not an object literal.');
   }
   return new Map(
      declaration.initializer.properties.map(property => {
         if (
            !ts.isPropertyAssignment(property) ||
            !ts.isStringLiteral(property.name) ||
            !ts.isStringLiteral(property.initializer)
         ) {
            throw new Error('Generated EN_MESSAGES contains a non-text entry.');
         }
         return [property.name.text, property.initializer.text];
      })
   );
}

function translateUnit(unit, current) {
   const id = unit.match(/\sid="([^"]+)"/)?.[1];
   const sourceText = unit.match(/<source>([\s\S]*?)<\/source>/)?.[1] ?? '';
   if (!id) throw new Error('Translation unit has no ID.');
   // A translation chosen before beats a generated guess from a known word.
   const target =
      phrases[id] ??
      current.get(id) ??
      knownWord(id) ??
      humanize(id, sourceText);
   const withoutTarget = unit.replace(/\s*<target[\s\S]*?<\/target>/, '');
   return withoutTarget.replace(
      /<\/source>/,
      `</source>\n        <target state="translated">${escapeXml(target)}</target>`
   );
}

function existingTargets(xlf) {
   return new Map(
      [
         ...xlf.matchAll(
            /<trans-unit[^>]*id="([^"]+)"[\s\S]*?<target[^>]*>([\s\S]*?)<\/target>[\s\S]*?<\/trans-unit>/g
         )
      ].map(match => [
         match[1],
         decodeXml(match[2].replace(/<[^>]+>/g, '').trim())
      ])
   );
}

function humanize(id, sourceText) {
   if (/^[A-Za-z0-9 ./_-]+$/.test(sourceText)) return sourceText;
   const token = id.split('.').at(-1) ?? id;
   const translated = words[token.replaceAll('-', '_')];
   if (translated) return translated;
   return token
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
}

function knownWord(id) {
   const token = id.split('.').at(-1) ?? id;
   return words[token.replaceAll('-', '_')];
}

function indent(value, spaces) {
   const padding = ' '.repeat(spaces);
   return value
      .split('\n')
      .map(line => `${padding}${line.trimStart()}`)
      .join('\n');
}

function escapeXml(value) {
   return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
}

function decodeXml(value) {
   return value
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&');
}
