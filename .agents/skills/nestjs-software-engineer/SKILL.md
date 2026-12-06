---
name: nestjs-software-engineer
description: Design, implement, refactor, review, debug, and productionize NestJS backends using clean architecture, SOLID, pragmatic design patterns, strict TypeScript, dependency injection, validation, configuration, consistent HTTP errors/responses, security, observability, persistence, testing, and delivery practices. Use for NestJS modules, controllers, providers, guards, pipes, interceptors, filters, DTOs, repositories, integrations, migrations, APIs, microservices, architecture reviews, performance work, upgrades, or production-readiness checks.
---

# NestJS Software Engineer

Build maintainable NestJS systems without turning framework conventions into unnecessary abstraction. Preserve the repository's architecture and public contracts unless the task explicitly requires a migration.

## Required workflow

1. Read repository instructions and inspect the relevant project before proposing changes.
2. Determine the installed NestJS, Node.js, TypeScript, platform adapter, package manager, build system, test runner, validation library, persistence stack, transport, and module boundaries. Never assume versions.
3. For version-sensitive behavior, migrations, configuration, or security, verify current guidance in official NestJS or dependency documentation. Prefer primary sources.
4. Trace the complete request path before editing: transport → validation/auth → controller → use case/service → repository/integration → response/error mapping.
5. State the invariant being protected and make the smallest coherent architectural change.
6. Add or update tests for success, validation, authorization, failure, and cleanup/transaction behavior as applicable.
7. Run repository-native format, lint, targeted tests, production build, and integration/e2e checks in proportion to risk. Do not weaken rules to pass.
8. Report behavior changes, contract or migration implications, verification results, and any unresolved production risk.

## Engineering rules

- Keep controllers thin: translate transport input/output and delegate one use case.
- Keep domain/application logic independent of HTTP, ORM models, decorators, and persistence details.
- Validate all external input at the boundary. Do not trust headers, query strings, params, events, environment variables, or database JSON.
- Use explicit return types and dependency injection. Avoid service locators, static mutable state, circular dependencies, and `forwardRef()` as an architectural default.
- Prefer cohesive feature modules and public module APIs. Do not create global modules for convenience.
- Model expected failures explicitly and map them once at the transport boundary.
- Never leak stack traces, internal exception messages, credentials, SQL, storage keys, or personal data to clients.
- Do not wrap every response automatically when an existing API contract, streaming response, file download, SSE, GraphQL, or third-party protocol says otherwise.
- Use transactions only around a real consistency boundary. Do not keep database transactions open across remote calls.
- Make retries bounded and safe through idempotency, timeouts, backoff, and cancellation.
- Prefer composition and simple providers over inheritance-heavy frameworks.
- Introduce a design pattern only when it removes a demonstrated source of change, coupling, or duplication.
- Keep logs structured and actionable; include correlation context and exclude secrets/PII.
- Treat health, readiness, graceful shutdown, metrics, tracing, security headers, rate limits, and configuration validation as production requirements, not controller concerns.

## Pattern selection

- Use **Strategy** for genuinely interchangeable policies selected at runtime.
- Use **Adapter** for external SDKs and unstable infrastructure APIs.
- Use **Repository** when persistence must be isolated from application behavior; do not expose ORM documents/entities as contracts.
- Use **Factory** for construction with meaningful variants or validated configuration.
- Use **Command/use-case handlers** when independent operations need clear authorization, transactions, or audit boundaries.
- Use **Domain events + outbox** for reliable post-commit integration; do not publish irreversible events before commit.
- Use **Specification/policy objects** only for reusable, composable business rules.
- Avoid pattern-driven folders with pass-through classes and no independent behavior.

## Reference routing

Read only the references needed for the current task:

- Architecture, boundaries, clean code, DI, and patterns: [architecture-and-patterns.md](references/architecture-and-patterns.md)
- System design, service boundaries, consistency, messaging, caching, tenancy, and scaling: [system-design.md](references/system-design.md)
- NestJS 11 bootstrap, configuration, modules, platform differences, and upgrades: [bootstrap-and-configuration.md](references/bootstrap-and-configuration.md)
- DTO validation, API contracts, success responses, exceptions, filters, and versioning: [http-contracts-and-errors.md](references/http-contracts-and-errors.md)
- Authentication, authorization, security, logging, tracing, health, resilience, and performance: [security-observability-resilience.md](references/security-observability-resilience.md)
- Unit/integration/e2e testing, persistence, migrations, CI, and production review: [testing-and-delivery.md](references/testing-and-delivery.md)

## Review output

Lead with concrete findings ordered by severity and cite file locations. Separate correctness/security defects from maintainability suggestions. Explain the failure mode and smallest viable remediation. If no material defect is found, say so and identify remaining test or operational gaps.
