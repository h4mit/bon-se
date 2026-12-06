import { validateWidgetRuntime } from '../policy/widget-runtime.policy';

describe('widget upload runtime compatibility', () => {
   const metadata = (value: unknown) => ({
      originalname: 'release.json',
      mimetype: 'application/json',
      buffer: Buffer.from(JSON.stringify(value))
   });

   it.each([
      {},
      { runtime: { id: 'another-runtime' } },
      { runtime: { id: 'bon3-angular', version: '3.0.0' } }
   ])('accepts legacy metadata and supported declarations', value => {
      expect(() => validateWidgetRuntime(metadata(value))).not.toThrow();
   });
   it('rejects an incompatible declaration before sending the file to storage', () => {
      expect(() =>
         validateWidgetRuntime(
            metadata({ runtime: { id: 'bon3-angular', version: '2.0.0' } })
         )
      ).toThrow('unsupported_widget_runtime');
   });
   it('checks binary JS bundles independently of the metadata parser', () => {
      expect(() =>
         validateWidgetRuntime({
            originalname: 'widget.js',
            mimetype: 'application/javascript',
            buffer: Buffer.from('window.example = {};')
         })
      ).not.toThrow();
   });
});
