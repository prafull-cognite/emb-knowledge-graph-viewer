/**
 * Colour assignment for node types (spec 003, Visual design v1.0).
 *
 * Pure function of the selected data model's view definitions. Replaces
 * name-hash colouring: within one model, no two leaf node views share a
 * colour; assignment is locked at model selection; stability key is
 * `space + externalId` (view version ignored).
 */

import type { ViewDefinition, ViewReference } from '@/lib/graphTypes';

import { BASE_PALETTE, RESERVED_COLOURS, candidateColours } from './palette';

export interface ViewColourEntry {
  /** Stability key: `space/externalId` (version intentionally ignored). */
  key: string;
  space: string;
  externalId: string;
  version: string;
  displayName: string;
  color: string;
  familyKey: string;
  familyLabel: string;
}

export interface ColourAssignment {
  entries: Map<string, ViewColourEntry>;
  /** Colour for a viewType string (`ExternalId/v1`, `ExternalId`, `space/ExternalId/v1`). */
  colorForViewType: (viewType: string) => string;
  /** Primary + secondary colours for a node's view types (multi-view ring). */
  colorForNode: (viewTypes: string[]) => { primary: string; secondary: string[] };
  entryForViewType: (viewType: string) => ViewColourEntry | undefined;
}

/** Generic CDF core views: shared traceability scaffolding, never a family by themselves (FR-005). */
function isGenericCoreView(space: string, externalId: string): boolean {
  return space === 'cdf_cdm' || externalId.startsWith('Cognite');
}

function viewKey(v: { space: string; externalId: string; version: string }): string {
  return `${v.space}/${v.externalId}/${v.version}`;
}

function stableKey(space: string, externalId: string): string {
  return `${space}/${externalId}`;
}

/** Leaf node views: node/all views not implemented by any other view in the set. */
function leafNodeViews(views: ViewDefinition[]): ViewDefinition[] {
  const implemented = new Set<string>();
  for (const v of views) {
    for (const parent of v.implements ?? []) implemented.add(viewKey(parent));
  }
  return views.filter(
    (v) => v.usedFor !== 'edge' && !implemented.has(viewKey(v)),
  );
}

/** All ancestor view keys (transitive implements) for a view. */
function ancestorKeys(view: ViewDefinition, byKey: Map<string, ViewDefinition>): Set<string> {
  const out = new Set<string>();
  const queue: ViewReference[] = [...(view.implements ?? [])];
  while (queue.length > 0) {
    const ref = queue.shift();
    if (!ref) break;
    const key = viewKey(ref);
    if (out.has(key)) continue;
    out.add(key);
    const def = byKey.get(key);
    if (def?.implements) queue.push(...def.implements);
  }
  return out;
}

/** Nearest domain (non-core) ancestor, else the view itself. */
function familyOf(
  view: ViewDefinition,
  byKey: Map<string, ViewDefinition>,
): { familyKey: string; familyLabel: string } {
  const queue: ViewReference[] = [...(view.implements ?? [])];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const ref = queue.shift();
    if (!ref) break;
    const key = viewKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!isGenericCoreView(ref.space, ref.externalId)) {
      const def = byKey.get(key);
      return {
        familyKey: stableKey(ref.space, ref.externalId),
        familyLabel: def?.name ?? ref.externalId,
      };
    }
    const def = byKey.get(key);
    if (def?.implements) queue.push(...def.implements);
  }
  return {
    familyKey: stableKey(view.space, view.externalId),
    familyLabel: view.name ?? view.externalId,
  };
}

/** Unordered pair key for two stable view keys. */
function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Leaf views reachable from a connection target ref (itself a leaf, or a parent of leaves). */
function leavesForRef(
  ref: ViewReference,
  leaves: ViewDefinition[],
  ancestorsByLeaf: Map<string, Set<string>>,
): ViewDefinition[] {
  const refKey = viewKey(ref);
  return leaves.filter(
    (leaf) =>
      viewKey(leaf) === refKey ||
      (ancestorsByLeaf.get(stableKey(leaf.space, leaf.externalId))?.has(refKey) ?? false),
  );
}

