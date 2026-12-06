import { isRecord } from '@metabase-workspace/control/validators';

/**
 * The viewer as Metapod names them, from a token Control already holds. For
 * transaction labels only: it is not verified here, so never authorize with it.
 */
export function metapodUserLabels(token: string): Record<string, string> {
   const payload = tokenPayload(token);
   return {
      ...label('metabase.user.username', payload['preferred_username']),
      ...label('metabase.user.national_code', payload['national_code']),
      ...label('metabase.user.phone', payload['mobile'])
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
