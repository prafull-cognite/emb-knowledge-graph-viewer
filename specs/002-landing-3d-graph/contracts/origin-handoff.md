# Contract: Origin Handoff (overview → explorer)

**Feature**: [spec.md](../spec.md) · **Satisfies**: FR-020, FR-021, FR-022 · **Research**: [R4](../research.md)

The single integration seam between the new overview and the existing explorer. Everything the overview knows about a chosen node crosses this boundary and nothing else does. Keeping it narrow is what makes FR-023 and FR-024 — no change to existing behaviour — achievable and reviewable.

## Direction and shape

The overview produces an `OriginEntry`; the explorer consumes it. The type already exists in `src/App.tsx` and **must not be widened by this feature**. If the overview needs something the type cannot carry, that is a signal the handoff is being overloaded, not a reason to extend it.

| Field | Source on the overview | Consumed by the explorer for |
|---|---|---|
| Node identity (`space`, `externalId`) | The selected graph node | Retrieving the instance and seeding the graph |
| Display label | The node's resolved `name`, already loaded (R3) | Rendering the origin without a raw identifier (FR-022) |
| Data model | The model the node was loaded from | Restoring the model selector (FR-021) |
| View | The view the node was loaded from | Restoring the view selector (FR-021) |

## Preconditions the overview must satisfy

The handoff **must not fire** until the explorer's `views` array is populated. This is the latent defect documented in R4: `handleSelectOrigin` checks `entry.searchView && views.length > 0`, and on a cold start `views` is still `[]` in the same tick, so the view restore silently no-ops and expansion then runs without enrichment. The node arrives with no type, no colour, and its external ID as its label.

The existing origin-history path never exposes this because it only runs mid-session, when views are already loaded. The overview is the first cold-start caller, so it must gate explicitly rather than rely on timing.

## Postconditions the explorer must reach

Once the handoff completes, the origin node carries its human-readable label, its correct type colour, and populated properties (FR-022); the model and view selectors reflect the node's own model and view (FR-021); and the node is expanded to its neighbours in both directions (FR-020).

## Invariants

The explorer's behaviour is unchanged for any user who never arrives this way (FR-023). The handoff adds a caller to `handleSelectOrigin`; it does not alter what that function does. The only permitted change on the explorer side is the `views.length` gate from R4, which is a bug fix making the existing contract hold rather than a behavioural change.

The overview must have released its resources before the explorer becomes interactive (FR-036, SC-010). Handoff and teardown are ordered, not concurrent.

## Test obligations

A cold-start handoff — explorer freshly mounted, `views` empty — must still produce a correctly labelled, correctly coloured, expanded origin. This is the regression test for R4 and must fail against the current `views.length > 0` check before the fix lands.

A handoff must also be provable to leave no overview resources alive, asserted through the injected renderer stub recording its `dispose` call.
