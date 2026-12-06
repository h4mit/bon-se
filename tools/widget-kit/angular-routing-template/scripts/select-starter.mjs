import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Only initialize the original kit checkout, never overwrite a team's routes on re-init. */
export function selectStarter(root, kind) {
   const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
   if (
      kind === 'authentication' &&
      pkg.name === '@bon3/angular-routing-widget-template'
   ) {
      writeFileSync(
         join(root, 'projects/widget/src/lib/app.routes.ts'),
         "export { AUTH_ROUTES as APP_ROUTES } from './pages/auth/auth.routes';\n"
      );
      writeFileSync(
         join(root, 'e2e/lighthouse-routes.json'),
         '["/login", "/register", "/forgot-password"]\n'
      );
   }
}
