import { describe, expect, it } from 'vitest';

import type { ViewDefinition, ViewReference } from '@/lib/graphTypes';

import { colourDistance } from './colourAssignment';
import { buildEdgeAssignment, type EdgeAssignment } from './edgeAssignment';

const SPACE = 'sp_process_topology';

function ref(externalId: string, version = 'v1'): ViewReference {
  return { space: SPACE, externalId, version };
}

function nodeView(
  externalId: string,
  connections: Array<{ prop: string; target: string; edge: string }> = [],
): ViewDefinition {
  const properties: ViewDefinition['properties'] = {};
  for (const c of connections) {
    properties[c.prop] = {
      type: { type: 'direct' },
      connectionType: 'multi_edge_connection',
      source: ref(c.target),
      edgeSource: ref(c.edge),
    };
  }
  return { space: SPACE, externalId, version: 'v1', usedFor: 'node', properties };
}

function edgeView(externalId: string, edgeType: string, propNames: string[]): ViewDefinition {
  const properties: ViewDefinition['properties'] = {};
  for (const p of propNames) properties[p] = { type: { type: 'text' } };
  // Real CDF edge views typically carry no `edge.type` filter; the view id
  // (`MeasuredBy`) and the instance edge type (`measuredBy`) differ in case.
  void edgeType;
  return {
    space: SPACE,
    externalId,
    version: 'v1',
    name: externalId,
    usedFor: 'edge',
    properties,
  };
}

/** Functional Topology, mirroring live schema (spec 003 data-model.md). */
function functionalTopologyViews(): ViewDefinition[] {
  return [
    nodeView('Equipment', [
      { prop: 'measuredBy', target: 'Sensor', edge: 'MeasuredBy' },
      { prop: 'flowsTo', target: 'Equipment', edge: 'FlowsTo' },
    ]),
    nodeView('Sensor', [
      { prop: 'inputTo', target: 'Controller', edge: 'InputTo' },
      { prop: 'interlocks', target: 'Actuator', edge: 'Interlocks' },
    ]),
    nodeView('Controller', [{ prop: 'actuates', target: 'Actuator', edge: 'Actuates' }]),
    nodeView('Actuator'),
    nodeView('SafetyFunction', [
      { prop: 'monitors', target: 'Sensor', edge: 'Monitors' },
      { prop: 'triggers', target: 'Actuator', edge: 'Triggers' },
    ]),
    edgeView('MeasuredBy', 'measuredBy', ['measuredVariable', 'measurementType']),
    edgeView('FlowsTo', 'flowsTo', ['medium', 'pipeSize', 'flowRate']),
    edgeView('InputTo', 'inputTo', ['signalRange', 'signalType']),
    edgeView('Actuates', 'actuates', ['controlAction', 'outputRange']),
    edgeView('Monitors', 'monitors', ['monitorType', 'threshold']),
    edgeView('Interlocks', 'interlocks', ['interlockType', 'tripAction']),
    edgeView('Triggers', 'triggers', ['triggerAction', 'responseTimeMs']),
  ];
}

function entryFor(assignment: EdgeAssignment, externalId: string) {
  const entry = assignment.entryForKey(externalId);
  if (!entry) throw new Error(`no entry for ${externalId}`);
  return entry;
}

