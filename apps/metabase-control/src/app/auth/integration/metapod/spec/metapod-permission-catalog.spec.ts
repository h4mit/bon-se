import { metapodClient, useFakeMetapod } from './metapod.test-helpers';

describe('MetapodAuthClient permission catalog', () => {
   useFakeMetapod();

   it('reads the public catalog of a project without a token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  widget: {
                     'metabank-widget-loan': ['VIEW'],
                     'bad key': ['VIEW']
                  },
                  page: { 'metabank-page-dashboard': ['VIEW', 'VIEW'] }
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         metapodClient().permissionCatalog('metabank')
      ).resolves.toEqual({
         page: ['page:metabank-page-dashboard:VIEW'],
         widget: ['widget:metabank-widget-loan:VIEW']
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(String(url)).toContain(
         '/api/metapod/v1/authz/catalog?project=metabank'
      );
      expect(options?.method).toBe('GET');
      expect(options?.headers).not.toHaveProperty('authorization');
   });
});
