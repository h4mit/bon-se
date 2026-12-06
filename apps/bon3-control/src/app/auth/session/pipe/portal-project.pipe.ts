import {
   Injectable,
   PipeTransform,
   UnprocessableEntityException
} from '@nestjs/common';

@Injectable()
export class PortalProjectPipe implements PipeTransform<unknown, string> {
   transform(value: unknown): string {
      if (typeof value !== 'string') this.reject();
      const project = value.trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]{1,63}$/.test(project)) this.reject();
      return project;
   }

   private reject(): never {
      throw new UnprocessableEntityException('invalid_portal_project');
   }
}
