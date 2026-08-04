# CDF Data Model: Landing Page with Project-Wide 3D Knowledge Graph

**Feature**: [spec.md](./spec.md)
**Created**: 2026-07-26
**Status**: Draft

> All counts in this document were obtained by direct aggregate queries against the target project on 2026-07-26. They are measurements, not estimates. Re-measure before relying on them if the project has been re-ingested since.

## Spaces

The project contains nine spaces. The distinction between **model spaces** (which own view and data model definitions) and **instance spaces** (which own nodes) matters here: this feature must enumerate views from the former and read instances from the latter, and they are not the same set.

| Space | Purpose | Owner |
|-------|---------|-------|
| `sp_isa_manufacturing` | Model space. Owns the ISA-95/88 manufacturing views and both ISA data models. | ISA manufacturing domain |
| `sp_dm_zydus_pharma` | Model space. Owns the pharma batch / process monitoring model. | Zydus pharma solution |
| `sp_cpv_sol` | Model space. Owns the Continued Process Verification reporting model. | CPV solution |
| `rule_based_outputs_space` | Model space. Owns the rule-based outputs / thresholds model. | Platform |
| `sp_isa_instance_space` | Instance space. Holds ISA-domain node instances. | ISA manufacturing domain |
| `sp_inst_zydus` | Instance space. Holds Zydus pharma node instances. | Zydus pharma solution |
| `sp_zydus_files` | Instance space. Holds file instances for the Zydus solution. | Zydus pharma solution |
| `CommentInstanceSpace` | Instance space. CDF-managed comments. Not a target of this feature. | CDF platform |
| `IndustrialCanvasInstanceSpace` | Instance space. CDF-managed Industrial Canvas artefacts. Not a target of this feature. | CDF platform |

The last two are platform-managed rather than domain data. The feature enumerates them for completeness but they are expected to contribute few or no nodes to the graph.

## Data Models Used

All five are **read-only** for this feature. Nothing is written to any space or container.

| Data Model | Space | Version | Role |
|------------|-------|---------|------|
| `ISA_Manufacturing` | `sp_isa_manufacturing` | `v1` | read — Enterprise Data Model (EDM), includes all views and interfaces |
| `ISA_Manufacturing_SLM` | `sp_isa_manufacturing` | `v1` | read — Solution Level Model, ISA-specific views only |
| `ZydusPharmaModel` | `sp_dm_zydus_pharma` | `v2` | read — pharma batch model for process monitoring and MVDA |
| `dm_cpv_sol` | `sp_cpv_sol` | `v1.0.0` | read — Continued Process Verification reporting |
| `Rule_Based_Outputs` | `rule_based_outputs_space` | `1` | read — rule-based outputs and thresholds |

`ISA_Manufacturing` and `ISA_Manufacturing_SLM` overlap substantially: the SLM is a subset of the EDM. Views therefore appear in more than one model, and the same instance is reachable through several views. Deduplication by instance identity is mandatory (spec FR-005), otherwise node counts inflate and the sidebar tallies mislead.

## Views

The feature reads **every node view in every model** rather than a hand-picked subset, so an exhaustive per-view property table would restate the entire schema without adding information. What follows is the set of properties the feature actually depends on, which is small and uniform across views, followed by the measured instance counts that drive the performance budget.

### Properties this feature reads, on every view

| Property | Type | Description | Required by feature |
|----------|------|-------------|---------------------|
| `space` | identity | Instance space. Half of the unique identity. | yes |
| `externalId` | identity | Instance external ID. Other half of the unique identity. Used for deduplication across views. | yes |
| `name` | text | Human-readable label shown on hover and carried into the explorer handoff. Falls back to `externalId` when absent. | yes — degrades gracefully |
| *direct relation properties* | direct | Every direct-relation property on the view. These are the primary source of graph links. See "Relationships" below. | yes — critical |

No other property is read at load time. Full property retrieval for an individual node is the existing explorer's responsibility after handoff, not the overview's.

**Filters applied when querying**: none beyond restricting to the views of the enumerated data models. The feature deliberately does not filter, because its stated purpose is to show the project in full.

### Measured instance counts

**`ISA_Manufacturing` (`sp_isa_manufacturing`, `v1`)**

| View | Count |
|------|------:|
| `ISATimeSeries` | 742 |
| `CogniteTimeSeries` | 742 |
| `CogniteAsset` | 9 |
| `CogniteFile` | 1 |
| `ISAAsset` | 0 |
| `Equipment` | 0 |
| `Phase` | 0 |
| `Batch` | 0 |

