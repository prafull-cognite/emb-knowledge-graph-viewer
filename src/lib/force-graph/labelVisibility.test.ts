import { describe, expect, it } from 'vitest';

import { aggregateEdgeLabels, type EdgeLabelCandidate } from './labelVisibility';

function edge(
  id: string,
  opts: Partial<EdgeLabelCandidate> = {},
): EdgeLabelCandidate {
  return {
    id,
    sourceId: 'a',
    targetId: 'b',
    labelKey: 'sp/assetLink',
    curveOffset: 0,
    showLabel: true,
    ...opts,
  };
}

describe('aggregateEdgeLabels', () => {
  it('collapses parallel same-type edges between one pair into a single label', () => {
    // Arrange: 12 parallel AssetLink edges a→b, all label candidates
    const edges = Array.from({ length: 12 }, (_, i) =>
      edge(`e${i}`, { curveOffset: i - 6 }),
    );
    // Act
    const decisions = aggregateEdgeLabels(edges);
    // Assert
    const shown = edges.filter((e) => decisions.get(e.id)?.showLabel);
    expect(shown.length).toBe(1);
    expect(decisions.get(shown[0]!.id)?.labelCount).toBe(12);
  });

  it('keeps separate labels for different types and different pairs', () => {
    const edges = [
      edge('e1'),
      edge('e2', { labelKey: 'sp/otherType' }),
      edge('e3', { targetId: 'c' }),
      edge('e4', { sourceId: 'b', targetId: 'a' }),
    ];
    const decisions = aggregateEdgeLabels(edges);
    expect(edges.filter((e) => decisions.get(e.id)?.showLabel).length).toBe(4);
  });

  it('shows nothing when no edge in the group is a candidate', () => {
    const edges = [edge('e1', { showLabel: false }), edge('e2', { showLabel: false })];
    const decisions = aggregateEdgeLabels(edges);
    expect(edges.some((e) => decisions.get(e.id)?.showLabel)).toBe(false);
    expect(decisions.get('e1')?.labelCount).toBe(2);
  });

  it('places the label on the median candidate of the fan', () => {
    const edges = [
      edge('e1', { curveOffset: -2 }),
      edge('e2', { curveOffset: 0 }),
      edge('e3', { curveOffset: 2 }),
    ];
    const decisions = aggregateEdgeLabels(edges);
    expect(decisions.get('e2')?.showLabel).toBe(true);
  });
});
