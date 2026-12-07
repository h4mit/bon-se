export class ApiError extends Error {
   constructor(status, code) {
      super(code);
      this.status = status;
   }
}

export function respond(res, status, value) {
   res.statusCode = status;
   res.setHeader('Cache-Control', 'no-store');
   res.setHeader('X-Content-Type-Options', 'nosniff');
   if (value !== undefined)
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
   res.end(value === undefined ? undefined : JSON.stringify(value));
}

export function checkOrigin(req) {
   const origin = req.headers.origin;
   const protocol = req.socket.encrypted ? 'https:' : 'http:';
   if (
      req.headers['sec-fetch-site'] === 'cross-site' ||
      (origin !== undefined && origin !== protocol + '//' + req.headers.host)
   ) {
      throw new ApiError(403, 'csrf');
   }
}

export async function readJson(req) {
   if (
      req.headers['content-type']?.split(';')[0].trim().toLowerCase() !==
      'application/json'
   ) {
      throw new ApiError(415, 'json_required');
   }
   const limit = 8192;
   if (Number(req.headers['content-length']) > limit)
      throw new ApiError(413, 'request_too_large');
   const parts = [];
   let length = 0;
   for await (const chunk of req) {
      length += chunk.length;
      if (length > limit) throw new ApiError(413, 'request_too_large');
      parts.push(chunk);
   }
   try {
      const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body))
         throw new Error();
      return body;
   } catch {
      throw new ApiError(400, 'invalid_input');
   }
}

export function authLimiter() {
   const counts = new Map();
   return address => {
      const now = Date.now();
      for (const [key, value] of counts)
         if (value.until <= now) counts.delete(key);
      const entry = counts.get(address) ?? { count: 0, until: now + 60_000 };
      if (entry.count >= 40) throw new ApiError(429, 'rate_limited');
      entry.count++;
      counts.set(address, entry);
   };
}
