/**
 * Metapod API paths. They are part of the Metapod contract, not deployment
 * configuration: only `METAPOD_BASE_URL` differs between environments.
 */
export function metapodEndpoints() {
   return {
      loginStart: '/api/metapod/v1/auth/login',
      otpVerify: '/api/metapod/v1/auth/verify',
      otpResend: '/api/metapod/v1/auth/resend',
      refresh: '/api/metapod/v1/auth/refresh',
      logout: '/api/metapod/v1/auth/logout',
      me: '/api/metapod/v1/me',
      permissionCatalog: '/api/metapod/v1/authz/catalog',
      checkCredentials: '/api/metapod/v1/me/check-credentials',
      changePassword: '/api/metapod/v1/me/change-password',
      register: '/api/metapod/v1/auth/register',
      registerVerify: '/api/metapod/v1/auth/register/verify',
      registerResend: '/api/metapod/v1/auth/register/resend',
      passwordResetStart: '/api/metapod/v1/auth/password/forgot',
      usernameForgot: '/api/metapod/v1/auth/username/forgot',
      usernameForgotVerify: '/api/metapod/v1/auth/username/forgot/verify',
      passwordResetVerify: '/api/metapod/v1/auth/password/forgot/verify',
      passwordResetResend: '/api/metapod/v1/auth/password/forgot/resend',
      passwordResetComplete: '/api/metapod/v1/auth/password/forgot/reset',
      firstPassword: '/api/metapod/v1/auth/password/first'
   } as const;
}
