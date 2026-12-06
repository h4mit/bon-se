import { ApiProperty } from '@nestjs/swagger';
import { AUTH_USERNAME_PATTERN } from '@metabase-workspace/control/validators';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class StartPortalLoginDto {
   @ApiProperty({
      description: 'نام کاربری Metapod',
      minLength: 3,
      maxLength: 128,
      example: 'metati_user'
   })
   @IsString()
   @MinLength(3)
   @MaxLength(128)
   @Matches(AUTH_USERNAME_PATTERN, {
      message:
         'username may contain only English letters, digits, dot, underscore, at sign, and hyphen'
   })
   username!: string;

   @ApiProperty({ description: 'رمز عبور', example: 'StrongPass123!' })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   password!: string;
}

export class VerifyPortalOtpDto {
   @ApiProperty({ example: '12345' })
   @Matches(/^\d{5}$/)
   otp!: string;
}

export class ControlLoginDto {
   @ApiProperty({
      description: 'شماره موبایل یکی از حساب‌های داخلی control portal',
      example: '09120000000'
   })
   @Matches(/^09\d{9}$/)
   phone!: string;

   @ApiProperty({
      description: 'رمز عبور حساب داخلی',
      minLength: 8,
      example: 'StrongPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   password!: string;
}
