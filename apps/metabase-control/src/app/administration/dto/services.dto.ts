import {
   ArrayNotEmpty,
   ArrayUnique,
   IsArray,
   IsBoolean,
   IsIn,
   IsInt,
   IsNotEmpty,
   IsOptional,
   IsString,
   IsUrl,
   Matches,
   Max,
   MaxLength,
   Min
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   SERVICE_KEY_PATTERN,
   SERVICE_METHODS,
   SERVICE_WRITABLE_STATUSES,
   type ServiceMethod,
   type ServiceWritableStatus
} from '@metabase-workspace/control/contracts';

/** Internal hostnames such as `http://card-service` have no TLD. */
const TARGET_URL_OPTIONS = {
   protocols: ['http', 'https'],
   require_protocol: true,
   require_tld: false,
   allow_underscores: true
};
const LABEL_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 500;

export class CreateServiceDto {
   @ApiProperty({
      example: 'metamore',
      description: 'Also the proxy path segment: /api/{key}/{version}/{path}'
   })
   @Matches(SERVICE_KEY_PATTERN, { message: 'service_key_invalid' })
   key!: string;

   @ApiProperty({ example: 'http://metamore.fam724.ir' })
   @IsUrl(TARGET_URL_OPTIONS, { message: 'service_url_invalid' })
   url!: string;

   @ApiPropertyOptional({
      example: 8080,
      minimum: 1,
      maximum: 65535,
      description:
         'Optional non-default port override. When omitted, the port from the URL or the HTTP/HTTPS default is used.'
   })
   @IsOptional()
   @IsInt()
   @Min(1)
   @Max(65535)
   port?: number;

   @ApiProperty({ enum: SERVICE_METHODS, isArray: true, example: ['GET'] })
   @IsArray()
   @ArrayNotEmpty()
   @ArrayUnique()
   @IsIn(SERVICE_METHODS, { each: true })
   methods!: ServiceMethod[];

   @ApiProperty({ example: 'متامور' })
   @IsString()
   @IsNotEmpty()
   @MaxLength(LABEL_MAX_LENGTH)
   labelFa!: string;

   @ApiProperty({ example: 'Metamore' })
   @IsString()
   @IsNotEmpty()
   @MaxLength(LABEL_MAX_LENGTH)
   labelEn!: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @MaxLength(DESCRIPTION_MAX_LENGTH)
   descriptionFa?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @MaxLength(DESCRIPTION_MAX_LENGTH)
   descriptionEn?: string;

   @ApiPropertyOptional({
      description:
         'A successful change through this service (e.g. KYC) may change the user authorization; the access token is then reissued.'
   })
   @IsOptional()
   @IsBoolean()
   refreshesSession?: boolean;
}

export class UpdateServiceDto {
   @ApiPropertyOptional({ example: 'http://metamore.fam724.ir' })
   @IsOptional()
   @IsUrl(TARGET_URL_OPTIONS, { message: 'service_url_invalid' })
   url?: string;

   @ApiPropertyOptional({
      type: Number,
      nullable: true,
      minimum: 1,
      maximum: 65535,
      description: 'null removes the port override.'
   })
   @IsOptional()
   @IsInt()
   @Min(1)
   @Max(65535)
   port?: number | null;

   @ApiPropertyOptional({ enum: SERVICE_METHODS, isArray: true })
   @IsOptional()
   @IsArray()
   @ArrayNotEmpty()
   @ArrayUnique()
   @IsIn(SERVICE_METHODS, { each: true })
   methods?: ServiceMethod[];

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @IsNotEmpty()
   @MaxLength(LABEL_MAX_LENGTH)
   labelFa?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @IsNotEmpty()
   @MaxLength(LABEL_MAX_LENGTH)
   labelEn?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @MaxLength(DESCRIPTION_MAX_LENGTH)
   descriptionFa?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @MaxLength(DESCRIPTION_MAX_LENGTH)
   descriptionEn?: string;

   @ApiPropertyOptional({
      description:
         'A successful change through this service (e.g. KYC) may change the user authorization; the access token is then reissued.'
   })
   @IsOptional()
   @IsBoolean()
   refreshesSession?: boolean;
}

export class ServiceWidgetsDto {
   @ApiProperty({ example: ['contact-widget-1.0.0'], type: [String] })
   @IsArray()
   @ArrayUnique()
   @IsString({ each: true })
   @IsNotEmpty({ each: true })
   widgetIds!: string[];
}

export class ServiceStatusDto {
   @ApiProperty({ enum: SERVICE_WRITABLE_STATUSES })
   @IsIn(SERVICE_WRITABLE_STATUSES)
   status!: ServiceWritableStatus;
}
