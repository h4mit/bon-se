import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
   WidgetKind,
   WidgetRelease,
   WidgetReleaseChannel,
   WidgetReleaseStatus
} from '@metabase-workspace/control/contracts';
import { WidgetReleaseEntity } from '../schema/index';
import { preferredRelease } from '../policy/widget-release.policy';
import { WidgetReleaseRepository } from './widget-release.repository';

@Injectable()
export class WidgetReleaseRepositoryImpl implements WidgetReleaseRepository {
   constructor(
      @InjectModel(WidgetReleaseEntity.name)
      private readonly model: Model<WidgetReleaseEntity>
   ) {}

   async list(widgetId?: string): Promise<WidgetReleaseEntity[]> {
      const releases = await this.model
         .find(widgetId ? { widgetId } : {})
         .sort({ widgetId: 1, createdAt: -1 })
         .lean()
         .exec();
      return releases.map(withPublicAssetUrls);
   }

   async active(
      widgetId: string,
      kind?: WidgetKind
   ): Promise<WidgetReleaseEntity | null> {
      const releases = await this.model
         .find({ widgetId, status: 'active', ...(kind ? { kind } : {}) })
         .sort({ createdAt: -1 })
         .lean()
         .exec();
      const release = preferredRelease(releases);
      return release ? withPublicAssetUrls(release) : null;
   }

   async get(
      widgetId: string,
      version: string
   ): Promise<WidgetReleaseEntity | null> {
      const release = await this.model
         .findOne({ widgetId, version })
         .lean()
         .exec();
      return release ? withPublicAssetUrls(release) : null;
   }

   async upsert(release: WidgetRelease): Promise<void> {
      await this.model.updateOne(
         { widgetId: release.widgetId, version: release.version },
         { $set: release },
         { upsert: true }
      );
   }

   async setChannel(
      widgetId: string,
      version: string,
      channel: WidgetReleaseChannel
   ): Promise<boolean> {
      // Promote first: a missing target must not demote the current holder,
      // and a failure between the writes leaves two holders, which
      // `preferredRelease` still resolves until the call is retried.
      const promoted = await this.model.updateOne(
         { widgetId, version },
         { $set: { channel } }
      );
      if (promoted.matchedCount === 0) return false;
      await this.model.updateMany(
         { widgetId, channel, version: { $ne: version } },
         { $set: { channel: 'canary' } }
      );
      return true;
   }

   async setStatus(
      widgetId: string,
      version: string,
      status: WidgetReleaseStatus
   ): Promise<void> {
      await this.model.updateOne({ widgetId, version }, { $set: { status } });
   }

   async delete(widgetId: string, version: string): Promise<void> {
      await this.model.deleteOne({ widgetId, version });
   }

   async exists(widgetId: string): Promise<boolean> {
      return (await this.model.exists({ widgetId })) !== null;
   }
}

/** Artifacts in object storage are served through the public asset route. */
function withPublicAssetUrls(
   release: WidgetReleaseEntity
): WidgetReleaseEntity {
   return {
      ...release,
      buildUrl: assetUrl(release.artifactKey, release.buildUrl),
      buildUrlFa: assetUrl(release.artifactKeyFa, release.buildUrlFa),
      metadataUrl: assetUrl(release.metadataArtifactKey, release.metadataUrl)
   };
}

export function publicAssetUrl(artifactKey: string): string {
   return `/api/assets/${encodeURIComponent(artifactKey)}`;
}

function assetUrl(artifactKey: string, storedUrl: string): string {
   return artifactKey ? publicAssetUrl(artifactKey) : storedUrl;
}
