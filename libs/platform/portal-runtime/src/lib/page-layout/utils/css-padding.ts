/**
 * Schema padding is admin-authored: accept unitless numbers ("16" -> 16px)
 * and drop invalid values so a previous page's inline padding can't linger.
 */
export function normalizeCssPadding(value: unknown): string | null {
   if (typeof value !== 'string') return null;
   const trimmed = value.trim();
   if (!trimmed) return null;
   const candidate = /^-?\d+(\.\d+)?$/.test(trimmed)
      ? Number(trimmed) === 0
         ? '0'
         : `${trimmed}px`
      : trimmed;
   if (typeof CSS !== 'undefined' && !CSS.supports('padding', candidate)) {
      return null;
   }
   return candidate;
}
