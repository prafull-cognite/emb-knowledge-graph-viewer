/**
 * Colour assignment for edge types (spec 003, US5 / FR-015–FR-020).
 *
 * Pure function of the selected data model's view definitions, mirroring
 * the node assignment in colourAssignment.ts: locked at model selection,
 * keyed by `space + externalId` (version ignored), never name-hashed.
 * Edge colour is subordinate to node colour: candidate colours are offset
 * derivations of the node palette, filtered away from every colour the
 * node assignment actually uses in this model.
 */

import type { ViewDefinition } from '@/lib/graphTypes';

import { buildColourAssignment, colourDistance } from './colourAssignment';
import { BASE_PALETTE, RESERVED_COLOURS, mixWithBlack, mixWithWhite } from './palette';

export type EdgeTier = 'none' | 'single' | 'distinct' | 'family';

export interface EdgeColourEntry {
  /** Stability key of the CDF edge type: `space/externalId` (version ignored). */
  key: string;
  space: string;
  externalId: string;
  /** Edge view that describes this type (may differ from the edge type id). */
  viewExternalId: string;
  displayName: string;
  /** Exact-type colour (legend, hover). */
  color: string;
  /** Colour drawn on canvas (family hue in the 10+ tier). */
  canvasColor: string;
  familyKey: string;
  familyLabel: string;
  width: number;
}

export interface EdgeAssignment {
  tier: EdgeTier;
  entries: Map<string, EdgeColourEntry>;
  /** Resolve by `space/externalId`, bare externalId, or edge-view externalId. */
  entryForKey: (key: string) => EdgeColourEntry | undefined;
  styleForEdgeType: (
    space: string,
    externalId: string,
  ) => { color: string; width: number; familyKey: string } | undefined;
}

const HARD_MIN_DISTANCE = 25;
const SOFT_MIN_DISTANCE = 15;
const NODE_CLEARANCE = 10;

function stableKey(space: string, externalId: string): string {
  return `${space}/${externalId}`;
}

/** Recursively extract edge type externalIds from a view filter (mirrors useViewDefinitions). */
function edgeTypeIdsFromFilter(filter: unknown): string[] {
  if (!filter || typeof filter !== 'object') return [];
  const f = filter as Record<string, unknown>;
  if (f.equals && typeof f.equals === 'object') {
    const eq = f.equals as Record<string, unknown>;
    const prop = eq.property;
    const val = eq.value;
    if (
      Array.isArray(prop) &&
      prop[0] === 'edge' &&
      prop[1] === 'type' &&
      val &&
      typeof val === 'object' &&
      'externalId' in val
    ) {
      const id = (val as { externalId: unknown }).externalId;
      return typeof id === 'string' ? [id] : [];
    }
  }
  const results: string[] = [];
  for (const key of ['and', 'or']) {
    if (Array.isArray(f[key])) {
      for (const child of f[key] as unknown[]) results.push(...edgeTypeIdsFromFilter(child));
    }
  }
  return results;
}

interface FamilyDef {
  key: string;
  label: string;
  width: number;
  keywords: string[];
}

/** Generic process-automation vocabulary — never model-specific type names. */
const FAMILIES: FamilyDef[] = [
  {
    key: 'protective',
    label: 'Protective',
    width: 1.9,
    keywords: ['safety', 'interlock', 'trigger', 'trip', 'alarm', 'override', 'protect', 'guard', 'monitor', 'shutdown', 'sil'],
  },
  {
    key: 'process-flow',
    label: 'Process flow',
    width: 2.6,
    keywords: ['flow', 'flows', 'medium', 'pipe', 'stream', 'transport', 'transfer', 'feeds', 'feed'],
  },
  {
    key: 'control',
    label: 'Control',
    width: 1.9,
    keywords: ['control', 'actuat', 'drive', 'drives', 'output', 'command', 'regulat', 'action'],
  },
  {
    key: 'measurement-signal',
    label: 'Measurement / signal',
    width: 1.7,
    keywords: ['measur', 'sensor', 'signal', 'input', 'observ', 'detect', 'reading', 'instrument'],
  },
];

const FALLBACK_FAMILY: FamilyDef = {
  key: 'other',
  label: 'Other relations',
  width: 1.8,
  keywords: [],
};

