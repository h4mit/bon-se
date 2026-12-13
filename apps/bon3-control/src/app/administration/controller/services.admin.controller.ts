import {
   Body,
   Controller,
   Delete,
   Get,
   Header,
   Param,
   Patch,
   Post,
   Put
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
   AdminService,
   AdminServicePreview
} from '@bon3/control-contracts';
import { Permissions } from '../../auth/access/decorator/permissions.decorator';
import {
   CreateServiceDto,
   ServiceStatusDto,
   ServiceWidgetsDto,
   UpdateServiceDto
} from '../dto/services.dto';
import { RegistryPreviewService } from '../service/registry-preview.service';
import { ServicesAdminService } from '../service/services-admin.service';

@ApiTags('Admin / Services')
@ApiCookieAuth('b3_access')
@Controller('admin/services')
export class ServicesAdminController {
   constructor(
      private readonly services: ServicesAdminService,
      private readonly previews: RegistryPreviewService
   ) {}

   @Permissions('admin.manage')
   @Get()
   @ApiOperation({ summary: 'فهرست سرویس‌ها همراه با مقصد و قرارداد دسترسی' })
   list(): Promise<AdminService[]> {
      return this.services.list();
   }

   @Permissions('admin.manage')
   @Get(':key')
   @ApiOperation({ summary: 'جزئیات یک سرویس' })
   get(@Param('key') key: string): Promise<AdminService> {
      return this.services.get(key);
   }

   @Permissions('admin.manage')
   @Get(':key/preview')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary: 'اجرای درخواست نمونهٔ خواندنی روی سرویس دموی ثبت‌شده'
   })
   preview(@Param('key') key: string): Promise<AdminServicePreview> {
      return this.previews.run(key);
   }

   @Permissions('admin.manage')
   @Post()
   @ApiOperation({
      summary: 'ثبت سرویس جدید (مقصد و قرارداد با هم)',
      description:
         'کلید سرویس همان بخش مسیر proxy است: /api/{key}/{version}/{path}. سرویس جدید فعال و بدون ویجت ساخته می‌شود.'
   })
   create(@Body() dto: CreateServiceDto): Promise<AdminService> {
      return this.services.create(dto);
   }

   @Permissions('admin.manage')
   @Patch(':key')
   @ApiOperation({
      summary: 'ویرایش بخشی از سرویس',
      description:
         'فقط فیلدهای ارسال‌شده تغییر می‌کنند. port برابر null بازنویسی پورت را حذف می‌کند.'
   })
   update(
      @Param('key') key: string,
      @Body() dto: UpdateServiceDto
   ): Promise<AdminService> {
      return this.services.update(key, dto);
   }

   @Permissions('admin.manage')
   @Put(':key/widgets')
   @ApiOperation({ summary: 'جایگزینی ویجت‌های مجاز به استفاده از سرویس' })
   setWidgets(
      @Param('key') key: string,
      @Body() dto: ServiceWidgetsDto
   ): Promise<AdminService> {
      return this.services.setWidgets(key, dto.widgetIds);
   }

   @Permissions('admin.manage')
   @Put(':key/status')
   @ApiOperation({ summary: 'فعال یا متوقف‌کردن سرویس' })
   setStatus(
      @Param('key') key: string,
      @Body() dto: ServiceStatusDto
   ): Promise<AdminService> {
      return this.services.setStatus(key, dto.status);
   }

   @Permissions('admin.manage')
   @Delete(':key')
   @ApiOperation({
      summary: 'حذف سرویس',
      description: 'تا وقتی ویجتی به سرویس متصل است حذف رد می‌شود.'
   })
   async delete(@Param('key') key: string): Promise<{ ok: boolean }> {
      await this.services.delete(key);
      return { ok: true };
   }
}