describe('buildEdgeAssignment', () => {
  it('assigns pairwise distinct colours to all 7 Functional Topology edge types', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    const colours = Array.from(assignment.entries.values()).map((e) => e.color);
    expect(colours.length).toBe(7);
    expect(new Set(colours).size).toBe(7);
    expect(assignment.tier).toBe('family');
  });

  it('keeps shared-endpoint pairs above the hard threshold (known hash collisions)', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    const pairs: Array<[string, string]> = [
      ['measuredBy', 'flowsTo'],
      ['actuates', 'interlocks'],
      ['inputTo', 'monitors'],
      ['measuredBy', 'inputTo'],
      ['monitors', 'triggers'],
    ];
    for (const [a, b] of pairs) {
      const d = colourDistance(entryFor(assignment, a).color, entryFor(assignment, b).color);
      expect(d, `${a}-${b}`).toBeGreaterThanOrEqual(25);
    }
  });

  it('derives the expected families from endpoint pattern and keywords', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    expect(entryFor(assignment, 'flowsTo').familyKey).toBe('process-flow');
    expect(entryFor(assignment, 'measuredBy').familyKey).toBe('measurement-signal');
    expect(entryFor(assignment, 'inputTo').familyKey).toBe('measurement-signal');
    expect(entryFor(assignment, 'actuates').familyKey).toBe('control');
    expect(entryFor(assignment, 'monitors').familyKey).toBe('protective');
    expect(entryFor(assignment, 'interlocks').familyKey).toBe('protective');
    expect(entryFor(assignment, 'triggers').familyKey).toBe('protective');
  });

  it('resolves styles by edge type id and by edge view id', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    const byType = assignment.styleForEdgeType(SPACE, 'measuredBy');
    const byView = assignment.entryForKey('MeasuredBy');
    expect(byType?.color).toBe(entryFor(assignment, 'measuredBy').canvasColor);
    expect(byView?.viewExternalId).toBe('MeasuredBy');
    expect(assignment.styleForEdgeType(SPACE, 'unknownType')).toBeUndefined();
  });

  it('strips the redundant "Edge View" suffix from view display names', () => {
    const views = functionalTopologyViews().map((v) =>
      v.externalId === 'FlowsTo' ? { ...v, name: 'Flows To Edge View' } : v,
    );
    const assignment = buildEdgeAssignment(views);
    expect(entryFor(assignment, 'flowsTo').displayName).toBe('Flows To');
  });

  it('resolves instance keys (space + lowercase edge type) against filter-less edge views', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    const entry = assignment.entryForKey(`${SPACE}/measuredBy`);
    expect(entry?.viewExternalId).toBe('MeasuredBy');
    expect(assignment.entryForKey(`${SPACE}/flowsTo`)?.familyKey).toBe('process-flow');
  });

  it('is stable across view version bumps and deterministic', () => {
    const a = buildEdgeAssignment(functionalTopologyViews());
    const bumped = functionalTopologyViews().map((v) =>
      v.externalId === 'MeasuredBy' ? { ...v, version: 'v2' } : v,
    );
    const b = buildEdgeAssignment(bumped);
    expect(entryFor(b, 'measuredBy').color).toBe(entryFor(a, 'measuredBy').color);
    const c = buildEdgeAssignment(functionalTopologyViews());
    expect(Array.from(c.entries.entries())).toEqual(Array.from(a.entries.entries()));
  });

  it('selects tiers at the 0/1/4/5/10 boundaries', () => {
    const mk = (n: number): ViewDefinition[] =>
      Array.from({ length: n }, (_, i) => ({
        space: SPACE,
        externalId: `Edge${i}`,
        version: 'v1',
        usedFor: 'edge' as const,
        properties: {},
      }));
    expect(buildEdgeAssignment(mk(0)).tier).toBe('none');
    expect(buildEdgeAssignment(mk(1)).tier).toBe('single');
    expect(buildEdgeAssignment(mk(4)).tier).toBe('distinct');
    expect(buildEdgeAssignment(mk(5)).tier).toBe('family');
    expect(buildEdgeAssignment(mk(10)).tier).toBe('family');
  });

  it('keeps canvas colours distinct per type at 10+ edge types', () => {
    const views = Array.from({ length: 10 }, (_, i) => ({
      space: SPACE,
      externalId: `Edge${i}`,
      version: 'v1',
      usedFor: 'edge' as const,
      properties: {},
    }));
    const assignment = buildEdgeAssignment(views);
    const entries = Array.from(assignment.entries.values());
    expect(new Set(entries.map((e) => e.color)).size).toBe(10);
    expect(new Set(entries.map((e) => e.canvasColor)).size).toBe(10);
  });

  it('never repeats a colour when the node assignment consumes much of the palette', () => {
    // Real models carry many core views; the node assignment uses 16+
    // colours, which must not starve the edge pool into a repeated fallback.
    const views: ViewDefinition[] = [...functionalTopologyViews()];
    for (let i = 0; i < 14; i++) {
      views.push({
        space: 'cdf_cdm',
        externalId: `CogniteCore${i}`,
        version: 'v1',
        usedFor: 'node',
        properties: {},
      });
    }
    const assignment = buildEdgeAssignment(views);
    const colours = Array.from(assignment.entries.values()).map((e) => e.color);
    expect(colours.length).toBe(7);
    expect(new Set(colours).size).toBe(7);
  });

  it('gives process-flow the widest width', () => {
    const assignment = buildEdgeAssignment(functionalTopologyViews());
    const widths = Array.from(assignment.entries.values()).map((e) => e.width);
    expect(entryFor(assignment, 'flowsTo').width).toBe(Math.max(...widths));
  });
});
