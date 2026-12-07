import {
   assertData,
   assertNoSensitiveAuthState,
   csrfCookie,
   expectStatus,
   required
} from './production-acceptance-http.mjs';
import {
   assertChallenge,
   checkMutatingIdentityFlowsWhenExplicitlyEnabled,
   closeOtpInput,
   readOtp,
   requestDelivery,
   resendWhenConfigured
} from './production-acceptance-otp.mjs';
const portal = required('ACCEPTANCE_PORTAL');
const locale = process.env.ACCEPTANCE_LOCALE ?? 'fa';
const page = process.env.ACCEPTANCE_PAGE ?? 'dashboard';
try {
   await checkPublicRuntime();
   await checkLoginWhenConfigured();
   await checkMutatingIdentityFlowsWhenExplicitlyEnabled(portal);
} finally {
   closeOtpInput();
}
process.stdout.write('Production acceptance checks passed.\n');

async function checkPublicRuntime() {
   await expectStatus('/api/healthz', 200, { securityHeaders: true });
   await expectStatus('/api/readyz', 200);
   const config = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/config`,
      200
   );
   assertData(config, 'runtime config');
   const authConfig = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/auth-config`,
      200
   );
   assertData(authConfig, 'auth config');
   const rendered = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/pages/${encodeURIComponent(page)}/rendered`,
      200
   );
   assertData(rendered, 'rendered page');
   await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/pages/${encodeURIComponent(page)}/rendered?preview=true`,
      403
   );
}

async function checkLoginWhenConfigured() {
   const username = process.env.ACCEPTANCE_LOGIN_USERNAME;
   const password = process.env.ACCEPTANCE_LOGIN_PASSWORD;
   if (!username && !password) return undefined;
   if (!username || !password) {
      throw new Error(
         'ACCEPTANCE_LOGIN_USERNAME and ACCEPTANCE_LOGIN_PASSWORD must be set together'
      );
   }

   const started = await requestDelivery('/api/auth/portal/start', {
      portal,
      body: { username, password }
   });
   assertChallenge(started, 'login start');
   await resendWhenConfigured('/api/auth/portal/resend-otp');

   const otp = await readOtp('ACCEPTANCE_LOGIN_OTP');
   if (!otp) {
      process.stdout.write(
         'Login challenge started. Use ACCEPTANCE_LOGIN_OTP=stdin on a new run to verify the delivered code.\n'
      );
      return undefined;
   }

   const verified = await expectStatus('/api/auth/portal/verify-otp', 201, {
      method: 'POST',
      body: { otp }
   });
   assertNoSensitiveAuthState(verified, 'login verify');
   const completion = assertData(verified, 'login verify');
   if (completion.passwordChangeRequired)
      throw new Error(
         'The acceptance login account requires a permanent password'
      );
   if (completion.ok !== true || Object.keys(completion).length !== 1)
      throw new Error(
         'login verify must return only the successful acknowledgement'
      );
   const me = await expectStatus('/api/auth/portal/me', 200);
   const identity = assertData(me, 'portal me');
   if (identity.portalName !== portal)
      throw new Error('portal me returned a different session portal');
   if (!['registered', 'verified'].includes(identity.kyc_level)) {
      throw new Error('portal me returned an unsupported kyc_level');
   }
   const csrf = csrfCookie();
   if (!csrf) throw new Error('authenticated session did not set b3_csrf');
   await expectStatus('/api/auth/portal/refresh', 201, {
      method: 'POST',
      csrf
   });
   await expectStatus('/api/auth/portal/logout', 403, {
      method: 'POST',
      portal
   });
   await expectStatus(
      '/api/auth/portal/logout',
      {
         401: 'invalid_session',
         403: 'portal_domain_denied',
         404: 'portal_not_found'
      },
      {
         method: 'POST',
         portal: portal === 'other-portal' ? 'second-portal' : 'other-portal',
         csrf: csrfCookie() ?? csrf
      }
   );
   const preserved = assertData(
      await expectStatus('/api/auth/portal/me', 200),
      'session after denied logout'
   );
   if (preserved.portalName !== portal)
      throw new Error('Rejected logout changed the active portal session');
   await expectStatus('/api/auth/portal/logout', 201, {
      method: 'POST',
      portal,
      csrf: csrfCookie() ?? csrf
   });
   await expectStatus('/api/auth/portal/me', 401);
}
