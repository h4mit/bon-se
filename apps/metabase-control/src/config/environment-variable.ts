/**
 * Returns a non-empty environment variable. Configuration is supplied by the
 * deployment environment; application code must not silently invent defaults.
 */
export function requiredEnvironmentVariable(name: string): string {
   const value = process.env[name]?.trim();
   if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
   }
   return value;
}

export function optionalEnvironmentVariable(name: string): string | undefined {
   const value = process.env[name]?.trim();
   return value || undefined;
}
