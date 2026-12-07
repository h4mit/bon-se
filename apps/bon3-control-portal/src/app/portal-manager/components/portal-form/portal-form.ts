import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
   ElementRef,
   OnChanges,
   SimpleChanges,
   computed,
   inject,
   input,
   output,
   signal,
   viewChildren
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LocalizationService, ToastService } from '@bon3/core';
import type { WidgetReleaseItem } from '@bon3/control-client';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';
import type {
   PortalItem,
   PortalThemeDefinition
} from '../../types/portal-manager.types';
import {
   draftPortalAssetName,
   PORTAL_EDITOR_SECTIONS,
   portalEditorThemes,
   portalVisitUrl
} from '../../utils/portal-editor';
import { PortalThemeEditor } from '../portal-theme-editor/portal-theme-editor';
import { PortalDetails } from './portal-details';
import { PortalDelivery } from './portal-delivery';
import { PortalAsset } from './portal-asset';
import { PortalPolicy } from './portal-policy';

@Component({
   selector: 'mcp-portal-form',
   imports: [
      ReactiveFormsModule,
      RouterLink,
      PortalDetails,
      PortalDelivery,
      PortalAsset,
      PortalPolicy,
      PortalThemeEditor
   ],
   providers: [PortalManagerFormService],
   templateUrl: './portal-form.html',
   styleUrl: './portal-form.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalForm implements OnChanges {
   readonly portal = input.required<PortalItem | null>();
   readonly widgets = input.required<WidgetReleaseItem[]>();
   readonly catalog = input.required<PortalItem[]>();
   readonly ready = input.required<boolean>();
   readonly saved = output<string>();
   readonly i18n = inject(LocalizationService);
   private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly destroyRef = inject(DestroyRef);
   private readonly state = inject(PortalManagerFormService);
   private readonly api = inject(PortalManagerApiService);
   private readonly toast = inject(ToastService);
   readonly form = this.state.form;
   readonly draftName = draftPortalAssetName();
   readonly themes = signal<PortalThemeDefinition[]>([]);
   readonly defaultTheme = signal('default');
   readonly saving = signal(false);
   private readonly assets = viewChildren(PortalAsset);
   readonly busy = computed(
      () =>
         !this.ready() ||
         this.saving() ||
         this.assets().some(asset => asset.uploading())
   );
   readonly error = signal('');
   readonly sections = PORTAL_EDITOR_SECTIONS;

   constructor() {
      this.form.controls.portalName.addValidators(control => {
         const name = String(control.value).trim().toLowerCase();
         return !this.portal() &&
            (name === 'default' ||
               this.catalog().some(
                  item => item.portalName.toLowerCase() === name
               ))
            ? { unavailable: true }
            : null;
      });
   }

   ngOnChanges(changes: SimpleChanges): void {
      if (changes['catalog'])
         this.form.controls.portalName.updateValueAndValidity();
      if (changes['portal']) {
         const portal = this.portal();
         if (portal) this.state.load(portal);
         else this.state.resetForCreate();
         const { themes, defaultTheme } = portalEditorThemes(portal);
         this.themes.set(themes);
         this.defaultTheme.set(defaultTheme);
         this.error.set('');
      }
   }

   jump(id: string): void {
      const heading = this.host.nativeElement.querySelector<HTMLElement>(
         `#portal-${id}`
      );
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
   }

   portalUrl(): string {
      const { portalName, supportedLanguages, authWidgetId } =
         this.form.getRawValue();
      return portalVisitUrl(portalName, supportedLanguages, authWidgetId);
   }

   async save(): Promise<void> {
      if (this.form.valid && !this.busy()) {
         this.saving.set(true);
         this.error.set('');
         const portal = this.portal();
         const name = this.form.controls.portalName.value.trim().toLowerCase();
         try {
            await this.api.save(
               name,
               this.state.payload(
                  portal ? [portal] : [],
                  this.defaultTheme(),
                  this.themes()
               )
            );
            this.toast.success(this.i18n.t('control.portals.save_success'));
            if (!this.destroyRef.destroyed && portal === this.portal())
               this.saved.emit(name);
         } catch {
            this.error.set('control.portals.save_failed');
            this.toast.error(this.i18n.t('control.portals.save_failed'));
         } finally {
            this.saving.set(false);
         }
      }
   }
}
