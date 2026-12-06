import { describe, expect, it } from 'vitest';
import { toError } from './observability';

describe('toError', () => {
   it('keeps an Error as it is', () => {
      const error = new TypeError('broken');
      expect(toError(error)).toBe(error);
   });

   it('keeps the message of a thrown object', () => {
      expect(toError({ message: 'Http failure' }).message).toBe('Http failure');
      expect(toError({ code: 'csrf_invalid' }).message).toBe('csrf_invalid');
   });

   it('never reports [object Object]', () => {
      expect(toError({ a: 1 }).message).toBe('non_error_thrown');
      expect(toError(null).message).toBe('non_error_thrown');
   });
});
