export function isImageAsset(icon: string | null | undefined): boolean {
   if (!icon) return false;
   return (
      icon.includes('/') ||
      /^[A-Za-z0-9_=-]{10,128}$/.test(icon) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
         icon
      )
   );
}
