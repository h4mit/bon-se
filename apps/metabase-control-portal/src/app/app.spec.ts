import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { App } from './app';

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('App', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [App],
         providers: [
            provideRouter([]),
            provideHttpClient(),
            { provide: LocalizationService, useValue: i18nMock }
         ]
      }).compileComponents();
   });

   it('creates the control portal shell', () => {
      const fixture = TestBed.createComponent(App);
      expect(fixture.componentInstance).toBeTruthy();
   });
});
