import { Provider } from '@angular/core';
import {
   featureEnabledGuard,
   provideBankFeature,
   provideBankServicePlugin,
   provideIntentHandler
} from '@metabase-workspace/meta/core';
import { provideThemeIntent } from '../theme/providers/theme-intent.provider';
import { provideThemeModeIntent } from '../theme/providers/theme-mode-intent.provider';

export const featureProviders: Provider[] = [
   provideThemeIntent(),
   provideThemeModeIntent(),
   provideBankFeature({
      id: 'dashboard',
      navLabelKey: 'feature.dashboard.nav',
      order: 10,
      route: {
         path: 'dashboard',
         canMatch: [featureEnabledGuard('dashboard')],
         loadChildren: () =>
            import('@metabase-workspace/dashboard').then(m => m.dashboardRoutes)
      }
   }),
   provideBankFeature({
      id: 'transfers',
      navLabelKey: 'feature.transfers.nav',
      order: 20,
      route: {
         path: 'transfers',
         canMatch: [featureEnabledGuard('transfers')],
         loadChildren: () =>
            import('@metabase-workspace/transfers').then(m => m.transfersRoutes)
      }
   }),
   provideBankFeature({
      id: 'pwa-config',
      navLabelKey: 'feature.pwa_config.nav',
      order: 90,
      route: {
         path: 'pwa-config',
         canMatch: [featureEnabledGuard('pwa-config')],
         loadComponent: () =>
            import('@metabase-workspace/shell').then(m => m.PwaConfig)
      }
   }),
   provideBankFeature({
      id: 'settings',
      navLabelKey: 'feature.settings.nav',
      order: 95,
      route: {
         path: 'settings',
         canMatch: [featureEnabledGuard('settings')],
         loadComponent: () =>
            import('@metabase-workspace/shell').then(
               m => m.GlobalSettingsWidget
            )
      }
   }),
   provideBankServicePlugin({
      id: 'dashboard-overview',
      titleKey: 'service.dashboard.title',
      team: 'team-dashboard',
      featureId: 'dashboard',
      intentsHandled: ['transfer.completed']
   }),
   provideIntentHandler({
      action: 'transfer.completed',
      description: 'intent.transfer_completed.description',
      handle: payload => ({
         accepted: true,
         updatedBy: 'dashboard-overview',
         payload
      })
   }),
   provideBankServicePlugin({
      id: 'card-to-card',
      titleKey: 'service.card_to_card.title',
      team: 'team-payments',
      featureId: 'transfers',
      intentsPublished: ['transfer.completed'],
      intentsHandled: ['transfer.execute']
   }),
   provideIntentHandler({
      action: 'transfer.execute',
      description: 'intent.transfer_execute.description',
      handle: payload => ({
         accepted: true,
         referenceId: `TRX-${Date.now()}`,
         payload
      })
   }),
   provideBankServicePlugin({
      id: 'platform-settings',
      titleKey: 'service.platform_settings.title',
      team: 'team-platform',
      featureId: 'settings',
      intentsPublished: ['settings.changed'],
      intentsHandled: ['settings.changed']
   }),
   provideIntentHandler({
      action: 'settings.changed',
      description: 'intent.settings_changed.description',
      handle: payload => ({
         accepted: true,
         updatedBy: 'platform-settings',
         payload
      })
   })
];
