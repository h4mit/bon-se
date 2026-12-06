import { Injectable, signal } from '@angular/core';
import { AdminPortalItem } from '@metabase-workspace/control/client';

const STORAGE_KEY = 'metabase-control.active-portal';

@Injectable({ providedIn: 'root' })
export class ControlPortalSelectionService {
   private readonly portalsState = signal<AdminPortalItem[]>([]);
   private readonly selectedState = signal(this.stored());
   readonly portals = this.portalsState.asReadonly();
   readonly selectedPortalName = this.selectedState.asReadonly();

   setPortals(portals: AdminPortalItem[]): void {
      this.portalsState.set(portals);
      const selected = this.selectedState();
      if (!selected || !portals.some(item => item.portalName === selected)) {
         this.select('');
      }
   }

   select(portalName: string): void {
      this.selectedState.set(portalName);
      if (typeof localStorage !== 'undefined') {
         if (portalName) localStorage.setItem(STORAGE_KEY, portalName);
         else localStorage.removeItem(STORAGE_KEY);
      }
   }

   selectedPortal(): AdminPortalItem | null {
      return (
         this.portalsState().find(
            item => item.portalName === this.selectedState()
         ) ?? null
      );
   }

   private stored(): string {
      if (typeof localStorage === 'undefined') return '';
      return localStorage.getItem(STORAGE_KEY) ?? '';
   }
}
