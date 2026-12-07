import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { OMNI_CHANNELS, type OmniChannel } from '@bon3/control-contracts';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

export const BROWSER_CHANNELS = new Set<OmniChannel>([
   'web',
   'pwa',
   'android',
   'ios'
]);

export function resolveChannel(req: Request): OmniChannel {
   const production = process.env.NODE_ENV === 'production';
   const trustedHeader = req.headers['x-bon3-channel'];
   const developmentHeader = trustedHeader ?? req.headers['x-bon3-dev-channel'];
   const raw = production
      ? (trustedHeader ?? 'web')
      : (developmentHeader ?? req.query.channel ?? 'web');
   const value = Array.isArray(raw) ? raw[0] : String(raw);
   if (!OMNI_CHANNELS.includes(value as OmniChannel))
      throw new BadRequestException('invalid_channel');
   if (production && !BROWSER_CHANNELS.has(value as OmniChannel)) {
      assertTrustedGateway(req);
   }
   return value as OmniChannel;
}

function assertTrustedGateway(req: Request): void {
   const expected = requiredEnvironmentVariable('BON3_GATEWAY_SHARED_SECRET');
   const raw = req.headers['x-bon3-gateway-secret'];
   const actual = Array.isArray(raw) ? raw[0] : String(raw ?? '');
   const expectedBytes = Buffer.from(expected);
   const actualBytes = Buffer.from(actual);
   if (
      expectedBytes.length < 32 ||
      expectedBytes.length !== actualBytes.length ||
      !timingSafeEqual(expectedBytes, actualBytes)
   ) {
      throw new BadRequestException('untrusted_channel_header');
   }
}
