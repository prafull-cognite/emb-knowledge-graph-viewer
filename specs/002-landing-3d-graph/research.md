# Phase 0 Research: Landing Page with Project-Wide 3D Knowledge Graph

**Feature**: [spec.md](./spec.md)
**Date**: 2026-07-26

## R1 — Can the reference implementation be reused?

**Question**: The feature request cites [AlexW00/obsidian-3d-graph](https://github.com/AlexW00/obsidian-3d-graph) as having "already managed to do it". What can actually be reused?

**Findings**

The plugin's rendering is roughly 200 lines in `src/views/graph/ForceGraph.ts`, and a comment at the top records that it is itself adapted from vasturiano's official highlight example. It is tightly coupled to Obsidian: it takes a `Graph3dPlugin`, reads plugin settings state, subscribes to an Obsidian `EventBus`, and operates on `TFile`-derived nodes. None of that transfers.

What does transfer is the underlying library and the technique set.

`3d-force-graph` is at **v1.80.0**, MIT licensed, last published April 2026, around 333,000 weekly downloads. It ships as ESM with `three` as a normal dependency (`>=0.179 <1`), alongside `three-forcegraph` and `three-render-objects`. Vite integration is unremarkable.

Techniques worth copying from the plugin:

- Hover highlights the hovered node, its neighbours, and the links between them, by tracking two id sets and re-evaluating the colour accessors.
- Highlighted links carry directional particles, which is what gives the graph its sense of liveness.
- Colours are pulled from the host theme rather than hardcoded.
- A repaint is forced by re-setting an accessor to its own current value — `instance.nodeColor(instance.nodeColor())`. Non-obvious, and necessary.

**Decision**: adopt the library, port the techniques, copy no code.

**Consequence for FR-017 (filtering)**: `nodeVisibility` and `linkVisibility` are predicate accessors evaluated per frame. Swapping the predicate — or, for our dim-don't-hide requirement, swapping `nodeColor` and `nodeOpacity` — changes appearance with no data refetch, no graph rebuild, and no relayout. The filtering requirement is close to free, and the "no relayout" clause in FR-017 falls out of the design rather than needing to be engineered.

## R2 — What is the real scale of the target project?

**Question**: FR-005 requires showing every instance from every data model. Is that achievable, and at what cost?

**Findings**

Measured directly on 2026-07-26 (full detail in [data-model.md](./data-model.md)): 5 data models, 9 spaces, and after deduplicating overlapping views approximately **2,300–2,600 unique instances**.

This settles a question that would otherwise have dominated the design. At a few million instances, "show everything" and "use `3d-force-graph`" are mutually exclusive — the library builds one mesh per node and one line per link, and both the renderer and the `d3-force-3d` simulation degrade badly past roughly 5,000 nodes. At 2,500 nodes and an expected 5,000–8,000 links, the project sits squarely inside the range the library was built for. Obsidian vaults are the same order of magnitude, which is precisely why the reference implementation performs well.

**Decision**: load the project in full. No sampling, no synthetic padding, no degradation of fidelity.

**Residual risk**: this conclusion is specific to the measured project. The user explicitly asked that a substantially larger project not fall over. Hence FR-010 — a cap that exists but ships disabled, retaining highest-degree nodes when engaged. Degree-based retention rather than random sampling, because random sampling of a sparse graph produces visual noise while degree-based retention preserves the hub structure that makes a graph legible.

## R3 — How are relationships actually obtained?

**Question**: What is the cheapest retrieval that satisfies FR-007?

**Findings**

The tempting optimisation is to list instances without requesting view sources, which returns identity only and is the smallest possible payload. It is also wrong here.

Practically every relationship in this project is a direct relation or reverse direct relation; the schema scan found exactly one true edge connection in either primary model, and it is 3D imagery. Identity-only retrieval carries no direct relations, so a loader built that way would render a fully disconnected point cloud. That would look superficially fine and silently fail FR-007 — the worst class of bug, because nothing errors.

**Decision**: retrieve instances **with** view sources. Properties are needed anyway for the `name` label, so the same pass serves both. Links are then derived client-side by resolving direct-relation property values against loaded node identities.

**Simplification worth recording**: because every node is loaded, every forward direct relation is present, and every reverse direct relation is just the far end of a forward one. Reverse traversal is therefore unnecessary. The existing explorer must chase relations in both directions only because it holds a subgraph. Full-project loading makes this loader structurally simpler than the incremental one, not more complex — which is counterintuitive and worth stating so nobody "improves" it by adding reverse traversal later.

**Guard**: a direct relation may point outside the loaded set. Such links must be dropped, never materialised as a placeholder node — that would violate FR-006.

## R4 — What does the handoff to the existing explorer require?

**Question**: FR-020 through FR-022 require opening the explorer with a chosen node as origin. How much of that already exists?

**Findings**

Nearly all of it. `handleSelectOrigin(entry: OriginEntry)` in `src/App.tsx` already performs exactly the required sequence: restore the data model, restore the view, clear the graph, add the node, and auto-expand in both directions. The overview therefore only needs to produce an `OriginEntry`.

**But there is a latent defect on that path.** At `src/App.tsx:648`:

```typescript
if (entry.searchView && views.length > 0) {
```

On a cold handoff, `setSelectedModel` is called in the same tick, so `views` is still `[]`. The view restore silently no-ops, and `handleExpandBothDirections` then runs against an empty `views` array, which skips enrichment entirely. The origin node arrives with no `viewTypes` and no label — wrong colour, raw external ID as the label, empty property panel.

This is currently masked. Origin-history clicks happen mid-session when views are already loaded, so the race never opens. A landing-page handoff is the first cold-start caller and will hit it every time.

**Decision**: gate the handoff on `views.length > 0` before firing. Recorded as spec FR-021 so it becomes a task rather than a debugging session.

## R5 — How is the existing app kept untouched?

**Question**: FR-023 and FR-024 forbid changing existing behaviour. Is a landing page compatible with that?

**Findings**

Yes, and the blast radius is unusually small. `AppContent` is self-contained; wrapping it in a page switch and passing one optional prop requires no change to its body. The Pixi engine in `src/lib/force-graph/`, `useGraphStore`, `useGraphQuery`, every panel and dialog: untouched.

**Decision**: exactly three existing files are modified. `src/App.tsx` gains a page switch and an optional `initialOrigin` prop. `src/components/CommandBar.tsx` gains one navigation control. `src/lib/appConfig.ts` gains a `landing` configuration section. Everything else is new files.

**Accepted cost**: the app will contain two graph rendering engines — PixiJS 2D for the explorer, three.js 3D for the overview. Consolidating them would mean rewriting the explorer's renderer, which is precisely what FR-024 forbids. Recorded in the plan's Complexity Tracking table.

## R6 — How is a WebGL renderer tested without WebGL?

**Question**: The repo tests under happy-dom, which provides no WebGL context. AGENTS.md §6 requires tests for every new module with logic.

**Findings**

Instantiating `3d-force-graph` in happy-dom will fail. Mocking the module wholesale with `vi.mock` is discouraged by AGENTS.md §6, which prefers dependency injection and requires a written justification when mocking is unavoidable.

**Decision**: the renderer is constructed through an injected factory, per AGENTS.md §3. Production supplies the real factory; tests supply a stub recording the accessor calls made against it. This satisfies the testing constraint through the architecture the constitution already mandates, rather than needing an exception.

**Secondary benefit**: the factory seam is also the swap point if the library's per-node-mesh ceiling is ever reached and a custom points renderer becomes necessary.

## R7 — Bundle cost

**Question**: What does three.js cost a user who only ever opens the explorer?

**Findings**: three.js is roughly 150 KB gzipped, plus the wrapper libraries. The explorer already carries PixiJS; stacking both into one bundle penalises every user for a page many will not open.

**Decision**: the overview loads as a lazy route via dynamic import. A user who goes straight to the explorer never downloads the 3D chunk.

## R8 — How is the load kept inside CDF's rate limits?

**Question**: FR-028 requires bounded concurrency and backoff. SC-002 demands ~2,500 instances in 15 seconds. These pull against each other — how are both satisfied?

**Findings**

The load fans out across 5 data models, 9 spaces, and every view in each, each of which paginates. Fetched sequentially, the round-trip latency alone puts the 15-second target out of reach. Fetched all at once, the project starts returning 429s, and naive retry-on-failure turns one throttled response into a retry storm.

This repo already has the answer written down. The `dm-limits-and-best-practices` skill documents a `QueuedTaskRunner` semaphore for exactly this shape of problem — controlling how many Data Modelling requests are in flight while keeping the queue saturated.

**Decision**: a bounded task runner with a configurable ceiling, defaulting to a small number of concurrent requests, combined with exponential backoff on throttled responses. Throttling that the runner recovers from is reported as progress, never as an error (FR-028). The ceiling lives in `appConfig.ts` so it can be tuned without a code change.

**Why this is not merely a performance concern**: partial failure semantics (FR-026) require distinguishing a request that failed permanently from one that was throttled and will succeed on retry. Conflating them would surface a spurious error mid-load and, worse, could discard a data model's results for a condition that resolves itself.

## R9 — Motion, and what accessibility is in scope

**Question**: FR-014 requires the graph to auto-rotate when idle. This is the one open `NEEDS CLARIFICATION` from the plan.

**Findings**

FR-014 as written conflicts with `prefers-reduced-motion`. Continuous unprompted rotation is the canonical example the media query exists to suppress, and it can provoke real symptoms in people with vestibular disorders. The requirement says MUST rotate, unconditionally, which cannot both stand and be accessible.

These are two separable questions, and only one is genuinely a decision:

Honouring `prefers-reduced-motion` is not a judgement call. It is an OS-level preference the user has already expressed, and WCAG 2.1 SC 2.3.3 covers it. **Decision**: FR-014 yields when the media query is set — the graph renders static and does not auto-rotate, while every user-initiated motion still works. FR-014 needs the caveat written into it; flagged for confirmation rather than amended silently.

Keyboard navigation of the graph is a real scope question and remains open. A 3D force graph has no natural tab order, and inventing one — cycling nodes by degree, by name, by proximity — is a design decision with no obvious default. The explorer is keyboard-navigable and is where detailed work happens, which is an argument for the overview being explicitly pointer-only in v1 with a documented keyboard route into the explorer instead. **Recommendation**: state pointer-only as an explicit, documented limitation for v1 rather than leaving it unstated. Requires confirmation.

## R10 — What does releasing the overview actually involve?

**Question**: FR-036 requires stopping the simulation, stopping the render loop, releasing graphics resources, and dropping loaded data. SC-010 asserts the explorer is no worse off for a prior visit. What does that take?

**Findings**

Four distinct things hold resources, and forgetting any one of them leaves a leak that SC-010 is meant to catch:

The `d3-force-3d` simulation keeps ticking unless explicitly stopped; a hidden graph still burns CPU on layout. The `requestAnimationFrame` render loop likewise continues, competing for frames with the explorer's Pixi loop. The WebGL context holds GPU buffers for every node mesh and link line, and browsers cap concurrent contexts, so an undisposed context is not merely wasted memory but a resource the explorer's renderer may be denied. Finally the node and link arrays, plus a three.js `Object3D` per node with its own matrices, sit in the JS heap.

`3d-force-graph` exposes `_destructor()` for renderer and scene teardown, and `pauseAnimation()` for the loop.

**Decision**: a single `teardown.ts` module owns the whole sequence, called from `ProjectGraph3D`'s unmount path, and the injected renderer factory exposes `dispose` so the test stub can assert it was called. Teardown is a tested requirement, not a best-effort cleanup — the stub records the call and the test fails if unmount skips it.

**Why a dedicated module**: cleanup spread across a `useEffect` return is where leaks hide. One module with one entry point can be tested in isolation and reviewed at a glance.

## R11 — Which interaction controls, and why not more

**Question**: FR-029 through FR-035 fix the control set. What settled the boundary?

**Findings**

The reference implementation offers orbit, zoom, pan, click-to-focus, hover highlight, node dragging, label rules, an orphan toggle, and sliders for the force simulation's parameters. Everything except the sliders is navigation — it helps a person move through the data. The sliders are layout physics, and they invite tuning the simulation instead of reading the graph.

One conflict had to be resolved on the way: click cannot both focus the camera and navigate to the explorer. Making click navigate would leave drag and scroll as the only means of exploring, discarding the single most useful gesture in a 3D graph.

**Decision**: single click focuses and selects, surfacing a card; the card's action or a double-click opens the explorer (FR-020, FR-029). Force-tuning sliders are out of scope, revisitable if asked for.

**Interaction with FR-017**: node dragging (FR-032) moves nodes, while FR-017 and SC-005 require filtering never to move them. These coexist because they are separate gestures — the guarantee is about filtering, not about the graph being globally immutable. Worth stating so the two requirements are not read as contradictory.

## Summary of decisions

| # | Decision | Drives |
|---|---|---|
| R1 | Adopt `3d-force-graph` v1.80.0; port techniques, copy no code | FR-011, FR-012, FR-017 |
| R2 | Load the project in full; cap built but disabled by default | FR-005, FR-010, SC-002 |
| R3 | Retrieve with view sources; derive links from direct relations; drop dangling links | FR-006, FR-007 |
| R4 | Reuse `handleSelectOrigin`; gate on views being loaded | FR-020, FR-021, FR-022 |
| R5 | Three existing files touched; accept two rendering engines | FR-023, FR-024 |
| R6 | Inject the renderer factory so it can be stubbed in tests | AGENTS.md §3, §6 |
| R7 | Lazy-load the overview route | SC-002 |
| R8 | Bounded concurrency plus exponential backoff; throttling is progress, not error | FR-028, FR-026, SC-002 |
| R9 | `prefers-reduced-motion` overrides FR-014; keyboard scope still open | FR-014, open question |
| R10 | One teardown module owning simulation, loop, GPU, and heap release | FR-036, SC-010 |
| R11 | Navigation controls in, force-tuning sliders out; click focuses, card or double-click navigates | FR-020, FR-029–FR-035 |

## Shipped tuning values

Concrete values chosen for subjective requirements (spec checklist, T062):

| Requirement | Value | Notes |
|---|---|---|
| FR-014 idle rotation | `0.002` rad/frame | `appConfig.landing.idleRotationSpeed`; disabled when `prefers-reduced-motion: reduce` |
| FR-012 hover emphasis | Full colour on hovered/selected node; neighbours unchanged; other nodes at `#55` alpha (~33%) when another node is hovered | Implemented via `nodeColor` accessor only — no relayout |
| FR-034 labels | Hovered and selected nodes always labelled; `labelVisibilityDistance` (`400`) reserved for camera-proximity labels in a follow-up | v1 does not label all nodes at distance |
