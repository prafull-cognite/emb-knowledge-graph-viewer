import { describe, expect, it } from 'vitest';

import {
  assignParallelPairOffsets,
  assignSourceFanOffsets,
  buildQuadraticEdgePath,
  sampleQuadraticPath,
} from './edgeRouting';

describe('edgeRouting', () => {
  const edges = [
    { id: 'e1', sourceId: 'hub', targetId: 'a' },
    { id: 'e2', sourceId: 'hub', targetId: 'b' },
    { id: 'e3', sourceId: 'hub', targetId: 'c' },
  ];

  it('assigns symmetric fan offsets from shared source', () => {
    const offsets = assignSourceFanOffsets(edges);
    expect(offsets.get('e1')).toBe(-1);
    expect(offsets.get('e2')).toBe(0);
    expect(offsets.get('e3')).toBe(1);
  });

  it('bows curved edges away from chord', () => {
    const straight = buildQuadraticEdgePath(
      { x: 0, y: 0, radius: 8 },
      { x: 100, y: 0, radius: 8 },
      0,
      0.5,
    );
    const curved = buildQuadraticEdgePath(
      { x: 0, y: 0, radius: 8 },
      { x: 100, y: 0, radius: 8 },
      1,
      0.5,
    );
    expect(straight.control.y).toBeCloseTo(0, 1);
    expect(Math.abs(curved.control.y)).toBeGreaterThan(5);
  });

  it('spreads parallel pair offsets', () => {
    const parallel = [
      { id: 'p1', sourceId: 'a', targetId: 'b' },
      { id: 'p2', sourceId: 'a', targetId: 'b' },
    ];
    const base = assignSourceFanOffsets(parallel);
    const merged = assignParallelPairOffsets(parallel, base);
    expect(merged.get('p1')).not.toBe(merged.get('p2'));
  });

  it('samples bezier points along path', () => {
    const path = buildQuadraticEdgePath(
      { x: 0, y: 0, radius: 6 },
      { x: 80, y: 40, radius: 6 },
      0.5,
      0.4,
    );
    const pts = sampleQuadraticPath(path, 8);
    expect(pts.length).toBe(9);
    expect(pts[0]?.x).toBeCloseTo(path.start.x, 0);
  });
});
