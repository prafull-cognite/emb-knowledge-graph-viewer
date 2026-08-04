# Feature Specification: Landing Page with Project-Wide 3D Knowledge Graph

**Feature Branch**: `002-landing-3d-graph`
**Created**: 2026-07-26
**Status**: Draft
**Input**: User description: "A landing page for the whole experience — a nice welcome, minimalistic, modern, bio-tech, fluid. Click 'see the knowledge graph' and the full 3D graph appears. Sidebar filters: filter nodes by data model, then by view. Clicking a node opens the existing graph viewer page with that node already set as origin. No break or change to the current page and app. Show all the real nodes in the project (all instances from all data models) — nothing synthetic. Visual appeal is the goal."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Arrive, be oriented, and see the whole project (Priority: P1)

Someone opens the application and lands on a calm, minimal welcome screen that says what this tool is in one line. Behind the welcome copy, the project's knowledge graph is already alive — slowly rotating, dimmed back so the text stays readable. They choose the primary action and the welcome copy dissolves as the graph comes forward and fills the screen. They can orbit, zoom, and get an immediate felt sense of how large and how interconnected their project's data actually is.

**Why this priority**: This is the entire point of the feature. It is the first impression of the product and it stands alone as a deliverable — a person can open the app, be oriented, and explore the shape of their data without any other story being built.

**Independent Test**: Open the application. Confirm the welcome state renders with a live graph behind it. Trigger the primary action. Confirm the copy fades and the graph becomes the full-screen focus, and that it can be orbited and zoomed.

**Acceptance Scenarios**:

1. **Given** a project containing instances, **When** the application is opened, **Then** a welcome state appears within 2 seconds showing the application name, a one-line statement of purpose, and a single clear primary action.
2. **Given** the welcome state is showing, **When** the graph is still loading, **Then** the count of nodes loaded so far is visible and increasing, and the welcome copy remains readable throughout.
3. **Given** the welcome state is showing, **When** the user triggers the primary action, **Then** the welcome copy fades out and the graph animates forward to fill the viewport, with no page reload and no visible re-initialisation of the graph.
4. **Given** the full graph is showing, **When** the user drags, scrolls, or pans, **Then** the view orbits, zooms, or pans smoothly with no perceptible stutter, and an action is available that frames the whole graph again.
5. **Given** a project containing no instances at all, **When** the application is opened, **Then** an explanatory empty state is shown instead of an empty canvas, and the primary action is disabled.

---

### User Story 2 - Pick a node and continue in the detailed explorer (Priority: P2)

While exploring the 3D overview, the user spots an interesting node and clicks it. The camera moves to frame it and a small card names it. From that card they choose to open it in the existing graph explorer, which opens with that node already established as the origin and already expanded to its neighbours — exactly as though they had searched for it and chosen it themselves. Nothing about the explorer looks or behaves differently than it does today.

**Why this priority**: This converts the overview from a poster into a navigation surface, and it is what connects the new page to the value the product already delivers. It depends on Story 1 existing, but adds a distinct and separately demonstrable capability.

**Independent Test**: From the full graph, select any node. Confirm the explorer opens with that node as origin, correctly labelled and typed, with its neighbours expanded, and with the data model and view selectors reflecting the node's own model and view.

**Acceptance Scenarios**:

1. **Given** the full graph is showing, **When** the user clicks a node, **Then** the camera frames it and a card names it, and the overview is still showing; **When** the user then chooses the card's open action or double-clicks the node, **Then** the existing explorer opens with that node as its origin.
2. **Given** the explorer has opened from a node selection, **When** it finishes loading, **Then** the origin node displays its human-readable label and its correct type colour — never a raw identifier and never an uncoloured placeholder.
3. **Given** the explorer has opened from a node selection, **When** the user inspects the data model and view selectors, **Then** they reflect the model and view the selected node belongs to.
4. **Given** the explorer has opened from a node selection, **When** the user opens the property panel, **Then** the origin node's properties are populated.
5. **Given** the user is in the explorer having arrived from the overview, **When** they return to the overview, **Then** the welcome state appears immediately without loading anything, and the graph loads only once they ask for it.
6. **Given** the user has moved from the overview to the explorer, **When** the explorer is in use, **Then** the overview holds no graphics resources and runs no layout or render work.
7. **Given** a user who never visits the landing page, **When** they use the explorer exactly as they do today, **Then** every existing behaviour is unchanged.

---

### User Story 3 - Narrow the view by data model, then by view (Priority: P3)

