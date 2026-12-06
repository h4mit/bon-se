import {
   PortalThemeConfigError,
   resolvePortalThemes,
   validatePortalThemes
} from '../policy/portal-theme.policy';

describe('portal theme policy', () => {
   const themes = [
      { name: 'light', tokens: { '--color-bg': '#fff' } },
      { name: 'night', tokens: { '--color-bg': '#111' } }
   ];

   it('accepts named themes with a supported default', () => {
      expect(() => validatePortalThemes('night', themes)).not.toThrow();
   });

   it.each([
      ['missing default', 'unknown', themes, 'default_theme_not_supported'],
      [
         'duplicate name',
         'light',
         [...themes, themes[0]],
         'duplicate_theme_name'
      ],
      [
         'invalid token',
         'light',
         [{ name: 'light', tokens: { color: '#fff' } }],
         'invalid_theme_token'
      ]
   ])('rejects %s', (_, defaultTheme, value, message) => {
      expect(() => validatePortalThemes(defaultTheme, value)).toThrow(
         new PortalThemeConfigError(message)
      );
   });

   it('resolves legacy tokens as the first supported theme', () => {
      expect(
         resolvePortalThemes({
            supportedThemes: ['light', 'dark'],
            themeTokens: { '--color-bg': '#fff' }
         })
      ).toEqual({
         defaultTheme: 'light',
         themes: [
            { name: 'light', tokens: { '--color-bg': '#fff' } },
            { name: 'dark', tokens: {} }
         ]
      });
   });

   it('uses default as the initial theme name', () => {
      expect(resolvePortalThemes({})).toEqual({
         defaultTheme: 'default',
         themes: [{ name: 'default', tokens: {} }]
      });
   });
});
