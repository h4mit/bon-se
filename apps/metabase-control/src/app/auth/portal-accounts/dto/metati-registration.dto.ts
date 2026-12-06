import { ApiProperty } from '@nestjs/swagger';
import {
   AUTH_USERNAME_PATTERN,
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
            'childNationalCode must be a valid Iranian national code'
      }
   });

const strongPasswordMessage =
   'password must contain lowercase, uppercase, digit, and special characters without whitespace';

export class StartMetatiRegistrationDto {
   @ApiProperty({ example: '0023309628' })
   @IsString()
   @IsIranianNationalCode()
   childNationalCode!: string;

   @ApiProperty({ example: '2015-09-17', minLength: 8, maxLength: 32 })
   @IsString()
   @MinLength(8)
   @MaxLength(32)
   childBirthDate!: string;

   @ApiProperty({ example: '09124587573' })
   @Matches(/^09\d{9}$/)
   parentPhoneNumber!: string;
}

export class CompleteMetatiRegistrationDto {
   @ApiProperty({ example: 'metati_child', minLength: 3, maxLength: 128 })
   @IsString()
   @MinLength(3)
   @MaxLength(128)
   @Matches(AUTH_USERNAME_PATTERN)
   username!: string;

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
}
