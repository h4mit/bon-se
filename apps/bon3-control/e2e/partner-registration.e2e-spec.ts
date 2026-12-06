import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AccessTokenService } from '../src/app/auth/access/service/access-token.service';
import { PartnerRegistrationController } from '../src/app/auth/portal-accounts/controller/partner-registration.controller';
import { PartnerRegistrationService } from '../src/app/auth/portal-accounts/service/partner-registration.service';
import { PortalProjectPipe } from '../src/app/auth/session/pipe/portal-project.pipe';
import { AuthCookieService } from '../src/app/auth/session/service/auth-cookie.service';
import { AuthTokenVaultService } from '../src/app/auth/session/service/auth-token-vault.service';

const registrationPath = '/api/auth/portal/partner/register';
const child = {
   childNationalCode: '0023309628',
   childBirthDate: '2015-09-17',
   parentPhoneNumber: '09124587573'
};

describe('partner registration HTTP contract', () => {
   let app: INestApplication;
   const registration = {
      start: jest.fn().mockResolvedValue({
         challengeId: 'private-challenge',
         expiresIn: 120,
         otpLength: 5
      }),
      verify: jest.fn().mockResolvedValue(undefined),
      complete: jest.fn().mockResolvedValue(undefined)
   };

   beforeAll(async () => {
      process.env.BON3_AUTH_SECRET =
         'partner-e2e-secret-at-least-32-characters';
      process.env.BON3_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
         'base64'
      );
      const module = await Test.createTestingModule({
         controllers: [PartnerRegistrationController],
         providers: [
            AuthCookieService,
            AuthTokenVaultService,
            PortalProjectPipe,
            { provide: AccessTokenService, useValue: {} },
            { provide: PartnerRegistrationService, useValue: registration }
         ]
      }).compile();
      app = module.createNestApplication();
      app.use(cookieParser());
      app.useGlobalPipes(
         new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            forbidUnknownValues: true,
            transform: true
         })
      );
      app.setGlobalPrefix('api');
      await app.listen(0, '127.0.0.1');
   });

   afterAll(async () => {
      await app.close();
      delete process.env.BON3_AUTH_SECRET;
      delete process.env.BON3_TOKEN_ENCRYPTION_KEY;
   });

   beforeEach(() => jest.clearAllMocks());

   it('uses the Bon3 portal header and keeps the challenge in a path-scoped cookie', async () => {
      const agent = request.agent(app.getHttpServer());
      const started = await agent
         .post(registrationPath)
         .set('X-Bon3-Portal', 'bon3-partner')
         .send(child)
         .expect(201);

      expect(started.body).not.toHaveProperty('challengeId');
      const cookie = String(started.headers['set-cookie']);
      expect(cookie).toContain('b3_partner_registration=');
      expect(cookie).toContain(`Path=${registrationPath}`);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).not.toContain('private-challenge');

      await agent
         .post(`${registrationPath}/verify`)
         .send({ otp: '12345' })
         .expect(201);
      expect(registration.verify).toHaveBeenCalledWith(
         'private-challenge',
         '12345'
      );

      const completed = await agent
         .post(`${registrationPath}/complete`)
         .set('X-Bon3-Portal', 'bon3-partner')
         .send({
            username: 'partner_child',
            password: 'StrongPass123!',
            passwordConfirmation: 'StrongPass123!'
         })
         .expect(201);
      expect(String(completed.headers['set-cookie'])).toContain(
         'b3_partner_registration=;'
      );
      expect(String(completed.headers['set-cookie'])).not.toContain(
         'b3_access='
      );
   });

   it('requires the portal header and a server-issued challenge', async () => {
      const http = request(app.getHttpServer());
      await http.post(registrationPath).send(child).expect(422);
      await http
         .post(`${registrationPath}/verify`)
         .send({ otp: '12345' })
         .expect(401);
      expect(registration.start).not.toHaveBeenCalled();
      expect(registration.verify).not.toHaveBeenCalled();
   });
});
