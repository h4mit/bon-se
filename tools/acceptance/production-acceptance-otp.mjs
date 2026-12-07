import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import {
   assertData,
   assertNoSensitiveAuthState,
   expectStatus,
   required
} from './production-acceptance-http.mjs';
let otpInput;
let otpLines;
let nextDeliveryAt = 0;
export async function checkMutatingIdentityFlowsWhenExplicitlyEnabled(portal) {
   if (process.env.ACCEPTANCE_ENABLE_MUTATING_AUTH !== 'true') return undefined;
   const username = required('ACCEPTANCE_TEST_USERNAME');
   const phone = required('ACCEPTANCE_TEST_PHONE');
   const nationalCode = required('ACCEPTANCE_TEST_NATIONAL_CODE');
   const password = required('ACCEPTANCE_TEST_PASSWORD');

   const registration = await requestDelivery('/api/auth/portal/register', {
      portal,
      body: {
         username,
         phone,
         nationalCode,
         password,
         passwordConfirmation: password
      }
   });
   assertChallenge(registration, 'registration start');
   await resendWhenConfigured('/api/auth/portal/register/resend');
   const registrationOtp = await readOtp('ACCEPTANCE_REGISTER_OTP');
   if (registrationOtp) {
      await expectStatus('/api/auth/portal/register/verify', 201, {
         method: 'POST',
         body: { otp: registrationOtp }
      });
   }

   const reset = await requestDelivery(
      '/api/auth/portal/password-reset/start',
      {
         portal,
         body: { phone, nationalCode }
      }
   );
   assertChallenge(reset, 'password-reset start');
   await resendWhenConfigured('/api/auth/portal/password-reset/resend');
   const resetOtp = await readOtp('ACCEPTANCE_RESET_OTP');
   if (resetOtp) {
      const verified = await expectStatus(
         '/api/auth/portal/password-reset/verify',
         201,
         {
            method: 'POST',
            body: { otp: resetOtp }
         }
      );
      assertNoSensitiveAuthState(verified, 'password-reset verify');
      await expectStatus('/api/auth/portal/password-reset/complete', 201, {
         method: 'POST',
         body: { password: required('ACCEPTANCE_NEW_PASSWORD') }
      });
   }
}

export async function resendWhenConfigured(path) {
   if (process.env.ACCEPTANCE_TEST_RESEND === 'true') {
      await requestDelivery(path);
   }
}

export async function requestDelivery(path, options = {}) {
   // All Bon3 challenge types share the same 30-second per-number cooldown.
   const remaining = nextDeliveryAt - Date.now();
   if (remaining > 0) await delay(remaining);
   const response = await expectStatus(path, 201, {
      ...options,
      method: 'POST'
   });
   nextDeliveryAt = Date.now() + 31_000;
   return response;
}

export function assertChallenge(response, label) {
   assertNoSensitiveAuthState(response, label);
   if (assertData(response, label).otpLength !== 5)
      throw new Error(`${label} did not announce five-digit OTPs`);
}

export async function readOtp(name) {
   let otp = process.env[name];
   if (otp === 'stdin') {
      if (!otpInput) {
         // Consume each SMS separately. Keep typed digits out of terminal logs.
         otpInput = createInterface({
            input: process.stdin,
            output: new Writable({
               write(_chunk, _encoding, done) {
                  done();
               }
            }),
            terminal: Boolean(process.stdin.isTTY)
         });
         otpLines = otpInput[Symbol.asyncIterator]();
      }
      process.stderr.write(`Enter the current five-digit SMS for ${name}:\n`);
      const next = await otpLines.next();
      if (next.done) throw new Error(`No code was supplied for ${name}`);
      otp = next.value.trim();
   }
   if (otp !== undefined && !/^\d{5}$/.test(otp))
      throw new Error(`${name} must contain five digits`);
   return otp;
}

export function closeOtpInput() {
   otpInput?.close();
}
