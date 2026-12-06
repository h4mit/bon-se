import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SharedModule } from '../shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import {
   AuthSessionEntity,
   AuthSessionSchema
} from '../auth/schema/auth-session.schema';
import {
   CommunicationEntity,
   CommunicationSchema,
   CommunicationCounterEntity,
   CommunicationCounterSchema
} from './schema/communication.schema';
import { CommunicationController } from './controller/communication.controller';
import { CommunicationAdminController } from './controller/communication.admin.controller';
import { CommunicationRepository } from './repository/communication.repository';
import { CommunicationRepositoryImpl } from './repository/communication.repository.impl';
import { CommunicationService } from './service/communication.service';
import { CommunicationStream } from './service/communication-stream.service';
import { CommunicationBus } from './service/communication-bus.service';
import { CommunicationOutbox } from './service/communication-outbox.service';
@Module({
   imports: [
      AuthModule,
      MongooseModule.forFeature([
         { name: CommunicationEntity.name, schema: CommunicationSchema },
         {
            name: CommunicationCounterEntity.name,
            schema: CommunicationCounterSchema
         },
         { name: AuthSessionEntity.name, schema: AuthSessionSchema }
      ]),
      SharedModule
   ],
   controllers: [CommunicationAdminController, CommunicationController],
   providers: [
      {
         provide: CommunicationRepository,
         useClass: CommunicationRepositoryImpl
      },
      CommunicationBus,
      CommunicationOutbox,
      CommunicationService,
      CommunicationStream,
      Logger
   ],
   exports: [CommunicationService]
})
export class CommunicationsModule {}