A sidebar lists every data model in the project with how many nodes each contributes. Choosing one dims everything that does not belong to it, leaving the chosen model's nodes bright and legible against the faded remainder. The sidebar then offers that model's views, so the user can narrow a second time. Nothing moves while they do this — the structure stays exactly where it was, so the user keeps their bearings and sees the selected subset in the context of the whole.

**Why this priority**: Valuable for making sense of a multi-model project, but the overview and the handoff both deliver value without it. It is also the story most likely to change shape once people have used the first two.

**Independent Test**: Open the sidebar, choose a data model, confirm non-matching nodes dim while matching nodes stay bright and no node changes position. Choose a view within that model and confirm the selection narrows further.

**Acceptance Scenarios**:

1. **Given** the full graph is showing, **When** the user opens the sidebar, **Then** every data model in the project is listed with the number of nodes it contributes.
2. **Given** the sidebar is open, **When** the user selects a data model, **Then** nodes outside that model are visibly dimmed, nodes inside it remain at full prominence, and no node changes position.
3. **Given** a data model is selected, **When** the user inspects the sidebar, **Then** the views belonging to that model are listed with their node counts.
4. **Given** a data model is selected, **When** the user additionally selects a view, **Then** only nodes of that view remain at full prominence.
5. **Given** any filter is active, **When** the user clears it, **Then** all nodes return to full prominence with no relayout.
6. **Given** a filter combination matching no nodes, **When** it is applied, **Then** the user is told explicitly that nothing matched, rather than being shown a uniformly dim graph with no explanation.

---

### Edge Cases

- **Project larger than the safety cap**: when the number of instances exceeds the configured ceiling, the graph shows the most highly connected subset and states plainly how many nodes are displayed out of the true total. It never silently truncates.
- **Loading takes too long**: the user can cancel a load in progress and keep whatever has already arrived, rather than being trapped behind a spinner.
- **Node selected while loading is still in progress**: the selection is accepted and the handoff proceeds using the data already retrieved.
- **A node belongs to more than one view or model**: it appears exactly once in the graph, and counts toward each model and view it belongs to in the sidebar tallies.
- **A node has no relationships**: it is still shown, positioned as an isolated point rather than dropped from the graph.
- **The project rejects requests for being too rapid**: the load slows itself and retries the rejected requests rather than failing. Progress reporting continues throughout, and the user is not shown an error for a condition the system recovers from on its own.
- **3D rendering unavailable or lost mid-session**: the user sees an explanation and a direct route into the existing explorer — never a blank screen and never a crash.
- **Reload or shared link while filters are applied**: the same page and the same filter selections are restored.
- **One data model's instances fail to load while others succeed**: the successfully loaded models still render, and the failure is reported without discarding the rest.
- **Very small project** (a handful of nodes): the layout still fills the viewport sensibly rather than collapsing into a single dot.

## Requirements *(mandatory)*

### Functional Requirements

**Landing and navigation**

- **FR-001**: The landing overview MUST be the application's default entry point, and the existing explorer MUST remain reachable from it.
- **FR-002**: The welcome state MUST present the application name, a one-line statement of purpose, and exactly one primary action.
- **FR-003**: The transition from welcome state to full graph MUST occur without a page reload and without the graph visibly re-initialising or re-laying out.
- **FR-004**: The user MUST be able to return from the explorer to the overview. Returning MUST land on the welcome state immediately and MUST NOT begin loading the project again on its own; the graph loads only when the user asks for it. Arriving fresh at the overview — a first visit, a reload, or a shared link — MUST load automatically as described in FR-008.

**Graph content and honesty**

- **FR-005**: The graph MUST show node instances drawn from every data model in the project, deduplicated so that an instance appearing in multiple views is rendered exactly once.
- **FR-006**: Every rendered node MUST correspond to a real instance in the project. The feature MUST NOT introduce fabricated, decorative, or padding nodes or links of any kind.
- **FR-007**: Relationships between loaded nodes MUST be rendered as links, including relationships expressed as direct references from one instance to another.
- **FR-008**: The graph MUST load progressively, showing a running count of nodes retrieved, and MUST become interactive before loading has fully finished.
- **FR-009**: The user MUST be able to cancel an in-progress load and retain the portion already loaded.
- **FR-010**: A configurable maximum node count MUST exist and MUST be disabled by default. When enabled and reached, the system MUST retain the most highly connected nodes and MUST disclose the number displayed against the true total.

**Visual treatment**

