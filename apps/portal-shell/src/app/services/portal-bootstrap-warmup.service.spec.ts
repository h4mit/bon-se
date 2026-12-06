import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { PortalRouteContextService, RuntimeConfigService } from '@bon3/core';
import { PortalBootstrapWarmup } from './portal-bootstrap-warmup.service';

describe('PortalBootstrapWarmup', () => {
   const runtime = { initializeRouteContext: vi.fn() };
   const routeContext = { load: vi.fn() };

   function create(pathname: string) {
      TestBed.configureTestingModule({
         providers: [
            { provide: DOCUMENT, useValue: { location: { pathname } } },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: PortalRouteContextService, useValue: routeContext }
         ]
      });
      return TestBed.inject(PortalBootstrapWarmup);
   }

   beforeEach(() => {
      vi.clearAllMocks();
      runtime.initializeRouteContext.mockResolvedValue(undefined);
      routeContext.load.mockResolvedValue('ready');
   });

   it('loads the portal context for a portal URL after the route context is ready', async () => {
      create('/bon3/fa/dashboard').start();

      await Promise.resolve();
      await Promise.resolve();

      expect(runtime.initializeRouteContext).toHaveBeenCalledTimes(1);
      expect(routeContext.load).toHaveBeenCalledWith('bon3', 'fa');
   });

   it.each(['/not-found', '/', '/bon3', '/bon3/xx/dashboard'])(
      'ignores %s',
      async pathname => {
         create(pathname).start();

         await Promise.resolve();

         expect(runtime.initializeRouteContext).not.toHaveBeenCalled();
         expect(routeContext.load).not.toHaveBeenCalled();
      }
   );

   it('never throws when the context cannot be loaded', async () => {
      routeContext.load.mockRejectedValue(new Error('network'));

      expect(() => create('/bon3/fa/dashboard').start()).not.toThrow();
      await Promise.resolve();
   });
});
