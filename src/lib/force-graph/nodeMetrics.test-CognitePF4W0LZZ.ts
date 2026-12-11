import { describe, expect, it } from 'vitest';

import type { GraphEdge, GraphNode } from '@/lib/graphTypes';
import { DIRECT_RELATION_COLOUR } from '@/lib/graphTypes';

import { buildColourAssignment } from '@/lib/visual-encoding/colourAssignment';
import { buildEdgeAssignment } from '@/lib/visual-encoding/edgeAssignment';
import type { ViewDefinition } from '@/lib/graphTypes';

import { resolveNodeColor, resolveSecondaryColors, computeNodeRadius, buildDegreeMap, linkDistanceForEndpoints, computeEdgeMetrics } from './nodeMetrics';

describe('nodeMetrics', () => {
  const node: GraphNode = {
    id: 's:Pump-001',
    space: 's',
    externalId: 'Pump-001',
    label: 'Main Pump',
    viewTypes: ['Pump/v1'],
    properties: {},
  };

  it('resolves colour from view type when no groups match', () => {
    const color = resolveNodeColor(node, []);
    expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('resolves colour from matching group query', () => {
    const color = resolveNodeColor(node, [{ query: 'Pump', color: '#FF0000' }]);
    expect(color).toBe('#FF0000');
  });

  it('resolves colour from the colour assignment when provided (spec 003)', () => {
    const views: ViewDefinition[] = [
      { space: 's', externalId: 'Pump', version: 'v1', usedFor: 'node', properties: {} },
      { space: 's', externalId: 'Valve', version: 'v1', usedFor: 'node', properties: {} },
    ];
    const assignment = buildColourAssignment(views);
    expect(resolveNodeColor(node, [], assignment)).toBe(
      assignment.colorForViewType('Pump/v1'),
    );
    // Groups still override the assignment (highlight mechanism).
    expect(resolveNodeColor(node, [{ query: 'Pump', color: '#FF0000' }], assignment)).toBe('#FF0000');
  });

  it('exposes secondary colours for multi-view nodes (ring segments)', () => {
    const views: ViewDefinition[] = [
      { space: 's', externalId: 'Pump', version: 'v1', usedFor: 'node', properties: {} },
      { space: 's', externalId: 'Valve', version: 'v1', usedFor: 'node', properties: {} },
    ];
    const assignment = buildColourAssignment(views);
    const multi: GraphNode = { ...node, viewTypes: ['Pump/v1', 'Valve/v1'] };
    expect(resolveSecondaryColors(multi, assignment)).toEqual([
      assignment.colorForViewType('Valve/v1'),
    ]);
    expect(resolveSecondaryColors(node, assignment)).toEqual([]);
  });

  it('scales radius with degree', () => {
    expect(computeNodeRadius(0, false, 1)).toBeLessThan(computeNodeRadius(10, false, 1));
  });

  it('builds degree map from edges', () => {
    const nodeIds = new Set(['a', 'b', 'c']);
    const degrees = buildDegreeMap(nodeIds, [
      { id: 'e1', space: 's', externalId: 'e1', source: 'a', target: 'b', label: 'rel', properties: {} },
      { id: 'e2', space: 's', externalId: 'e2', source: 'b', target: 'c', label: 'rel', properties: {} },
    ]);
    expect(degrees.get('a')).toBe(1);
    expect(degrees.get('b')).toBe(2);
    expect(degrees.get('c')).toBe(1);
  });

  it('uses the edge assignment for edge instances, bypasses it for direct relations (spec 003 US5)', () => {
    const views: ViewDefinition[] = [
      { space: 's', externalId: 'FlowsTo', version: 'v1', usedFor: 'edge', properties: { medium: { type: { type: 'text' } } } },
    ];
    const assignment = buildEdgeAssignment(views);
    const edgeInstance: GraphEdge = {
      id: 's:e1', space: 's', externalId: 'e1', source: 'a', target: 'b',
      label: 'FlowsTo', edgeType: { space: 's', externalId: 'flowsTo' },
      properties: {}, relationType: 'edge',
    };
    const assigned = computeEdgeMetrics(edgeInstance, 1, assignment);
    expect(assigned.color).toBe(assignment.entryForKey('FlowsTo')?.color);
    expect(assigned.dashed).toBe(false);

    const direct: GraphEdge = { ...edgeInstance, id: 's:e2', relationType: 'directRelation' };
    const bypassed = computeEdgeMetrics(direct, 1, assignment);
    expect(bypassed.color).toBe(DIRECT_RELATION_COLOUR);
    expect(bypassed.dashed).toBe(true);

    // No-change guard: without an assignment the legacy style path is used.
    const legacy = computeEdgeMetrics(edgeInstance, 1, null);
    expect(legacy.width).toBe(2.4);
    expect(legacy.dashed).toBe(false);
  });

  it('link distance increases monotonically with slider value', () => {
    const src = 90;
    const tgt = 95;
    const d100 = linkDistanceForEndpoints(100, src, tgt);
    const d200 = linkDistanceForEndpoints(200, src, tgt);
    const d280 = linkDistanceForEndpoints(280, src, tgt);
    const d400 = linkDistanceForEndpoints(400, src, tgt);
    expect(d100).toBeLessThan(d200);
    expect(d200).toBeLessThan(d280);
    expect(d280).toBeLessThan(d400);
    expect(d100).toBe(100);
    expect(d400).toBe(400);
  });
});
