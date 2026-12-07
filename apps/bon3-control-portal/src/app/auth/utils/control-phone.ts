export const CONTROL_MOBILE_PATTERN = /^[0۰٠][9۹٩][0-9۰-۹٠-٩]{9}$/u;

export function controlPhoneNumber(value: string): string {
   return value
      .replace(/[۰-۹]/gu, digit => String(digit.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/gu, digit => String(digit.charCodeAt(0) - 0x0660));
}
