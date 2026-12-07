import mongoose from 'mongoose';
import {
   PortalEntity,
   PortalSchema,
   ServiceCategoryEntity,
   ServiceCategorySchema,
   RouteMetaEntity,
   RouteMetaSchema
} from '../src/app/portal/schema';
import { PortalLayoutRepositoryImpl } from '../src/app/portal/pages/repository/portal-layout.repository.impl';
import { PortalPageAdminRepositoryImpl } from '../src/app/portal/pages/repository/portal-page-admin.repository.impl';
import { RouteMetaRepositoryImpl } from '../src/app/portal/routing/repository/route-meta.repository.impl';
import {
   ReferenceCoordinationEntity,
   ReferenceCoordinationSchema
} from '../src/app/shared/reference-consistency/schema/reference-coordination.schema';
import { ReferenceConsistencyRepositoryImpl } from '../src/app/shared/reference-consistency/repository/reference-consistency.repository.impl';
import {
   AdministrativeAuditEntity,
   AdministrativeAuditSchema
} from '../src/app/shared/administrative-operation/schema/administrative-audit.schema';
import { AdministrativeHistoryService } from '../src/app/shared/administrative-operation/service/administrative-history.service';
import { PageCatalogService } from '../src/app/portal/pages/service/page-catalog.service';
import { PortalLayoutService } from '../src/app/portal/pages/service/portal-layout.service';

export async function pageHistoryFixture(portal: string, widgetId: string) {
   const uri = process.env.MONGODB_TEST_URI;
   if (!uri || !new URL(uri).pathname.startsWith('/bon3_history_test_')) {
      throw new Error(
         'Use an isolated bon3_history_test_ replica-set database'
      );
   }
   mongoose.set('transactionAsyncLocalStorage', true);
   const db = await mongoose.createConnection(uri).asPromise();
   const portals = db.model(PortalEntity.name, PortalSchema);
   const services = db.model(ServiceCategoryEntity.name, ServiceCategorySchema);
   const routes = db.model(RouteMetaEntity.name, RouteMetaSchema);
   const references = db.model(
      ReferenceCoordinationEntity.name,
      ReferenceCoordinationSchema
   );
   const audits = db.model(
      AdministrativeAuditEntity.name,
      AdministrativeAuditSchema
   );
   const layouts = new PortalLayoutRepositoryImpl(
      portals,
      services,
      {} as never
   );
   const pages = new PortalPageAdminRepositoryImpl(portals, services);
   const routeMeta = new RouteMetaRepositoryImpl(routes);
   const consistency = new ReferenceConsistencyRepositoryImpl(db, references);
   const history = new AdministrativeHistoryService(audits);
   const cache = { deletePrefix: () => Promise.resolve() };
   const catalog = new PageCatalogService(
      pages,
      routeMeta,
      consistency,
      cache as never,
      history
   );
   const authoring = new PortalLayoutService(
      layouts,
      pages,
      routeMeta,
      { exists: () => Promise.resolve(true) } as never,
      consistency,
      catalog,
      history
   );
   await Promise.all([
      portals.init(),
      services.init(),
      routes.init(),
      references.init(),
      audits.init()
   ]);
   await portals.collection.insertOne({
      portalName: portal,
      pages: [],
      routes: []
   });
   return {
      layouts,
      audits,
      routes,
      catalog,
      authoring,
      history,
      async close() {
         await portals.deleteOne({ portalName: portal });
         await routes.deleteMany({ portalName: portal });
         await audits.deleteMany({ portalName: portal });
         await references.deleteMany({
            $or: [
               { key: new RegExp(`^page:${portal}:`) },
               { key: `widget:${widgetId}` }
            ]
         });
         await db.close();
      }
   };
}
