import { describe, expect, it } from 'vitest';

import { computeCollisionRadius, estimateLabelWidth } from './nodeMetrics';
import { spawnPositionForNewNode } from './spawnPosition';

describe('layout helpers', () => {
  it('estimates wider collision for long labels', () => {
    const short = computeCollisionRadius(8, 'Pump');
    const long = computeCollisionRadius(8, 'QC Chromatography Maintenance Operation Initialization');
    expect(long).toBeGreaterThan(short);
    expect(estimateLabelWidth('abcdefghij', 11)).toBeGreaterThan(0);
  });

  it('spawns new nodes away from anchor neighbours', () => {
    const existing = new Map([
      ['hub', { x: 0, y: 0 }],
    ]);
    const angles = new Map<string, number>();
    const pos = spawnPositionForNewNode(
      'new',
      [{ source: 'hub', target: 'new' }],
      existing,
      angles,
    );
    const dist = Math.hypot(pos.x, pos.y);
    expect(dist).toBeGreaterThan(60);
  });
});
