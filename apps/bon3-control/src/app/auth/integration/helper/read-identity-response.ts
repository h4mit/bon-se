import { BadGatewayException } from '@nestjs/common';

// Covers a full realm profile or permission catalog and bounds decompressed data.
const MAX_RESPONSE_BYTES = 1024 * 1024;

export async function readIdentityResponse(
   response: Response,
   source: 'keycloak' | 'metati'
): Promise<Record<string, unknown> | null> {
   const reader = response.body?.getReader();
   if (!reader) return null;
   const chunks: Uint8Array[] = [];
   let size = 0;
   try {
      while (true) {
         const { done, value } = await reader.read();
         if (done) break;
         size += value.byteLength;
         if (size > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            throw new BadGatewayException(`${source}_response_too_large`);
         }
         chunks.push(value);
      }
   } finally {
      reader.releaseLock();
   }
   if (size === 0) return null;
   try {
      const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (body && typeof body === 'object' && !Array.isArray(body)) {
         return body as Record<string, unknown>;
      }
   } catch {
      // Upstream bodies can contain secrets. Do not expose parsing diagnostics.
   }
   throw new BadGatewayException(`${source}_response_invalid`);
}
