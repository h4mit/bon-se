import express = require('express');
import request = require('supertest');

import {
   clientContextFromRequest,
   clientForwardingHeaders
} from '../helper/client-forwarding';

describe('client forwarding', () => {
   it('forwards the gateway-resolved client, not the spoofable chain', async () => {
      // One trusted hop (APISIX): the right-most X-Forwarded-For entry is the
      // client the gateway saw; earlier entries are attacker controlled.
      const app = express();
      app.set('trust proxy', 1);
      app.get('/', (req, res) => {
         res.json(clientForwardingHeaders(clientContextFromRequest(req)));
      });

      const response = await request(app)
         .get('/')
         .set('Host', 'portal.example.test')
         .set('X-Forwarded-For', '1.1.1.1, 203.0.113.7')
         .set('X-Forwarded-Proto', 'https')
         .set('X-Forwarded-Host', 'portal.example.test')
         .set('User-Agent', 'Mozilla/5.0 (Linux; Android 14) Chrome/140');

      expect(response.body).toEqual({
         'x-forwarded-for': '203.0.113.7',
         'x-real-ip': '203.0.113.7',
         'x-forwarded-proto': 'https',
         'x-forwarded-host': 'portal.example.test',
         forwarded: 'for="203.0.113.7";proto=https;host="portal.example.test"',
         'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/140'
      });
   });

   it('ignores forwarding headers when no proxy is trusted', async () => {
      const app = express();
      app.get('/', (req, res) => {
         res.json(clientContextFromRequest(req));
      });

      const response = await request(app)
         .get('/')
         .set('X-Forwarded-For', '1.1.1.1')
         .set('X-Forwarded-Proto', 'https');

      expect(response.body.ip).not.toBe('1.1.1.1');
      expect(response.body.protocol).toBe('http');
   });

   it('unwraps IPv4-mapped addresses and brackets IPv6 in Forwarded', () => {
      expect(
         clientContextFromRequest({ ip: '::ffff:10.20.30.40', headers: {} }).ip
      ).toBe('10.20.30.40');
      expect(
         clientForwardingHeaders(
            clientContextFromRequest({ ip: '2001:db8::1', headers: {} })
         ).forwarded
      ).toBe('for="[2001:db8::1]"');
   });

   it('drops malformed values instead of forwarding them', () => {
      const client = clientContextFromRequest({
         ip: 'not-an-ip',
         hostname: 'evil.example"; for=1.1.1.1',
         protocol: 'javascript',
         headers: { 'user-agent': 'agent\r\nX-Injected: 1 مرورگر' }
      });

      expect(client).toEqual({
         ip: undefined,
         protocol: undefined,
         host: undefined,
         userAgent: 'agentX-Injected: 1'
      });
      expect(() => new Headers(clientForwardingHeaders(client))).not.toThrow();
   });

   it('limits the forwarded User-Agent size', () => {
      const client = clientContextFromRequest({
         headers: { 'user-agent': 'a'.repeat(5000) }
      });

      expect(client.userAgent).toHaveLength(512);
   });

   it('sends nothing outside a request', () => {
      expect(clientForwardingHeaders(undefined)).toEqual({});
   });
});
