import {
   ConflictException,
   Injectable,
   ServiceUnavailableException
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { PortalCatalog } from '@metabase-workspace/control/contracts';
import { PortalEntity } from '../../schema/index';
import { PortalCatalogRepository } from './portal-catalog.repository';

@Injectable()
export class PortalCatalogRepositoryImpl implements PortalCatalogRepository {
   constructor(
      @InjectModel(PortalEntity.name)
      private readonly model: Model<PortalEntity>,
      @InjectConnection() private readonly connection: Connection
   ) {}

   async list(): Promise<PortalEntity[]> {
      return this.model
         .find({ portalName: { $ne: 'default' } })
         .sort({ portalName: 1 })
         .lean()
         .exec();
   }

   async findByName(portalName: string): Promise<PortalEntity | null> {
      return this.findRecord(portalName);
   }

   async exists(portalName: string): Promise<boolean> {
      return Boolean(
         await this.model.exists({ portalName: nameFilter(portalName) })
      );
   }

   async findActiveByDomain(hostname: string): Promise<PortalEntity | null> {
      return this.model
         .findOne({
            domains: { $regex: new RegExp(`^${escapeRegExp(hostname)}$`, 'i') },
            status: 'active'
         })
         .lean();
   }

   async isDomainTaken(
      portalName: string,
      domains: readonly string[]
   ): Promise<boolean> {
      const existing = await this.findRecord(portalName);
      const duplicate = await this.model
         .findOne({
            ...(existing?._id
               ? { _id: { $ne: existing._id } }
               : { portalName: { $ne: portalName } }),
            domains: { $in: domains }
         })
         .lean();
      return duplicate !== null;
   }

   async save(portal: PortalCatalog): Promise<void> {
      const existing = await this.findRecord(portal.portalName);
      await this.model.updateOne(
         existing?._id
            ? { _id: existing._id }
            : { portalName: portal.portalName },
         {
            $set: portal,
            $setOnInsert: {
               routes: existing?.routes ?? [],
               pages: existing?.pages ?? []
            }
         },
         { upsert: true }
      );
   }

   async deleteEmpty(portalName: string): Promise<boolean> {
      const portal = await this.findRecord(portalName);
      if (!portal) return false;
      const database = this.connection.db;
      if (!database)
         throw new ServiceUnavailableException('database_unavailable');
      const collections = [
         'routemetaentities',
         'servicecategoryentities',
         'widgetbindingentities',
         'authsessionentities',
         'portal_user_themes',
         'portal_communications',
         'portal_communication_counters'
      ];
      const hasReferences =
         (portal.pages?.length ?? 0) > 0 ||
         (portal.routes?.length ?? 0) > 0 ||
         (
            await Promise.all(
               collections.map(async name =>
                  database
                     .collection(name)
                     .findOne(
                        { portalName: portal.portalName },
                        { projection: { _id: 1 } }
                     )
               )
            )
         ).some(Boolean);
      if (hasReferences) throw new ConflictException('portal_has_references');
      const result = await this.model.deleteOne({ _id: portal._id });
      return result.deletedCount === 1;
   }

   async setFavicon(portalName: string, assetId: string): Promise<boolean> {
      const result = await this.model.updateOne(
         { portalName: nameFilter(portalName) },
         {
            $set: {
               'branding.favicon': assetId,
               'branding.assetKeys.favicon': assetId
            }
         }
      );
      return result.matchedCount > 0;
   }

   private findRecord(portalName: string) {
      return this.model.findOne({ portalName: nameFilter(portalName) }).lean();
   }
}

function nameFilter(portalName: string): RegExp {
   return new RegExp(`^${escapeRegExp(portalName)}$`, 'i');
}

function escapeRegExp(value: string): string {
   return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
