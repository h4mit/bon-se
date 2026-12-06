import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { PwaConfig } from './pwa-config';

describe('PwaConfig', () => {
   let fixture: ComponentFixture<PwaConfig>;
   let versionUpdates: Subject<VersionEvent>;
   let swUpdate: SwUpdate;
   const i18nMock = {
      t: (key: string) => key
   } as unknown as LocalizationService;

   beforeEach(async () => {
      versionUpdates = new Subject<VersionEvent>();
      swUpdate = {
         isEnabled: true,
         versionUpdates,
         checkForUpdate: jest.fn().mockResolvedValue(false),
         activateUpdate: jest.fn().mockResolvedValue(true)
      } as unknown as SwUpdate;

      await TestBed.configureTestingModule({
         imports: [PwaConfig],
         providers: [
            { provide: SwUpdate, useValue: swUpdate },
            { provide: LocalizationService, useValue: i18nMock }
         ]
      }).compileComponents();

      fixture = TestBed.createComponent(PwaConfig);
      fixture.detectChanges();
   });

   it('should create', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('should render pwa metrics', () => {
      const cards = fixture.nativeElement.querySelectorAll(
         '.pwa-config__metric'
      );
      expect(cards.length).toBe(4);
   });

   it('should check for service worker update', async () => {
      await fixture.componentInstance.checkForUpdate();
      expect(swUpdate.checkForUpdate).toHaveBeenCalled();
      expect(fixture.componentInstance.lastCheckKey()).toBe(
         'pwa.status.latest'
      );
   });

   it('should mark update as ready from version event', () => {
      versionUpdates.next({
         type: 'VERSION_READY',
         currentVersion: { hash: 'old' },
         latestVersion: { hash: 'new' }
      });
      expect(fixture.componentInstance.updateReady()).toBe(true);
   });

   it('should disable install button without browser prompt', () => {
      const button: HTMLButtonElement =
         fixture.nativeElement.querySelector('button');
      expect(button.disabled).toBe(true);
   });
});
