import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateServiceDto, UpdateServiceDto } from '../dto/services.dto';

async function errors(
   type: typeof CreateServiceDto | typeof UpdateServiceDto,
   body: Record<string, unknown>
): Promise<string[]> {
   const result = await validate(plainToInstance(type, body));
   return result.map(error => error.property);
}

const valid = {
   key: 'services',
   url: 'http://services.example.test',
   methods: ['GET', 'POST'],
   labelFa: 'متامور',
   labelEn: 'services'
};

describe('service DTOs', () => {
   it('accepts a complete service', async () => {
      await expect(errors(CreateServiceDto, valid)).resolves.toEqual([]);
   });

   it.each([
      'payments.example.test',
      'ftp://payments.example.test',
      'javascript:alert(1)'
   ])('rejects the target %s', async url => {
      await expect(
         errors(CreateServiceDto, { ...valid, url })
      ).resolves.toEqual(['url']);
   });

   it('accepts internal hostnames without a TLD', async () => {
      await expect(
         errors(CreateServiceDto, { ...valid, url: 'http://card_service:8080' })
      ).resolves.toEqual([]);
   });

   it.each(['', '../etc', 'has space', '-leading'])(
      'rejects the key "%s"',
      async key => {
         await expect(
            errors(CreateServiceDto, { ...valid, key })
         ).resolves.toEqual(['key']);
      }
   );

   it('rejects unknown, duplicate or missing methods', async () => {
      await expect(
         errors(CreateServiceDto, { ...valid, methods: ['FOO'] })
      ).resolves.toEqual(['methods']);
      await expect(
         errors(CreateServiceDto, { ...valid, methods: ['GET', 'GET'] })
      ).resolves.toEqual(['methods']);
      await expect(
         errors(CreateServiceDto, { ...valid, methods: [] })
      ).resolves.toEqual(['methods']);
   });

   it('allows null to clear the port on update', async () => {
      await expect(errors(UpdateServiceDto, { port: null })).resolves.toEqual(
         []
      );
      await expect(errors(UpdateServiceDto, { port: 70000 })).resolves.toEqual([
         'port'
      ]);
   });
});
