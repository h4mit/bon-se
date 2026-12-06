import { HttpErrorResponse } from '@angular/common/http';
import { pageCatalogActionErrorKey } from './page-catalog.errors';

describe('pageCatalogActionErrorKey', () => {
   it('maps a stale deletion operation to the conflict message', () => {
      const error = new HttpErrorResponse({
         status: 409,
         error: { code: 'resource_deletion_changed' }
      });

      expect(pageCatalogActionErrorKey(error)).toBe('error.http.409');
   });
});
