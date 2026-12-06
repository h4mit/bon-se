import { CommunicationsModule } from './communications/communications.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { ObservabilityModule } from './observability/observability.module';
import { PortalModule } from './portal/portal.module';
import { ProxyModule } from './proxy/proxy.module';
import { SharedModule } from './shared/shared.module';
import { WidgetsModule } from './widgets/widgets.module';
import { AdministrationModule } from './administration/administration.module';
import {
   optionalEnvironmentVariable,
   requiredEnvironmentVariable
} from '../config/environment-variable';
import mongoose from 'mongoose';

mongoose.set('transactionAsyncLocalStorage', true);

const getMongoUri = (): string => {
   const hosts = requiredEnvironmentVariable('MONGODB_HOSTS');
   const db = requiredEnvironmentVariable('MONGODB_DB');

   const username = optionalEnvironmentVariable('MONGODB_USERNAME');
   const password = optionalEnvironmentVariable('MONGODB_PASSWORD');

   const authSource = requiredEnvironmentVariable('MONGODB_AUTH_SOURCE');
   const replicaSet =
      process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'stage'
         ? requiredEnvironmentVariable('MONGODB_REPLICA_SET')
         : optionalEnvironmentVariable('MONGODB_REPLICA_SET');

   const credentials =
      username && password
         ? `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
         : '';

   const params = new URLSearchParams();

   if (username && password) {
      params.set('authSource', authSource);
   }

   if (replicaSet) {
      params.set('replicaSet', replicaSet);
      // The local Docker replica advertises its internal port, which may differ
      // from the port published to the host.
      if (
         process.env.BON3_ENVIRONMENT === 'development' &&
         /^127\.0\.0\.1:\d+$/.test(hosts)
      ) {
         params.set('directConnection', 'true');
      }
   }

   const query = params.toString();

   return `mongodb://${credentials}${hosts}/${encodeURIComponent(db)}${query ? `?${query}` : ''}`;
};

@Module({
   imports: [
      AdministrationModule,
      AuthModule,
      CommunicationsModule,
      ConfigModule.forRoot({
         isGlobal: true,
         ignoreEnvFile: true
      }),
      MongooseModule.forRoot(getMongoUri(), {
         autoIndex: process.env.NODE_ENV !== 'production',
         connectTimeoutMS: Number(
            requiredEnvironmentVariable('MONGODB_CONNECT_TIMEOUT_MS')
         ),
         serverSelectionTimeoutMS: Number(
            requiredEnvironmentVariable('MONGODB_SERVER_SELECTION_TIMEOUT_MS')
         ),
         maxPoolSize: Number(
            requiredEnvironmentVariable('MONGODB_MAX_POOL_SIZE')
         ),
         minPoolSize: Number(
            requiredEnvironmentVariable('MONGODB_MIN_POOL_SIZE')
         )
      }),
      ObservabilityModule,
      PortalModule,
      ProxyModule,
      SharedModule,
      WidgetsModule
   ]
})
export class AppModule {}