function familyOf(view: ViewDefinition): FamilyDef {
  const haystack = [
    view.externalId,
    view.name ?? '',
    view.description ?? '',
    ...Object.entries(view.properties).flatMap(([id, p]) => [id, p.name ?? '', p.description ?? '']),
  ]
    .join(' ')
    .toLowerCase();
  let best: FamilyDef = FALLBACK_FAMILY;
  let bestScore = 0;
  for (const fam of FAMILIES) {
    const score = fam.keywords.reduce(
      (n, kw) => (haystack.includes(kw) ? n + 1 : n),
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      best = fam;
    }
  }
  return best;
}

interface EdgeCandidate {
  color: string;
  base: string;
}

/** Offset derivations of the node palette — distinct from node candidate shades. */
const EDGE_OFFSETS: Array<(base: string) => string> = [
  (b) => mixWithWhite(b, 0.15),
  (b) => mixWithBlack(b, 0.35),
  (b) => mixWithWhite(b, 0.45),
  (b) => mixWithBlack(b, 0.12),
  (b) => mixWithWhite(b, 0.62),
  (b) => mixWithBlack(b, 0.52),
  (b) => mixWithWhite(b, 0.08),
  (b) => mixWithBlack(b, 0.22),
  (b) => mixWithWhite(b, 0.28),
  (b) => mixWithBlack(b, 0.62),
];

