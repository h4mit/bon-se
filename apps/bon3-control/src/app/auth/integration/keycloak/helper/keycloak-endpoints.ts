/**
 * Realm-relative routes provided by the Bon3 extension and Keycloak OIDC.
 */
export function keycloakEndpoints() {
   return {
      loginStart: '/bon3/auth/login',
      otpVerify: '/bon3/auth/verify',
      otpResend: '/bon3/auth/resend',
      refresh: '/protocol/openid-connect/token',
      logout: '/protocol/openid-connect/logout',
      me: '/bon3/me',
      permissionCatalog: '/bon3/authz/catalog',
      checkCredentials: '/bon3/me/check-credentials',
      changePassword: '/bon3/me/change-password',
      register: '/bon3/auth/register',
      registerVerify: '/bon3/auth/register/verify',
      registerResend: '/bon3/auth/register/resend',
      passwordResetStart: '/bon3/auth/password/forgot',
      usernameForgot: '/bon3/auth/username/forgot',
      usernameForgotVerify: '/bon3/auth/username/forgot/verify',
      passwordResetVerify: '/bon3/auth/password/forgot/verify',
      passwordResetResend: '/bon3/auth/password/forgot/resend',
      passwordResetComplete: '/bon3/auth/password/forgot/reset',
      firstPassword: '/bon3/auth/password/first'
   } as const;
}
