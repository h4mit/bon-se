import { isRecord } from '@bon3/control-validators';

/**
 * The viewer as Keycloak names them, from a token Control already holds. For
 * transaction labels only: it is not verified here, so never authorize with it.
 */
export function keycloakUserLabels(token: string): Record<string, string> {
   const payload = tokenPayload(token);
   return {
      ...label('bon3.user.username', payload['preferred_username']),
      ...label('bon3.user.national_code', payload['national_code']),
      ...label('bon3.user.phone', payload['mobile'])
   };
}

function tokenPayload(token: string): Record<string, unknown> {
   try {
      const decoded: unknown = JSON.parse(
         Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8')
      );
      return isRecord(decoded) ? decoded : {};
   } catch {
      return {};
   }
}

function label(name: string, value: unknown): Record<string, string> {
   return typeof value === 'string' && value ? { [name]: value } : {};
}