- **FR-011**: Nodes MUST be coloured by type using the same colour assignment the existing explorer uses, so a given type reads as the same colour on both screens.
- **FR-012**: Hovering a node MUST reveal its label and visually emphasise that node together with its immediate neighbours and the links between them.
- **FR-013**: The graph MUST render correctly in both light and dark themes and MUST follow the application's current theme setting.
- **FR-014**: When idle, the graph MUST rotate slowly on its own, and MUST stop as soon as the user interacts with it.

**Navigation and interaction**

- **FR-029**: A single click on a node MUST select it and move the camera smoothly to frame it, without leaving the overview. Selecting a node MUST surface a compact card showing at minimum its label and its type, carrying the action that opens it in the explorer.
- **FR-030**: The user MUST be able to clear a selection and return the camera to a view of the whole graph.
- **FR-031**: The user MUST be able to orbit, zoom, and pan the graph by direct manipulation, and MUST have an explicit action that frames the entire graph in the viewport.
- **FR-032**: The user MUST be able to drag an individual node to reposition it. Neighbouring nodes MAY settle in response; this is the only circumstance in which user action changes node positions.
- **FR-033**: Node size MUST reflect how many connections a node has, so that heavily connected nodes read as more prominent than sparsely connected ones.
- **FR-034**: A hovered or selected node MUST always show its label. Labels for all nodes MUST become visible once the camera is close enough for them to be legible, and MUST be suppressed when zoomed out far enough that they would overlap into noise.
- **FR-035**: The user MUST be able to hide nodes that have no connections and show them again. They MUST be visible by default.
- **FR-036**: On leaving the overview, the feature MUST stop its layout simulation and its render loop and MUST release the graphics resources it holds, and MUST NOT retain the loaded nodes and links. The explorer MUST NOT be competing with the overview for graphics or processing resources while it is in use.

**Filtering**

- **FR-015**: The sidebar MUST list every data model in the project together with the number of nodes each contributes.
- **FR-016**: Selecting a data model MUST list that model's views with their node counts.
- **FR-017**: Applying any filter MUST dim non-matching nodes and links while leaving every node in its existing position. Filtering MUST NOT trigger a relayout and MUST NOT remove nodes from the scene.
- **FR-018**: The user MUST be able to clear filters and return every node to full prominence.
- **FR-019**: When an applied filter matches no nodes, the system MUST say so explicitly.

**Handoff to the existing explorer**

- **FR-020**: Opening a node in the explorer MUST establish that node as the origin, expanded to its neighbours. This MUST be reachable both from an explicit action on the selected node's card and from a double-click on the node itself, and MUST NOT be triggered by a single click.
- **FR-021**: The handoff MUST restore the data model and view the selected node belongs to, and MUST NOT begin expansion until the type information needed to label and colour the node correctly is available.
- **FR-022**: The origin node MUST arrive in the explorer with its human-readable label, its type, and its properties populated.

**Non-regression**

- **FR-023**: All existing explorer behaviour MUST remain unchanged for any user who does not arrive via the overview.
- **FR-024**: The feature MUST NOT alter the existing explorer's rendering, its data retrieval, its stored settings, or its origin history.

**State and resilience**

- **FR-025**: The current page, the active filter selections, the selected node, and the isolated-node visibility setting MUST survive a page reload and MUST be reproduced when a link is shared.
- **FR-026**: The overview MUST present distinct, understandable states for loading, empty, partial failure, and total failure.
- **FR-027**: If 3D rendering is unavailable or is lost during a session, the user MUST be given an explanation and a route into the existing explorer.
- **FR-028**: The load MUST limit how many requests it has outstanding at once, and MUST retry requests the project rejects for arriving too rapidly, waiting progressively longer between attempts. Recoverable throttling MUST NOT surface to the user as a failure, and MUST NOT abandon work already retrieved.

### Key Entities

