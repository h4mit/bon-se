import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { PortalIntroStateService } from '../../../portal-intro/services/portal-intro-state.service';
import { PortalAuthPresentationService } from '../../services/portal-auth-presentation.service';
import { PortalAuthWidget } from './portal-auth-widget';
import { PortalBiometricIntents } from '../../services/portal-biometric-intents.service';

describe('PortalAuthWidget', () => {
   const markSeen = jest.fn();
   const biometricIntents = { start: jest.fn() };

   beforeEach(() => {
      markSeen.mockClear();
      biometricIntents.start.mockClear();
      TestBed.configureTestingModule({
         imports: [PortalAuthWidget],
         providers: [
            {
               provide: ActivatedRoute,
               useValue: {
                  snapshot: {
                     parent: null,
                     paramMap: convertToParamMap({
                        portalName: 'metabank',
                        lang: 'fa'
                     })
                  }
               }
            },
            {
               provide: PortalIntroStateService,
               useValue: { markSeen }
            },
            {
               provide: PortalAuthPresentationService,
               useValue: {
                  presentation: signal({
                     locale: 'fa',
                     displayName: 'MetaBank',
                     authenticationRequired: true,
                     introEnabled: true,
                     loginEnabled: true,
                     registrationEnabled: true,
                     otpEnabled: true,
                     passwordResetEnabled: true,
                     widget: {
                        widgetId: 'portal-auth-widget',
                        version: '1.0.0',
                        elementTag: 'portal-auth-widget',
                        buildUrl: '/auth.js',
                        integrity: 'sha384-test',
                        config: {}
                     }
                  })
               }
            }
         ]
      });
      TestBed.overrideComponent(PortalAuthWidget, {
         set: {
            providers: [
               {
                  provide: PortalBiometricIntents,
                  useValue: biometricIntents
               }
            ]
         }
      });
   });

   it('marks intro as seen when its widget continues to authentication', () => {
      const component =
         TestBed.createComponent(PortalAuthWidget).componentInstance;

      component.onWidgetRouteChange('/login');

      expect(markSeen).toHaveBeenCalledTimes(1);
      expect(markSeen).toHaveBeenCalledWith('metabank');
   });

   it('does not mark intro for unrelated widget routes', () => {
      const component =
         TestBed.createComponent(PortalAuthWidget).componentInstance;

      component.onWidgetRouteChange('/otp');

      expect(markSeen).not.toHaveBeenCalled();
   });

   it('authorizes biometric intents only for its active widget id', () => {
      TestBed.createComponent(PortalAuthWidget);

      expect(biometricIntents.start).toHaveBeenCalledTimes(1);
      const sourceId = biometricIntents.start.mock.calls[0]?.[0] as
         (() => string | undefined) | undefined;
      expect(sourceId?.()).toBe('portal-auth-widget');
   });
});
