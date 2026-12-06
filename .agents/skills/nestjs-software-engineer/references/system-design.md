# System design

## Start with constraints

Before selecting architecture, identify:

- business capabilities and ownership;
- traffic shape, payload size, latency and availability targets;
- consistency, durability and ordering requirements;
- data volume, retention, privacy and residency;
- failure domains and external dependencies;
- team boundaries, release cadence and operational maturity;
- cost and migration constraints.

Do not select microservices, queues, event sourcing, CQRS, sharding, or multi-region deployment without a requirement that pays for their complexity.

## Deployment boundary

Prefer a modular monolith when one deployment and database can meet the constraints. Enforce module boundaries so capabilities can evolve independently.

Extract a service only when at least one pressure is concrete:

- independent scaling or availability;
- distinct security/compliance boundary;
- separate data ownership or lifecycle;
- independent team/release cadence;
- isolation from expensive or unreliable workloads.

Before extraction, define API/event ownership, data migration, observability, retries, compatibility, and failure behavior.

## Data and consistency

- Assign one authoritative owner for mutable data.
- Avoid shared-database writes across services.
- Use local ACID transactions for local invariants.
- Use optimistic concurrency or database locking based on contention and invariant risk.
- Use saga/process-manager coordination for multi-step distributed workflows.
- Use an outbox for reliable event publication after commit and an inbox/deduplication strategy for consumers.
- Design for at-least-once delivery unless the infrastructure proves stronger guarantees end to end.
- Document acceptable stale reads and reconciliation behavior.

## API and messaging

Use synchronous APIs when the caller needs an immediate result and both parties can share availability. Use asynchronous messaging for decoupled workflows, buffering, fan-out, or long-running work.

Every integration contract should define:

- schema and version compatibility;
- ownership and deprecation;
- timeout, retry and idempotency behavior;
- ordering and duplicate handling;
- authentication/authorization;
- error/dead-letter and replay policy;
- observability and correlation identifiers.

Do not use an event bus as an untyped global dependency. Events describe completed facts; commands request an action and have one logical owner.

## Caching

Define cache purpose, key namespace, tenant isolation, TTL, invalidation, maximum staleness, serialization version, size limit, and stampede protection. Prefer cache-aside for derived reads. Never make correctness depend on a cache unless it is designed as authoritative infrastructure.

## Multi-tenancy

Select database-per-tenant, schema-per-tenant, or shared-schema tenancy from isolation, scale, operational cost and regulatory constraints. Enforce tenant identity at authentication, application, query, cache, event and logging boundaries. Test cross-tenant access explicitly.

## Scaling and reliability

- Keep HTTP instances stateless where practical.
- Externalize sessions and durable jobs.
- Bound concurrency, queues, batches and pagination.
- Scale from measured saturation, not request count alone.
- Design overload behavior: reject, shed, queue, degrade or serve stale data deliberately.
- Separate liveness from readiness and support graceful draining.
- Define SLOs and error budgets before complex high-availability work.
- Test dependency failure, partial outage, retry storms and recovery.

## Architecture decision record

For consequential decisions, record:

1. context and constraints;
2. considered options;
3. decision and rationale;
4. consequences and operational costs;
5. migration and rollback approach;
6. signals that should trigger reevaluation.

Nest-specific references: [Microservices](https://docs.nestjs.com/microservices/basics), [CQRS](https://docs.nestjs.com/recipes/cqrs), [Queues](https://docs.nestjs.com/techniques/queues), [Caching](https://docs.nestjs.com/techniques/caching), [Serverless](https://docs.nestjs.com/faq/serverless).
