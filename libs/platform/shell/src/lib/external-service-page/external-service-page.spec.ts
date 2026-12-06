import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ServiceCategoryService } from '@bon3/control-client';
import { WidgetArtifactLoaderService } from '@bon3/portal-runtime';
import { of } from 'rxjs';
import { ExternalServicePage } from './external-service-page';

describe('ExternalServicePage', () => {
   let fixture: ComponentFixture<ExternalServicePage>;

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [ExternalServicePage],
         providers: [
            {
               provide: ActivatedRoute,
               useValue: {
                  paramMap: of(
                     convertToParamMap({ serviceKey: 'mobile-topup' })
                  )
               }
            },
            {
               provide: ServiceCategoryService,
               useValue: { listVisible: () => of([]) }
            },
            {
               provide: WidgetArtifactLoaderService,
               useValue: { preload: jest.fn() }
            },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(ExternalServicePage);
   });

   it('creates', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });
});
