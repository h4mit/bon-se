export interface KeycloakRequest {
   method: 'GET' | 'POST';
   accessToken?: string;
   body?: Record<string, unknown>;
   form?: URLSearchParams;
}
