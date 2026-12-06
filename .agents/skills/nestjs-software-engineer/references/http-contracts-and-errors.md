# HTTP contracts and errors

## Input boundary

Use DTO classes for runtime validation; TypeScript interfaces disappear at runtime. Configure a strict global `ValidationPipe` unless the existing public contract requires another policy:

```ts
new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  forbidUnknownValues: true,
})
```

Choose implicit conversion deliberately. Prefer explicit transforms for dates, identifiers, booleans, arrays, and money. Validate nested DTOs correctly. Apply size and complexity limits before expensive work.

## Contract design

- Separate create/update/query DTOs when their invariants differ.
- Never expose persistence entities/documents directly.
- Return explicit response DTOs/presenters.
- Define pagination, filtering, sorting, nullability, and timestamp formats.
- Version breaking public contract changes.
- Keep OpenAPI metadata aligned with actual validation and status codes.
- Preserve file, stream, SSE, webhook, GraphQL, and health-check protocol shapes.

## Error taxonomy

Distinguish:

1. **Validation/transport errors**: malformed external input.
2. **Authentication/authorization errors**: missing identity or denied capability.
3. **Domain/application errors**: expected business failure such as conflict or invalid transition.
4. **Infrastructure errors**: database, storage, network, queue, or dependency failure.
5. **Programmer defects**: violated assumptions and unexpected exceptions.

Domain/application code should throw typed framework-independent errors or return an explicit result. Map them once to HTTP at the transport boundary. Do not throw `BadRequestException` from domain objects or repositories.

## Safe error envelope

Follow the repository contract. If none exists, use a stable shape such as:

```json
{
  "error": {
    "code": "account.already_exists",
    "message": "The account already exists.",
    "details": [],
    "requestId": "..."
  }
}
```

- Keep `code` stable and machine-readable.
- Localize presentation messages only at the appropriate boundary.
- Include field-level validation details without echoing secrets.
- Expose request/correlation IDs.
- Never expose stack traces or raw upstream/database messages.

## Filters and interceptors

- Use a global exception filter for normalization, safe logging, and known error mapping.
- Preserve Nest `HttpException` status intentionally; normalize its body if the contract requires it.
- Convert unknown exceptions to 500 and log them once with stack and request context.
- Map upstream timeout/unavailability separately from invalid client input.
- Use interceptors for response serialization, timing, caching, and cross-cutting transport behavior.
- Do not apply a universal success envelope to streams, files, SSE, GraphQL, or contracts that already define a shape.
- Avoid mixing `@Res()` passthrough with standard return handling unless necessary and tested.

## Status semantics

Use HTTP semantics consistently: 400 malformed request, 401 unauthenticated, 403 unauthorized, 404 absent resource, 409 state/uniqueness conflict, 412 precondition failure, 422 semantically invalid input when the API standard chooses it, 429 throttled, 502 invalid upstream response, 503 unavailable dependency, and 504 upstream timeout.

Official references: [Validation](https://docs.nestjs.com/techniques/validation), [Exception filters](https://docs.nestjs.com/exception-filters), [Interceptors](https://docs.nestjs.com/interceptors), [Serialization](https://docs.nestjs.com/techniques/serialization).
