import { Injectable, InternalServerErrorException } from '@nestjs/common';
import {
   createCipheriv,
   createDecipheriv,
   createHash,
   randomBytes
} from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

const ENCRYPTED_PREFIX = 'v1';

@Injectable()
export class AuthTokenVaultService {
   private readonly key = this.loadKey();

   encrypt(value: string): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', this.key, iv);
      const encrypted = Buffer.concat([
         cipher.update(value, 'utf8'),
         cipher.final()
      ]);
      const tag = cipher.getAuthTag();
      return [
         ENCRYPTED_PREFIX,
         iv.toString('base64url'),
         tag.toString('base64url'),
         encrypted.toString('base64url')
      ].join('.');
   }

   decrypt(value: string): string {
      const [version, ivValue, tagValue, encryptedValue] = value.split('.');
      if (
         version !== ENCRYPTED_PREFIX ||
         !ivValue ||
         !tagValue ||
         !encryptedValue
      ) {
         throw new Error('invalid_encrypted_token');
      }
      const decipher = createDecipheriv(
         'aes-256-gcm',
         this.key,
         Buffer.from(ivValue, 'base64url')
      );
      decipher.setAuthTag(Buffer.from(tagValue, 'base64url'));
      return Buffer.concat([
         decipher.update(Buffer.from(encryptedValue, 'base64url')),
         decipher.final()
      ]).toString('utf8');
   }

   digest(value: string): string {
      return createHash('sha256').update(value, 'utf8').digest('base64url');
   }

   private loadKey(): Buffer {
      const key = Buffer.from(
         requiredEnvironmentVariable('METABASE_TOKEN_ENCRYPTION_KEY'),
         'base64'
      );
      if (key.length === 32) return key;
      throw new InternalServerErrorException('token_encryption_key_invalid');
   }
}
