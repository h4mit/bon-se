import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

// Field rules are enforced by Metapod so its error reaches the browser.
export class ForgotPortalUsernameDto {
   @ApiProperty({ description: 'شماره موبایل', example: '09121234567' })
   @IsString()
   phone!: string;
}

export class VerifyForgotPortalUsernameDto {
   @ApiProperty({
      description: 'کد تأیید؛ طول آن otpLength پاسخ شروع است',
      example: '12345'
   })
   @IsString()
   otp!: string;

   @ApiProperty({ description: 'نام کاربری جدید', example: 'new.username' })
   @IsString()
   username!: string;
}
