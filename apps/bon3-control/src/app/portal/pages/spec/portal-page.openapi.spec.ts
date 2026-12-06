import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ErrorLogRepository } from '../../../observability/repository/error-log.repository';
import { RenderCacheRepository } from '../../../service-registry/repository/render-cache.repository';
import { PortalPageController } from '../controller/portal-page.controller';
import { PortalLayoutRepository } from '../repository/portal-layout.repository';
import { PagePreviewTokenService } from '../service/page-preview-token.service';

describe('PortalPageController OpenAPI contract', () => {
   let app: INestApplication;

   beforeAll(async () => {
      const module = await Test.createTestingModule({
         controllers: [PortalPageController],
         providers: [
            { provide: PortalLayoutRepository, useValue: {} },
            { provide: ErrorLogRepository, useValue: {} },
            { provide: RenderCacheRepository, useValue: {} },
            { provide: PagePreviewTokenService, useValue: {} }
         ]
      }).compile();
      app = module.createNestApplication();
      app.setGlobalPrefix('api');
      await app.init();
   });

   afterAll(async () => {
      await app.close();
   });

   it('documents runtime reads without exposing legacy page writes', () => {
      const document = SwaggerModule.createDocument(
         app,
         new DocumentBuilder().build()
      );
      const pages = '/api/{lang}/{portalName}/pages';
      const page = `${pages}/{pageName}`;

      expect(document.paths[pages]).toBeUndefined();
      expect(document.paths[page]).toBeUndefined();
      expect(document.paths[`${page}/widgets`]).toBeUndefined();
      expect(document.paths[`${page}/publish`]).toBeUndefined();
      expect(document.paths[`${page}/rendered`]?.get).toBeDefined();
      expect(
         document.paths['/api/{lang}/{portalName}/menus']?.get
      ).toBeDefined();
      expect(
         document.paths['/api/{lang}/{portalName}/cache/{key}']?.delete
      ).toBeDefined();
   });
});