function edgeCandidates(nodeColours: Set<string>, needed: number): EdgeCandidate[] {
  const out: EdgeCandidate[] = [];
  const seen = new Set<string>(RESERVED_COLOURS);
  // Subordination (FR-018): keep clear of colours nodes use here. In large
  // models the node assignment consumes much of the palette, so relax the
  // clearance rather than run dry — identical edge colours are prohibited.
  const target = Math.max(48, needed * 5);
  for (const clearance of [NODE_CLEARANCE, 6, 3, 0]) {
    for (const base of BASE_PALETTE) {
      for (const offset of EDGE_OFFSETS) {
        if (out.length >= target) break;
        const color = offset(base);
        const upper = color.toUpperCase();
        if (seen.has(upper)) continue;
        let clear = true;
        for (const nodeColour of nodeColours) {
          if (colourDistance(color, nodeColour) < clearance) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        seen.add(upper);
        out.push({ color, base });
      }
    }
    if (out.length >= target) break;
  }
  return out;
}

/** Deterministic novel shade when the candidate pool is somehow exhausted. */
function syntheticCandidate(index: number): EdgeCandidate {
  const base = BASE_PALETTE[index % BASE_PALETTE.length] ?? '#0072B2';
  const step = Math.floor(index / BASE_PALETTE.length);
  return { color: mixWithWhite(base, 0.1 + (step % 6) * 0.13), base };
}

export function buildEdgeAssignment(views: ViewDefinition[]): EdgeAssignment {
  const edgeViews = views.filter((v) => v.usedFor === 'edge');

  // Identity: CDF edge type (from the view filter) falling back to view id.
  interface EdgeTypeInfo {
    space: string;
    externalId: string;
    view: ViewDefinition;
  }
  const types = new Map<string, EdgeTypeInfo>();
  for (const view of edgeViews) {
    const ids = edgeTypeIdsFromFilter(view.filter);
    const externalId = ids[0] ?? view.externalId;
    const key = stableKey(view.space, externalId);
    if (!types.has(key)) types.set(key, { space: view.space, externalId, view });
  }

  const tier: EdgeTier =
    types.size === 0
      ? 'none'
      : types.size === 1
        ? 'single'
        : types.size <= 4
          ? 'distinct'
          : 'family';

  // Endpoint leaf views per edge type, from node-view edge connections.
  const endpoints = new Map<string, Set<string>>();
  for (const view of views) {
    if (view.usedFor === 'edge') continue;
    const owner = stableKey(view.space, view.externalId);
    for (const prop of Object.values(view.properties)) {
      if (!prop.connectionType?.includes('edge_connection')) continue;
      if (!prop.edgeSource || !prop.source) continue;
      const key = stableKey(prop.edgeSource.space, prop.edgeSource.externalId);
      const set = endpoints.get(key) ?? new Set<string>();
      set.add(owner);
      set.add(stableKey(prop.source.space, prop.source.externalId));
      endpoints.set(key, set);
    }
  }

  const typeKeys = Array.from(types.keys());
  const sharesEndpoint = (a: string, b: string): boolean => {
    const ea = endpoints.get(a);
    const eb = endpoints.get(b);
    if (!ea || !eb) return true; // unknown endpoints: apply the strict rule
    for (const v of ea) if (eb.has(v)) return true;
    return false;
  };

  const hardDegree = new Map<string, number>();
  for (const a of typeKeys) {
    for (const b of typeKeys) {
      if (a !== b && sharesEndpoint(a, b)) {
        hardDegree.set(a, (hardDegree.get(a) ?? 0) + 1);
      }
    }
  }

  const nodeColours = new Set(
    Array.from(buildColourAssignment(views).entries.values()).map((e) => e.color),
  );
  const candidates = edgeCandidates(nodeColours, types.size);
  const familyByKey = new Map<string, FamilyDef>();
  for (const [key, info] of types) familyByKey.set(key, familyOf(info.view));

  const ordered = [...typeKeys].sort((a, b) => {
    const d = (hardDegree.get(b) ?? 0) - (hardDegree.get(a) ?? 0);
    if (d !== 0) return d;
    const fam = (familyByKey.get(a)?.key ?? '').localeCompare(familyByKey.get(b)?.key ?? '');
    return fam !== 0 ? fam : a.localeCompare(b);
  });

  const used = new Set<string>();
  const familyBase = new Map<string, string>();
  const assigned = new Map<string, EdgeCandidate>();

  for (const key of ordered) {
    const fam = familyByKey.get(key) ?? FALLBACK_FAMILY;
    let best: EdgeCandidate | null = null;
    let bestScore = -Infinity;
    let bestCompliant: EdgeCandidate | null = null;
    let bestCompliantScore = -Infinity;
    for (const candidate of candidates) {
      if (used.has(candidate.color.toUpperCase())) continue;
      let score = Infinity;
      let compliant = true;
      for (const [otherKey, other] of assigned) {
        const dist = colourDistance(candidate.color, other.color);
        const hard = sharesEndpoint(key, otherKey);
        if (hard && dist < HARD_MIN_DISTANCE) compliant = false;
        if (!hard && dist < SOFT_MIN_DISTANCE) compliant = false;
        score = Math.min(score, hard ? dist * 1.5 : dist);
      }
      if (score === Infinity) score = 1000;
      if (tier === 'family') {
        const famBase = familyBase.get(fam.key);
        if (famBase && candidate.base === famBase) score += 10;
      }
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
      if (compliant && score > bestCompliantScore) {
        bestCompliantScore = score;
        bestCompliant = candidate;
      }
    }
    let chosen = bestCompliant ?? best;
    if (!chosen) {
      // Pool exhausted: synthesize a shade not already used (never repeat).
      let i = assigned.size;
      chosen = syntheticCandidate(i);
      while (used.has(chosen.color.toUpperCase())) {
        i += 1;
        chosen = syntheticCandidate(i);
      }
    }
    used.add(chosen.color.toUpperCase());
    assigned.set(key, chosen);
    if (!familyBase.has(fam.key)) familyBase.set(fam.key, chosen.base);
  }

  const entries = new Map<string, EdgeColourEntry>();
  for (const [key, info] of types) {
    const chosen = assigned.get(key);
    if (!chosen) continue;
    const fam = familyByKey.get(key) ?? FALLBACK_FAMILY;
    entries.set(key, {
      key,
      space: info.space,
      externalId: info.externalId,
      viewExternalId: info.view.externalId,
      // CDF view names often carry a redundant "Edge View" suffix
      // (e.g. "Flows To Edge View") — meaningless repeated on every legend row.
      displayName: (info.view.name ?? info.view.externalId).replace(
        /\s+edge view$/i,
        '',
      ),
      color: chosen.color,
      // Distinct per type on canvas at any count (FR-016, countermand 2026-11-15).
      canvasColor: chosen.color,
      familyKey: fam.key,
      familyLabel: fam.label,
      width: tier === 'single' ? 2.0 : fam.width,
    });
  }

  const entryForKey = (key: string): EdgeColourEntry | undefined => {
    const exact = entries.get(key);
    if (exact) return exact;
    // Real edge views often carry no `edge.type` filter, so the assignment is
    // keyed by the view id (`MeasuredBy`) while instances carry the CDF edge
    // type (`measuredBy`). Match the trailing id segment case-insensitively.
    const segment = (key.split('/').pop() ?? key).toLowerCase();
    return Array.from(entries.values()).find(
      (e) =>
        e.externalId.toLowerCase() === segment ||
        e.viewExternalId.toLowerCase() === segment ||
        e.key.toLowerCase() === key.toLowerCase(),
    );
  };

  return {
    tier,
    entries,
    entryForKey,
    styleForEdgeType: (space: string, externalId: string) => {
      const entry = entryForKey(stableKey(space, externalId)) ?? entryForKey(externalId);
      return entry
        ? { color: entry.canvasColor, width: entry.width, familyKey: entry.familyKey }
        : undefined;
    },
  };
}