- **Project Graph**: the complete set of nodes and links retrieved for the project, together with load progress and whether loading completed, was capped, or was cancelled. Lives only as long as the user is on the overview and is discarded when they leave.
- **Graph Node**: one real instance. Carries the identity that uniquely distinguishes it, a display label, the data model(s) and view(s) it belongs to, and its connectivity to other nodes.
- **Graph Link**: a relationship between two loaded nodes, carrying its relationship type and direction.
- **Filter Selection**: the currently chosen data model and, optionally, view. Determines which nodes are prominent and which are dimmed. Part of shareable state.
- **Origin Handoff**: the identity, label, type, data model, and view of a node chosen on the overview, transferred to the explorer as its starting point.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user reaches the full-screen graph from a cold start in no more than one deliberate action.
- **SC-002**: For a project of roughly 2,500 instances, the complete graph is loaded and interactive within 15 seconds, with visible progress from the first second onward.
- **SC-003**: The graph sustains continuous smooth interaction while rotating and zooming at the project's full node count, with no stutter a user would notice.
- **SC-004**: 100% of rendered nodes correspond to a real instance in the project — a count of rendered nodes matches a count taken independently from the source data.
- **SC-005**: Applying or clearing a filter produces a visible change within 200 milliseconds, and the position of every node is identical before and after.
- **SC-006**: From selecting a node on the overview, the explorer shows that node correctly labelled, correctly coloured, and expanded within 5 seconds.
- **SC-007**: Reloading the page on the overview restores the same page and the same filter selections.
- **SC-008**: The existing explorer's automated test suite passes unchanged, and no existing behaviour requires modification to accommodate this feature.
- **SC-009**: A first-time viewer can state, unprompted, roughly how many distinct kinds of things the project contains and which kinds dominate it.
- **SC-010**: After moving from the overview to the explorer, the overview retains no graphics context, runs no layout or render work, and holds no loaded nodes, and the explorer performs no worse than it does for a user who never visited the overview.
- **SC-011**: Returning from the explorer to the overview presents the welcome state in under 500 milliseconds and issues no data requests until the user asks for the graph.

## Clarifications

### Session 2026-07-26

- **Q: What scale must the graph handle?** → Approximately 2,500 unique instances across 5 data models and 9 spaces, established by direct measurement of the target project rather than estimation. The feature loads that entirely with no cap. A cap is nonetheless built in and left disabled by default, so a substantially larger project degrades gracefully instead of failing.
- **Q: What happens to non-matching nodes when a filter is applied?** → They are dimmed and stay in place rather than being hidden. Preserving the full structure keeps the user oriented and avoids a relayout.
- **Q: How do the landing page and the 3D graph relate?** → A single page. Welcome copy sits over a slowly rotating, dimmed graph, and the primary action fades the copy out and brings the graph forward. Chosen over two separate screens because it is the most fluid and avoids tearing down and rebuilding the graph.
- **Q: How should the load handle the project rejecting requests for arriving too rapidly?** → Limit how many requests are outstanding at once and retry rejected ones with progressively longer waits. Recoverable throttling is invisible to the user. Chosen because the speed target and the project's rate limits pull against each other, and an established in-house queueing pattern already resolves exactly this.
- **Q: What should clicking a node do, given that the overview must stay explorable but also hand off to the explorer?** → Single click selects the node and moves the camera to it, surfacing a small card with its label and type plus an explicit action to open the explorer. Double-click opens the explorer directly. Chosen because click-to-focus is central to exploring a 3D graph, and navigating away is too disruptive to share a gesture with casual exploration.
- **Q: Which navigation and interaction controls are in scope?** → Orbit, zoom, pan, frame-everything, click-to-focus, hover highlight, node dragging, node size by connection count, labels on hover and at close zoom, and a toggle for unconnected nodes. Controls for tuning layout physics are deliberately excluded, as they invite fiddling with the simulation rather than reading the data and can be added later if asked for.
- **Q: Is the loaded graph retained after the user leaves the overview?** → No. Nothing is kept. The layout simulation, the render loop, and the graphics resources are all released on leaving, so the explorer never competes with the overview for the graphics context or the processor. The overview's purpose is to convey scale and shape; the explorer is where sustained work happens and it already offers its own way to change the origin.
- **Q: If nothing is retained, what happens when the user returns to the overview?** → The welcome state appears immediately and loads nothing until the user asks. Arriving fresh — first visit, reload, or shared link — still loads automatically. The asymmetry is intentional: the automatic load buys a first impression, and after that a returning user is usually trying to get somewhere rather than watch it again.

## Assumptions

- The target project contains roughly 2,500 unique instances across 5 data models. Verified by direct measurement on 2026-07-26, not estimated.
- Relationships in the target project are overwhelmingly expressed as direct references between instances rather than as standalone relationship records. The feature must therefore read instance properties to discover relationships, not only relationship records.
- The feature is strictly read-only. It creates, modifies, and deletes nothing in the project.
- Authentication and project selection are delegated to the host application, exactly as the existing explorer already does.
- Desktop use with a mouse or trackpad. Touch and small-screen layouts are out of scope for the first version.
- Inspecting an individual node's detail remains the existing explorer's responsibility. The overview conveys shape, scale, and connectedness, then hands off.
- Search on the overview is out of scope for the first version; the existing explorer already provides search.
- The existing explorer is under active development on a separate track. This feature must integrate additively and must not require changes to its internals.
