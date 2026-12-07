import {
   FormBuilder,
   FormControl,
   FormRecord,
   Validators
} from '@angular/forms';
import { inject, Injectable } from '@angular/core';
import { isPortalName } from '@bon3/control-validators';
import {
   BRAND_COLOR_GROUPS,
   DEFAULT_THEME_TOKENS,
   brandTokenMap,
   generatePalette
} from '../utils/portal-brandbook';
import {
   buildPortalPayload,
   portalFormPatch
} from '../utils/portal-manager.mapper';
import {
   PortalItem,
   PortalThemeDefinition
} from '../types/portal-manager.types';

@Injectable({ providedIn: 'root' })
export class PortalManagerFormService {
   private readonly fb = inject(FormBuilder);

   readonly form = this.fb.nonNullable.group({
      portalName: [
         '',
         [
            Validators.required,
            control =>
               isPortalName(control.value) ? null : { portalName: true }
         ]
      ],
      displayName: ['', [Validators.required]],
      shortName: [''],
      slogan: [''],
      seoTitle: ['', [Validators.maxLength(120)]],
      seoDescription: ['', [Validators.maxLength(320)]],
      keywords: [''],
      shareImage: [''],
      faviconKey: [''],
      indexable: [true],
      portalType: ['retail'],
      status: ['active'],
      supportedLanguages: [['fa', 'en']],
      domains: [[] as string[]],
      channels: [['web', 'pwa', 'android', 'ios']],
      supportedThemes: [['light', 'dark']],
      logoKey: [''],
      authWidgetId: [''],
      kycRouteCheck: [false],
      kycLayoutCheck: [false],
      kycProxyCheck: [false],
      profileEndpointPath: [''],
      profileDecisionPath: [''],
      profileRegisteredValues: [''],
      profileVerifiedValues: [''],
      colors: new FormRecord(this.colorControls(DEFAULT_THEME_TOKENS))
   });

   constructor() {
      this.connectPaletteGenerator();
   }

   resetForCreate(): void {
      this.form.reset({
         portalName: '',
         displayName: '',
         shortName: '',
         slogan: '',
         seoTitle: '',
         seoDescription: '',
         keywords: '',
         shareImage: '',
         faviconKey: '',
         indexable: true,
         portalType: 'retail',
         status: 'active',
         supportedLanguages: ['fa', 'en'],
         domains: [],
         channels: ['web', 'pwa', 'android', 'ios'],
         supportedThemes: ['light', 'dark'],
         logoKey: '',
         authWidgetId: '',
         kycRouteCheck: false,
         kycLayoutCheck: false,
         kycProxyCheck: false,
         profileEndpointPath: '',
         profileDecisionPath: '',
         profileRegisteredValues: '',
         profileVerifiedValues: ''
      });
      this.form.controls.colors.reset(DEFAULT_THEME_TOKENS);
      this.form.controls.portalName.enable();
   }

   load(portal: PortalItem): void {
      this.form.patchValue(portalFormPatch(portal));
      this.form.controls.colors.reset(
         brandTokenMap(portal.branding?.themeTokens ?? {})
      );
      this.form.controls.portalName.disable();
   }

   payload(
      portals: PortalItem[],
      defaultTheme: string,
      themes: PortalThemeDefinition[]
   ) {
      const value = this.form.getRawValue();
      return buildPortalPayload(
         value,
         portals.find(portal => portal.portalName === value.portalName),
         defaultTheme,
         themes
      );
   }

   private colorControls(
      tokens: Record<string, string>
   ): Record<string, FormControl<string>> {
      return Object.fromEntries(
         Object.entries(tokens).map(([key, value]) => [
            key,
            new FormControl(value, { nonNullable: true })
         ])
      );
   }

   private connectPaletteGenerator(): void {
      BRAND_COLOR_GROUPS.forEach(group => {
         const control =
            this.form.controls.colors.controls[`--color-${group.key}-500`];
         control?.valueChanges.subscribe(baseHex => {
            if (baseHex) {
               this.form.controls.colors.patchValue(
                  generatePalette(baseHex, group.key),
                  { emitEvent: false }
               );
            }
         });
      });
   }
}
