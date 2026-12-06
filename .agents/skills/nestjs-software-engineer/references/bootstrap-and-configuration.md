# Bootstrap and configuration

## Version first

Inspect `package.json`, lockfile, runtime image, and adapter before recommending APIs. For NestJS 11:

- require Node.js 20 or newer and prefer the current supported LTS;
- Express 5 is the default Express integration;
- Fastify 5 is supported by `@nestjs/platform-fastify` 11;
- Express 5 wildcard routes must be named (`*splat` or `{*splat}`);
- Express 5 uses simple query parsing by default;
- Fastify CORS methods may need explicit configuration;
- shutdown hook ordering and dynamic-module identity differ from NestJS 10;
- `@nestjs/config` 4 changes configuration precedence and provides `skipProcessEnv`.

Verify these details against the [official migration guide](https://docs.nestjs.com/migration-guide) when upgrading.

## Production bootstrap order

Configure global concerns before listening:

1. Create the app with buffered startup logs when a custom logger is used.
2. Install the structured logger.
3. Configure trust proxy only for known deployment topology.
4. Apply Helmet/security headers before routes where the adapter requires ordering.
5. Configure restrictive CORS from validated configuration.
6. Set a global prefix and URI/header/media-type versioning when required.
7. Install one strict global validation pipe.
8. Install global exception mapping and response serialization/interceptors.
9. Configure OpenAPI only where intended and protect or disable it in production as required.
10. Enable shutdown hooks and bind to validated host/port.

Do not copy a generic `main.ts` blindly. Preserve platform-specific behavior and existing API contracts.

## Configuration

- Make `ConfigModule` global only when the project intentionally standardizes it.
- Validate environment variables at startup with Joi, Zod, or a typed custom validator.
- Fail fast for missing, malformed, or contradictory configuration.
- Group configuration by bounded context with `registerAs()`.
- Access configuration through typed providers; do not scatter `process.env`.
- Keep secrets out of source, logs, error responses, build artifacts, and client-visible config.
- Separate build-time and runtime configuration deliberately.
- Test configuration parsing and defaults as pure functions.

## Module configuration

For reusable/dynamic modules:

- expose `register()`/`registerAsync()` only when consumers require configuration;
- create stable option tokens;
- support `useFactory`, and add `useClass`/`useExisting` only when needed;
- reuse the same dynamic module object when NestJS 11 module identity must be shared;
- avoid hidden process-wide mutation.

## Adapter awareness

Keep application code adapter-neutral. Isolate Express/Fastify types at transport edges. Before using raw response objects, confirm that standard Nest response handling cannot represent the behavior; raw responses can bypass interceptors and portability.

Official references: [First steps](https://docs.nestjs.com/first-steps), [Configuration](https://docs.nestjs.com/techniques/configuration), [Lifecycle events](https://docs.nestjs.com/fundamentals/lifecycle-events), [Versioning](https://docs.nestjs.com/techniques/versioning), [OpenAPI](https://docs.nestjs.com/openapi/introduction).
