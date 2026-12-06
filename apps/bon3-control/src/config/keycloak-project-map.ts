import {
   isPortalName,
   isRecord,
   normalizePortalName
} from '@bon3/control-validators';

const INVALID_PROJECT_MAP =
   'BON3_KEYCLOAK_PROJECT_MAP must be a JSON object mapping canonical portal slugs to canonical Keycloak projects';

export function keycloakProjectMap(): ReadonlyMap<string, string> {
   const mapping = new Map<string, string>();
   const raw = process.env.BON3_KEYCLOAK_PROJECT_MAP;
   if (raw === undefined) return mapping;

   let configured: unknown;
   try {
      configured = JSON.parse(raw);
   } catch {
      throw new Error(INVALID_PROJECT_MAP);
   }
   if (!isRecord(configured)) throw new Error(INVALID_PROJECT_MAP);

   for (const [portal, project] of Object.entries(configured)) {
      if (
         !isPortalName(portal) ||
         portal !== normalizePortalName(portal) ||
         !isPortalName(project) ||
         project !== normalizePortalName(project)
      ) {
         throw new Error(INVALID_PROJECT_MAP);
      }
      mapping.set(portal, project);
   }

   return mapping;
}
