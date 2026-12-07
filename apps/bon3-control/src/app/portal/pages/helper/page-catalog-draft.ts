import type { Model } from 'mongoose';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PortalEntity } from '../../schema';
import { assertDraftToken, draftMatch } from './page-draft-revision';

export async function currentDraft(
   model: Model<PortalEntity>,
   portalName: string,
   pageName: string,
   expectedDraftRevision: string
) {
   const portal = await model.findOne({ portalName });
   if (!portal) throw new NotFoundException('portal_not_found');
   const page = portal.pages.find(item => item.pageName === pageName);
   if (!page) throw new ConflictException('page_changed');
   assertDraftToken(page, expectedDraftRevision);
   return page;
}

export async function updateDraftField(
   model: Model<PortalEntity>,
   portalName: string,
   pageName: string,
   revision: string,
   fields: Record<string, string | boolean>
) {
   const page = await currentDraft(model, portalName, pageName, revision);
   const result = await model.updateOne(
      { portalName, pages: { $elemMatch: draftMatch(page) } },
      { $set: fields, $inc: { 'pages.$.draftRevision': 1 } }
   );
   if (!result.matchedCount) throw new ConflictException('page_changed');
   return page;
}
