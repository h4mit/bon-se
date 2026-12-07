import type { ControlRequest } from '../types/control-user.admin.controller.types';
import {
   Body,
   Controller,
   Get,
   Param,
   Patch,
   Post,
   Put,
   Req,
   UnauthorizedException
} from '@nestjs/common';

import { AdministrativeHistoryService } from '../../../shared/administrative-operation/service/administrative-history.service';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../access/decorator/permissions.decorator';
import {
   CreateControlUserDto,
   ResetControlUserPasswordDto,
   UpdateControlUserDto
} from '../dto/control-user.dto';
import type { ControlUserRecord } from '../types/control-user.repository.types';
import { ControlUserService } from '../service/control-user.service';

@ApiTags('Admin / Control users')
@ApiCookieAuth('b3_access')
@Controller('admin/control-users')
export class ControlUserAdminController {
   constructor(
      private readonly users: ControlUserService,
      private readonly history: AdministrativeHistoryService
   ) {}

   @Permissions('users.read')
   @Get()
   list(): Promise<ControlUserRecord[]> {
      return this.users.list();
   }

   @Permissions('users.manage')
   @Post()
   create(
      @Body() dto: CreateControlUserDto,
      @Req() req: ControlRequest
   ): Promise<ControlUserRecord> {
      return this.history.controlUserChange(req.user, 'user.create', () =>
         this.users.create(dto, this.actor(req))
      );
   }

   @Permissions('users.manage')
   @Patch(':id')
   update(
      @Param('id') id: string,
      @Body() dto: UpdateControlUserDto,
      @Req() req: ControlRequest
   ): Promise<ControlUserRecord> {
      return this.history.controlUserChange(req.user, 'user.update', () =>
         this.users.update(id, dto, this.actor(req))
      );
   }

   @Permissions('users.manage')
   @Put(':id/password')
   resetPassword(
      @Param('id') id: string,
      @Body() dto: ResetControlUserPasswordDto,
      @Req() req: ControlRequest
   ): Promise<ControlUserRecord> {
      return this.history.controlUserChange(
         req.user,
         'user.reset-password',
         () => this.users.resetPassword(id, dto.password, this.actor(req))
      );
   }

   private actor(req: ControlRequest): string {
      const phone = req.user?.phone;
      if (!phone) throw new UnauthorizedException('missing_control_identity');
      return phone;
   }
}
