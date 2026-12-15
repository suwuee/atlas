# Atlas templates and examples

Choose the applicable scope in [SKILL.md](../SKILL.md), then use the corresponding fragments. Adjust heading levels, turn tables into short sentences, merge onto one page, or link existing specifications. Remove sections that do not apply; files and criteria in the examples are illustrative only.

## Contents

1. Standards references and terminology
2. L1 template · System overview
3. L2 template · Package boundaries and navigation
4. L3 template · Module architecture
5. L4 template · Interface contracts
6. Single-page example · Single-package library
7. Multi-file example · acme-orders

L1/L3 structural facts cite concrete configuration keys, code symbols, or runtime records. L2 points to package documentation and public interfaces. L4 separates agreements from implementation and ties acceptance criteria to verification methods and results.

Sections in one document may share the following maintenance record. State baselines separately when they differ. `last-verified` records the scope, date, and version actually checked; mark it as pending when the check is missing. When there is no commit or only partial working-tree changes, see [Record verifiable versions](sync.md#record-verifiable-versions). `status` is the document status; contract effect and test results are recorded separately.

`owner: <owner or to confirm> ｜ last-verified: <scope, date, commit or working tree> ｜ status: <active / draft / deprecated>`

## Standards references

Atlas's four scopes are a documentation organization and maintenance convention. The standards below inform terminology and content; formal conformance must be assessed item by item against a specific architecture description.

- An architecture description identifies the target system, stakeholders, and concerns, and explains the current state through associated architecture viewpoints, views, decisions, and rationale. [ISO/IEC/IEEE 42010:2022](https://www.iso.org/standard/74393.html)
- Interface-related requirements are expressed as verifiable statements and traced to verification evidence via identifiers the project already uses. [ISO/IEC/IEEE 29148:2018](https://www.iso.org/standard/72089.html)
- A product quality model can identify and classify quality requirements. For selected characteristics, the project defines applicable scenarios, measurable targets, and pass conditions. [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html)
- A project can express static structure at different granularity with C4 system context, container, component, and code diagrams, or organize architecture content with the arc42 template. [C4 diagrams](https://c4model.com/diagrams), [arc42 template](https://docs.arc42.org/home/)

## Terminology

| Term | Meaning | Scope |
| --- | --- | --- |
| Stakeholder and concern | People, teams, or organizations involved, and the questions they care about; for example, maintainers care about dependency direction | L1 |
| Architecture viewpoint / view | A viewpoint defines how to express concerns; a view describes a specific system's architecture according to that convention | By concern |
| Runtime element | Application processes, services, data stores, and other runtime participants | L1 |
| Package / module | A package is a unit of build, dependency management, or distribution. A module divides code by responsibility and may live inside a package | L2 (external boundary), L3 (internal structure) |
| Quality requirement | A measurable requirement on product quality under a given scenario, such as a response-time limit under load | L1 entry point |
| Interface contract | Behavior callers can rely on, including inputs, outputs, errors, boundaries, and related acceptance criteria | L4 |

For example, an order-creation interface must keep the 95th percentile response time at or below 250 ms under a test load of 100 requests per second for 10 minutes. Scenario, metric, and threshold all contribute to the acceptance criteria.

---

## L1 template · System overview

```markdown
# <System name> System Overview

<State the applicable environment and version; link related architecture decisions and rationale. When standalone, link this document from the root README or a docs/ index.>

## Scope and readers

- <Target system, responsibility boundary, direct users or external systems>
- <Stakeholders and their concerns>
- <Views, the concerns they address, expression conventions, or links to adopted viewpoints>

## Runtime elements

Identify runtime elements from applicable deployment manifests or service entries.

| Element | Location | Responsibility | Port or entry | Evidence |
| --- | --- | --- | --- | --- |
| <Element> | <path> | <responsibility> | <port or entry, with environment> | <config key or service entry in deployment manifest> |

Register non-service elements such as CLIs and offline jobs by their effect on system behavior. Static configuration can link to maintaining documentation.

## Calls and data flow

- <Caller → callee, state the purpose, synchronous or asynchronous, entry and evidence>
- <Producer → event or channel → consumer, state publish, subscribe, and routing basis>
- <Reader/writer → storage, state data ownership, read/write direction, and evidence>

## Declared dependencies

<A → B means A depends on B. Cite package manifests and dependency types; link applicable dependency-direction constraints separately.>

## Deployment forms

| Environment or form | Content | Evidence |
| --- | --- | --- |
| <Full stack / release subset / variant / local development / CI> | <One sentence> | <Path> |

## Related topics

| Topic | Document | One sentence |
| --- | --- | --- |
| Glossary | `glossary.md` | Core concepts and their canonical names |
| Quality requirements | `quality-attributes.md` | Quality characteristics of interest, scenarios, measures, and target thresholds |
| Constraints | `constraints.md` | Compliance, technology stack, deployment environment |
| External systems | `external-systems.md` | Users, third-party services, SaaS, data sources |
| Cross-cutting concerns | `cross-cutting.md` | Security, observability, resilience, privacy |
| Dependency boundaries | `dependency-boundaries.md` | Allowed or forbidden dependency directions |
| Test strategy | `test-strategy.md` | Test levels, ownership, and gates |

<Keep only applicable topics; link actual maintaining locations or embed sections. List necessary topics that still lack a basis as gaps.>
```

## L2 template · Package boundaries and navigation

```markdown
# <Package name>

<Describe the package's purpose, main users, and public entries.>

## Core boundaries

- <What it provides externally>
- <What it does not do, and who owns that>

## Navigation table

| Reading goal | Document | One sentence |
| --- | --- | --- |
| <What you want to do> | <Link> | <That sentence> |

<Link separately maintained L3/L4 and cross-package descriptions, and update them as content is added, removed, or renamed. Single-page content can use heading navigation directly.>
```

## L3 template · Module architecture

```markdown
# <Package name> module architecture

<Describe module boundaries and link applicable system views and decision rationale.>

## Submodules

| Submodule | Responsibility | Entry |
| --- | --- | --- |
| <Directory> | <One sentence> | <File path> |

## Internal dependencies

<Record internal dependency direction and cite imports, interfaces, or wiring entries. Add transaction boundaries, message handling, failure paths, and retry ownership as needed. Cross-check cross-package dependencies against package manifests.>

## Extension points

- <Extension point, entry link, mandatory constraints, and source>
```

## L4 template · Interface contracts

```markdown
# <Interface name>

<Describe callers, purpose, applicable version, and environment.>

## Agreement in force and basis

<Link requirements, interface definitions, or decisions the project recognizes; state status and applicable version. State call style, input preconditions, output, error semantics, side effects, and compatibility constraints. Mark pending when no basis is in force.>

## Implementation and boundaries

- <Cite entry and implementation symbols; describe current observable behavior, responsibility boundaries, and downstream dependencies.>
- <If they differ, list both sides of the conflict, impact, and confirmation path. List proposed changes separately.>

## Acceptance and verification

| Requirement source and acceptance criteria | Verification method | Target version result | Verification evidence |
| --- | --- | --- | --- |
| <Requirement in force or criteria marked proposed, including observable pass conditions> | <Command, case, or check> | <Passed / Failed / Unverified> | <Run date, tested version, environment, and record; state why when missing> |

<Keep verification results for historical versions. When only cases exist, note that execution records are missing.>
```

---

## Single-page example · Single-package library

A fictional `@acme/text` exposes only one public function. Combine scope, boundaries, current interface, and verification information in the root `README.md`. Omit L3 because no internal collaboration needs explanation.

```markdown
# @acme/text

Lets application developers trim leading and trailing whitespace from strings in-process. Package exports are in [package.json](package.json) and [src/index.ts](src/index.ts).

## strip(value)

The [current implementation](src/strip.ts) accepts a string and returns `value.trim()`. No confirmed interface specification exists yet. The whitespace character set and compatibility commitment await confirmation by the maintainer.

[Existing tests](tests/strip.test.ts) check `strip("  a ") === "a"`. Run `npm test` to verify. The current commit has no execution record, so the result is unverified.

owner: to confirm ｜ last-verified: exports and source code, 2026-12-13, 9ac31e2 ｜ status: draft
```

## Multi-file example · acme-orders

One fictional pnpm monorepo demonstrates all four scopes. Directories, evidence paths, and commit IDs illustrate the style. The repository README links to the L1 overview.

### L1 example · `docs/architecture/system-overview.md`

```markdown
# acme-orders System Overview

## Scope and readers

acme-orders provides order creation and queries. The system includes a web application, an order API, and PostgreSQL storage. [Architecture decision records](../adr/README.md) explain decisions that shape the current structure.

| Stakeholder | Concern | View and expression convention |
| --- | --- | --- |
| Application developer | Request handling paths, dependencies between services and packages | Runtime calls and declared dependencies use directed relations; arrows point from caller or dependent to target |
| Operator | Which processes, ports, and start methods exist in local development | The deployment table lists start entries and configuration evidence per environment |

## Runtime elements

The local environment is declared by `docker/compose.yml`.

| Element | Location | Responsibility | Port or entry | Evidence |
| --- | --- | --- | --- | --- |
| web | `apps/web` | Order operation UI | Host 3000 | `services.web.ports` in `docker/compose.yml` |
| api | [apps/api](../../apps/api/README.md) | Order HTTP API | Host 8080 | `services.api.ports` in `docker/compose.yml` |
| postgres | `docker/` | Order data store | Internal 5432 | `services.postgres.expose` in `docker/compose.yml` |

## Calls and data flow

- The web application requests the order API through `@acme/api-client`. The call entry is `apps/web/src/orders/client.ts`.
- The API order repository reads and writes PostgreSQL. The repository entry is `apps/api/src/repos/order.ts`; database connection configuration is in `docker/compose.yml`.

## Declared dependencies

Package `package.json` files declare these dependencies through `workspace:*`.

- api → {db}
- web → {api-client, routing}
- db → {types}
- api-client → {types}

## Deployment forms

| Form | Content | Evidence |
| --- | --- | --- |
| Full stack | 3 services | docker/compose.yml |
| Local development | Root `dev` script | package.json |

## Related topics

| Topic | Document | One sentence |
| --- | --- | --- |
| Glossary | [Order glossary](../glossary.md) | Order states and domain terms |
| Interface requirements | [Order API v1](../requirements/orders-v1.md) | Order creation and retry guarantees |
| Consistency constraints | [ADR-009](../adr/009-order-transaction.md) | Transaction boundary for orders and idempotency keys |

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L2 example · `apps/api/README.md`

```markdown
# @acme/api

Provides HTTP endpoints for order creation, queries, and state transitions to the web application; see the [system overview](../../docs/architecture/system-overview.md).

## Core boundaries

- Provides all order-domain HTTP endpoints and business rules.
- Database schema and migrations are maintained by [@acme/db](../../packages/db/README.md).

## Navigation table

| Reading goal | Document | One sentence |
| --- | --- | --- |
| Module internals | [Module architecture](docs/architecture.md) | Routes, domain, and repository adapters |
| Order creation behavior | [Create-order interface contract](docs/api/create-order.md) | Transaction boundary and idempotency key |
| Data access boundary | [@acme/db](../../packages/db/README.md) | Database schema and migrations |

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L3 example · `apps/api/docs/architecture.md`

```markdown
# @acme/api module architecture

The [system overview](../../../docs/architecture/system-overview.md) describes how web, API, and PostgreSQL interact.

## Submodules

| Submodule | Responsibility | Entry |
| --- | --- | --- |
| src/routes/ | Endpoint definitions and parameter validation | src/routes/index.ts |
| src/domain/ | Order state machine and business rules | src/domain/order.ts |
| src/repos/ | Mapping between domain objects and the db package | src/repos/order.ts |

## Internal dependencies

`routes → domain → repos → @acme/db`. Dependency direction follows the imports at these entries and the [package manifest](../package.json). [The order repository](../src/repos/order.ts)'s `createOnce` writes orders and idempotency keys in one transaction; see the accepted [ADR-009](../../../docs/adr/009-order-transaction.md).

## Extension points

- New endpoints register through the [route registration entry](../src/routes/index.ts) and attach parameter validation.
- When adding a state transition, update the [order state table](../src/domain/order.ts) and corresponding use cases.

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L4 example · `apps/api/docs/api/create-order.md`

```markdown
# create-order

The web application creates orders through order API v1.

## Agreement in force and basis

REQ-17 in the approved [Order API v1](../../../../docs/requirements/orders-v1.md) applies to the current version. `POST /orders` requires an `Idempotency-Key` and a request body matching the [request schema](../../src/routes/orders.schema.ts). Success returns `201` and an order number. When the same customer retries with the same key and an identical body, the API returns the original order number without creating another order. Reusing the key with a different body returns `409`.

## Implementation and boundaries

The [order route](../../src/routes/orders.ts) validates input and maps body conflicts to `409`. The write path and transaction constraints are in the [module architecture](../architecture.md#internal-dependencies). Only source code was checked; concurrent request behavior is not yet verified.

## Acceptance and verification

Run `pnpm --filter @acme/api test -- create-order` and distinguish coverage by case.

| Requirement source and acceptance criteria | Verification method | Target version result | Verification evidence |
| --- | --- | --- | --- |
| REQ-17 / AC-01: same customer, same key, identical body submitted sequentially twice returns `201` and the same order number, with one new order | Sequential retry case | Passed | 2026-12-13, `a1b2c3d`, integration environment, [CI 417](../../../../ci/417/create-order.log) |
| REQ-17 / AC-02: same customer, same key, identical body submitted concurrently twice returns the same order number, with one new order | Concurrent retry case | Unverified | Only an old [historical record](../../../../ci/382/create-order.log) from `982be31` |
| REQ-17 / AC-03: same customer reuses the key with a different body; the second request returns `409` and creates no order | Body-conflict case | Unverified | No execution record for the current version |

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```