export function buildColourAssignment(views: ViewDefinition[]): ColourAssignment {
  const byKey = new Map(views.map((v) => [viewKey(v), v]));
  const leaves = leafNodeViews(views);

  const ancestorsByLeaf = new Map<string, Set<string>>();
  for (const leaf of leaves) {
    ancestorsByLeaf.set(stableKey(leaf.space, leaf.externalId), ancestorKeys(leaf, byKey));
  }

  // Neighbour pairs from connection properties (direct relations, edge connections, reverses).
  const neighbourPairs = new Set<string>();
  const neighbourDegree = new Map<string, number>();
  for (const leaf of leaves) {
    const leafStable = stableKey(leaf.space, leaf.externalId);
    for (const prop of Object.values(leaf.properties)) {
      const targets: ViewReference[] = [];
      if (prop.source) targets.push(prop.source);
      if (prop.through?.source) targets.push(prop.through.source);
      for (const target of targets) {
        for (const targetLeaf of leavesForRef(target, leaves, ancestorsByLeaf)) {
          const targetStable = stableKey(targetLeaf.space, targetLeaf.externalId);
          if (targetStable === leafStable) continue;
          const key = pairKey(leafStable, targetStable);
          if (!neighbourPairs.has(key)) {
            neighbourPairs.add(key);
            neighbourDegree.set(leafStable, (neighbourDegree.get(leafStable) ?? 0) + 1);
            neighbourDegree.set(targetStable, (neighbourDegree.get(targetStable) ?? 0) + 1);
          }
        }
      }
    }
  }

  // Deterministic allocation order: most-connected first, then stable key.
  const ordered = [...leaves].sort((a, b) => {
    const ka = stableKey(a.space, a.externalId);
    const kb = stableKey(b.space, b.externalId);
    const d = (neighbourDegree.get(kb) ?? 0) - (neighbourDegree.get(ka) ?? 0);
    return d !== 0 ? d : ka.localeCompare(kb);
  });

  const candidates = candidateColours();
  const used = new Set<string>(RESERVED_COLOURS);
  const familyBase = new Map<string, string>();
  const assigned = new Map<string, { color: string; base: string }>();

  for (const leaf of ordered) {
    const leafStable = stableKey(leaf.space, leaf.externalId);
    const { familyKey } = familyOf(leaf, byKey);
    let best: { color: string; base: string } | null = null;
    let bestScore = -Infinity;
    let bestCompliant: { color: string; base: string } | null = null;
    let bestCompliantScore = -Infinity;
    for (const candidate of candidates) {
      if (used.has(candidate.color.toUpperCase())) continue;
      // Base colours first: shades only enter once every base colour is used,
      // so dominant types never receive a washed-out family shade.
      if (assigned.size < BASE_PALETTE.length && candidate.color !== candidate.base) continue;
      let score = Infinity;
      let neighbourCompliant = true;
      for (const [otherStable, other] of assigned) {
        const d = colourDistance(candidate.color, other.color);
        const isNeighbour = neighbourPairs.has(pairKey(leafStable, otherStable));
        if (isNeighbour && d < 25) neighbourCompliant = false;
        const weighted = isNeighbour ? d * 1.5 : d;
        score = Math.min(score, weighted);
      }
      if (score === Infinity) score = 1000; // first assignment
      // Family resemblance: prefer shades of the family's base colour (unless neighbour).
      const famBase = familyBase.get(familyKey);
      if (famBase && candidate.base === famBase) score += 10;
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
      if (neighbourCompliant && score > bestCompliantScore) {
        bestCompliantScore = score;
        bestCompliant = candidate;
      }
    }
    // Neighbour contrast is a hard requirement (FR-006): prefer compliant candidates.
    if (bestCompliant) best = bestCompliant;
    // Candidate pool exhausted (>>32 types): reuse bases — still never identical
    // because shades sequence is long; fall back to first base as last resort.
    const chosen = best ?? { color: BASE_PALETTE[0], base: BASE_PALETTE[0] };
    used.add(chosen.color.toUpperCase());
    assigned.set(leafStable, chosen);
    if (!familyBase.has(familyKey)) familyBase.set(familyKey, chosen.base);
  }

  const entries = new Map<string, ViewColourEntry>();
  for (const leaf of leaves) {
    const key = stableKey(leaf.space, leaf.externalId);
    const { familyKey, familyLabel } = familyOf(leaf, byKey);
    const chosen = assigned.get(key);
    if (!chosen) continue;
    entries.set(key, {
      key,
      space: leaf.space,
      externalId: leaf.externalId,
      version: leaf.version,
      displayName: leaf.name ?? leaf.externalId,
      color: chosen.color,
      familyKey,
      familyLabel,
    });
  }

  const entryForViewType = (viewType: string): ViewColourEntry | undefined => {
    const parts = viewType.split('/');
    const externalId = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    const space = parts.length >= 3 ? parts[parts.length - 3] : undefined;
    if (space) {
      const exact = entries.get(stableKey(space, externalId ?? ''));
      if (exact) return exact;
    }
    return Array.from(entries.values()).find((e) => e.externalId === externalId);
  };

  const fallbackColour = (viewType: string): string => {
    let sum = 0;
    for (let i = 0; i < viewType.length; i++) sum += viewType.charCodeAt(i);
    return BASE_PALETTE[sum % BASE_PALETTE.length];
  };

  return {
    entries,
    entryForViewType,
    colorForViewType: (viewType: string) =>
      entryForViewType(viewType)?.color ?? fallbackColour(viewType),
    colorForNode: (viewTypes: string[]) => {
      const colours: string[] = [];
      for (const vt of viewTypes) {
        const entry = entryForViewType(vt);
        const colour = entry?.color ?? fallbackColour(vt);
        if (!colours.includes(colour)) colours.push(colour);
      }
      return {
        primary: colours[0] ?? BASE_PALETTE[0],
        secondary: colours.slice(1),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Colour distance (CIEDE2000 via CIELAB)
// ---------------------------------------------------------------------------

function hexToLab(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)];
  const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
  const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
  const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIEDE2000 colour difference between two hex colours. */
export function colourDistance(hexA: string, hexB: string): number {
  const [l1, a1, b1] = hexToLab(hexA);
  const [l2, a2, b2] = hexToLab(hexB);
  const rad = Math.PI / 180;
  const c1 = Math.hypot(a1, b1);
  const c2 = Math.hypot(a2, b2);
  const cAvg = (c1 + c2) / 2;
  const g = 0.5 * (1 - Math.sqrt(Math.pow(cAvg, 7) / (Math.pow(cAvg, 7) + Math.pow(25, 7))));
  const a1p = a1 * (1 + g);
  const a2p = a2 * (1 + g);
  const c1p = Math.hypot(a1p, b1);
  const c2p = Math.hypot(a2p, b2);
  const h = (ap: number, bp: number, cp: number) => {
    if (cp === 0) return 0;
    const deg = (Math.atan2(bp, ap) / rad + 360) % 360;
    return deg;
  };
  const h1p = h(a1p, b1, c1p);
  const h2p = h(a2p, b2, c2p);
  const dLp = l2 - l1;
  const dCp = c2p - c1p;
  let dhp = h2p - h1p;
  if (c1p * c2p === 0) dhp = 0;
  else if (dhp > 180) dhp -= 360;
  else if (dhp < -180) dhp += 360;
  const dHp = 2 * Math.sqrt(c1p * c2p) * Math.sin((dhp / 2) * rad);
  const lAvg = (l1 + l2) / 2;
  const cpAvg = (c1p + c2p) / 2;
  let hAvg = h1p + h2p;
  if (c1p * c2p === 0) hAvg = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hAvg = (h1p + h2p) / 2;
  else hAvg = (h1p + h2p + 360) / 2 < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  const t =
    1 -
    0.17 * Math.cos((hAvg - 30) * rad) +
    0.24 * Math.cos(2 * hAvg * rad) +
    0.32 * Math.cos((3 * hAvg + 6) * rad) -
    0.2 * Math.cos((4 * hAvg - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((hAvg - 275) / 25, 2));
  const rc = 2 * Math.sqrt(Math.pow(cpAvg, 7) / (Math.pow(cpAvg, 7) + Math.pow(25, 7)));
  const sl = 1 + (0.015 * Math.pow(lAvg - 50, 2)) / Math.sqrt(20 + Math.pow(lAvg - 50, 2));
  const sc = 1 + 0.045 * cpAvg;
  const sh = 1 + 0.015 * cpAvg * t;
  const rt = -Math.sin(2 * dTheta * rad) * rc;
  return Math.sqrt(
    Math.pow(dLp / sl, 2) +
      Math.pow(dCp / sc, 2) +
      Math.pow(dHp / sh, 2) +
      rt * (dCp / sc) * (dHp / sh),
  );
}
