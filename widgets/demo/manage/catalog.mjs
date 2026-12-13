import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { portalConfig } from '../portal-config.mjs';

export function sharesDefinition(current, body) {
   return Object.keys(body).every(key =>
      isDeepStrictEqual(current[key], body[key])
   );
}

export async function registerPortal(api, portal, authWidgetId) {
   const url = 'admin/portal-catalog/' + portal.id;
   const current = await api('GET', url, undefined, true);
   const { branding, channels, supportedLanguages } = portalConfig(
      portal,
      'fa'
   );
   const { logoUrls: demoLogo, ...brand } = branding;
   const catalog = {
      portalName: portal.id,
      displayName: portal.names.fa,
      domains: [portal.host],
      portalType: portal.registration ? 'retail' : 'private',
      status: 'active',
      channels,
      supportedLanguages,
      authWidgetId
   };
   if (current) {
      if (
         !sharesDefinition(current, catalog) ||
         !sharesDefinition(current.branding, brand)
      )
         throw new Error('Existing portal settings differ: ' + portal.id);
   } else {
      await api('PUT', url, {
         ...catalog,
         branding: { ...brand, logoUrls: {}, featureFlags: {} }
      });
   }
   if (!current?.branding?.assetKeys?.logo) {
      const bytes = await readFile(
         new URL('../../../logos/Bon3-Symbol.svg', import.meta.url)
      );
      const form = new FormData();
      form.set(
         'logo',
         new Blob([bytes], { type: 'image/svg+xml' }),
         'bon3.svg'
      );
      await api('POST', url + '/logo', form);
   }
}

async function iconFor(api, endpoint, symbol) {
   const form = new FormData();
   const bytes = await readFile(
      new URL('../icons/' + symbol + '.svg', import.meta.url)
   );
   form.set(
      'icon',
      new Blob([bytes], { type: 'image/svg+xml' }),
      symbol + '.svg'
   );
   const saved = await api('POST', endpoint + '/icon', form);
   return saved.key;
}

export async function publishPages(api, portal, releases) {
   const base = 'admin/page-layout/';
   const list = await api('GET', base + 'portal/' + portal.id + '/pages');
   for (const [order, page] of portal.pages.entries()) {
      const endpoint = base + portal.id + '/' + page.key;
      const summary = list.find(item => item.pageName === page.key);
      const existing = summary ? await api('GET', endpoint) : null;
      const sections = page.rows.map((row, i) => ({
         sectionId: 'section-' + i,
         type: 'widgets',
         direction: row.length > 1 ? 'horizontal' : 'vertical',
         items: row.map(key => ({
            slotId: key,
            type: 'slot',
            widgetId: releases[key].widgetId,
            kycVisibility: 'all'
         }))
      }));
      const body = {
         layout: 'default',
         path: page.key,
         category: 'pages',
         order,
         labelFa: page.fa,
         labelEn: page.en,
         showInMenu: true,
         kycVisibility: 'all',
         visibleRoles: portal.registration ? [] : ['vip'],
         sections,
         actionBar: { title: page.fa }
      };
      let revision = existing?.draftRevision;
      if (existing) {
         if (!sharesDefinition(existing, body))
            throw new Error(
               'Existing page differs: ' + portal.id + '/' + page.key
            );
      } else {
         const icon = await iconFor(api, endpoint, page.symbol);
         const saved = await api('PUT', endpoint, {
            ...body,
            icon,
            iconType: 'static',
            draftRevision: null
         });
         revision = saved.draftRevision;
      }
      if (
         !summary ||
         summary.status === 'draft' ||
         summary.hasUnpublishedChanges
      ) {
         await api('POST', endpoint + '/publish', { draftRevision: revision });
      }
   }
}
