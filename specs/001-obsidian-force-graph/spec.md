# Feature Specification: Obsidian Force-Directed Graph

**Feature Branch**: `001-obsidian-force-graph`  
**Created**: 2026-07-26  
**Status**: Draft  
**Input**: User description: "Replace Cytoscape+cola renderer with Obsidian-style d3-force + PixiJS WebGL graph with live force sliders, settings panel, and query-based colour groups."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Force-directed graph with live physics (Priority: P1)

A CDF data model explorer opens the graph viewer and sees nodes laid out by a continuously-live d3-force simulation rendered on a WebGL canvas (PixiJS). They can drag nodes (which rejoin the simulation), and adjust four force sliders (Center, Repel, Link, Link Distance) that reheat the simulation in real time — producing the signature Obsidian Graph View feel.

**Why this priority**: The Obsidian feel cannot exist without both the renderer and the force controls together.

**Independent Test**: Load any CDF data model, expand an origin, see nodes settle. Drag a node. Move a force slider. Graph reflows visually.

**Acceptance Scenarios**:

1. **Given** a graph with 10+ nodes, **When** the page loads, **Then** nodes animate into force-directed positions within 2s.
2. **Given** a node, **When** the user drags it, **Then** the node follows the pointer and neighbours react; on release the node rejoins the simulation.
3. **Given** the Forces panel is open, **When** the user moves the Repel slider from 10 to 20, **Then** nodes spread apart visibly within 500ms.

---

### User Story 2 - Obsidian settings panel: Display + Filters (Priority: P2)

The user clicks a gear icon to open a collapsible settings panel with sections for Display (arrows, text fade, node size, link thickness) and Filters (search, show orphans, hide view types, hide relation types, local depth). Sliders adjust the visual output in real time.

**Why this priority**: Enhances the P1 renderer with fine-grained visual control. Still useful without Groups.

**Independent Test**: Open settings, toggle arrows on/off, adjust node size slider — changes are immediate on the canvas.

**Acceptance Scenarios**:

1. **Given** arrows are off, **When** the user enables arrows, **Then** directional arrowheads appear on all edges.
2. **Given** 5 view types visible, **When** the user hides one, **Then** those nodes and their orphaned edges disappear.
3. **Given** the depth slider is set to 2, **When** a node is 3 hops from origin, **Then** it is hidden.

---

### User Story 3 - Query-based colour Groups (Priority: P3)

The user creates named groups with a search query and a custom colour. Nodes matching the query are coloured by group rather than by view type. Multiple groups can coexist; priority is top-down.

**Why this priority**: Power-user feature for large graphs. Not required for MVP.

**Independent Test**: Create a group with query "Pump", set colour red — all Pump nodes turn red.

**Acceptance Scenarios**:

1. **Given** a group with query "Pump" and colour red, **When** the graph renders, **Then** nodes whose label or type matches "Pump" render red.
2. **Given** two overlapping groups, **When** a node matches both, **Then** the first (higher priority) group's colour wins.

---

### Edge Cases

- WebGL context lost (GPU driver crash): renderer detects and re-initialises.
- Repel and center both set to 0: nodes stop moving, do not fly off screen.
- 0 nodes on screen: empty state still shows (existing behaviour).
- Viewport resized during simulation: Pixi app resizes; simulation continues.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Graph MUST render using PixiJS v8 WebGL canvas, not Cytoscape.
- **FR-002**: Physics MUST use d3-force with forceX/forceY (center), forceManyBody (repel), forceLink, forceCollide.
- **FR-003**: Force sliders MUST reheat the simulation in real time (no apply button).
- **FR-004**: Nodes MUST be draggable; on release they rejoin the simulation.
- **FR-005**: Zoom/pan MUST work via pixi-viewport (mousewheel zoom, drag pan, pinch on touch).
- **FR-006**: Existing interactions MUST be preserved: click select, double-click expand, right-click context menu.
- **FR-007**: GraphCanvas props contract MUST NOT change (App.tsx untouched).
- **FR-008**: Hover/selection MUST highlight the node + its neighbourhood and dim the rest (port existing behaviour).
- **FR-009**: Settings panel MUST be a separate component; the existing left Sidebar (legend + type toggles) stays.
- **FR-010**: Settings MUST persist across page reloads via `syncInternalState`.
- **FR-011**: Graph MUST render at 60 fps with up to 500 nodes on screen during pan/zoom/drag.
- **FR-012**: Local depth slider MUST hide nodes beyond N hops from origin.
- **FR-013**: Groups MUST allow query-based colour overrides with top-down priority.

### Key Entities

- **ForceLayoutEngine**: interface with setGraph, setParams, onTick, reheat, dispose. Implemented by d3-force; future Web Worker drop-in.
- **PixiGraphRenderer**: interface with init, updatePositions, setHighlight, setVisibility, resize, dispose. Implemented by PixiJS v8.
- **GraphSettings**: shape holding Filters, Groups, Display, Forces values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Graph renders and nodes settle in under 2 seconds for a 100-node expansion.
- **SC-002**: 60 fps maintained during pan/zoom/drag with 500 nodes on screen (Chrome DevTools Performance panel).
- **SC-003**: Moving any force slider produces visible reflow within 500ms.
- **SC-004**: All existing interactions (select, expand, context menu, tooltip) work identically to the Cytoscape version.
- **SC-005**: Settings persist across page reload (verified by reloading and checking slider positions).

## Clarifications

| Question | Answer |
|----------|--------|
| What is P1? | Renderer + force sliders together (inseparable) |
| Hover highlight priority? | Port existing behaviour, same priority as today |
| Groups? | Yes, include as P3 |
| Local depth slider? | Yes, in Filters section |
| Performance target? | 60 fps with up to 500 nodes |
| Sidebar fate? | Keep as-is; new settings panel is additive |

## Assumptions

- React stays at 18.3.1 (no upgrade).
- The existing CDF data layer (queryBuilder, resultParser, useGraphQuery, useGraphStore, useViewDefinitions) is unchanged.
- The existing left Sidebar (legend + type-visibility toggles) remains; the new settings panel is additive.
- App.tsx is not refactored as part of this feature.
- Performance is optimised for up to 500 nodes; Web Worker for >2k is out of scope.
- `@pixi/react` is not used (requires React 19).

## Data Models & CDF Integration *(mandatory)*

### Existing views

This feature is model-agnostic. It reads whatever data model the user selects at runtime. No specific view dependencies.

- User-selected data model views via `sdk.dataModels.list()` and `POST /models/views/byids`
- Instance nodes and edges via `POST /models/instances/query` and `POST /models/instances/search`
- Type enrichment via `POST /models/instances/inspect`

### New views

None.

### Spaces

User-selected at runtime (no hardcoded space).
