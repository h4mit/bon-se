import { TestBed } from '@angular/core/testing';
import { ImageUploadBox } from './image-upload-box';

describe('ImageUploadBox', () => {
   function create(inputs: Record<string, unknown> = {}) {
      const fixture = TestBed.createComponent(ImageUploadBox);
      fixture.componentRef.setInput('label', 'Icon');
      fixture.componentRef.setInput('uploadText', 'Upload');
      fixture.componentRef.setInput('previewAlt', 'Preview');
      for (const [name, value] of Object.entries(inputs)) {
         fixture.componentRef.setInput(name, value);
      }
      fixture.detectChanges();
      return { fixture, element: fixture.nativeElement as HTMLElement };
   }

   it('shows the upload prompt without an image and reports a chosen file', () => {
      const { fixture, element } = create();
      const selected = vi.fn();
      fixture.componentInstance.fileSelected.subscribe(selected);

      expect(element.querySelector('img')).toBeNull();
      expect(
         (element.querySelector('input[type="file"]') as HTMLInputElement)
            .accept
      ).not.toContain('.lottie');
      element
         .querySelector('input[type="file"]')
         ?.dispatchEvent(new Event('change'));

      expect(selected).toHaveBeenCalledTimes(1);
   });

   it('previews an image and offers removal only when asked to', () => {
      const { element } = create({
         previewUrl: '/api/assets/icon.png',
         removeText: 'Delete'
      });
      expect(element.querySelector('img')?.getAttribute('src')).toBe(
         '/api/assets/icon.png'
      );
      expect(element.querySelector('button')?.textContent).toContain('Delete');

      const withoutRemove = create({ previewUrl: '/api/assets/icon.png' });
      expect(withoutRemove.element.querySelector('button')).toBeNull();
   });

   it('locks the picker while uploading', () => {
      const { element } = create({ uploading: true });

      expect(
         (element.querySelector('input[type="file"]') as HTMLInputElement)
            .disabled
      ).toBe(true);
      expect(element.querySelector('.spinner')).not.toBeNull();
   });
});
