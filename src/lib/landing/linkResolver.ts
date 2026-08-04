import type { GraphNode, InstanceId } from '@/lib/graphTypes';
import { makeInstanceId } from '@/lib/graphTypes';

export interface LandingGraphLink {
  source: string;
  target: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInstanceRef(value: unknown): value is InstanceId {
  return isRecord(value) && typeof value.space === 'string' && typeof value.externalId === 'string';
}

function extractInstanceRefs(value: unknown): InstanceId[] {
  if (isInstanceRef(value)) {
    return [value];
  }
  if (Array.isArray(value)) {
    const refs: InstanceId[] = [];
    for (const item of value) {
      if (isInstanceRef(item)) {
        refs.push(item);
      }
    }
    return refs;
  }
  return [];
}

/**
 * Derive links from direct-relation property values on loaded nodes (FR-007, R3).
 * Drops links whose target was never loaded (FR-006).
 */
export function resolveLinksFromNodes(nodes: GraphNode[]): LandingGraphLink[] {
  const loadedIds = new Set(nodes.map((node) => node.id));
  const links: LandingGraphLink[] = [];
  const seen = new Set<string>();

  for (const node of nodes) {
    for (const props of Object.values(node.properties)) {
      for (const value of Object.values(props)) {
        for (const ref of extractInstanceRefs(value)) {
          const targetId = makeInstanceId(ref.space, ref.externalId);
          if (!loadedIds.has(targetId)) {
            continue;
          }
          const key = `${node.id}|${targetId}`;
          if (seen.has(key)) {
            continue;
          }
          seen.add(key);
          links.push({ source: node.id, target: targetId });
        }
      }
    }
  }

  return links;
}

export function countConnections(links: LandingGraphLink[]): Map<string, number> {
  const degrees = new Map<string, number>();
  for (const link of links) {
    degrees.set(link.source, (degrees.get(link.source) ?? 0) + 1);
    degrees.set(link.target, (degrees.get(link.target) ?? 0) + 1);
  }
  return degrees;
}
