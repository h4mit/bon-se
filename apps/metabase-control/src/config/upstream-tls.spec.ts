import { Agent, setGlobalDispatcher } from 'undici';
import { configureUpstreamTls } from './upstream-tls';

jest.mock('undici', () => ({
   Agent: jest.fn(),
   setGlobalDispatcher: jest.fn()
}));

describe('configureUpstreamTls', () => {
   const original = process.env.METABASE_UPSTREAM_TLS_INSECURE;

   beforeEach(() => {
      jest.clearAllMocks();
   });

   afterAll(() => {
      if (original === undefined) {
         delete process.env.METABASE_UPSTREAM_TLS_INSECURE;
      } else {
         process.env.METABASE_UPSTREAM_TLS_INSECURE = original;
      }
   });

   it('keeps certificate verification when the variable is missing', () => {
      delete process.env.METABASE_UPSTREAM_TLS_INSECURE;

      expect(configureUpstreamTls()).toBe(false);
      expect(setGlobalDispatcher).not.toHaveBeenCalled();
   });

   it('keeps certificate verification when the variable is false', () => {
      process.env.METABASE_UPSTREAM_TLS_INSECURE = 'false';

      expect(configureUpstreamTls()).toBe(false);
      expect(setGlobalDispatcher).not.toHaveBeenCalled();
   });

   it('accepts any certificate when the variable is true', () => {
      process.env.METABASE_UPSTREAM_TLS_INSECURE = 'true';

      expect(configureUpstreamTls()).toBe(true);
      expect(Agent).toHaveBeenCalledWith({
         connect: { rejectUnauthorized: false }
      });
      expect(setGlobalDispatcher).toHaveBeenCalledTimes(1);
   });

   it('fails fast on a malformed value', () => {
      process.env.METABASE_UPSTREAM_TLS_INSECURE = 'yes';

      expect(() => configureUpstreamTls()).toThrow(
         'METABASE_UPSTREAM_TLS_INSECURE must be true or false'
      );
      expect(setGlobalDispatcher).not.toHaveBeenCalled();
   });
});
