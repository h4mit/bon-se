import type {
   MetapodPayload,
   MetapodChallenge,
   MetapodUsernameChallenge,
   MetapodLoginVerification,
   MetapodPasswordResetToken
} from '../types/metapod-payload.types';
import { BadGatewayException } from '@nestjs/common';
import type { MetapodTokenSet } from '@metabase-workspace/control/contracts';

const PORTAL_OTP_LENGTH = 5;

/** The first string value among `keys`, or `''`. */
export function stringField(
   payload: MetapodPayload,
   ...keys: string[]
): string {
   for (const key of keys) {
      const value = payload[key];
      if (typeof value === 'string') return value;
   }
   return '';
}

/** The first finite number among `keys`, or `fallback`. */
export function numberField(
   payload: MetapodPayload,
   fallback: number,
   ...keys: string[]
): number {
   for (const key of keys) {
      const value = payload[key];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
   }
   return fallback;
}

export function recordField(value: unknown): MetapodPayload {
   return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as MetapodPayload)
      : {};
}

export function stringArray(value: unknown): string[] {
   return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
}

/** An OTP challenge; its lifetime is clamped to 1–120 seconds. */
export function toChallenge(payload: MetapodPayload): MetapodChallenge {
   const challengeId = stringField(payload, 'challenge_id');
   if (!challengeId || challengeId.length > 512)
      throw new BadGatewayException('metapod_challenge_missing');
   return {
      challengeId,
      expiresIn: clamp(numberField(payload, 120, 'expires_in'), 1, 120),
      otpLength: PORTAL_OTP_LENGTH
   };
}

/** Username recovery uses the OTP length and cooldown supplied by Metapod. */
export function toUsernameChallenge(
   payload: MetapodPayload
): MetapodUsernameChallenge {
   const challenge = toChallenge(payload);
   return {
      ...challenge,
      otpLength: numberField(payload, challenge.otpLength, 'otp_length'),
      resendAfter: numberField(payload, 0, 'resend_after')
   };
}

/**
 * A login/refresh token set. `expires_in`, `refresh_expires_in` and
 * `token_type` are part of the Metapod contract, so a missing or invalid value
 * is rejected instead of being guessed.
 */
export function toTokenSet(payload: MetapodPayload): MetapodTokenSet {
   const accessToken = stringField(payload, 'access_token');
   const refreshToken = stringField(payload, 'refresh_token');
   if (!accessToken || !refreshToken)
      throw new BadGatewayException('metapod_token_missing');
   return {
      accessToken,
      refreshToken,
      expiresIn: requiredLifetime(payload, 'expires_in'),
      refreshExpiresIn: requiredLifetime(payload, 'refresh_expires_in'),
      tokenType: requiredString(payload, 'token_type'),
      idToken: stringField(payload, 'id_token') || undefined,
      scope: stringField(payload, 'scope') || undefined
   };
}

/**
 * A login OTP result. `password_change_required: true` carries no tokens,
 * only the one-time `password_change_token` for the forced first password.
 */
export function toLoginVerification(
   payload: MetapodPayload
): MetapodLoginVerification {
   if (payload['password_change_required'] !== true)
      return { kind: 'tokens', tokens: toTokenSet(payload) };
   const passwordChangeToken = stringField(payload, 'password_change_token');
   if (!passwordChangeToken || passwordChangeToken.length > 2048)
      throw new BadGatewayException('metapod_password_change_token_missing');
   return {
      kind: 'password_change_required',
      passwordChangeToken,
      expiresIn: clamp(numberField(payload, 300, 'expires_in'), 1, 600)
   };
}

/** A one-time reset token; its lifetime is clamped to 1–600 seconds. */
export function toResetToken(
   payload: MetapodPayload
): MetapodPasswordResetToken {
   const resetToken = stringField(payload, 'reset_token');
   if (!resetToken || resetToken.length > 2048)
      throw new BadGatewayException('metapod_reset_token_missing');
   return {
      resetToken,
      expiresIn: clamp(numberField(payload, 300, 'expires_in'), 1, 600)
   };
}

function requiredLifetime(payload: MetapodPayload, key: string): number {
   const value = numberField(payload, Number.NaN, key);
   if (!Number.isFinite(value) || value <= 0)
      throw new BadGatewayException('metapod_token_contract_invalid');
   return value;
}

function requiredString(payload: MetapodPayload, key: string): string {
   const value = stringField(payload, key).trim();
   if (!value) throw new BadGatewayException('metapod_token_contract_invalid');
   return value;
}

function clamp(value: number, min: number, max: number): number {
   return Math.min(Math.max(value, min), max);
}
