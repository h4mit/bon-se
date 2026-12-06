import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   IsBoolean,
   IsIn,
   IsOptional,
   IsString,
   Matches,
   MaxLength,
   MinLength
} from 'class-validator';
import { AssignableControlUserRole } from '../../schema/index';

const ASSIGNABLE_ROLES = ['admin', 'editor', 'viewer'] as const;

export class SetupControlSuperAdminDto {
   @ApiProperty({ example: '09121234567' })
   @Matches(/^09\d{9}$/)
   phone!: string;

   @ApiProperty({
      minLength: 8,
      maxLength: 128,
      example: 'InitialPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   password!: string;
}

export class CreateControlUserDto {
   @ApiProperty({ example: '09121234567' })
   @Matches(/^09\d{9}$/)
   phone!: string;

   @ApiProperty({
      minLength: 12,
      maxLength: 128,
      example: 'StrongPass123!'
   })
   @IsString()
   @MinLength(12)
   @MaxLength(128)
   password!: string;

   @ApiProperty({ enum: ASSIGNABLE_ROLES })
   @IsIn(ASSIGNABLE_ROLES)
   role!: AssignableControlUserRole;
}

export class UpdateControlUserDto {
   @ApiPropertyOptional({ enum: ASSIGNABLE_ROLES })
   @IsOptional()
   @IsIn(ASSIGNABLE_ROLES)
   role?: AssignableControlUserRole;

   @ApiPropertyOptional()
   @IsOptional()
   @IsBoolean()
   active?: boolean;
}

export class ResetControlUserPasswordDto {
   @ApiProperty({
      minLength: 12,
      maxLength: 128,
      example: 'StrongPass123!'
   })
   @IsString()
   @MinLength(12)
   @MaxLength(128)
   password!: string;
}

export class ChangeControlPasswordDto {
   @ApiProperty({
      minLength: 8,
      maxLength: 128,
      example: 'CurrentPass123!'
   })
   @IsString()
   @MinLength(8)
   @MaxLength(128)
   currentPassword!: string;

   @ApiProperty({
      minLength: 12,
      maxLength: 128,
      example: 'NewStrongPass123!'
   })
   @IsString()
   @MinLength(12)
   @MaxLength(128)
   newPassword!: string;
}
