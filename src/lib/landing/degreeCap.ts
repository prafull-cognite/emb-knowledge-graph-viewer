import type { GraphNode } from '@/lib/graphTypes';

import type { LandingGraphLink } from '@/lib/landing/linkResolver';
import { countConnections } from '@/lib/landing/linkResolver';

export interface DegreeCapResult {
  nodes: GraphNode[];
  links: LandingGraphLink[];
  totalCount: number;
  displayedCount: number;
  capped: boolean;
}

/** Retain highest-degree nodes when a ceiling is configured (FR-010). */
export function applyDegreeCap(
  nodes: GraphNode[],
  links: LandingGraphLink[],
  maxNodes: number | null,
): DegreeCapResult {
  const totalCount = nodes.length;
  if (maxNodes === null || totalCount <= maxNodes) {
    return {
      nodes,
      links,
      totalCount,
      displayedCount: totalCount,
      capped: false,
    };
  }

  const degrees = countConnections(links);
  const ranked = [...nodes].sort((left, right) => {
    const leftDegree = degrees.get(left.id) ?? 0;
    const rightDegree = degrees.get(right.id) ?? 0;
    if (rightDegree !== leftDegree) {
      return rightDegree - leftDegree;
    }
    return left.id.localeCompare(right.id);
  });

  const retained = ranked.slice(0, maxNodes);
  const retainedIds = new Set(retained.map((node) => node.id));
  const filteredLinks = links.filter(
    (link) => retainedIds.has(link.source) && retainedIds.has(link.target),
  );

  return {
    nodes: retained,
    links: filteredLinks,
    totalCount,
    displayedCount: retained.length,
    capped: true,
  };
}
