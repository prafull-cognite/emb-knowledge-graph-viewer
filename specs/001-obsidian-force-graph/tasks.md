# Tasks: Obsidian Force-Directed Graph

**Input**: Design documents from `/specs/001-obsidian-force-graph/`  
**Prerequisites**: plan.md, spec.md, data-model.md

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Add pixi.js@^8, pixi-viewport@^6, d3-force@^3, @types/d3-force to package.json
- [x] T002 [P] Create `src/lib/force-graph/types.ts` with GraphSettings, ForceLayoutEngine, PixiGraphRenderer interfaces
- [x] T003 [P] Create `src/lib/force-graph/index.ts` barrel export

---

## Phase 2: Foundational (Blocking Prerequisites)

**CRITICAL**: No user story work until this phase is complete.

- [x] T004 Decouple `src/lib/resultParser.ts` from Cytoscape — remove `toCytoscapeElements()` and `ElementDefinition` import
- [x] T005 [P] Create `src/lib/force-graph/nodeMetrics.ts` — degree, radius, fontSize, colour derivation (moved from toCytoscapeElements)
- [x] T006 [P] Add unit tests for `resultParser.ts` parsers in `src/lib/resultParser.test.ts`
- [x] T007 [P] Add unit tests for `nodeMetrics.ts` in `src/lib/force-graph/nodeMetrics.test.ts`
- [x] T008 [P] Create pure modules with tests: `forceMapping.ts`, `adjacency.ts`, `highlightState.ts`, `labelVisibility.ts`

**Checkpoint**: Data layer is renderer-independent; pure modules tested.

---

## Phase 3: User Story 1 — Force-directed graph with live physics (P1) MVP

**Goal**: PixiJS + d3-force renderer replacing Cytoscape with live force sliders.

**Independent Test**: Load CDF data, expand origin, drag nodes, move force sliders.

### Tests for User Story 1

- [x] T009 [P] [US1] Unit tests for `forceSimulation.ts` in `src/lib/force-graph/forceSimulation.test.ts`

### Implementation for User Story 1

- [x] T010 [US1] Implement `forceSimulation.ts` — ForceLayoutEngine with d3-force
- [x] T011 [US1] Implement `pixiRenderer.ts` — PixiGraphRenderer with raw PixiJS v8 + pixi-viewport
- [x] T012 [US1] Rewrite `src/components/GraphCanvas.tsx` — drive engine + renderer, keep props contract
- [x] T013 [US1] Port existing interactions: click select, double-click expand, right-click menu, tooltip, toolbar
- [x] T014 [US1] Port hover/selection dimming via highlightState
- [x] T015 [US1] Add node dragging with fx/fy and alphaTarget reheat
- [x] T016 [US1] Add Forces section to GraphSettingsPanel (minimal — sliders only for MVP)

**Checkpoint**: US1 complete — graph renders with live physics and force sliders.

---

## Phase 4: User Story 2 — Settings panel Display + Filters (P2)

**Goal**: Full Obsidian settings panel with Display and Filters sections.

**Independent Test**: Toggle arrows, adjust node size, hide view types, set local depth.

### Implementation for User Story 2

- [x] T017 [US2] Create `src/components/GraphSettingsPanel.tsx` with collapsible sections
- [x] T018 [US2] Implement Display section: arrows, text fade, node size, link thickness sliders
- [x] T019 [US2] Implement Filters section: search, orphans, view/relation type hide, local depth
- [x] T020 [US2] Create `src/hooks/useGraphSettings.ts` ViewModel hook
- [x] T021 [US2] Wire GraphSettingsPanel gear icon into App.tsx (additive to Sidebar)
- [x] T022 [US2] Persist GraphSettings via syncInternalState / initialState

**Checkpoint**: US2 complete — full settings panel with host-synced state.

---

## Phase 5: User Story 3 — Query-based colour Groups (P3)

**Goal**: Query-based colour overrides with top-down priority.

**Independent Test**: Create group "Pump" red — matching nodes turn red.

### Implementation for User Story 3

- [x] T023 [US3] Add Groups section to GraphSettingsPanel (query + colour picker)
- [x] T024 [US3] Implement group colour resolution in nodeMetrics (top-down priority)
- [x] T025 [US3] Add unit tests for group colour resolution

**Checkpoint**: US3 complete — all user stories functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T026 Remove cytoscape, cytoscape-cola, @types/cytoscape from package.json
- [x] T027 [P] Delete `src/types/cytoscape-cola.d.ts`
- [x] T028 [P] Code-split Pixi renderer via dynamic import in GraphCanvas
- [x] T029 Tune force constants in forceMapping.ts against real CDF data
- [x] T030 Run lint, tests, build; update README.md

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → Phase 3 (MVP) → Phase 4 → Phase 5 → Phase 6
- T004 blocks T012 (GraphCanvas rewrite needs decoupled parser)
- T008 blocks T010, T011
- T010, T011 block T012
- T020 blocks T022

## MVP First

1. Complete Phase 1 + Phase 2
2. Complete Phase 3 (US1)
3. **STOP and VALIDATE** — test force graph with sliders
4. Continue to Phase 4+
