import type {
   BrandColor,
   BrandColorGroup
} from '../types/portal-brandbook.types';

export const BRAND_COLOR_GROUPS: BrandColorGroup[] = [
   {
      key: 'primary',
      main: '#26619C',
      colors: [
         color('--color-primary-50', '#E6EFF8'),
         color('--color-primary-100', '#F2F7FB'),
         color('--color-primary-200', '#89BBE3'),
         color('--color-primary-300', '#5A9ED8'),
         color('--color-primary-400', '#357CBF'),
         color('--color-primary-500', '#26619C'),
         color('--color-primary-600', '#1F527F'),
         color('--color-primary-700', '#183F62'),
         color('--color-primary-800', '#112C45'),
         color('--color-primary-900', '#091822')
      ]
   },
   {
      key: 'secondary',
      main: '#E9D0CD',
      colors: [
         color('--color-secondary-50', '#FCF8F7'),
         color('--color-secondary-100', '#F7EFEE'),
         color('--color-secondary-200', '#F1E3E1'),
         color('--color-secondary-300', '#EBCFCD'),
         color('--color-secondary-400', '#E6C2BE'),
         color('--color-secondary-500', '#E9D0CD'),
         color('--color-secondary-600', '#C8AEAB'),
         color('--color-secondary-700', '#7D4C5F'),
         color('--color-secondary-800', '#7B6663'),
         color('--color-secondary-900', '#544847')
      ]
   },
   {
      key: 'neutral',
      main: '#94A3B8',
      colors: [
         color('--color-neutral-50', '#F8FAFC'),
         color('--color-neutral-100', '#F1F4F7'),
         color('--color-neutral-200', '#E3E8EE'),
         color('--color-neutral-300', '#CBD5E1'),
         color('--color-neutral-400', '#94A3B8'),
         color('--color-neutral-500', '#64748B'),
         color('--color-neutral-600', '#475569'),
         color('--color-neutral-700', '#334155'),
         color('--color-neutral-800', '#1E293B'),
         color('--color-neutral-900', '#0F172A')
      ]
   },
   {
      key: 'warning',
      main: '#F59E0B',
      colors: [
         color('--color-warning-50', '#FFF7ED'),
         color('--color-warning-100', '#FEF3C7'),
         color('--color-warning-200', '#FDE68A'),
         color('--color-warning-300', '#FCD34D'),
         color('--color-warning-400', '#FBBF24'),
         color('--color-warning-500', '#F59E0B'),
         color('--color-warning-600', '#D97706'),
         color('--color-warning-700', '#B45309'),
         color('--color-warning-800', '#92400E'),
         color('--color-warning-900', '#78350F')
      ]
   },
   {
      key: 'error',
      main: '#B20931',
      colors: [
         color('--color-error-50', '#FEF1F3'),
         color('--color-error-100', '#FCE7EB'),
         color('--color-error-200', '#F9CFD7'),
         color('--color-error-300', '#F4A2B2'),
         color('--color-error-400', '#E25873'),
         color('--color-error-500', '#B20931'),
         color('--color-error-600', '#9C082B'),
         color('--color-error-700', '#810724'),
         color('--color-error-800', '#66051C'),
         color('--color-error-900', '#4E0415')
      ]
   },
   {
      key: 'info',
      main: '#71B2FF',
      colors: [
         color('--color-info-50', '#F0F8FF'),
         color('--color-info-100', '#E1F0FF'),
         color('--color-info-200', '#C2E2FF'),
         color('--color-info-300', '#A3D4FF'),
         color('--color-info-400', '#82C4FF'),
         color('--color-info-500', '#71B2FF'),
         color('--color-info-600', '#5F9FEE'),
         color('--color-info-700', '#4E8DD7'),
         color('--color-info-800', '#3D7BC0'),
         color('--color-info-900', '#2C69A9')
      ]
   },
   {
      key: 'success',
      main: '#4CAF50',
      colors: [
         color('--color-success-50', '#E8F5E9'),
         color('--color-success-100', '#C8E6C9'),
         color('--color-success-200', '#A5D6A7'),
         color('--color-success-300', '#81C784'),
         color('--color-success-400', '#66BB6A'),
         color('--color-success-500', '#4CAF50'),
         color('--color-success-600', '#43A047'),
         color('--color-success-700', '#388E3C'),
         color('--color-success-800', '#2E7D32'),
         color('--color-success-900', '#1B5E20')
      ]
   }
];

