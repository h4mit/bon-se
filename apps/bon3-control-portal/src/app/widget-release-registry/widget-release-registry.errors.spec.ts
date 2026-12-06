import { HttpErrorResponse } from '@angular/common/http';
import { widgetDeleteErrorKey } from './widget-release-registry.errors';

describe('widgetDeleteErrorKey', () => {
   it('maps a stale deletion operation to the conflict message', () => {
      const error = new HttpErrorResponse({
         status: 409,
         error: { code: 'resource_deletion_changed' }
      });

      expect(widgetDeleteErrorKey(error)).toBe('error.http.409');
   });
});
