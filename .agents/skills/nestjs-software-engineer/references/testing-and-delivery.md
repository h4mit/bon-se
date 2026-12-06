# Testing and delivery

## Test by boundary

- **Unit tests**: pure domain rules, policies, mappers, configuration parsing, and use cases with port fakes.
- **Provider integration tests**: Nest testing module wiring, guards, pipes, interceptors, filters, repositories, transactions, and adapters.
- **HTTP e2e tests**: real routing and validation with an isolated database/dependency environment.
- **Contract tests**: public HTTP/events and external adapter assumptions.
- **Migration tests**: upgrade from representative prior schema/data and rollback/forward-fix behavior.

Test behavior rather than private implementation. Avoid excessive provider mocking that reproduces Nest internals without exercising wiring.

## Required scenarios

For changed behavior, cover applicable cases:

- success and empty results;
- malformed, unknown, boundary, and oversized input;
- unauthenticated, unauthorized, wrong tenant/owner;
- domain conflict and invalid state transition;
- database/integration timeout, unavailable dependency, malformed upstream response;
- duplicate request/message and retry safety;
- transaction rollback and outbox consistency;
- resource cleanup, shutdown, and cancellation;
- response/error contract and redaction.

NestJS 11 dynamic modules use object identity for deduplication. In integration tests, reuse the dynamic module object or resolve the correct instance with `module.select(...)`, `get(..., { each: true })`, or the legacy deep-hash algorithm only when migration compatibility requires it.

## Persistence

- Put schema changes in reviewed migrations, never startup synchronization in production.
- Make expand/migrate/contract changes backward compatible for rolling deployments.
- Add indexes from measured query patterns and verify query plans.
- Enforce critical invariants in both application behavior and database constraints where possible.
- Translate vendor errors into stable infrastructure/application errors.
- Do not hold transactions across network calls.
- Test concurrency for uniqueness, balances, counters, inventory, and state transitions.

## Delivery gate

Use the repository's package manager and task runner. For Nx workspaces, use Nx targets rather than bypassing them.

Run:

1. formatter check;
2. lint;
3. typecheck/build;
4. targeted unit and integration tests;
5. affected e2e/contract tests;
6. migration validation;
7. dependency/security scanning already adopted by the repository;
8. production build/container startup and health probe when deployment behavior changes.

Do not silently regenerate lockfiles, snapshots, API specs, or migrations unrelated to the task.

## Production review checklist

- strict startup configuration validation;
- supported Node/Nest/adapter versions;
- predictable API versioning and deprecation;
- safe errors and structured logs;
- authn/authz and tenant isolation;
- rate limits, timeouts, payload limits, CORS and headers;
- readiness/liveness and graceful shutdown;
- telemetry and actionable alerts;
- bounded queries and dependency pools;
- idempotency, retries, transactions and outbox;
- backups, migrations and rollback/forward-fix plan;
- tests for failure paths, not only happy paths.

Official references: [Testing](https://docs.nestjs.com/fundamentals/testing), [Database techniques](https://docs.nestjs.com/techniques/database), [Deployment](https://docs.nestjs.com/deployment), [SWC](https://docs.nestjs.com/recipes/swc).
