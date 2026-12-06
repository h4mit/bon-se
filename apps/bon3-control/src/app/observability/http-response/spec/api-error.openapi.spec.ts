import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiResponse, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { documentApiErrors } from '../helper/api-error.openapi';

@Controller('example')
class ExampleController {
   @Get()
   @ApiResponse({ status: 200, description: 'Existing success' })
   @ApiResponse({ status: 404, description: 'Existing specific failure' })
   get(): void {}
}

@Module({ controllers: [ExampleController] })
class ExampleModule {}

describe('OpenAPI error contract', () => {
   it('connects generated operations to the runtime error examples without replacing responses', async () => {
      const app = await NestFactory.create(ExampleModule, { logger: false });
      try {
         const document = SwaggerModule.createDocument(
            app,
            new DocumentBuilder().build()
         );
         documentApiErrors(document);
         const responses = document.paths['/example'].get?.responses;
         expect(responses?.['200']).toMatchObject({
            description: 'Existing success'
         });
         expect(responses?.['404']).toMatchObject({
            description: 'Existing specific failure'
         });
         expect(responses?.['default']).toEqual({
            $ref: '#/components/responses/ApiError'
         });
         const response = document.components?.responses?.['ApiError'];
         if (!response || '$ref' in response)
            throw new Error('Missing error response');
         const media = response.content?.['application/json'];
         expect(media?.schema).toEqual({
            $ref: '#/components/schemas/ApiErrorResponse'
         });
         expect(media?.examples?.['validation']).toMatchObject({
            value: {
               success: false,
               statusCode: 400,
               code: 'validation_failed',
               details: ['name must be a string'],
               message: { fa: expect.any(String), en: expect.any(String) }
            }
         });
         expect(media?.examples?.['upstream']).toMatchObject({
            value: { statusCode: 422, code: 'keycloak_request_rejected' }
         });
         expect(media?.examples?.['internal']).toMatchObject({
            value: { code: 'internal_server_error' }
         });
         expect(JSON.stringify(media)).not.toContain('Unexpected failure');
         const schema = document.components?.schemas?.['ApiErrorResponse'];
         expect(schema).toMatchObject({
            required: ['success', 'statusCode', 'code', 'message', 'meta']
         });
         if (!responses) throw new Error('Missing operation');
         responses['default'] = { description: 'Custom default' };
         documentApiErrors(document);
         expect(responses['default']).toEqual({
            description: 'Custom default'
         });
      } finally {
         await app.close();
      }
   });
});
