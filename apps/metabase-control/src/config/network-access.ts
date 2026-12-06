import ipaddr from 'ipaddr.js';

export function normalizeIp(value: string): string {
   return value.split(',')[0]?.trim() ?? '';
}

export function isControlPlanePath(path: string): boolean {
   return ['/api/auth/control', '/api/admin', '/api/docs'].some(
      prefix => path === prefix || path.startsWith(`${prefix}/`)
   );
}

export function isAllowedIp(ip: string, allowedCidrs: string[]): boolean {
   if (!ip) return false;
   try {
      const address = ipaddr.process(ip);
      return allowedCidrs.some(rule => {
         if (rule === '*') return true;
         if (rule === 'private') {
            return ['private', 'loopback', 'uniqueLocal'].includes(
               address.range()
            );
         }
         if (!rule.includes('/')) {
            return address.toString() === ipaddr.process(rule).toString();
         }
         const [network, prefix] = ipaddr.parseCIDR(rule);
         return (
            network.kind() === address.kind() && address.match(network, prefix)
         );
      });
   } catch {
      return false;
   }
}
