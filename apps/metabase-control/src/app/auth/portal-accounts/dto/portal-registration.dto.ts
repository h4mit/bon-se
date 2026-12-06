import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   AUTH_USERNAME_PATTERN,
   isIranianNationalCode,
   STRONG_PASSWORD_PATTERN
} from '@metabase-workspace/control/validators';
import {
   IsOptional,
   IsString,
   Matches,
   MaxLength,
   MinLength,
   ValidateBy
} from 'class-validator';

const IsIranianNationalCode = (): PropertyDecorator =>
   ValidateBy({
      name: 'isIranianNationalCode',
      validator: {
         validate: (value: unknown): boolean => isIranianNationalCode(value),
         defaultMessage: (): string =>
            'nationalCode must be a valid Iranian national code'
      }
   });

const strongPasswordMessage =
   'password must contain at least one lowercase English letter, one uppercase English letter, one digit, and one special character, with no whitespace';

export class StartPortalRegistrationDto {
   @ApiProperty({ example: 'metati_user', minLength: 3, maxLength: 128 })
   @IsString()
   @MinLength(3)
   @MaxLength(128)
   @Matches(AUTH_USERNAME_PATTERN)
   username!: string;

   @ApiProperty({ example: '09121234567' })
   @Matches(/^09\d{9}$/)
   phone!: string;

   @ApiProperty({ example: '0013542710' })
   @IsString()
   @IsIranianNationalCode()
   nationalCode!: string;

   @ApiProperty({ example: 'StrongPass123!' })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   password!: string;

   @ApiProperty({ example: 'StrongPass123!' })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   passwordConfirmation!: string;

   @ApiPropertyOptional({ example: 'FRIEND-123', maxLength: 128 })
   @IsOptional()
   @IsString()
   @MaxLength(128)
   referral_code?: string;
}
