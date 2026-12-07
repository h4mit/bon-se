import { TestBed } from '@angular/core/testing';
import {
   CONTROL_LOCALIZATION_MESSAGES,
   LOCALIZATION_MESSAGES,
   RuntimeConfigService
} from '@bon3/core';
import { PortalThemeEditor } from './portal-theme-editor';
import { themeTokensJson } from '../../utils/portal-theme-actions';

describe('PortalThemeEditor', () => {
   let locale: 'fa' | 'en';
   beforeEach(() => {
      locale = 'fa';
      TestBed.configureTestingModule({
         providers: [
            {
               provide: LOCALIZATION_MESSAGES,
               useValue: CONTROL_LOCALIZATION_MESSAGES
            },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale }) }
            }
         ]
      });
   });

   it('localizes palette actions, validation and token names in English', async () => {
      locale = 'en';
      const fixture = TestBed.createComponent(PortalThemeEditor);
      fixture.componentRef.setInput('themes', [
         { name: 'night', tokens: { '--color-surface': '#ffffff' } }
      ]);
      fixture.componentRef.setInput('defaultTheme', 'night');
      await fixture.whenStable();
      const node: HTMLElement = fixture.nativeElement;
      const remove = node.querySelector<HTMLButtonElement>(
         '.theme-toolbar button.danger'
      );
      expect(remove?.textContent?.trim()).toBe('Delete palette');
      remove?.click();
      await fixture.whenStable();
      expect(node.querySelector('[role=alert]')?.textContent).toContain(
         'one palette'
      );
      expect(node.querySelector('.activation-note')?.textContent).toContain(
         '1 CSS'
      );
      expect(
         node.querySelector('input[type=color]')?.getAttribute('aria-label')
      ).toContain('--color-surface');
      expect(node.textContent).not.toMatch(
         /\p{Script=Arabic}|control\.theme\.|:name:|:count:/u
      );
   });
   it('adds named themes and keeps the default valid', async () => {
      const fixture = TestBed.createComponent(PortalThemeEditor);
      fixture.componentRef.setInput('themes', [
         { name: 'default', tokens: { '--color-bg': '#ffffff' } }
      ]);
      fixture.componentRef.setInput('defaultTheme', 'default');
      await fixture.whenStable();

      const component = fixture.componentInstance;
      component.themeName.set('night');
      component.addTheme();
      fixture.detectChanges();
      fixture.nativeElement.querySelector('.theme-toolbar button').click();

      expect(component.themes().map(theme => theme.name)).toEqual([
         'default',
         'night'
      ]);
      expect(component.defaultTheme()).toBe('night');

      component.removeTheme('night');

      expect(component.defaultTheme()).toBe('default');
   });

   it('adds custom tokens to the active theme', async () => {
      const fixture = TestBed.createComponent(PortalThemeEditor);
      fixture.componentRef.setInput('themes', [
         { name: 'default', tokens: {} }
      ]);
      fixture.componentRef.setInput('defaultTheme', 'default');
      await fixture.whenStable();
      const component = fixture.componentInstance;

      component.tokenName.set('--widget-card-color');
      component.tokenValue.set('#123456');
      component.addToken();

      expect(component.activeTheme()?.tokens['--widget-card-color']).toBe(
         '#123456'
      );
   });

   it('renames the active default theme without losing its tokens', async () => {
      const fixture = TestBed.createComponent(PortalThemeEditor);
      fixture.componentRef.setInput('themes', [
         { name: 'default', tokens: { '--color-bg': '#ffffff' } }
      ]);
      fixture.componentRef.setInput('defaultTheme', 'default');
      await fixture.whenStable();
      const component = fixture.componentInstance;

      component.renameTheme('default', 'brand');

      expect(component.defaultTheme()).toBe('brand');
      expect(component.activeTheme()).toEqual({
         name: 'brand',
         tokens: { '--color-bg': '#ffffff' }
      });
   });

   it('shows where each token is used next to its value', async () => {
      const fixture = TestBed.createComponent(PortalThemeEditor);
      fixture.componentRef.setInput('themes', [
         { name: 'default', tokens: { '--color-surface': '#ffffff' } }
      ]);
      fixture.componentRef.setInput('defaultTheme', 'default');
      await fixture.whenStable();

      const element: HTMLElement = fixture.nativeElement;
      const note = element.querySelector('.token-use');
      const input = element.querySelector('.token-row input[aria-describedby]');
      expect(note?.textContent).toContain('زمینهٔ کارت');
      expect(input?.getAttribute('aria-describedby')).toBe(note?.id);
   });

   it('exports the active palette tokens as sorted JSON', () => {
      const json = themeTokensJson({
         name: 'night',
         tokens: { '--text-primary': '#F1F5F9', '--color-bg': '#0B1117' }
      });
      expect(JSON.parse(json)).toEqual({
         palette: 'night',
         tokens: { '--color-bg': '#0B1117', '--text-primary': '#F1F5F9' }
      });
      expect(Object.keys(JSON.parse(json).tokens)).toEqual([
         '--color-bg',
         '--text-primary'
      ]);
   });
});
