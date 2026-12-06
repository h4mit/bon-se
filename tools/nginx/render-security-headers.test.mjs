import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = join(
   dirname(fileURLToPath(import.meta.url)),
   'render-security-headers.sh'
);

function render(env = {}) {
   const directory = mkdtempSync(join(tmpdir(), 'metabase-headers-'));
   const output = join(directory, 'headers.inc');
   try {
      const result = spawnSync('sh', [script], {
         encoding: 'utf8',
         env: {
            PATH: process.env.PATH,
            METABASE_SECURITY_HEADERS_OUTPUT: output,
            ...env
         }
      });
      if (result.status !== 0) return { error: result.stderr, status: result.status };
      return { config: readFileSync(output, 'utf8'), status: 0 };
   } finally {
      rmSync(directory, { recursive: true, force: true });
   }
}

function headers(config) {
   return new Map(
      [...config.matchAll(/^add_header (\S+) "([^"]*)" always;$/gm)].map(
         ([, name, value]) => [name, value]
      )
   );
}

function csp(config) {
   return new Map(
      headers(config)
         .get('Content-Security-Policy')
         .split(';')
         .map(part => part.trim().split(/\s+/))
         .map(([name, ...values]) => [name, values])
   );
}

test('portal defaults to a same-origin policy that blocks clickjacking', () => {
   const { config, status } = render();
   assert.equal(status, 0);
   const values = headers(config);
   const policy = csp(config);

   assert.equal(values.get('X-Frame-Options'), 'SAMEORIGIN');
   assert.equal(values.get('Cross-Origin-Resource-Policy'), 'same-origin');
   assert.equal(values.get('X-Content-Type-Options'), 'nosniff');
   // Same HSTS as helmet on /api; browsers ignore it on plain HTTP.
   assert.equal(
      values.get('Strict-Transport-Security'),
      'max-age=31536000; includeSubDomains'
   );
   assert.deepEqual(policy.get('frame-ancestors'), ["'self'"]);
   assert.deepEqual(policy.get('default-src'), ["'self'"]);
   assert.deepEqual(policy.get('script-src'), ["'self'"]);
   assert.deepEqual(policy.get('object-src'), ["'none'"]);
   assert.deepEqual(policy.get('base-uri'), ["'self'"]);
   assert.deepEqual(policy.get('worker-src'), ["'self'"]);
   assert.deepEqual(policy.get('img-src'), ["'self'", 'data:', 'blob:', 'https:']);
   assert.equal(config.includes("'unsafe-eval'"), false);
   // Payment gateways are reached by form POST/navigation; do not block them.
   assert.equal(policy.has('form-action'), false);
});

test('every header line is a single nginx directive', () => {
   const { config } = render({
      METABASE_CSP_WIDGET_ORIGINS: 'https://cdn.example.com'
   });
   const lines = config.trim().split('\n');
   assert.equal(lines.length, 6);
   for (const line of lines) {
      assert.match(line, /^add_header [A-Za-z-]+ "[^"\n;]*(?:; [^"\n;]*)*" always;$/);
   }
});

test('widget CDN origins are allowed for every resource a widget loads', () => {
   const { config } = render({
      METABASE_CSP_WIDGET_ORIGINS:
         'https://cdn.metabank.ir, https://*.widgets.example:8443/'
   });
   const policy = csp(config);
   for (const directive of [
      'script-src',
      'style-src',
      'img-src',
      'font-src',
      'connect-src'
   ]) {
      assert.ok(policy.get(directive).includes('https://cdn.metabank.ir'), directive);
      assert.ok(
         policy.get(directive).includes('https://*.widgets.example:8443'),
         directive
      );
   }
   assert.equal(policy.get('frame-ancestors').includes('https://cdn.metabank.ir'), false);
});

test('RUM intake origin is derived from the configured server URL', () => {
   const enabled = csp(
      render({
         ELASTIC_RUM_ENABLED: 'true',
         ELASTIC_RUM_SERVER_URL: 'https://observe.metabank724.ir/apm/intake'
      }).config
   );
   assert.deepEqual(enabled.get('connect-src'), [
      "'self'",
      'data:',
      'blob:',
      'https://observe.metabank724.ir'
   ]);

   const disabled = csp(
      render({
         ELASTIC_RUM_ENABLED: 'false',
         ELASTIC_RUM_SERVER_URL: 'https://observe.metabank724.ir'
      }).config
   );
   assert.deepEqual(disabled.get('connect-src'), ["'self'", 'data:', 'blob:']);
});

test('explicit connect, frame and frame-ancestor origins are opt-in', () => {
   const policy = csp(
      render({
         METABASE_CSP_CONNECT_ORIGINS: 'https://api.partner.example',
         METABASE_CSP_FRAME_ORIGINS: 'https://maps.example',
         METABASE_CSP_FRAME_ANCESTORS: 'https://control.metabank724.ir'
      }).config
   );
   assert.deepEqual(policy.get('connect-src'), [
      "'self'",
      'data:',
      'blob:',
      'https://api.partner.example'
   ]);
   assert.deepEqual(policy.get('frame-src'), ["'self'", 'https://maps.example']);
   assert.deepEqual(policy.get('frame-ancestors'), [
      "'self'",
      'https://control.metabank724.ir'
   ]);
});

test('frame ancestors replace X-Frame-Options instead of contradicting it', () => {
   const { config } = render({
      METABASE_CSP_FRAME_ANCESTORS: 'https://control.metabank724.ir'
   });
   assert.equal(headers(config).has('X-Frame-Options'), false);
   assert.equal(headers(render().config).get('X-Frame-Options'), 'SAMEORIGIN');
});

test('control profile allows the Redoc blob worker only', () => {
   const policy = csp(render({ METABASE_CSP_PROFILE: 'control' }).config);
   assert.deepEqual(policy.get('worker-src'), ["'self'", 'blob:']);
   assert.deepEqual(policy.get('script-src'), ["'self'"]);
});

test('rejects values that could weaken the policy or inject directives', () => {
   for (const value of [
      '*',
      "'unsafe-inline'",
      'https://cdn.example.com; script-src *',
      'https://cdn.example.com/path',
      'javascript:alert(1)',
      'data:',
      'cdn.example.com',
      'https://cdn.example.com" always; add_header X-Test "1'
   ]) {
      const result = render({ METABASE_CSP_WIDGET_ORIGINS: value });
      assert.notEqual(result.status, 0, value);
      assert.match(result.error, /invalid origin/, value);
   }
});

test('rejects an unknown profile and a malformed RUM URL', () => {
   assert.match(
      render({ METABASE_CSP_PROFILE: 'admin' }).error,
      /METABASE_CSP_PROFILE/
   );
   assert.match(
      render({
         ELASTIC_RUM_ENABLED: 'true',
         ELASTIC_RUM_SERVER_URL: 'observe.metabank724.ir'
      }).error,
      /ELASTIC_RUM_SERVER_URL/
   );
});
