import { ConflictException } from '@nestjs/common';
import type { PortalPageEntity } from '../../schema/portal.schema';

export function draftToken(
   page: Pick<PortalPageEntity, 'draftId' | 'draftRevision'>
): string {
   return `${page.draftId ?? 'legacy'}:${page.draftRevision ?? 0}`;
}

export function assertDraftToken(
   page: PortalPageEntity | undefined,
   expected: string | null
): void {
   if ((page ? draftToken(page) : null) !== expected) {
      throw new ConflictException('page_changed');
   }
}

export function draftMatch(page: PortalPageEntity) {
   return {
      pageName: page.pageName,
      draftId: page.draftId ?? null,
      draftRevision: page.draftRevision ?? null
   };
}

export function nextDraftToken(page: PortalPageEntity): string {
   return draftToken({
      draftId: page.draftId,
      draftRevision: (page.draftRevision ?? 0) + 1
   });
}
