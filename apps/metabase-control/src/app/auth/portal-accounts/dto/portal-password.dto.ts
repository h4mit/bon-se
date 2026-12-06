import { ApiProperty } from '@nestjs/swagger';
import {
   isIranianNationalCode,
   STRONG_PASSWORD_PATTERN
} from '@metabase-workspace/control/validators';
import {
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

export class StartPortalPasswordResetDto {
   @ApiProperty({ description: 'شماره موبایل', example: '09121234567' })
   @Matches(/^09\d{9}$/)
   phone!: string;

   @ApiProperty({ description: 'کد ملی معتبر', example: '0013542710' })
   @IsString()
   @IsIranianNationalCode()
   nationalCode!: string;
}

export class CompletePortalPasswordResetDto {
   @ApiProperty({
      description: 'رمز عبور جدید',
      minLength: 8,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   password!: string;
}

export class SetFirstPortalPasswordDto {
   @ApiProperty({
      description: 'رمز عبور دائمی که جایگزین رمز موقت می‌شود',
      minLength: 8,
      maxLength: 128,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   password!: string;

   @ApiProperty({
      description: 'تکرار رمز عبور جدید',
      minLength: 8,
      maxLength: 128,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   passwordConfirmation!: string;
}

export class ChangePortalPasswordDto {
   @ApiProperty({
      description: 'رمز عبور فعلی',
      minLength: 8,
      maxLength: 128,
      example: 'StrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   oldPassword!: string;

   @ApiProperty({
      description: 'رمز عبور جدید',
      minLength: 8,
      maxLength: 128,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   newPassword!: string;

   @ApiProperty({
      description: 'تکرار رمز عبور جدید',
      minLength: 8,
      maxLength: 128,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   @Matches(STRONG_PASSWORD_PATTERN, { message: strongPasswordMessage })
   newPasswordConfirmation!: string;
}
