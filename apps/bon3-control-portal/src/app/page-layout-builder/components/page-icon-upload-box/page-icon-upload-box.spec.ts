import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { PageIconUploadBox } from './page-icon-upload-box';

describe('PageIconUploadBox', () => {
   async function create(
      previewUrl: string | null,
      previewType: 'static' | 'lottie'
   ) {
      TestBed.configureTestingModule({
         deferBlockBehavior: DeferBlockBehavior.Manual
      });
      const fixture = TestBed.createComponent(PageIconUploadBox);
      fixture.componentRef.setInput('label', 'Page icon');
      fixture.componentRef.setInput('uploadText', 'Upload');
      fixture.componentRef.setInput('previewAlt', 'Icon preview');
      fixture.componentRef.setInput('previewUrl', previewUrl);
      fixture.componentRef.setInput('previewType', previewType);
      fixture.componentRef.setInput('previewErrorText', 'Preview unavailable');
      fixture.componentRef.setInput('removeText', 'Remove');
      await fixture.whenStable();
      return { fixture, element: fixture.nativeElement as HTMLElement };
   }

   it('accepts .lottie only in the page-icon picker and renders static images as images', async () => {
      const { element } = await create('/api/assets/icon.png', 'static');
      expect(
         (element.querySelector('input[type="file"]') as HTMLInputElement)
            .accept
      ).toContain('.lottie');
      expect(element.querySelector('img')?.getAttribute('src')).toBe(
         '/api/assets/icon.png'
      );
   });

   it('does not render a .lottie URL through an image element', async () => {
      const { element } = await create('/api/assets/icon.lottie', 'lottie');
      expect(element.querySelector('img')).toBeNull();
   });

   it('shows an image preview error and still allows replacing or removing it', async () => {
      const { fixture, element } = await create(
         '/api/assets/broken.png',
         'static'
      );
      const removed = vi.fn();
      fixture.componentInstance.removed.subscribe(removed);

      element.querySelector('img')?.dispatchEvent(new Event('error'));
      await fixture.whenStable();
      expect(element.querySelector('[role="status"]')?.textContent).toContain(
         'Preview unavailable'
      );
      expect(element.querySelector('input[type="file"]')).not.toBeNull();

      (element.querySelector('button') as HTMLButtonElement).click();
      expect(removed).toHaveBeenCalledOnce();
   });
});
