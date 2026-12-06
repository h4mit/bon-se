import {
   isEnglishAuthUsername,
   isCustomElementTag,
   isIranianNationalCode,
   isNonEmptyString,
   isOmniChannel,
   isPortalName,
   isRecord,
   isSemanticVersion,
   isSupportedImageAssetMetadata,
   isStrongPassword,
   isStringArray,
   isSupportedLocale,
   normalizePortalName
} from './utils/validators';
import { createDotLottieArchiveInspector } from './utils/dotlottie-archive';

describe('control validators', () => {
   it('narrows primitive control values', () => {
      expect(isSupportedLocale('fa')).toBe(true);
      expect(isSupportedLocale('de')).toBe(false);
      expect(isOmniChannel('widget')).toBe(true);
      expect(isOmniChannel('desktop')).toBe(false);
      expect(isNonEmptyString(' value ')).toBe(true);
      expect(isNonEmptyString(' ')).toBe(false);
   });

   it('validates framework-free structured values', () => {
      expect(isRecord({ enabled: true })).toBe(true);
      expect(isRecord([])).toBe(false);
      expect(isStringArray(['GET', 'POST'])).toBe(true);
      expect(isStringArray(['GET', 1])).toBe(false);
   });

   it('accepts only matching SVG, PNG, WebP, JPEG and ICO image metadata', () => {
      expect(isSupportedImageAssetMetadata('brand.svg', 'image/svg+xml')).toBe(
         true
      );
      expect(isSupportedImageAssetMetadata('brand.PNG', 'image/png')).toBe(
         true
      );
      expect(isSupportedImageAssetMetadata('brand.webp', 'image/webp')).toBe(
         true
      );
      expect(isSupportedImageAssetMetadata('brand.jpg', 'image/jpeg')).toBe(
         true
      );
      expect(isSupportedImageAssetMetadata('brand.JPEG', 'image/jpeg')).toBe(
         true
      );
      expect(isSupportedImageAssetMetadata('brand.ico', 'image/x-icon')).toBe(
         true
      );
      expect(
         isSupportedImageAssetMetadata('brand.ICO', 'image/vnd.microsoft.icon')
      ).toBe(true);
      expect(isSupportedImageAssetMetadata('brand.svg', 'image/png')).toBe(
         false
      );
   });

   it('validates widget release identifiers', () => {
      expect(isSemanticVersion('1.2.3')).toBe(true);
      expect(isSemanticVersion('1.2')).toBe(false);
      expect(isCustomElementTag('mbw-account-balance')).toBe(true);
      expect(isCustomElementTag('AccountBalance')).toBe(false);
   });

   it('normalizes and validates portal route identifiers', () => {
      expect(normalizePortalName(' MetaBank ')).toBe('metabank');
      expect(isPortalName('MetaBank')).toBe(true);
      expect(isPortalName('meta-bank')).toBe(true);
      expect(isPortalName('meta_bank')).toBe(false);
      expect(isPortalName('-metabank')).toBe(false);
   });

   it('validates portal authentication usernames as ASCII identifiers', () => {
      expect(isEnglishAuthUsername('amin_1379')).toBe(true);
      expect(isEnglishAuthUsername('09121234567')).toBe(true);
      expect(isEnglishAuthUsername('amin.user@example')).toBe(true);
      expect(isEnglishAuthUsername('امیر')).toBe(false);
      expect(isEnglishAuthUsername('amin user')).toBe(false);
      expect(isEnglishAuthUsername('ab')).toBe(false);
   });

   it('validates Iranian national-code checksum and rejects repeated digits', () => {
      expect(isIranianNationalCode('0013542710')).toBe(true);
      expect(isIranianNationalCode('0023309628')).toBe(true);
      expect(isIranianNationalCode('0013546789')).toBe(false);
      expect(isIranianNationalCode('1111111111')).toBe(false);
      expect(isIranianNationalCode('001354271')).toBe(false);
      expect(isIranianNationalCode('A013542710')).toBe(false);
   });

   it('requires strong passwords for newly issued credentials', () => {
      expect(isStrongPassword('StrongPass1!')).toBe(true);
      expect(isStrongPassword('short1!A')).toBe(true);
      expect(isStrongPassword('alllowercase1!')).toBe(false);
      expect(isStrongPassword('ALLUPPERCASE1!')).toBe(false);
      expect(isStrongPassword('NoNumber!')).toBe(false);
      expect(isStrongPassword('NoSpecial1')).toBe(false);
      expect(isStrongPassword('Has Space1!')).toBe(false);
      expect(isStrongPassword('Aa1!')).toBe(false);
   });

   it('bounds DotLottie entries and rejects unsafe archive paths', () => {
      const inspector = createDotLottieArchiveInspector();
      inspector.inspect({ name: 'manifest.json', originalSize: 128 });
      inspector.inspect({ name: 'a/main.json', originalSize: 1024 });
      expect(inspector.hasEntry('manifest.json')).toBe(true);
      expect(() =>
         inspector.inspect({ name: '../payload.html', originalSize: 10 })
      ).toThrow('invalid_dotlottie_archive');

      const oversized = createDotLottieArchiveInspector();
      expect(() =>
         oversized.inspect({
            name: 'a/main.json',
            originalSize: 2 * 1024 * 1024 + 1
         })
      ).toThrow('invalid_dotlottie_archive');

      const tooMany = createDotLottieArchiveInspector();
      for (let index = 0; index < 100; index += 1) {
         tooMany.inspect({ name: `i/${index}.png`, originalSize: 1 });
      }
      expect(() =>
         tooMany.inspect({ name: 'i/overflow.png', originalSize: 1 })
      ).toThrow('invalid_dotlottie_archive');
   });
});
