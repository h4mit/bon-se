import { validateWidgetRuntime } from '../policy/widget-runtime.policy';
import type {
   UploadedWidgetArtifact,
   WidgetDeletionPayload
} from '../types/widget-release.service.types';
import {
   BadRequestException,
   Injectable,
   Logger,
   NotFoundException
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type {
   WidgetRelease,
   WidgetReleaseChannel,
   WidgetReleaseStatus
} from '@bon3/control-contracts';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import {
   AUTHENTICATION_WIDGET_MAX_BUNDLE_BYTES,
   authenticationReleaseProblems
} from '../../../widgets/policy/authentication-widget-release.policy';
import { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import { WidgetVersionRepository } from '../../../widgets/repository/widget-version.repository';
import { publicAssetUrl } from '../../../widgets/repository/widget-release.repository.impl';
import { PortalPageAdminRepository } from '../../pages/repository/portal-page-admin.repository';
import { SERVICE_MENU_CACHE_PREFIX } from '../../service-hub/helper/service-category-cache';
import type { UploadDto, WidgetReleaseDto } from '../dto/widget-release.dto';
import { WidgetBindingRepository } from '../repository/widget-binding.repository';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import { widgetReferenceKey } from '../../../shared/reference-consistency/helper/reference-resource-key';

/**
 * Widget release lifecycle. An active release is connected to the services it
 * declares in `serviceKeys`; a widget that a service still points at cannot
 * be paused, archived or deleted; an active authentication widget must be
 * complete. Every change invalidates the cached service menus.
 */
@Injectable()
export class WidgetReleaseService {
   constructor(
      private readonly releases: WidgetReleaseRepository,
      private readonly services: ServiceContractRepository,
      private readonly pages: PortalPageAdminRepository,
      private readonly versions: WidgetVersionRepository,
      private readonly bindings: WidgetBindingRepository,
      private readonly storage: ObjectStorageService,
      private readonly cache: RedisJsonCacheService,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly logger: Logger
   ) {}

   async save(dto: WidgetReleaseDto): Promise<void> {
      const release = toRelease(dto);
      await this.assertStatusAllowed(release.widgetId, release.status);
      for (const serviceKey of release.serviceKeys) {
         await this.services.get(serviceKey);
      }
      assertAuthenticationReady(release);
      await this.consistency.withResourceWrite(
         widgetReferenceKey(release.widgetId),
         () => Promise.resolve([]),
         async () => {
            await this.releases.upsert(release);
            await this.connectServices(release);
         }
      );
      await this.invalidateMenus();
   }

   /** Stores a build artifact and returns what a release needs to load it. */
   async uploadArtifact(
      dto: UploadDto,
      artifact: StoredUploadFile | undefined
   ): Promise<UploadedWidgetArtifact> {
      if (!artifact) throw new BadRequestException('invalid_widget_artifact');
      validateWidgetRuntime(artifact);
      if (
         dto.kind === 'authentication' &&
         artifact.buffer.length > AUTHENTICATION_WIDGET_MAX_BUNDLE_BYTES
      ) {
         throw new BadRequestException('authentication_widget_too_large');
      }
      const uploaded = await this.storage.uploadObject(
         `widgets/${dto.widgetId}/${dto.version}`,
         artifact
      );
      const hash = createHash('sha256')
         .update(artifact.buffer)
         .digest('base64');
      return {
         widgetId: dto.widgetId,
         version: dto.version,
         elementTag: defaultElementTag(dto.widgetId),
         buildUrl: publicAssetUrl(uploaded.key),
         integrity: `sha256-${hash}`,
         artifactKey: uploaded.key
      };
   }

   async setChannel(
      widgetId: string,
      version: string,
      channel: WidgetReleaseChannel
   ): Promise<void> {
      await this.consistency.withActive(
         [widgetReferenceKey(widgetId)],
         async () => {
            if (!(await this.releases.setChannel(widgetId, version, channel))) {
               throw new NotFoundException('release_not_found');
            }
         }
      );
      await this.invalidateMenus();
   }

   async setStatus(
      widgetId: string,
      version: string,
      status: WidgetReleaseStatus
   ): Promise<void> {
      await this.consistency.withActive(
         [widgetReferenceKey(widgetId)],
         async () => {
            await this.assertStatusAllowed(widgetId, status);
            const release =
               status === 'active'
                  ? await this.releases.get(widgetId, version)
                  : null;
            if (release) assertAuthenticationReady({ ...release, status });
            await this.releases.setStatus(widgetId, version, status);
            if (release) {
               await this.connectServices({
                  ...release,
                  serviceKeys: release.serviceKeys ?? [],
                  status
               });
            }
         }
      );
      await this.invalidateMenus();
   }

   /** Deletes an unused release together with its stored artifacts. */
   async delete(widgetId: string, version: string): Promise<void> {
      const key = widgetReferenceKey(widgetId);
      const claim = await this.consistency.beginDeletion<WidgetDeletionPayload>(
         key,
         async () => {
            await this.assertWidgetUnused(widgetId);
            const release = await this.releases.get(widgetId, version);
            if (!release) throw new NotFoundException('release_not_found');
            return {
               widgetId,
               version,
               artifactKeys: [
                  release.artifactKey,
                  release.artifactKeyFa,
                  release.metadataArtifactKey
               ].filter(Boolean)
            };
         }
      );
      if (
         claim.payload?.widgetId !== widgetId ||
         claim.payload?.version !== version
      ) {
         if (claim.completed) throw new NotFoundException('release_not_found');
         throw new BadRequestException('widget_deletion_in_progress');
      }
      if (claim.completed) return undefined;
      for (const artifactKey of claim.payload.artifactKeys) {
         await this.storage.deleteObject(artifactKey);
      }
      await this.consistency.finishDeletion(
         key,
         claim.operationId,
         (await this.releases.list(widgetId)).some(
            release => release.version !== version
         )
            ? 'active'
            : 'deleted',
         async () => {
            await this.releases.delete(widgetId, version);
            await this.versions.delete(widgetId, version);
            const remains = await this.releases.exists(widgetId);
            if (!remains) await this.bindings.deleteByWidgetId(widgetId);
            return undefined;
         }
      );
      await this.invalidateMenus();
   }

   private async assertWidgetUnused(widgetId: string): Promise<void> {
      if (await this.pages.isAuthenticationWidgetInUse(widgetId))
         throw new BadRequestException('widget_used_for_authentication');
      if (await this.pages.isWidgetInUse(widgetId))
         throw new BadRequestException('widget_used_in_pages');
      if (await this.services.isWidgetInUse(widgetId))
         throw new BadRequestException('widget_used_in_services');
   }

   private async assertStatusAllowed(
      widgetId: string,
      status: WidgetReleaseStatus
   ): Promise<void> {
      if (
         status !== 'active' &&
         (await this.services.isWidgetInUse(widgetId))
      ) {
         throw new BadRequestException('widget_used_in_services');
      }
   }

   /**
    * Lets an active release call the services it declares. Owners are only
    * added: links removed or added by hand in the registry stay as they are.
    */
   private async connectServices(release: WidgetRelease): Promise<void> {
      if (release.status === 'active' && release.serviceKeys.length !== 0) {
         const connected = await this.services.addOwner(
            release.serviceKeys,
            release.widgetId
         );
         if (connected > 0) {
            this.logger.log(
               `Widget "${release.widgetId}" connected to services [${release.serviceKeys.join(', ')}]`
            );
         }
      }
   }

   private async invalidateMenus(): Promise<void> {
      await this.cache
         .deletePrefix(SERVICE_MENU_CACHE_PREFIX)
         .catch(() => undefined);
   }
}

function assertAuthenticationReady(release: WidgetRelease): void {
   if (release.kind === 'authentication' && release.status === 'active') {
      const problems = authenticationReleaseProblems(release);
      if (problems.length > 0) {
         throw new BadRequestException({
            code: 'authentication_widget_release_invalid',
            details: { problems }
         });
      }
   }
}

function toRelease(dto: WidgetReleaseDto): WidgetRelease {
   return {
      widgetId: dto.widgetId,
      version: dto.version,
      kind: dto.kind ?? 'content',
      displayName: dto.displayName ?? dto.widgetId,
      logoUrl: dto.logoUrl ?? '',
      elementTag: dto.elementTag ?? defaultElementTag(dto.widgetId),
      buildUrl: dto.buildUrl,
      integrity: dto.integrity ?? '',
      artifactKey: dto.artifactKey ?? '',
      buildUrlFa: dto.buildUrlFa ?? '',
      integrityFa: dto.integrityFa ?? '',
      artifactKeyFa: dto.artifactKeyFa ?? '',
      metadataUrl: dto.metadataUrl ?? '',
      metadataIntegrity: dto.metadataIntegrity ?? '',
      metadataArtifactKey: dto.metadataArtifactKey ?? '',
      channel: dto.channel ?? 'stable',
      status: dto.status ?? 'active',
      rolloutPercent: dto.rolloutPercent ?? 0,
      serviceKeys: dto.serviceKeys ?? [],
      config: dto.config ?? {},
      serviceRoutes: dto.serviceRoutes ?? {}
   };
}

/** `b3w-` prefixed custom element name derived from the widget id. */
function defaultElementTag(widgetId: string): string {
   const clean = widgetId
      .trim()
      .toLowerCase()
      .replace(/^widget[._\s-]+/, '')
      .replace(/[._\s]+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
   return clean.startsWith('b3w-') ? clean : `b3w-${clean}`;
}
