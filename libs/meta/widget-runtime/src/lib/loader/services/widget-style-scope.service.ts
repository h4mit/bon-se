import { Injectable } from '@angular/core';

const WIDGET_STYLE_SELECTOR = 'style[id^="metabase-widget-style-"]';

/**
 * Widget bundles inject one global `<style id="metabase-widget-style-*">` into
 * `<head>` when their script executes and never remove it, so a widget's
 * global rules would keep styling every page visited afterwards. This service
 * attributes those styles to the script that added them and keeps them
 * disabled unless at least one instance of that widget is mounted.
 *
 * While mounted, page-global selectors (`*`, `html`, `body`, `:root`) are
 * rewritten to target only the widget's own element, so resets such as
 * `* { box-sizing }` or `body { padding }` cannot change host or sibling
 * widget layout.
 */
@Injectable({ providedIn: 'root' })
export class WidgetStyleScopeService {
   private readonly ownedByScript = new Map<string, HTMLStyleElement[]>();
   private readonly mountedByScript = new Map<string, number>();
   private readonly scoped = new WeakSet<HTMLStyleElement>();

   /** Call right before injecting a widget script. */
   snapshot(): ReadonlySet<Element> {
      return new Set(
         Array.from(document.head.querySelectorAll(WIDGET_STYLE_SELECTOR))
      );
   }

   /** Call when the script has executed; claims styles it added. */
   claim(scriptUrl: string, before: ReadonlySet<Element>): void {
      const added = Array.from(
         document.head.querySelectorAll<HTMLStyleElement>(WIDGET_STYLE_SELECTOR)
      ).filter(style => !before.has(style));
      if (added.length) {
         this.ownedByScript.set(scriptUrl, added);
         this.setDisabled(scriptUrl, !this.mountedByScript.get(scriptUrl));
      }
   }

   /** Enables the widget's styles; the returned function releases them. */
   acquire(scriptUrl: string, elementTag?: string): () => void {
      if (elementTag) {
         for (const style of this.ownedByScript.get(scriptUrl) ?? []) {
            this.scopeToElement(style, elementTag);
         }
      }
      this.mountedByScript.set(
         scriptUrl,
         (this.mountedByScript.get(scriptUrl) ?? 0) + 1
      );
      this.setDisabled(scriptUrl, false);

      let released = false;
      return () => {
         if (!released) {
            released = true;
            const remaining = (this.mountedByScript.get(scriptUrl) ?? 1) - 1;
            if (remaining > 0) {
               this.mountedByScript.set(scriptUrl, remaining);
            } else {
               this.mountedByScript.delete(scriptUrl);
               this.setDisabled(scriptUrl, true);
            }
         }
      };
   }

   private setDisabled(scriptUrl: string, disabled: boolean): void {
      for (const style of this.ownedByScript.get(scriptUrl) ?? []) {
         style.disabled = disabled;
      }
   }

   private scopeToElement(style: HTMLStyleElement, tag: string): void {
      if (!this.scoped.has(style)) {
         this.scoped.add(style);
         try {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(style.textContent ?? '');
            scopeRules(sheet.cssRules, tag);
            style.textContent = Array.from(sheet.cssRules)
               .map(rule => rule.cssText)
               .join('\n');
         } catch {
            // Unparseable CSS keeps its original text; lifecycle gating still applies.
         }
      }
   }
}

/** Rewrites one selector that targets a page-global element. */
export function scopeGlobalSelector(selector: string, tag: string): string {
   const match = /^(\*|html|body|:root)(?![\w-]|[.#[:](?!:))(.*)$/s.exec(
      selector.trim()
   );
   if (!match) return selector;
   const [, subject, rest] = match;
   if (subject !== '*') return `${tag}${rest}`;
   return `${tag}${rest}, ${tag} *${rest}`;
}

function scopeRules(rules: CSSRuleList, tag: string): void {
   for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
         rule.selectorText = splitSelectors(rule.selectorText)
            .map(selector => scopeGlobalSelector(selector, tag))
            .join(', ');
      } else if ('cssRules' in rule && !(rule instanceof CSSKeyframesRule)) {
         scopeRules((rule as CSSGroupingRule).cssRules, tag);
      }
   }
}

function splitSelectors(selectorText: string): string[] {
   const parts: string[] = [];
   let depth = 0;
   let current = '';
   for (const char of selectorText) {
      if (char === '(' || char === '[') depth++;
      if (char === ')' || char === ']') depth--;
      if (char === ',' && depth === 0) {
         parts.push(current);
         current = '';
      } else {
         current += char;
      }
   }
   parts.push(current);
   return parts;
}