**`ZydusPharmaModel` (`sp_dm_zydus_pharma`, `v2`)**

| View | Count |
|------|------:|
| `CriticalProcessParameter` | 742 |
| `InProcessControl` | 357 |
| `CriticalQualityAttribute` | 213 |
| `Phase` | 135 |
| `Material` | 57 |
| `ManufacturingPerformance` | 42 |
| `Batch` | 39 |
| `Result` | 0 |

**Interpretation.** `ISATimeSeries` and `CogniteTimeSeries` both report 742, and are almost certainly the same 742 underlying nodes seen through two views — `ISATimeSeries` implements the Cognite core time series concept. After deduplication the project totals roughly **2,300–2,600 unique instances**.

Two consequences follow, and both are load-bearing for the plan:

1. The whole project fits comfortably in memory and in a browser-rendered scene. No sampling, no capping, and no synthetic padding is required to make the visualisation work. The cap required by FR-010 exists solely as a guard for larger projects and ships disabled.
2. Several views report zero. The loader must treat an empty view as normal and skip it silently, not as an error condition.

## Relationships / Edges

This is the single most important finding for implementation.

Scanning the schemas of both primary models, essentially every relationship is a **direct relation** or a **reverse direct relation**. The only true edge connection found anywhere is `Cognite3DObject.images360 → Cognite360Image`, which is 3D imagery rather than domain data.

| From Type | Relation | To Type | Kind |
|-----------|----------|---------|------|
| `Batch` | `phase`, `Material`, `InProcessControl`, `CriticalProcessParameter`, `ManufacturingPerformance`, `criticalQualityAttributes` | respective types | reverse direct relation |
| `Phase` | `batch`, `equipment`, `product` | `Batch`, `Equipment`, `Product` | direct relation |
| `CriticalProcessParameter` | `batch`, `phase`, `timeSeries` | `Batch`, `Phase`, `CogniteTimeSeries` | direct relation |
| `CriticalQualityAttribute` | `batch`, `phase` / `results` | `Batch`, `Phase` / `Result` | direct / reverse direct |
| `InProcessControl` | `batch`, `phase`, `product` | respective types | direct relation |
| `ManufacturingPerformance` | `batch`, `phase` | `Batch`, `Phase` | direct relation |
| `Material` | `batch` | `Batch` | direct relation |
| `CogniteAsset` | `parent`, `root`, `children`, `equipment`, `timeSeries`, `files` | respective types | direct / reverse direct |
| `Cognite3DObject` | `images360` | `Cognite360Image` | **edge connection** (only one in the project) |

**Why this matters.** Listing instances without requesting view sources returns identity only, and identity carries no direct relations. A load built that way would produce a completely disconnected point cloud — visually plausible, but not a knowledge graph, and a silent failure of spec FR-007. Instance properties must be read so that direct relations are available.

**A simplification that only holds for full-project loading.** Because every node in the project is loaded, every forward direct relation is captured, and every reverse direct relation is simply the other end of a forward relation already in hand. Reverse relations therefore need no separate retrieval at all. This is why the overview's loader is structurally simpler than the existing explorer's incremental expansion, which must chase relations in both directions because it only ever holds a subgraph.

## Data Quality

- **View overlap is expected, not an error.** The same instance legitimately appears under multiple views across the EDM and SLM. Deduplicate on `(space, externalId)`; do not treat duplicates as a data problem.
- **Empty views are expected.** Eight of the views measured return zero instances. Skip silently.
- **`name` is not guaranteed.** Labels must fall back to `externalId` rather than rendering blank.
- **Dangling direct relations are possible.** A direct relation may reference an instance outside the enumerated models or in a space the user cannot read. Links whose target was never loaded must be dropped rather than creating a phantom node — creating one would violate FR-006.

## Access Control

- **Read**: all nine spaces listed above. Standard CDF data model read capability is sufficient. Where the user lacks read access to a space, that space's instances are simply absent and the feature must degrade rather than fail (spec FR-026, partial failure state).
- **Write**: none. The feature performs no writes of any kind.

## Open Questions

- [ ] Are `CommentInstanceSpace` and `IndustrialCanvasInstanceSpace` worth enumerating at all, or should platform-managed spaces be excluded from the overview by default? — owner: product
- [ ] `dm_cpv_sol` and `Rule_Based_Outputs` were not individually measured; only the two primary models were. Confirm their instance counts before finalising the performance budget. — owner: implementation, during the first loader spike
