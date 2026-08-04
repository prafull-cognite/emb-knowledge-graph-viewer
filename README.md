# Flows — CDF Graph Data Viewer

Interactive knowledge graph explorer for Cognite Data Fusion (CDF) Data Modeling.
Built as a **Flows custom application** (`infra: appsApi`).

---

## What it does

Start from any node in a CDF Data Model and expand the graph outward — following edges, direct relations, and reverse relations — to visually explore how instances connect to each other. Designed for data modelers and asset engineers who need to understand the shape of industrial knowledge graphs without writing queries.

This is the Flows-hosted variant of `cdf-graph-data-viewer-main`. It shares the same core code but is deployed under the Flows custom apps infrastructure.

---

## Features

### Graph Canvas

- **Small colored dot + readable label** — node circles are compact anchors (14–24px); the label beside them is the primary readable element. Font size and dot size scale with connectivity (degree).
- **Degree-based sizing** — highly connected hub nodes are visually larger; leaf nodes are minimal.
- **Origin node landmark** — the starting node has a persistent underlay ring so you can always re-orient.
- **Neighbourhood dimming** — selecting a node dims everything not directly connected to it, isolating the local subgraph.
- **Selection glow** — selected nodes show a soft color overlay ring instead of a thick border.
- **Hover tooltip** — hovering any node or edge shows a compact card with the label, view type badges, and top properties.
- **Entrance animation** — newly expanded nodes fade in, making it clear what was just added.
- **Zoom-based label LOD** — edge labels visible at normal zoom, hidden at zoom < 0.5, gone at zoom < 0.2.
- **Obsidian-style force-directed layout** — live d3-force simulation with Center / Repel / Link / Link Distance sliders that reheat the graph in real time.
- **PixiJS WebGL rendering** — GPU-accelerated canvas for smooth pan/zoom at scale.
- **Edges (solid) vs Direct Relations (dashed amber)** — semantic visual distinction.

### Data Exploration

- Select any CDF Data Model and View from the command bar.
- Full-text search via `instances/search` — pick an origin node from results.
- 1-hop and N-hop (1–5) edge expansion in both outward and inward directions.
- Automatic Direct Relation and Reverse Direct Relation traversal, including list-type with fallback strategies.
- `instances/inspect` to resolve the most specific View type per node.
- Batch property fetching grouped by View — minimises API calls.

### Panels & Controls

- **Legend sidebar** (left) — floating panel listing all node types and relation types with counts, toggle visibility per type.
- **Properties panel** (right) — shows selected node/edge properties, expansion controls (1-hop, N-hop, direct relations).
- **Context menu** (right-click) — expand neighbours, show properties, set as origin, remove from graph.
- **Toolbar** (bottom-right) — zoom in/out, fit to viewport, re-layout.
- Dark / Light / System theme support.
- Origin node history with Data Model and View context.

### Configuration

All limits and layout parameters are externalised to `public/app_config.json`.

---

## Getting Started

```bash
# Install dependencies (from monorepo root)
pnpm install

# Start local dev server (from this folder)
pnpm start
```

**Important:** Do not open `https://localhost:3001` directly — the SDK only works inside Fusion.

After `pnpm start`, open the **Fusion:** URL printed in the terminal, e.g.:

```
https://cog-cognite-embedded-pg.fusion.cognite.com/hephaestus-forge/custom-apps/development/pg-cdf-graph-data-viewer-flows/3001?cluster=westeurope-1.cognitedata.com&workspace=flows
```

That loads your local code inside Fusion with auth. Edit files → Vite hot-reloads. **No deploy or version bump needed** for local testing.

### Deploy (only when ready to ship)

Bump `versionTag` in `app.json`, then:

```bash
npx @cognite/cli@latest apps deploy --interactive -d hephaestus-forge --base-url https://westeurope-1.cognitedata.com --project hephaestus-forge --org cog-cognite-embedded-pg
npx @cognite/cli@latest apps activate --interactive -d hephaestus-forge --base-url https://westeurope-1.cognitedata.com --project hephaestus-forge --org cog-cognite-embedded-pg
```

Each deploy uploads a new version of the **same app** (`pg-cdf-graph-data-viewer-flows`) — not a copy. Version bumps are only required at deploy time.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 18, TypeScript, Vite |
| Graph rendering | PixiJS v8 + d3-force + pixi-viewport |
| UI components | shadcn/ui, Tailwind CSS v4 |
| CDF connectivity | Cognite JS SDK via Flows auth |
| Deployment | Cognite Dune (`@cognite/dune`) — `infra: appsApi` |
