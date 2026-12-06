import {
   safeRequestDiagnostics,
   safeResponseDiagnostics
} from '../helper/safe-request-diagnostics';

describe('safeRequestDiagnostics', () => {
   it('keeps useful request fields while redacting credentials and PII', () => {
      const request = {
         headers: {
            'content-type': 'application/json',
            'content-length': '180'
         },
         query: { page: '2', token: 'query-secret' },
         body: {
            transferType: 'internal',
            amount: 1200,
            password: 'secret-password',
            nationalCode: '0012345678',
            nested: { accountNumber: '123456789', approved: true }
         }
      };

      const diagnostics = safeRequestDiagnostics(request);

      expect(diagnostics).toEqual({
         headers: {
            'content-type': 'application/json',
            'content-length': '180'
         },
         contentType: 'application/json',
         contentLength: 180,
         query: { page: '2', token: '[REDACTED]' },
         body: {
            transferType: 'internal',
            amount: 1200,
            password: '[REDACTED]',
            nationalCode: '[REDACTED]',
            nested: { accountNumber: '[REDACTED]', approved: true }
         }
      });
      expect(JSON.stringify(diagnostics)).not.toContain('secret-password');
      expect(JSON.stringify(diagnostics)).not.toContain('0012345678');
   });

   it('redacts arbitrary chat and notification content', () => {
      const diagnostics = safeRequestDiagnostics({
         headers: { 'content-type': 'application/json' },
         query: {},
         body: { title: 'private-title', text: 'private-chat-body' }
      });
      expect(diagnostics.body).toEqual({
         title: '[REDACTED]',
         text: '[REDACTED]'
      });
      expect(JSON.stringify(diagnostics)).not.toContain('private-chat-body');
   });

   it('logs multipart and binary bodies as metadata only', () => {
      const multipart = safeRequestDiagnostics({
         headers: {
            'content-type': 'multipart/form-data; boundary=test',
            'content-length': '4096'
         },
         query: {},
         body: Buffer.from('private-file-content')
      });

      expect(multipart.body).toEqual({ kind: 'multipart', bytes: 4096 });
      expect(JSON.stringify(multipart)).not.toContain('private-file-content');
   });

   it('keeps response trace fields while redacting secrets', () => {
      const diagnostics = safeResponseDiagnostics(
         new Headers({
            'content-type': 'application/json',
            'x-request-id': 'upstream-request-1',
            'x-trace-id': 'upstream-trace-1',
            'set-cookie': 'session=secret-cookie'
         }),
         Buffer.from(
            JSON.stringify({
               success: false,
               error: 'درخواست پذیرفته نشد',
               code: 400,
               password: 'secret-password'
            })
         )
      );

      expect(diagnostics).toEqual({
         headers: {
            'content-type': 'application/json',
            'set-cookie': '[REDACTED]',
            'x-request-id': 'upstream-request-1',
            'x-trace-id': 'upstream-trace-1'
         },
         body: {
            success: false,
            error: 'درخواست پذیرفته نشد',
            code: 400,
            password: '[REDACTED]'
         }
      });
   });
});
