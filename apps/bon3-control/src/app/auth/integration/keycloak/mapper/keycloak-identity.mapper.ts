import { BadGatewayException } from '@nestjs/common';
import type {
   KeycloakIdentity,
   PortalProfilePolicy
} from '@bon3/control-contracts';
import {
   recordField,
   stringArray,
   stringField
} from '../helper/keycloak-payload';
import type { KeycloakPayload } from '../types/keycloak-payload.types';
import {
   KEYCLOAK_RESOURCE_TYPES,
   resourcePermissions
} from '../helper/keycloak-permissions';

/**
 * Maps a Keycloak `/me` profile
 * to the portal identity: subject, phone, roles, groups, page/widget
 * permissions and the KYC level decided by the portal's profile policy.
 */
export function toKeycloakIdentity(
   profile: KeycloakPayload,
   policy?: PortalProfilePolicy
): KeycloakIdentity {
   const attributes = recordField(profile['attributes']);
   const subject = stringField(profile, 'subject', 'sub', 'id');
   const phone =
      stringField(profile, 'phone', 'phone_number') ||
      stringField(attributes, 'mobile', 'parent_phone_number');
   if (!subject || !phone)
      throw new BadGatewayException('keycloak_profile_invalid');
   const kycLevel = accessLevel(profile, policy);
   return {
      subject,
      phone,
      roles: stringArray(profile['roles']),
      groups: stringArray(profile['branches'] ?? profile['groups']),
      permissions: profilePermissions(profile),
      kycLevel:
         kycLevel === 'registered' || kycLevel === 'verified'
            ? kycLevel
            : undefined,
      email: stringField(profile, 'email') || undefined,
      displayName: stringField(profile, 'display_name', 'name') || undefined
   };
}

/**
 * Without a policy, Keycloak's own `kyc_level`; with one, the value at the
 * policy's decision path matched against its verified/registered values.
 */
function accessLevel(
   profile: KeycloakPayload,
   policy?: PortalProfilePolicy
): string {
   if (!policy) return stringField(profile, 'kyc_level').trim().toLowerCase();
   const raw = pathValue(profile, policy.decisionPath);
   const value =
      raw === undefined || raw === null ? '' : String(raw).trim().toLowerCase();
   if (policy.verifiedValues.some(item => item.toLowerCase() === value))
      return 'verified';
   if (policy.registeredValues.some(item => item.toLowerCase() === value))
      return 'registered';
   return '';
}

function pathValue(value: KeycloakPayload, path: string): unknown {
   return path
      .split('.')
      .reduce<unknown>(
         (current, segment) =>
            current && typeof current === 'object'
               ? (current as KeycloakPayload)[segment]
               : undefined,
         value
      );
}

/**
 * A flat permission list, or the page/widget resource map flattened to
 * `type:resource:scope`. Any page/widget grant implies `pages.read`.
 */
function profilePermissions(profile: KeycloakPayload): string[] {
   const permissions = profile['permissions'];
   if (Array.isArray(permissions)) return stringArray(permissions);
   const result = KEYCLOAK_RESOURCE_TYPES.flatMap(type =>
      resourcePermissions(permissions, type)
   );
   return result.length > 0 ? [...result, 'pages.read'] : [];
}
