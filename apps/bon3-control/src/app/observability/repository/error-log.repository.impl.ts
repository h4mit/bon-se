import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ErrorLogEntity } from '../schema/index';
import { ErrorLogRepository } from './error-log.repository';

const RECENT_LIMIT = 200;

@Injectable()
export class ErrorLogRepositoryImpl implements ErrorLogRepository {
   constructor(
      @InjectModel(ErrorLogEntity.name)
      private readonly model: Model<ErrorLogEntity>
   ) {}

   async log(code: string, message: string): Promise<void> {
      await this.model.create({ code, message, at: new Date().toISOString() });
   }

   async recent(): Promise<ErrorLogEntity[]> {
      return this.model
         .find()
         .sort({ createdAt: -1 })
         .limit(RECENT_LIMIT)
         .lean();
   }
}
