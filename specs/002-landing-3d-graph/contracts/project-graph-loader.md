# Contract: Project Graph Loader

**Feature**: [spec.md](../spec.md) · **Satisfies**: FR-005 – FR-010, FR-026, FR-028 · **Research**: [R2](../research.md), [R3](../research.md), [R8](../research.md)

The boundary between CDF retrieval and everything that renders. Defined as an interface so the 3D view can be built and tested against a fake, and so the retrieval strategy can change without touching a component (AGENTS.md §3, §4).

## Responsibilities

Retrieve every instance from every data model in the project, deduplicate by `(space, externalId)`, resolve direct-relation properties into links between loaded nodes, and report progress while doing it. Nothing else — no rendering concerns, no filter state, no camera.

## Consumer-visible behaviour

**Progressive delivery.** Results arrive incrementally, not as one resolved promise at the end. The view must be able to render and be interactive before the load finishes (FR-008), and the running count must be observable throughout.

**Cancellation.** An in-flight load can be cancelled and whatever arrived is kept, not discarded (FR-009). Cancellation is cooperative: outstanding requests are abandoned, already-parsed results are retained.

**Bounded concurrency.** The loader never has more than a configured number of requests in flight, and it retries throttled responses with exponential backoff (FR-028, R8). A throttled request that later succeeds is invisible to the consumer — reported as ordinary progress, never as an error. This distinction matters for FR-026: a permanent failure and a recoverable throttle must not surface the same way.

**Partial failure.** One data model failing does not discard the others. The loader reports which model failed alongside the results that succeeded (FR-026).

**Honesty.** Every node returned corresponds to a real instance. A direct relation pointing outside the loaded set is dropped, never materialised as a placeholder node — that would violate FR-006 (R3).

**Capping.** When the configured ceiling is enabled and reached, the highest-degree nodes are retained and the loader reports both the number returned and the true total, so the consumer can disclose the gap (FR-010). The cap ships disabled.

## Retrieval strategy

Instances are fetched **with view sources**, not identity-only. Identity-only responses carry no direct relations, so a loader built that way would produce a disconnected point cloud — visually plausible and silently wrong (R3). Properties are needed for the `name` label regardless, so one pass serves both.

Reverse traversal is deliberately absent. Because every node is loaded, every reverse direct relation is the far end of a forward one already in hand. The existing explorer needs bidirectional chasing only because it holds a subgraph. Do not add reverse traversal here "for completeness" — it is redundant by construction.

## Injection and testing

The concrete CDF implementation is reached only through a factory (AGENTS.md §4). Tests supply a fake that yields scripted progress, so view behaviour is testable without network or WebGL.

Per AGENTS.md §6, the implementation requires tests covering: correct request construction; response parsing into nodes and links; dangling links dropped; deduplication across overlapping views; error surfaced on non-OK status; throttled requests retried and not reported as failure; cancellation retaining partial results; and cap enforcement retaining highest-degree nodes.
