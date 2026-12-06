# Architecture and patterns

## Boundaries

Organize by cohesive business capability, then separate responsibilities inside the feature:

```text
feature/
  application/   use cases, ports, transaction coordination
  domain/        rules, value objects, domain errors/events
  infrastructure/ persistence and external adapters
  transport/     controllers, DTOs, presenters
  feature.module.ts
```

Use this depth only when the feature warrants it. A small CRUD capability can remain flat if dependencies still point inward and tests stay clear.

In the MetaBase workspace (`apps/metabase-control`) the agreed layout is one
level of type subfolders inside each feature instead of the layered tree above:

```text
feature/
  controller/  service/  facade/  repository/  dto/  mapper/
  policy/  guard/  client/  helper/  spec/
  (module files and schema/ stay at the module root)
```

Repositories there are an abstract class `XRepository` (`x.repository.ts`,
also the DI token) implemented by `XRepositoryImpl` (`x.repository.impl.ts`)
and bound with `{ provide: XRepository, useClass: XRepositoryImpl }`.

Dependency direction:

```text
transport ─→ application ─→ domain
infrastructure ─implements→ application ports
```

Domain and application code must not depend on controllers, request/response objects, ORM documents, or vendor SDK response shapes.

## Provider design

- Inject the narrowest stable contract.
- Use symbols or typed `InjectionToken`s for ports with multiple implementations.
- Export only providers that form the module's public API.
- Prefer constructor injection in Nest classes for explicit dependencies.
- Use `useFactory` for validated configuration-dependent construction.
- Use request scope only when state truly belongs to one request; it has a performance cost.
- Resolve circular dependencies by correcting ownership or extracting a port. Treat `forwardRef()` as a migration bridge.

## Clean-code checks

- Name classes by responsibility, not vague suffixes such as `Manager` or `Helper`.
- Keep methods at one level of abstraction.
- Replace boolean flag arguments with explicit operations or policy objects.
- Keep side effects at boundaries and pure business decisions easy to unit test.
- Reject primitive obsession for identifiers, money, state transitions, and constrained values when invalid combinations are costly.
- Avoid generic base controllers/services/repositories that hide feature behavior.
- Do not catch an error merely to log and rethrow it; centralize logging to prevent duplicates.

## Pattern decision guide

| Pressure | Prefer | Avoid |
|---|---|---|
| Vendor SDK changes | Adapter behind a port | SDK types throughout services |
| Multiple algorithms | Strategy map/provider | Repeated switches across classes |
| Consistent write transaction | Use-case/command handler | Transaction logic in controller |
| Reliable external notification | Transactional outbox | Publish then commit |
| Persistence isolation | Repository returning domain/application models | Returning ORM entities to API |
| Cross-cutting transport behavior | Guard, pipe, interceptor, filter | Repetition in controllers |
| Complex reusable rule | Policy/specification | Duplicated condition trees |

Do not combine CQRS, DDD, event sourcing, and microservices by default. Each adds operational and cognitive cost and requires a concrete need.

## Module review

Check for:

- clear ownership of each provider and database model;
- no deep imports across feature internals;
- no oversized shared module that becomes a dependency dump;
- explicit public exports;
- stable contracts for events and integrations;
- no persistence model crossing module or transport boundaries;
- idempotent lifecycle hooks and clean shutdown.

Official references: [Modules](https://docs.nestjs.com/modules), [Providers](https://docs.nestjs.com/providers), [Custom providers](https://docs.nestjs.com/fundamentals/custom-providers), [Injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes), [Circular dependency](https://docs.nestjs.com/fundamentals/circular-dependency).
