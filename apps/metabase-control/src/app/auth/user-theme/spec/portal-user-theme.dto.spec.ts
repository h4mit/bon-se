import { validate } from 'class-validator';
import { SelectPortalUserThemeDto } from '../dto/portal-user-theme.dto';

describe('SelectPortalUserThemeDto', () => {
   it.each(['default', 'sport', 'nature-theme'])('accepts %s', async name => {
      const dto = Object.assign(new SelectPortalUserThemeDto(), { name });
      await expect(validate(dto)).resolves.toHaveLength(0);
   });

   it.each(['Nature', 'bad_name', '', '1theme'])('rejects %s', async name => {
      const dto = Object.assign(new SelectPortalUserThemeDto(), { name });
      expect(await validate(dto)).not.toHaveLength(0);
   });
});
