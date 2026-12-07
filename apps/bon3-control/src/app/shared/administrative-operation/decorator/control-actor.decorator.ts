import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthClaims } from '@bon3/control-contracts';
import { controlAdministrativeActor } from '../policy/administrative-operation.policy';

export const ControlActor = createParamDecorator(
   (_data: unknown, context: ExecutionContext) => {
      const request = context
         .switchToHttp()
         .getRequest<{ user?: AuthClaims }>();
      return controlAdministrativeActor(request.user);
   }
);
