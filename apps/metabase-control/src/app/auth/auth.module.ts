import { Logger, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { requiredEnvironmentVariable } from '../../config/environment-variable';
import { PortalModule } from '../portal/portal.module';
import { SharedModule } from '../shared/shared.module';
import { AccessTokenService } from './access/service/access-token.service';
import { AuthRateLimitGuard } from './access/guard/auth-rate-limit.guard';
import { AuthGuard } from './access/guard/auth.guard';
import { CsrfGuard } from './access/guard/csrf.guard';
import { PermissionsGuard } from './access/guard/permissions.guard';
import { ControlPasswordService } from './control-users/service/control-password.service';
import { ControlUserAdminController } from './control-users/controller/control-user.admin.controller';
import { ControlUserRepository } from './control-users/repository/control-user.repository';
import { ControlUserRepositoryImpl } from './control-users/repository/control-user.repository.impl';
import { ControlUserService } from './control-users/service/control-user.service';
import { PortalPermissionCatalogAdminController } from './permission-catalog/controller/portal-permission-catalog.admin.controller';
import { PortalPermissionCatalogService } from './permission-catalog/service/portal-permission-catalog.service';
import { MetapodAuthClient } from './integration/metapod/client/metapod-auth.client';
import { MetapodHttpClient } from './integration/metapod/client/metapod-http.client';
import { MetatiAuthClient } from './integration/metati/client/metati-auth.client';
import { MetatiRegistrationController } from './portal-accounts/controller/metati-registration.controller';
import { MetatiRegistrationService } from './portal-accounts/service/metati-registration.service';
import { PortalAccountService } from './portal-accounts/service/portal-account.service';
import { PortalPasswordResetController } from './portal-accounts/controller/portal-password-reset.controller';
import { PortalUsernameController } from './portal-accounts/controller/portal-username.controller';
import { PortalRegistrationController } from './portal-accounts/controller/portal-registration.controller';
import {
   AuthSessionEntity,
   AuthSessionSchema,
   ControlUserEntity,
   ControlUserSchema,
   PortalUserThemeEntity,
   PortalUserThemeSchema,
   UserEntity,
   UserSchema
} from './schema/index';
import { AuthCookieService } from './session/service/auth-cookie.service';
import { AuthTokenVaultService } from './session/service/auth-token-vault.service';
import { ControlAuthController } from './session/controller/control-auth.controller';
import { PortalAuthController } from './session/controller/portal-auth.controller';
import { PortalProjectPipe } from './session/pipe/portal-project.pipe';
import { PortalSessionRepository } from './session/repository/portal-session.repository';
import { PortalSessionRepositoryImpl } from './session/repository/portal-session.repository.impl';
import { PortalSessionService } from './session/service/portal-session.service';
import { PortalSessionRefreshService } from './session/service/portal-session-refresh.service';
import { SessionController } from './session/controller/session.controller';
import { PortalUserThemeController } from './user-theme/controller/portal-user-theme.controller';
import { PortalUserThemeRepository } from './user-theme/repository/portal-user-theme.repository';
import { PortalUserThemeRepositoryImpl } from './user-theme/repository/portal-user-theme.repository.impl';
import { PortalUserThemeService } from './user-theme/service/portal-user-theme.service';

@Module({
   imports: [
      JwtModule.register({
         secret: requiredEnvironmentVariable('METABASE_AUTH_SECRET'),
         signOptions: {
            algorithm: 'HS256',
            issuer: requiredEnvironmentVariable('METABASE_AUTH_ISSUER'),
            audience: requiredEnvironmentVariable('METABASE_AUTH_AUDIENCE')
         },
         verifyOptions: {
            algorithms: ['HS256'],
            issuer: requiredEnvironmentVariable('METABASE_AUTH_ISSUER'),
            audience: requiredEnvironmentVariable('METABASE_AUTH_AUDIENCE')
         }
      }),
      MongooseModule.forFeature([
         { name: AuthSessionEntity.name, schema: AuthSessionSchema },
         { name: ControlUserEntity.name, schema: ControlUserSchema },
         { name: PortalUserThemeEntity.name, schema: PortalUserThemeSchema },
         { name: UserEntity.name, schema: UserSchema }
      ]),
      PortalModule,
      SharedModule
   ],
   controllers: [
      ControlAuthController,
      ControlUserAdminController,
      MetatiRegistrationController,
      PortalAuthController,
      PortalPasswordResetController,
      PortalPermissionCatalogAdminController,
      PortalRegistrationController,
      PortalUsernameController,
      PortalUserThemeController,
      SessionController
   ],
   providers: [
      { provide: APP_GUARD, useClass: AuthRateLimitGuard },
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
      { provide: APP_GUARD, useClass: CsrfGuard },
      {
         provide: ControlUserRepository,
         useClass: ControlUserRepositoryImpl
      },
      {
         provide: PortalSessionRepository,
         useClass: PortalSessionRepositoryImpl
      },
      {
         provide: PortalUserThemeRepository,
         useClass: PortalUserThemeRepositoryImpl
      },
      AccessTokenService,
      AuthCookieService,
      AuthTokenVaultService,
      ControlPasswordService,
      ControlUserService,
      Logger,
      MetapodAuthClient,
      MetapodHttpClient,
      MetatiAuthClient,
      MetatiRegistrationService,
      PortalAccountService,
      PortalPermissionCatalogService,
      PortalProjectPipe,
      PortalSessionRefreshService,
      PortalSessionService,
      PortalUserThemeService
   ],
   exports: [
      AccessTokenService,
      ControlUserService,
      PortalSessionRefreshService,
      PortalSessionRepository
   ]
})
export class AuthModule {}
