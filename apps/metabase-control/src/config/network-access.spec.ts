import { isAllowedIp, isControlPlanePath, normalizeIp } from './network-access';

describe('production network access', () => {
   it('restricts only control-plane routes', () => {
      expect(isControlPlanePath('/api/auth/control/login')).toBe(true);
      expect(isControlPlanePath('/api/admin/portal-catalog')).toBe(true);
      expect(isControlPlanePath('/api/docs')).toBe(true);
      expect(isControlPlanePath('/api/auth/portal/start')).toBe(false);
      expect(isControlPlanePath('/api/fa/metabank/config')).toBe(false);
   });

   it('accepts only actual private ranges for the private rule', () => {
      expect(isAllowedIp('10.20.30.40', ['private'])).toBe(true);
      expect(isAllowedIp('172.20.1.2', ['private'])).toBe(true);
      expect(isAllowedIp('172.200.1.2', ['private'])).toBe(false);
      expect(isAllowedIp('192.168.1.10', ['private'])).toBe(true);
   });

   it('supports explicit IPv4 and IPv6 CIDRs', () => {
      expect(isAllowedIp('10.10.8.4', ['10.10.8.0/24'])).toBe(true);
      expect(isAllowedIp('10.10.9.4', ['10.10.8.0/24'])).toBe(false);
      expect(isAllowedIp('fd00::2', ['fd00::/64'])).toBe(true);
   });

   it('normalizes the first trusted-proxy address', () => {
      expect(normalizeIp('10.0.0.2, 203.0.113.1')).toBe('10.0.0.2');
   });
});
