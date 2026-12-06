import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { PortalUserThemeEntity } from '../../schema/index';
import type { PortalSessionOwner } from '../../session/types/portal-session.repository.types';
import { PortalUserThemeRepository } from './portal-user-theme.repository';

@Injectable()
export class PortalUserThemeRepositoryImpl implements PortalUserThemeRepository {
   constructor(
      @InjectModel(PortalUserThemeEntity.name)
      private readonly model: Model<PortalUserThemeEntity>
   ) {}

   async find(owner: PortalSessionOwner): Promise<string | null> {
      const preference = await this.model
         .findOne(owner)
         .select({ themeName: 1 })
         .lean();
      return preference?.themeName ?? null;
   }

   async save(owner: PortalSessionOwner, themeName: string): Promise<void> {
      await this.model.updateOne(
         owner,
         { $set: { themeName } },
         { upsert: true }
      );
   }
}
