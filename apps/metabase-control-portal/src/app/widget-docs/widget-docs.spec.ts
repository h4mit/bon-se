import { TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { WidgetDocs } from './widget-docs';

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('WidgetDocs', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [WidgetDocs],
         providers: [{ provide: LocalizationService, useValue: i18nMock }]
      }).compileComponents();
   });

   it('should create', () => {
      const fixture = TestBed.createComponent(WidgetDocs);
      expect(fixture.componentInstance).toBeTruthy();
   });
});
