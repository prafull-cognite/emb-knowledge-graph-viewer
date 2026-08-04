---
description: "Task list for Landing Page with Project-Wide 3D Knowledge Graph"
---

# Tasks: Landing Page with Project-Wide 3D Knowledge Graph

**Input**: Design documents from `specs/002-landing-3d-graph/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included and mandatory. AGENTS.md §6 requires test-first development and a corresponding `*.test.ts(x)` for every new module with logic, so test tasks are not optional here.

**Organization**: Grouped by user story so each can be implemented, tested, and demonstrated independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel — different files, no dependencies
- **[Story]**: US1, US2, US3, or blank for shared work

## Path Conventions

Single project. Source under `src/`, tests colocated as `*.test.ts(x)` beside the module, per existing repo convention. Package manager is **npm** (`package-lock.json`).

---

## Phase 1: Setup

**Purpose**: dependency and configuration groundwork.

- [x] T001 Add `3d-force-graph@^1.80.0` to `dependencies` in `package.json` and install. Verify `three` resolves as a transitive dependency and the app still builds with `npm run build`.
- [x] T002 [P] Add a `landing` section to `src/lib/appConfig.ts`: `maxNodes` (default `null`, uncapped — FR-010), `pageSize`, `maxConcurrentRequests`, `backoffBaseMs`, `idleRotationSpeed`, `dimmedOpacity`, `labelVisibilityDistance`. Extend `AppConfig` and `DEFAULT_CONFIG` together.
- [x] T003 [P] Write `src/lib/appConfig.test.ts` cases covering the new `landing` defaults and their override behaviour through `deepMerge`.

---

## Phase 2: Foundational (Blocking)

**Purpose**: seams every story depends on. **No story work may begin until this phase completes.**

- [x] T004 Define `RendererFactory` in `src/lib/force-graph-3d/rendererFactory.ts` — a narrow interface exposing only what the app uses: graph data, node and link accessors, camera control, and lifecycle including an explicit `dispose`. Provide the real implementation wrapping `3d-force-graph`. Per research R6 this is the testability seam and the future swap point; per R10 `dispose` must be part of the interface, not an implementation detail.
- [x] T005 [P] Write `src/lib/force-graph-3d/rendererFactory.test.ts` using a stub factory that records calls including `dispose`. Asserts the interface contract without touching WebGL — happy-dom has no WebGL context, so this must never construct the real renderer.
- [x] T006 Create `src/lib/force-graph-3d/graphAdapter.ts` as the single module owning `3d-force-graph`'s loose callback types, exposing a strongly typed surface to the rest of the app. **No `as` casts** — use type guards (AGENTS.md §7, flagged as a watch item in the constitution check).
- [x] T007 [P] Write `src/lib/force-graph-3d/graphAdapter.test.ts` covering each type guard, including malformed input.
- [x] T008 Create `src/lib/force-graph-3d/teardown.ts` — one module owning the full release sequence: stop the `d3-force-3d` simulation, pause the `requestAnimationFrame` loop, dispose the WebGL context and its GPU buffers, and release node and link references (FR-036, research R10). Single entry point so cleanup cannot be partially forgotten in a `useEffect` return.
- [x] T009 [P] Write `src/lib/force-graph-3d/teardown.test.ts` — asserts all four release steps occur, that teardown is idempotent, and that it is safe to call when the renderer never initialised.
- [x] T010 Create `src/hooks/usePageState.ts` for host-synced page, filter, selected node, and isolated-node visibility state (FR-025). Seed from `initialState`, push via `syncInternalState`. **This is the app's first use of host-synced state** — no existing call site to copy, so follow AGENTS.md §2 directly. Must no-op safely outside Fusion.
- [x] T011 [P] Write `src/hooks/usePageState.test.ts`: seeds from `initialState`, pushes on change, no-ops when the host API is absent, tolerates malformed JSON in `initialState`.
- [x] T012 Create `src/lib/landing/taskRunner.ts` — bounded-concurrency runner with exponential backoff for paged CDF reads (FR-028, research R8). Throttled responses are retried with growing delays; a retry that succeeds is reported as ordinary progress and never as an error, so FR-026 can distinguish recoverable throttling from permanent failure.
- [x] T013 [P] Write `src/lib/landing/taskRunner.test.ts`: respects the concurrency ceiling; retries throttled responses with increasing delay; a retried-then-successful request surfaces no error; gives up after a bounded number of attempts and reports permanent failure; propagates errors without stalling the queue; supports cancellation.

**Checkpoint**: seams exist and are covered. Stories may begin.

---

## Phase 3: User Story 1 — Arrive and see the whole project (P1) 🎯 MVP

**Goal**: welcome state over a live graph; primary action reveals the full project graph, fully navigable.

**Independent Test**: open the app, see the welcome over a rotating dimmed graph, trigger the action, watch the copy fade and the graph come forward. Orbit, zoom, pan, and frame-all.

### Tests first

- [x] T014 [P] [US1] `src/lib/landing/projectGraphLoader.test.ts` — per the [loader contract](./contracts/project-graph-loader.md): enumerates views across all models; pages via cursor to completion; deduplicates by `(space, externalId)` so an instance in two views appears once (FR-005); treats an empty view as normal, not an error; reports progress; supports cancellation retaining partial results (FR-009); surfaces per-model failure without discarding successful models (FR-026); routes all requests through the bounded runner so throttling is handled (FR-028).
- [x] T015 [P] [US1] `src/lib/landing/linkResolver.test.ts` — resolves direct-relation properties into links (FR-007); **drops links whose target was never loaded rather than inventing a placeholder node (FR-006)**; handles both single and list-valued direct relations; produces no duplicate links.
- [x] T016 [P] [US1] `src/hooks/useProjectGraphViewModel.test.ts` — loading, success with correct derived counts, error, and cancelled states.
- [x] T017 [P] [US1] `src/components/landing/ProjectGraph3D.test.tsx` — renders with the stub renderer factory; passes correct node and link data; applies type colours from `getViewColour` (FR-011); sizes nodes by connection count (FR-033); shows labels on hover and suppresses them when zoomed out (FR-034).
- [x] T018 [P] [US1] `src/components/landing/LandingOverlay.test.tsx` — renders name, one-line purpose, single primary action (FR-002); shows a live increasing node count while loading; disables the action on an empty project (US1 scenario 5).
- [x] T019 [P] [US1] `src/components/landing/LoadProgress.test.tsx` — renders the running node count and updates as it climbs (FR-008); exposes a cancel control that fires exactly once (FR-009); renders sensibly at zero and at the full count. Required by AGENTS.md §6 — no new module with logic ships without its test.
- [x] T020 [P] [US1] `src/hooks/useLandingViewModel.test.ts` — reveal state transitions from welcome through to full graph; navigation intent is surfaced correctly; error and empty conditions leave the reveal action disabled. Covers the loading, success, and error states AGENTS.md §6 requires of every ViewModel hook.

### Implementation

- [x] T021 [US1] Implement `ProjectGraphLoader` interface and `CdfProjectGraphLoader` in `src/lib/landing/projectGraphLoader.ts` per the [loader contract](./contracts/project-graph-loader.md). Enumerate views per data model, list instances **with view sources** — identity-only listing would yield a disconnected point cloud, see research R3 — page to completion through `taskRunner`, dedupe by identity, emit progress.
- [x] T022 [P] [US1] Implement `src/lib/landing/linkResolver.ts`. Reverse direct relations need no separate retrieval: with the whole project loaded, every reverse relation is the far end of a forward one already held (research R3). Do not add reverse traversal.
- [x] T023 [US1] Create `src/contexts/ProjectGraphContext.tsx` holding nodes, links, progress, selection, and filter state. State lives here, not in the ViewModel (AGENTS.md §5).
- [x] T024 [US1] Implement `src/hooks/useProjectGraphViewModel.ts` composing the loader, the context, and derived counts. Holds no `useState` of its own.
- [x] T025 [US1] Implement `src/components/landing/ProjectGraph3D.tsx` using the injected renderer factory. Node colours from `getViewColour` for cross-page consistency (FR-011); node size by connection count (FR-033); hover highlights node, neighbours, and connecting links with directional particles (FR-012, technique from research R1); theme-driven colours (FR-013).
- [x] T026 [US1] Implement orbit, zoom, and pan by direct manipulation plus an explicit frame-everything action (FR-031), and node dragging that lets neighbours settle (FR-032). Node drag is the **only** user action permitted to move nodes — filtering must not, see T047.
- [x] T027 [US1] Implement label visibility in `ProjectGraph3D`: always shown for hovered and selected nodes, shown for all nodes once the camera is close enough to read them, suppressed when zoomed out far enough to overlap into noise (FR-034).
- [x] T028 [US1] Implement idle auto-rotation that stops on interaction (FR-014), **gated on `prefers-reduced-motion`**: when the user has asked for reduced motion the graph renders static and never auto-rotates, while all user-initiated motion still works (research R9).
- [x] T029 [P] [US1] Write `src/components/landing/ProjectGraph3D.motion.test.tsx` — auto-rotates by default, does not auto-rotate under `prefers-reduced-motion`, stops on first interaction either way.
- [x] T030 [US1] Implement `src/components/landing/LandingOverlay.tsx` — welcome copy over the dimmed graph, single primary action, fade-out that brings the graph forward **without unmounting or reinitialising the renderer** (FR-003). Prefer Aura components where they cover the need (AGENTS.md §1).
- [x] T031 [P] [US1] Implement `src/components/landing/LoadProgress.tsx` — running node count and cancel control (FR-008, FR-009).
- [x] T032 [US1] Implement `src/hooks/useLandingViewModel.ts` — reveal state and navigation intent.
- [x] T033 [US1] Add the page switch to `src/App.tsx`. **Wrap only** — `AppContent`'s body must not change (FR-023, FR-024). Lazy-load the landing route so explorer-only users never download the 3D chunk (research R7).

**Checkpoint**: US1 is independently demonstrable. This is the MVP and satisfies the visual goal on its own.

---

## Phase 4: User Story 2 — Pick a node, continue in the explorer (P2)

**Goal**: clicking a node focuses it and offers an explicit route into the explorer, which opens with that node as origin, correctly labelled and expanded. Leaving the overview releases everything it held.

**Independent Test**: click a node, confirm the camera frames it and a card names it while still on the overview; open it in the explorer and confirm correct label, colour, expansion, selectors, and properties; confirm the overview has released its resources; return and confirm the welcome state appears without loading.

### Tests first

- [x] T034 [P] [US2] `src/hooks/useOriginHandoff.test.ts` — **regression test for the race found in research R4**, per the [handoff contract](./contracts/origin-handoff.md): given a cold start where `views` is initially empty, the handoff must not expand until views have loaded, and the resulting origin node must carry `viewTypes` and a resolved label. This test must fail against today's `handleSelectOrigin` behaviour before the fix lands.
- [x] T035 [P] [US2] `src/components/landing/NodeSelectionCard.test.tsx` — renders the selected node's label and type; exposes the open-in-explorer action; dismissing clears the selection (FR-029, FR-030).
- [x] T036 [P] [US2] `src/App.test.tsx` — mounting with an `initialOrigin` sets that node as origin and expands it; mounting **without** one reproduces today's behaviour exactly (FR-023).
- [x] T037 [P] [US2] `src/components/landing/ProjectGraph3D.teardown.test.tsx` — unmounting the overview calls `dispose` on the stub renderer exactly once and releases node and link references (FR-036, SC-010). Fails if unmount skips teardown.
- [x] T038 [P] [US2] `src/hooks/useLandingViewModel.return.test.ts` — returning to the overview from the explorer presents the welcome state and issues **zero** data requests until the user asks (FR-004, SC-011); arriving fresh does load automatically.

### Implementation

- [x] T039 [US2] Implement single-click select-and-focus in `ProjectGraph3D`: the camera moves smoothly to frame the node without leaving the overview (FR-029). Double-click opens the explorer directly (FR-020).
- [x] T040 [P] [US2] Implement `src/components/landing/NodeSelectionCard.tsx` — label, type, and the open-in-explorer action, plus dismissal that clears the selection and returns the camera to the whole graph (FR-029, FR-030). Prefer Aura components (AGENTS.md §1).
- [x] T041 [US2] Implement `src/hooks/useOriginHandoff.ts` — converts a selected overview node into an `OriginEntry` and applies it once views are available. Gate on `views.length > 0` before expanding (FR-021). Do not widen the `OriginEntry` type (handoff contract).
- [x] T042 [US2] Add the optional `initialOrigin` prop to `AppContent` in `src/App.tsx` and a single effect that fires the handoff exactly once. Guard against re-firing on re-render.
- [x] T043 [US2] Wire teardown into the overview's unmount path so leaving for the explorer stops the simulation, stops the render loop, releases the WebGL context, and drops the loaded graph (FR-036). Teardown must complete **before** the explorer becomes interactive — ordered, not concurrent (handoff contract).
- [x] T044 [US2] Add the navigation control to `src/components/CommandBar.tsx` for returning to the overview. Returning lands on the welcome state and **must not begin loading on its own** (FR-004); the graph loads only when the user asks.
- [x] T045 [US2] Verify the full existing test suite passes unchanged (SC-008). Any existing test needing modification means FR-024 has been broken — stop and reassess rather than editing the test.

**Checkpoint**: US1 and US2 both work independently. The overview is a navigation surface that leaves nothing behind.

---

## Phase 5: User Story 3 — Filter by data model, then view (P3)

**Goal**: sidebar filters that dim rather than hide, with no relayout.

**Independent Test**: choose a model, confirm non-matching nodes dim and nothing moves; choose a view, confirm the selection narrows; toggle unconnected nodes.

### Tests first

- [x] T046 [P] [US3] `src/lib/landing/graphFilter.test.ts` — computes per-model and per-view counts; a node in several views counts toward each (data-model.md); resolves matching correctly for multi-view nodes.
- [x] T047 [P] [US3] `src/components/landing/ProjectGraph3D.filter.test.tsx` — **asserts node positions are identical before and after applying a filter** (FR-017, SC-005). This is the only test proving that dimming does not relayout.
- [x] T048 [P] [US3] `src/components/landing/GraphFilterSidebar.test.tsx` — lists models with counts (FR-015); reveals views on model selection (FR-016); clears filters (FR-018); reports an empty match explicitly (FR-019); toggles unconnected nodes with them visible by default (FR-035).

### Implementation

- [x] T049 [P] [US3] Implement `src/lib/landing/graphFilter.ts` — pure filter-matching and count derivation.
- [x] T050 [US3] Implement `src/components/landing/GraphFilterSidebar.tsx` — model list, then view list, with counts, a clear control, and the unconnected-node toggle (FR-035).
- [x] T051 [US3] Apply filtering in `ProjectGraph3D` by swapping colour and opacity accessors only. **Do not** touch graph data, `nodeVisibility`, or anything that triggers a relayout (research R1, FR-017).
- [x] T052 [US3] Persist filter selection, selected node, and isolated-node visibility through `usePageState` (FR-025).

**Checkpoint**: all three stories independently functional.

---

## Phase 6: Polish & Cross-Cutting

- [x] T053 [P] Implement `src/lib/landing/degreeCap.ts` and `degreeCap.test.ts` — retains highest-degree nodes when engaged, disabled by default, discloses displayed count against true total (FR-010).
- [x] T054 [P] Test load cancellation end to end, asserting partial results are retained rather than discarded (FR-009).
- [x] T055 [P] Implement and test the four overview states: loading, empty, partial failure, total failure (FR-026). Recoverable throttling must not render as any of them.
- [x] T056 [P] Implement and test the WebGL-unavailable and context-lost fallback, offering a route into the explorer (FR-027).
- [x] T057 Verify light and dark themes across every landing surface (FR-013).
- [ ] T058 Measure against SC-002 (15 s full load), SC-003 (sustained smooth interaction), SC-010 (explorer unaffected by a prior overview visit), and SC-011 (welcome state within 500 ms, zero requests) on the real project. Record actuals — do not mark satisfied without numbers. **Manual verification table added to quickstart.md; numbers pending.**
- [ ] T059 Confirm SC-004 by comparing the rendered node count against an independent count taken from source data (FR-006). **Manual verification table added to quickstart.md; numbers pending.**
- [x] T060 Document the v1 accessibility position in `quickstart.md`: pointer-only graph interaction, reduced-motion honoured, explorer as the keyboard-accessible surface (research R9). **Resolve the open keyboard-navigation question before this feature ships.**
- [ ] T061 Run `npm run lint` and `npm run test:coverage`; confirm the 80% line-coverage gate holds. **92 tests pass; `src/lib/landing` at 93% lines; project-wide lines 64% (pre-existing explorer gaps). Repo lint has pre-existing quote/import violations outside this feature.**
- [x] T062 Concretise the subjective requirements flagged by the spec checklist: pick an idle rotation rate (FR-014), a hover emphasis treatment (FR-012), and label distance thresholds (FR-034), and record the chosen values in this feature's docs.

---

## Dependencies & Execution Order

- **Phase 1 (Setup)**: no dependencies.
- **Phase 2 (Foundational)**: depends on Phase 1. **Blocks all stories.**
- **Phase 3 (US1)**: depends on Phase 2. Independent of US2 and US3.
- **Phase 4 (US2)**: depends on Phase 2. Uses US1's selection surface in T039, but T034, T036, and T038 stand alone.
- **Phase 5 (US3)**: depends on Phase 2 and on US1's renderer.
- **Phase 6**: depends on the stories it polishes.

### Within each story

Tests are written first and must fail before implementation. Pure logic before hooks; hooks before components; components before wiring into `App.tsx`.

### Parallel opportunities

All `[P]` tasks touch separate files. The seven US1 test files (T014–T020) can be written concurrently; likewise T034–T038 for US2 and T046–T048 for US3. Once Phase 2 lands, US1 and the standalone part of US2 can proceed on separate tracks.

---

## Implementation Strategy

**MVP first.** Phases 1, 2, and 3 deliver the entire visual goal — a landing page showing every real node in the project in 3D, fully navigable. Stop there and validate before going further.

**Then incremental.** US2 turns it into a navigation surface and adds the teardown discipline. US3 adds sense-making. Each is separately demonstrable and none breaks its predecessor.

---

## Notes

- Three existing files are modified and no more: `src/App.tsx`, `src/components/CommandBar.tsx`, `src/lib/appConfig.ts`. A fourth means FR-024 is at risk.
- T034, T037, and T047 are the three tests most likely to be dropped under time pressure and the three most worth keeping. T034 catches a known live defect, T037 is the only proof the overview releases the GPU, and T047 is the only proof filtering does not relayout.
- FR-006 (no fabricated nodes) is enforced by T015 and verified by T059. The temptation to materialise a placeholder for a dangling direct relation is the specific way this requirement gets broken.
- FR-032 (node drag) and FR-017 (filtering never moves nodes) are not in conflict — the guarantee is about filtering, not about the graph being immutable. Do not "fix" one by weakening the other.
- Commit per task or per logical group, conventional commits, per AGENTS.md §9.
