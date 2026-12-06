import type { PortalSessionOwner } from '../../session/types/portal-session.repository.types';

/** The theme a portal user picked, per user and portal. */
export abstract class PortalUserThemeRepository {
   abstract find(owner: PortalSessionOwner): Promise<string | null>;

   abstract save(owner: PortalSessionOwner, themeName: string): Promise<void>;
}
