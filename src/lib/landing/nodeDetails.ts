import type { GraphNode } from '@/lib/graphTypes';

/** Scan every view's properties for a human-readable description field. */
export function getNodeDescription(node: GraphNode): string | undefined {
  for (const props of Object.values(node.properties)) {
    if (typeof props.description === 'string' && props.description.trim()) {
      return props.description.trim();
    }
  }
  return undefined;
}