export const DEFAULT_THEME_TOKENS = brandTokenMap();

export function brandTokenMap(
   overrides: Record<string, string> = {}
): Record<string, string> {
   const tokens = Object.fromEntries(
      BRAND_COLOR_GROUPS.flatMap(group =>
         group.colors.map(item => [item.token, item.shade])
      )
   );
   return {
      ...tokens,
      '--color-primary': tokens['--color-primary-500'],
      '--color-secondary': tokens['--color-secondary-500'],
      '--color-accent': tokens['--color-secondary-500'],
      '--color-bg': tokens['--color-neutral-50'],
      '--color-warning': tokens['--color-warning-500'],
      '--color-error': tokens['--color-error-500'],
      '--color-info': tokens['--color-info-500'],
      '--color-success': tokens['--color-success-500'],
      '--color-surface': '#FFFFFF',
      '--color-text': tokens['--color-neutral-900'],
      '--color-muted': tokens['--color-neutral-500'],
      '--color-border': tokens['--color-neutral-300'],
      '--brand-primary': tokens['--color-primary-500'],
      '--brand-gradient': `linear-gradient(135deg, ${tokens['--color-primary-500']}, ${tokens['--color-primary-700']})`,
      '--surface-secondary': tokens['--color-neutral-50'],
      '--text-primary': tokens['--color-neutral-900'],
      '--text-secondary': tokens['--color-neutral-600'],
      '--text-muted': tokens['--color-neutral-500'],
      '--border': tokens['--color-neutral-300'],
      '--border-light': tokens['--color-neutral-200'],
      '--text-on-primary': '#FFFFFF',
      '--color-scrim': '#0F172A',
      '--teyf-field-height-small': '2.75rem',
      '--teyf-field-height-medium': '3.5rem',
      '--teyf-field-height-large': '4rem',
      ...overrides
   };
}

export function contrastColor(hex: string): string {
   const value = hex.replace('#', '');
   const red = parseInt(value.slice(0, 2), 16);
   const green = parseInt(value.slice(2, 4), 16);
   const blue = parseInt(value.slice(4, 6), 16);
   return red * 0.299 + green * 0.587 + blue * 0.114 > 150
      ? '#0F172A'
      : '#FFFFFF';
}

export function generatePalette(
   baseHex: string,
   prefix: string
): Record<string, string> {
   return {
      [`--color-${prefix}-50`]: mixColors(baseHex, '#ffffff', 0.95),
      [`--color-${prefix}-100`]: mixColors(baseHex, '#ffffff', 0.8),
      [`--color-${prefix}-200`]: mixColors(baseHex, '#ffffff', 0.6),
      [`--color-${prefix}-300`]: mixColors(baseHex, '#ffffff', 0.4),
      [`--color-${prefix}-400`]: mixColors(baseHex, '#ffffff', 0.2),
      [`--color-${prefix}-500`]: baseHex,
      [`--color-${prefix}-600`]: mixColors(baseHex, '#000000', 0.2),
      [`--color-${prefix}-700`]: mixColors(baseHex, '#000000', 0.4),
      [`--color-${prefix}-800`]: mixColors(baseHex, '#000000', 0.6),
      [`--color-${prefix}-900`]: mixColors(baseHex, '#000000', 0.8)
   };
}

function mixColors(hex1: string, hex2: string, weight: number): string {
   const first = hexToRgb(hex1);
   const second = hexToRgb(hex2);
   const red = Math.round(first[0] * (1 - weight) + second[0] * weight);
   const green = Math.round(first[1] * (1 - weight) + second[1] * weight);
   const blue = Math.round(first[2] * (1 - weight) + second[2] * weight);
   return `#${((1 << 24) | (red << 16) | (green << 8) | blue)
      .toString(16)
      .slice(1)}`;
}

function hexToRgb(hex: string): [number, number, number] {
   let value = hex.replace('#', '');
   if (value.length === 3)
      value = value
         .split('')
         .map(item => item + item)
         .join('');
   return [
      parseInt(value.substring(0, 2), 16),
      parseInt(value.substring(2, 4), 16),
      parseInt(value.substring(4, 6), 16)
   ];
}

function color(token: string, shade: string): BrandColor {
   return { token, shade };
}
