import { signal } from '@angular/core';
import type { PageLayoutBuilderApi } from '../services/page-layout-builder.api';
import type { PageLayout } from '../types/page-layout-builder.types';

export class PageDraftWriter {
   private readonly token = signal<string | null>(null);
   private loadGeneration = 0;
   readonly revision = this.token.asReadonly();

   constructor(private readonly api: PageLayoutBuilderApi) {}

   load(revision: string | null): void {
      this.loadGeneration += 1;
      this.token.set(revision);
   }

   async write(
      portal: string,
      page: string,
      schema: PageLayout,
      revision: string,
      publish: boolean
   ): Promise<void> {
      const generation = this.loadGeneration;
      const saved = await this.api.save(portal, page, schema, revision);
      if (generation === this.loadGeneration)
         this.token.set(saved.draftRevision);
      if (publish) {
         const published = await this.api.publish(
            portal,
            page,
            saved.draftRevision
         );
         if (generation === this.loadGeneration)
            this.token.set(published.draftRevision);
      }
   }
}
