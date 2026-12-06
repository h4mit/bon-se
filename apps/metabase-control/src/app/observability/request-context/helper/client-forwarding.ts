import type {
   ClientContext,
   ClientRequest
} from '../types/client-forwarding.types';
import ipaddr from 'ipaddr.js';

const HOSTNAME =
   /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const MAX_USER_AGENT_LENGTH = 512;

export function clientContextFromRequest(req: ClientRequest): ClientContext {
   return {
      ip: clientIp(req.ip || req.socket?.remoteAddress),
      protocol:
         req.protocol === 'https' || req.protocol === 'http'
            ? req.protocol
            : undefined,
      host: clientHost(req.hostname),
      userAgent: clientUserAgent(req.headers?.['user-agent'])
   };
}

export function clientForwardingHeaders(
   client: ClientContext | undefined
): Record<string, string> {
   if (!client) return {};
   const headers: Record<string, string> = {};
   const forwarded: string[] = [];
   if (client.ip) {
      headers['x-forwarded-for'] = client.ip;
      headers['x-real-ip'] = client.ip;
      // RFC 7239: IPv6 nodes are bracketed and every value may be quoted.
      forwarded.push(
         `for="${client.ip.includes(':') ? `[${client.ip}]` : client.ip}"`
      );
   }
   if (client.protocol) {
      headers['x-forwarded-proto'] = client.protocol;
      forwarded.push(`proto=${client.protocol}`);
   }
   if (client.host) {
      headers['x-forwarded-host'] = client.host;
      forwarded.push(`host="${client.host}"`);
   }
   if (forwarded.length) headers['forwarded'] = forwarded.join(';');
   if (client.userAgent) headers['user-agent'] = client.userAgent;
   return headers;
}

function clientIp(value: string | undefined): string | undefined {
   if (!value) return undefined;
   try {
      // process() also unwraps IPv4-mapped IPv6 (::ffff:10.0.0.1 -> 10.0.0.1).
      return ipaddr.process(value.trim()).toString();
   } catch {
      return undefined;
   }
}

function clientHost(value: string | undefined): string | undefined {
   const host = value?.trim().toLowerCase();
   return host && host.length <= 253 && HOSTNAME.test(host) ? host : undefined;
}

function clientUserAgent(
   value: string | string[] | undefined
): string | undefined {
   const userAgent = (Array.isArray(value) ? value[0] : value)
      // Printable ASCII only: control characters allow header injection and
      // non-Latin-1 characters make fetch() reject the whole request.
      ?.replace(/[^\x20-\x7e]/g, '')
      .trim()
      .slice(0, MAX_USER_AGENT_LENGTH);
   return userAgent || undefined;
}
