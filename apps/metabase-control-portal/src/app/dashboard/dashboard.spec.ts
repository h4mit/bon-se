import { TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { Dashboard } from './dashboard';

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('Dashboard', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [Dashboard],
         providers: [{ provide: LocalizationService, useValue: i18nMock }]
      }).compileComponents();
   });

   it('creates the overview page', () => {
      const fixture = TestBed.createComponent(Dashboard);
      expect(fixture.componentInstance).toBeTruthy();
   });
});
