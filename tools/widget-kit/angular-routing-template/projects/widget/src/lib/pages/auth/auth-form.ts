import { authText } from './auth-text';
import type { AuthField, AuthScreen } from './types/auth-form.types';

const username: AuthField = {
   name: 'username',
   label: authText.username,
   type: 'text',
   autocomplete: 'username',
   min: 3,
   max: 128,
   pattern: '[a-zA-Z0-9._@\\-]+'
};
const password: AuthField = {
   name: 'password',
   label: authText.password,
   type: 'password',
   autocomplete: 'current-password',
   min: 8,
   max: 128
};
const newPassword: AuthField = {
   ...password,
   label: authText.newPassword,
   autocomplete: 'new-password',
   pattern: '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^a-zA-Z0-9\\s])\\S+'
};
const confirmation: AuthField = {
   ...newPassword,
   name: 'passwordConfirmation',
   label: authText.confirm
};
const phone: AuthField = {
   name: 'phone',
   label: authText.phone,
   type: 'tel',
   autocomplete: 'tel-national',
   numeric: true,
   min: 11,
   max: 11,
   pattern: '09[0-9]{9}'
};
const nationalCode: AuthField = {
   name: 'nationalCode',
   label: authText.nationalCode,
   type: 'text',
   autocomplete: 'off',
   numeric: true,
   min: 10,
   max: 10,
   pattern: '[0-9]{10}'
};
const otp: AuthField = {
   name: 'otp',
   label: authText.otp,
   type: 'text',
   autocomplete: 'one-time-code',
   numeric: true,
   min: 5,
   max: 5,
   pattern: '[0-9]{5}'
};

export const authForms: Record<
   AuthScreen,
   { title: string; fields: readonly AuthField[] }
> = {
   intro: { title: authText.intro, fields: [] },
   login: { title: authText.login, fields: [username, password] },
   otp: { title: authText.otp, fields: [otp] },
   register: {
      title: authText.register,
      fields: [username, phone, nationalCode, newPassword, confirmation]
   },
   registrationOtp: { title: authText.otp, fields: [otp] },
   'forgot-password': { title: authText.reset, fields: [phone, nationalCode] },
   resetOtp: { title: authText.otp, fields: [otp] },
   resetPassword: {
      title: authText.newPassword,
      fields: [newPassword, confirmation]
   },
   firstPassword: {
      title: authText.newPassword,
      fields: [newPassword, confirmation]
   },
   session: { title: authText.session, fields: [] },
   signedIn: { title: authText.signedIn, fields: [] }
};

export function initialAuthScreen(path: string | undefined): AuthScreen {
   switch (path) {
      case 'intro':
      case 'register':
      case 'forgot-password':
      case 'otp':
         return path;
      default:
         return 'login';
   }
}

export function validNationalCode(code: string): boolean {
   if (!/^\d{10}$/.test(code) || /^(\d)\1+$/.test(code)) return false;
   let sum = 0;
   for (let index = 0; index < 9; index++) {
      sum += Number(code[index]) * (10 - index);
   }
   const remainder = sum % 11;
   return Number(code[9]) === (remainder < 2 ? remainder : 11 - remainder);
}
