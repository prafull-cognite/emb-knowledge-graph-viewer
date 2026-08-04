# Implementation Plan: Obsidian Force-Directed Graph

**Branch**: `001-obsidian-force-graph` | **Date**: 2026-07-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/001-obsidian-force-graph/spec.md`

## Summary

Replace the Cytoscape.js + cola renderer in `GraphCanvas.tsx` with a d3-force simulation driving a PixiJS v8 WebGL canvas, plus an Obsidian-style settings panel with live force sliders. The existing CDF data layer (~2,840 LOC) is preserved unchanged.

## Technical Context

**Language/Version**: TypeScript 5.9.3  
**Primary Dependencies**: React 18.3.1, pixi.js v8, pixi-viewport v6, d3-force v3  
**Storage**: N/A (settings via syncInternalState to URL)  
**Testing**: Vitest + Testing Library + happy-dom  
**Target Platform**: Browser (Fusion iframe via Flows appsApi)  
**Project Type**: Web app (Flows custom app)  
**Performance Goals**: 60 fps pan/zoom/drag at 500 nodes  
**Constraints**: No React 19, no @pixi/react, GraphCanvas props unchanged  
**Scale/Scope**: ~500 nodes typical max, ~7 new modules + 1 rewritten component + 1 new panel

## Constitution Check

*GATE: Must pass before implementation.*

| Gate (AGENTS.md) | Status |
|------------------|--------|
| DI for non-stateless deps (section 3) | Pass — ForceLayoutEngine and PixiGraphRenderer are injectable interfaces |
| ViewModel pattern (section 5) | Pass — useGraphSettings ViewModel hook owns settings state |
| No any / no as (section 7) | Pass — d3-force types via @types/d3-force; Pixi types native |
| Tests first (section 6) | Pass — pure modules tested before renderer implementation |
| Host-synced state (section 2) | Pass — GraphSettings via syncInternalState |
| Spec required (section 0) | Pass — specs/001-obsidian-force-graph/spec.md |

## Project Structure

### Documentation (this feature)

```text
specs/001-obsidian-force-graph/
├── spec.md
├── data-model.md
├── plan.md
└── tasks.md
```

### Source Code

```text
src/lib/force-graph/
├── index.ts
├── types.ts
├── forceMapping.ts + .test.ts
├── nodeMetrics.ts + .test.ts
├── adjacency.ts + .test.ts
├── highlightState.ts + .test.ts
├── labelVisibility.ts + .test.ts
├── forceSimulation.ts + .test.ts
└── pixiRenderer.ts

src/hooks/
├── useGraphSettings.ts + .test.ts

src/components/
├── GraphCanvas.tsx          (REWRITTEN)
├── GraphSettingsPanel.tsx   (NEW)
└── GraphSettingsPanel.test.tsx
```

**Structure Decision**: Single project layout under existing `src/`. New `force-graph/` module is renderer-agnostic except `pixiRenderer.ts`.

## Key Architectural Decisions

1. **Raw PixiJS v8 imperatively** — @pixi/react v8 requires React 19; app is on 18.3.1.
2. **ForceLayoutEngine interface** — enables future Web Worker drop-in without renderer changes.
3. **PixiGraphRenderer interface** — injectable in tests; GraphCanvas tests pass a stub.
4. **Shared circle Texture + tinted Sprites** — GPU batching for nodes.
5. **Single batched Graphics for all links** — redrawn each tick.
6. **forceX + forceY for center compaction** — not forceCenter (only translates centroid).
7. **Degree-normalised link strength** — prevents hub oscillation.
8. **Settings panel additive to Sidebar** — Sidebar keeps legend + type toggles.

## Force Mapping

| Obsidian slider | d3-force | Default | Range |
|-----------------|----------|---------|-------|
| Center force | forceX(0).strength(c*0.05) + forceY(0).strength(c*0.05) | 0.5 | 0-2 |
| Repel force | forceManyBody().strength(-r*30).distanceMax(1200) | 10 | 0-20 |
| Link force | forceLink().strength(s / (1 + min(deg))) | 1 | 0-2 |
| Link distance | forceLink().distance(d) | 250 | 20-300 |

Plus: forceCollide(nodeRadius + 2), velocityDecay(0.5), alphaDecay(0.0228).

## Complexity Tracking

No constitution violations requiring justification.
