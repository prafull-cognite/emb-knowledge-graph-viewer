# Quickstart: Landing Page with Project-Wide 3D Knowledge Graph

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

How to run this feature locally and confirm it does what the spec says.

## Prerequisites

The app's existing setup — Node, `npm install`, and CDF credentials configured the way the explorer already needs them. This feature adds no new authentication path and no new environment variables; it reads through the same `CogniteSdkProvider` the explorer uses (AGENTS.md §8).

One new dependency arrives with this feature:

```bash
npm install 3d-force-graph
```

`three` comes along as its peer. Nothing else is required.

## Running

```bash
npm run dev
```

The overview is the default entry point (FR-001). The explorer remains reachable from it and is otherwise unchanged.

## Configuration

A `landing` section in `src/lib/appConfig.ts` holds the tunables:

| Setting | Default | Purpose |
|---|---|---|
| Node ceiling | disabled | FR-010. When enabled, retains highest-degree nodes and discloses the shortfall |
| Concurrent request limit | small, conservative | FR-028. Raise cautiously; too high provokes throttling and slows the load overall |
| Backoff base | short | FR-028. Growth factor for retry delays on throttled responses |

## Verifying the feature

Each check maps to requirements so a failure points somewhere specific.

**Arrival and reveal.** Open the app cold. The welcome state appears within 2 seconds with a live graph behind it and a node count climbing as data arrives (FR-002, FR-008). Trigger the primary action: the copy fades, the graph comes forward, and it does not visibly rebuild or re-lay out (FR-003).

**Navigation.** Drag to orbit, scroll to zoom, pan, then use the frame-all action to recover the whole graph (FR-031). Drag a single node and watch its neighbours settle (FR-032). Hover a node: its label appears and it and its immediate neighbours are emphasised (FR-012). Leave it alone: it rotates slowly, and stops the moment you touch it (FR-014).

**Selection and handoff.** Click a node. The camera frames it and a card names it — you are still on the overview (FR-029). Use the card's action, or double-click the node, to open the explorer. The origin arrives with a human-readable label, correct type colour, populated properties, and its model and view selectors set (FR-020 – FR-022). Test this from a genuinely cold start, not mid-session: the R4 defect only appears when `views` is still empty.

**Teardown.** After moving to the explorer, confirm in devtools that the overview holds no WebGL context and no animation frame or simulation work is running (FR-036, SC-010). Then return to the overview: the welcome state appears immediately and issues no requests until you ask for the graph (FR-004, SC-011).

**Filtering.** Open the sidebar. Every data model is listed with its node count (FR-015). Select one: non-matching nodes dim, matching nodes stay bright, and nothing moves (FR-017). Narrow by view, then clear (FR-016, FR-018). Apply a combination that matches nothing and confirm you are told so explicitly rather than shown a uniformly dim graph (FR-019).

**Honesty.** Compare the rendered node count against an independent count from the source data — they must match (FR-006, SC-004).

**Non-regression.** Use the explorer without visiting the overview and confirm nothing differs from today (FR-023, FR-024).

## Tests

```bash
npm test
```

Note that happy-dom provides no WebGL context, so the renderer is constructed through an injected factory and stubbed in tests (R6). The stub also records `dispose`, which is how teardown is asserted rather than assumed (R10). If you add a test that needs a real renderer, that is a signal the seam is in the wrong place.

## Known limitations in v1

**Accessibility (v1 position).** The 3D overview is pointer-driven: orbit, zoom, pan, node selection, and filtering require a mouse or trackpad. Keyboard navigation of the graph itself is **not** implemented in v1 — the 2D explorer remains the keyboard-accessible surface for graph traversal, search, and property inspection. `prefers-reduced-motion: reduce` disables idle auto-rotation while preserving all user-initiated camera motion.

**Keyboard scope (resolved for v1):** graph keyboard navigation is deferred; explorer-only for keyboard users is an explicit ship decision, not an open bug.

Every fresh arrival re-loads the project, by design. Nothing is cached, so the overview never leaves the explorer competing for the GPU (FR-036).

## Shipped tuning values (T062)

| Requirement | Shipped value | Location |
|---|---|---|
| FR-014 idle rotation | `0.002` radians per animation frame | `appConfig.landing.idleRotationSpeed` |
| FR-012 hover emphasis | Hovered/selected node at full type colour; non-neighbours at ~33% opacity (`#55` alpha); dimmed welcome overlay uses `dimmedOpacity` (`0.15`) | `ProjectGraph3D.tsx`, `appConfig.landing.dimmedOpacity` |
| FR-034 labels | Always on hovered and selected nodes; camera-distance threshold reserved at `400` units for a future “zoomed in” pass | `appConfig.landing.labelVisibilityDistance` |

## Performance verification (T058, T059 — manual)

Record measurements on the target project before marking SC-002, SC-003, SC-010, SC-011, and SC-004 satisfied:

| Criterion | Target | Recorded (fill in) |
|---|---|---|
| SC-002 full load | ≤ 15 s | _pending_ |
| SC-003 smooth interaction | subjective smooth orbit/zoom | _pending_ |
| SC-010 explorer after overview | no GPU leak / no perf regression | _pending_ |
| SC-011 return to welcome | ≤ 500 ms, zero requests until user acts | _pending_ |
| SC-004 node count honesty | rendered count = independent source count | _pending_ |
