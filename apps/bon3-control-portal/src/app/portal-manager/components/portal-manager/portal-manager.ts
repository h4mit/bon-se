import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
   inject,
   signal
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
   ActivatedRoute,
   NavigationEnd,
   Router,
   RouterLink
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { LocalizationService, ToastService } from '@bon3/core';
import { JalaliDatePipe, type WidgetReleaseItem } from '@bon3/control-client';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import type { PortalItem, PortalMode } from '../../types/portal-manager.types';
import { PortalForm } from '../portal-form/portal-form';

@Component({
   selector: 'mcp-portal-manager',
   imports: [RouterLink, JalaliDatePipe, PortalForm],
   templateUrl: './portal-manager.html',
   styleUrl: './portal-manager.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalManager {
   private readonly api = inject(PortalManagerApiService);
   private readonly route = inject(ActivatedRoute);
   private readonly router = inject(Router);
   private readonly toast = inject(ToastService);
   private readonly selection = inject(ControlPortalSelectionService);
   private readonly destroyRef = inject(DestroyRef);
   private latestLoad = 0;
   readonly i18n = inject(LocalizationService);
   readonly portals = signal<PortalItem[]>([]);
   readonly portal = signal<PortalItem | null>(null);
   readonly widgets = signal<WidgetReleaseItem[]>([]);
   readonly mode = signal<PortalMode>('list');
   readonly errorKey = signal('');
   readonly deleteCandidate = signal<string | null>(null);
   readonly deleting = signal(false);
   readonly ready = signal(false);

   constructor() {
      void this.load();
      this.router.events
         .pipe(
            filter(event => event instanceof NavigationEnd),
            takeUntilDestroyed()
         )
         .subscribe(() => void this.load());
   }

   async saved(name: string): Promise<void> {
      if (this.portal()?.portalName === name) {
         await this.load();
      } else {
         await this.router.navigate(['/services/portals', name]);
      }
   }

   async deletePortal(): Promise<void> {
      const name = this.deleteCandidate();
      if (name && !this.deleting()) {
         this.deleting.set(true);
         try {
            await this.api.delete(name);
            await this.load();
            this.toast.success(this.i18n.t('control.portals.delete_success'));
         } catch (error) {
            this.errorKey.set(
               error instanceof HttpErrorResponse && error.status === 409
                  ? 'control.portals.delete_conflict'
                  : 'error.unexpected'
            );
         } finally {
            this.deleteCandidate.set(null);
            this.deleting.set(false);
         }
      }
   }

   private async load(): Promise<void> {
      const request = ++this.latestLoad;
      this.ready.set(false);
      const create = this.route.snapshot.routeConfig?.path === 'portals/new';
      const name = this.route.snapshot.paramMap.get('portalName');
      this.errorKey.set('');
      try {
         const { portals, authenticationWidgets } = await this.api.load();
         if (request === this.latestLoad && !this.destroyRef.destroyed) {
            this.portals.set(portals);
            this.selection.setPortals(portals);
            if (
               this.selection.selectedPortalName() &&
               this.selection.selectedPortal()?.status !== 'active'
            ) {
               this.selection.select('');
            }
            this.ready.set(true);
            this.widgets.set(authenticationWidgets);
            const portal = portals.find(item => item.portalName === name);
            this.portal.set(portal ?? null);
            if (create) {
               this.mode.set('create');
            } else if (portal) {
               this.mode.set('edit');
               if (
                  portal.status === 'active' &&
                  this.selection.selectedPortalName() !== portal.portalName
               ) {
                  this.selection.select(portal.portalName);
               }
            } else {
               this.mode.set('list');
               if (name) this.errorKey.set('control.portals.not_found');
               else if (!portals.length)
                  await this.router.navigate(['/services/portals/new']);
            }
         }
      } catch {
         if (request === this.latestLoad && !this.destroyRef.destroyed) {
            this.portals.set([]);
            this.portal.set(null);
            this.errorKey.set('control.portals.load_failed');
            this.mode.set(create ? 'create' : 'list');
         }
      }
   }
}
