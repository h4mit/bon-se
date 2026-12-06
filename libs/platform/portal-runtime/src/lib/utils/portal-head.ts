export class PortalHead {
   private manifestUrl = '';

   constructor(private readonly doc: Document) {}

   manifest(payload: Record<string, unknown>): void {
      if (this.manifestUrl) URL.revokeObjectURL(this.manifestUrl);
      this.manifestUrl = URL.createObjectURL(
         new Blob([JSON.stringify(payload)], {
            type: 'application/manifest+json'
         })
      );
      this.link('manifest', this.manifestUrl);
   }

   meta(name: string, content: string): void {
      let item = this.doc.head.querySelector<HTMLMetaElement>(
         `meta[name="${name}"]`
      );
      if (!item) {
         item = this.doc.createElement('meta');
         item.name = name;
         this.doc.head.appendChild(item);
      }
      item.content = content;
   }

   removeMeta(name: string): void {
      this.doc.head.querySelector(`meta[name="${name}"]`)?.remove();
   }

   propertyMeta(property: string, content: string): void {
      let item = this.doc.head.querySelector<HTMLMetaElement>(
         `meta[property="${property}"]`
      );
      if (!item) {
         item = this.doc.createElement('meta');
         item.setAttribute('property', property);
         this.doc.head.appendChild(item);
      }
      item.content = content;
   }

   removePropertyMeta(property: string): void {
      this.doc.head.querySelector(`meta[property="${property}"]`)?.remove();
   }

   link(rel: string, href: string): void {
      let item = this.doc.head.querySelector<HTMLLinkElement>(
         `link[rel="${rel}"]`
      );
      if (!item) {
         item = this.doc.createElement('link');
         item.rel = rel;
         this.doc.head.appendChild(item);
      }
      item.href = href;
      item.removeAttribute('type');
   }

   removeLink(rel: string): void {
      this.doc.head.querySelector(`link[rel="${rel}"]`)?.remove();
   }

   portalIcon(href: string | null): void {
      const icons = Array.from(
         this.doc.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')
      );
      if (!href) {
         icons.forEach(icon => icon.remove());
      } else {
         let item = icons.shift();
         if (!item) {
            item = this.doc.createElement('link');
            item.rel = 'icon';
            this.doc.head.appendChild(item);
         }
         icons.forEach(icon => icon.remove());
         item.dataset['portalBranding'] = 'true';
         item.href = href;
         item.removeAttribute('type');
      }
   }

   structuredData(payload: Record<string, unknown>): void {
      let item = this.doc.head.querySelector<HTMLScriptElement>(
         'script[data-portal-seo="true"]'
      );
      if (!item) {
         item = this.doc.createElement('script');
         item.type = 'application/ld+json';
         item.dataset['portalSeo'] = 'true';
         this.doc.head.appendChild(item);
      }
      item.textContent = JSON.stringify(payload);
   }
}
