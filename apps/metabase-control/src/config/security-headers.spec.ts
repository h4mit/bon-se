import express = require('express');
import request = require('supertest');

import { securityHeaders } from './security-headers';

function app(production: boolean): express.Express {
   const instance = express();
   instance.use(securityHeaders(production));
   instance.get('/api/auth/portal/theme', (_req, res) => {
      res.json({ success: true });
   });
   return instance;
}

function directives(header: string | undefined): Map<string, string> {
   return new Map(
      (header ?? '')
         .split(';')
         .map(part => part.trim())
         .filter(Boolean)
         .map(part => {
            const [name, ...values] = part.split(/\s+/);
            return [name, values.join(' ')] as const;
         })
   );
}

describe('securityHeaders', () => {
   it('blocks cross-origin embedding of API resources in production', async () => {
      const response = await request(app(true)).get('/api/auth/portal/theme');

      expect(response.headers['cross-origin-resource-policy']).toBe(
         'same-origin'
      );
   });

   it('keeps cross-origin resources for emulator and LAN development', async () => {
      const response = await request(app(false)).get('/api/auth/portal/theme');

      expect(response.headers['cross-origin-resource-policy']).toBe(
         'cross-origin'
      );
   });

   it('sends an enforcing CSP that prevents clickjacking', async () => {
      const response = await request(app(true)).get('/api/auth/portal/theme');
      const policy = directives(response.headers['content-security-policy']);

      expect(response.headers['content-security-policy-report-only']).toBe(
         undefined
      );
      expect(policy.get('frame-ancestors')).toBe("'self'");
      expect(policy.get('default-src')).toBe("'self'");
      expect(policy.get('object-src')).toBe("'none'");
      expect(policy.get('base-uri')).toBe("'self'");
      expect(policy.get('script-src')).toBe("'self'");
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
   });

   it('never allows inline or evaluated scripts', async () => {
      const response = await request(app(true)).get('/api/auth/portal/theme');
      const header = response.headers['content-security-policy'] ?? '';

      expect(header).not.toContain("'unsafe-eval'");
      expect(directives(header).get('script-src')).not.toContain(
         "'unsafe-inline'"
      );
   });

   it('does not upgrade requests so local http Swagger keeps working', async () => {
      const response = await request(app(false)).get('/api/auth/portal/theme');

      expect(response.headers['content-security-policy']).not.toContain(
         'upgrade-insecure-requests'
      );
   });

   it('keeps the remaining hardening headers from helmet', async () => {
      const response = await request(app(true)).get('/api/auth/portal/theme');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['cross-origin-opener-policy']).toBe(
         'same-origin'
      );
      expect(response.headers['strict-transport-security']).toContain(
         'max-age='
      );
   });
});
