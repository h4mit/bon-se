import {
   BadRequestException,
   Injectable,
   UnauthorizedException
} from '@nestjs/common';
import type { PortalUserThemePreference } from '@metabase-workspace/control/contracts';
import { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import { resolvePortalThemes } from '../../../portal/catalog/policy/portal-theme.policy';
import { PortalSessionRepository } from '../../session/repository/portal-session.repository';
import type { PortalSessionOwner } from '../../session/types/portal-session.repository.types';
import { PortalUserThemeRepository } from '../repository/portal-user-theme.repository';

@Injectable()
export class PortalUserThemeService {
   constructor(
      private readonly preferences: PortalUserThemeRepository,
      private readonly sessions: PortalSessionRepository,
      private readonly portals: PortalCatalogService
   ) {}

   async current(sessionId: string): Promise<PortalUserThemePreference> {
      const owner = await this.owner(sessionId);
      const portal = await this.portals.get(owner.portalName);
      const configuration = resolvePortalThemes(portal.branding);
      const storedTheme = await this.preferences.find(owner);
      const supported = configuration.themes.some(
         theme => theme.name === storedTheme
      );
      const name =
         supported && storedTheme ? storedTheme : configuration.defaultTheme;
      if (storedTheme !== name) await this.preferences.save(owner, name);
      return { portalName: owner.portalName, name };
   }

   async select(
      sessionId: string,
      name: string
   ): Promise<PortalUserThemePreference> {
      const owner = await this.owner(sessionId);
      const portal = await this.portals.get(owner.portalName);
      const configuration = resolvePortalThemes(portal.branding);
      if (!configuration.themes.some(theme => theme.name === name)) {
         throw new BadRequestException('unsupported_portal_theme');
      }
      await this.preferences.save(owner, name);
      return { portalName: owner.portalName, name };
   }

   private async owner(sessionId: string): Promise<PortalSessionOwner> {
      const owner = await this.sessions.owner(sessionId);
      if (!owner) throw new UnauthorizedException('invalid_session');
      return owner;
   }
}
