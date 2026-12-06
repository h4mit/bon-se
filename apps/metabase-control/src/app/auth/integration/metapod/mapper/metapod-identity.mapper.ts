import { BadGatewayException } from '@nestjs/common';
import type {
   MetapodIdentity,
   PortalProfilePolicy
} from '@metabase-workspace/control/contracts';
import {
   recordField,
   stringArray,
   stringField
} from '../helper/metapod-payload';
import type { MetapodPayload } from '../types/metapod-payload.types';
import {
   METAPOD_RESOURCE_TYPES,
   resourcePermissions
} from '../helper/metapod-permissions';

/**
 * Maps a Metapod `/me` profile (falling back to the access token's claims)
 * to the portal identity: subject, phone, roles, groups, page/widget
 * permissions and the KYC level decided by the portal's profile policy.
 */
export function toMetapodIdentity(
   profile: MetapodPayload,
   accessToken: string,
   policy?: PortalProfilePolicy
): MetapodIdentity {
   const claims = jwtClaims(accessToken);
   const attributes = recordField(profile['attributes']);
   const subject =
      stringField(profile, 'subject', 'sub', 'id') ||
      stringField(claims, 'sub');
   const phone =
      stringField(profile, 'phone', 'phone_number') ||
      stringField(attributes, 'mobile', 'parent_phone_number') ||
      stringField(profile, 'username') ||
      stringField(claims, 'phone_number');
   if (!subject || !phone)
      throw new BadGatewayException('metapod_profile_invalid');
   const realmAccess = claims['realm_access'] as
      { roles?: unknown } | undefined;
   const kycLevel = accessLevel(profile, policy);
   return {
      subject,
      phone,
      roles: stringArray(profile['roles'] ?? realmAccess?.roles),
      groups: stringArray(profile['branches'] ?? profile['groups']),
      permissions: profilePermissions(profile),
      kycLevel:
         kycLevel === 'registered' || kycLevel === 'verified'
            ? kycLevel
            : undefined,
      email:
         stringField(profile, 'email') ||
         stringField(claims, 'email') ||
         undefined,
      displayName:
         stringField(profile, 'display_name', 'name') ||
         stringField(claims, 'name') ||
         undefined
   };
}

/**
 * Without a policy, Metapod's own `kyc_level`; with one, the value at the
 * policy's decision path matched against its verified/registered values.
 */
function accessLevel(
   profile: MetapodPayload,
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

function pathValue(value: MetapodPayload, path: string): unknown {
   return path
      .split('.')
      .reduce<unknown>(
         (current, segment) =>
            current && typeof current === 'object'
               ? (current as MetapodPayload)[segment]
               : undefined,
         value
      );
}

/**
 * A flat permission list, or the page/widget resource map flattened to
 * `type:resource:scope`. Any page/widget grant implies `pages.read`.
 */
function profilePermissions(profile: MetapodPayload): string[] {
   const permissions = profile['permissions'];
   if (Array.isArray(permissions)) return stringArray(permissions);
   const result = METAPOD_RESOURCE_TYPES.flatMap(type =>
      resourcePermissions(permissions, type)
   );
   return result.length > 0 ? [...result, 'pages.read'] : [];
}

/** The unverified payload of a JWT (identity hints only, never trusted). */
function jwtClaims(token: string): MetapodPayload {
   try {
      const payload = token.split('.')[1];
      return payload
         ? (JSON.parse(
              Buffer.from(payload, 'base64url').toString('utf8')
           ) as MetapodPayload)
         : {};
   } catch {
      return {};
   }
}
