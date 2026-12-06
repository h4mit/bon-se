import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY = 64 * 1024 * 1024;
const DUMMY_HASH =
   '$scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$e6QtcViWO8kJ3ZNYxhyXXt3qLejyPLnVbYyNKWtRYuPDro3f4ZnrhpDTRH2noVj1q8PGRNKOGlJs/MxL9bo0NQ==';

@Injectable()
export class ControlPasswordService {
   async hash(password: string): Promise<string> {
      const salt = randomBytes(16);
      const digest = await this.derive(password, salt, KEY_LENGTH);
      return `$scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64')}$${digest.toString('base64')}`;
   }

   async verify(password: string, encodedHash?: string): Promise<boolean> {
      const parsed = this.parse(encodedHash ?? DUMMY_HASH);
      if (!parsed) {
         await this.derive(password, Buffer.alloc(16), KEY_LENGTH);
         return false;
      }
      const actual = await this.derive(
         password,
         parsed.salt,
         parsed.digest.length
      );
      return timingSafeEqual(actual, parsed.digest);
   }

   private parse(value: string): { salt: Buffer; digest: Buffer } | undefined {
      const [, algorithm, cost, blockSize, parallelism, salt, digest] =
         value.split('$');
      if (
         algorithm !== 'scrypt' ||
         Number(cost) !== SCRYPT_N ||
         Number(blockSize) !== SCRYPT_R ||
         Number(parallelism) !== SCRYPT_P ||
         !salt ||
         !digest
      ) {
         return undefined;
      }
      const decodedSalt = Buffer.from(salt, 'base64');
      const decodedDigest = Buffer.from(digest, 'base64');
      return decodedSalt.length >= 16 && decodedDigest.length === KEY_LENGTH
         ? { salt: decodedSalt, digest: decodedDigest }
         : undefined;
   }

   private derive(
      password: string,
      salt: Buffer,
      length: number
   ): Promise<Buffer> {
      return new Promise((resolve, reject) => {
         scrypt(
            password,
            salt,
            length,
            {
               N: SCRYPT_N,
               r: SCRYPT_R,
               p: SCRYPT_P,
               maxmem: MAX_MEMORY
            },
            (error, derivedKey) => (error ? reject(error) : resolve(derivedKey))
         );
      });
   }
}
