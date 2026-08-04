/**
 * d3-force simulation engine implementing ForceLayoutEngine.
 */
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';

import type { GraphEdge, GraphNode } from '@/lib/graphTypes';

import { linkStrengthForEdge, mapSettingsToForceParams } from './forceMapping';
import {
  chargeStrengthForNode,
  computeCollisionRadius,
  computeFontSize,
  computeNodeRadius,
  linkDistanceForEndpoints,
} from './nodeMetrics';
import { spawnPositionForNewNode } from './spawnPosition';
import { forceViewTypeCluster } from './typeClusterForce';
import type { ForceLayoutEngine, ForceParams, GraphSettings, SimNode } from './types';

interface InternalNode extends SimulationNodeDatum {
  id: string;
  viewType: string;
  collisionRadius: number;
}

type InternalLink = SimulationLinkDatum<InternalNode>;

const COLLIDE_ITERATIONS = 4;
const EXPANSION_ALPHA = 1;
const EXPANSION_ALPHA_DECAY = 0.012;

export function createForceLayoutEngine(
  initialSettings?: Partial<GraphSettings>,
): ForceLayoutEngine {
  let simulation: Simulation<InternalNode, InternalLink> | null = null;
  let tickCallback: ((nodes: SimNode[]) => void) | null = null;
  let internalNodes: InternalNode[] = [];
  let degreeMap = new Map<string, number>();
  let collisionMap = new Map<string, number>();
  let params: ForceParams = mapSettingsToForceParams({
    centerStrength: initialSettings?.centerStrength ?? 0.5,
    repelStrength: initialSettings?.repelStrength ?? 12,
    linkStrength: initialSettings?.linkStrength ?? 0.85,
    linkDistance: initialSettings?.linkDistance ?? 280,
    typeClusterStrength: initialSettings?.typeClusterStrength ?? 0,
  } as GraphSettings);

  let prevNodeCount = 0;
  let typeClusterForce = forceViewTypeCluster(params.typeClusterStrength);

  const buildLinks = (): InternalLink[] => {
    const nodeById = new Map(internalNodes.map((n) => [n.id, n]));
    const links: InternalLink[] = [];
    for (const edge of storedEdges) {
      const source = nodeById.get(edge.source);
      const target = nodeById.get(edge.target);
      if (source && target) {
        links.push({ source, target });
      }
    }
    return links;
  };

  const applyForces = (links: InternalLink[]) => {
    if (!simulation) return;

    simulation
      .force(
        'link',
        forceLink<InternalNode, InternalLink>(links)
          .id((d) => d.id)
          .distance((link) => {
            const src = link.source as InternalNode;
            const tgt = link.target as InternalNode;
            return linkDistanceForEndpoints(
              params.linkDistance,
              src.collisionRadius,
              tgt.collisionRadius,
            );
          })
          .strength((link) => {
            const srcId = typeof link.source === 'object' ? link.source.id : String(link.source);
            const tgtId = typeof link.target === 'object' ? link.target.id : String(link.target);
            return linkStrengthForEdge(
              params.linkStrength,
              degreeMap.get(srcId) ?? 0,
              degreeMap.get(tgtId) ?? 0,
            );
          }),
      )
      .force(
        'charge',
        forceManyBody<InternalNode>()
          .strength((d) =>
            chargeStrengthForNode(params.repelStrength, d.collisionRadius),
          )
          .distanceMax(1600),
      )
      .force('center', forceCenter(0, 0).strength(0.02))
      .force('x', forceX(0).strength(params.centerStrength))
      .force('y', forceY(0).strength(params.centerStrength))
      .force(
        'collide',
        forceCollide<InternalNode>((d) => d.collisionRadius + 4)
          .strength(0.85)
          .iterations(COLLIDE_ITERATIONS),
      );

    typeClusterForce = forceViewTypeCluster(params.typeClusterStrength);
    simulation.force('typeCluster', typeClusterForce);
  };

  const buildSimulation = (slowDecay = false) => {
    simulation?.stop();

    const links: InternalLink[] = buildLinks();

    simulation = forceSimulation<InternalNode>(internalNodes)
      .velocityDecay(0.45)
      .alphaDecay(slowDecay ? EXPANSION_ALPHA_DECAY : 0.0228)
      .on('tick', () => {
        if (!tickCallback) return;
        tickCallback(
          internalNodes.map((n) => ({
            id: n.id,
            x: n.x ?? 0,
            y: n.y ?? 0,
            vx: n.vx,
            vy: n.vy,
            fx: n.fx,
            fy: n.fy,
          })),
        );
      });

    applyForces(links);
  };

  let storedEdges: GraphEdge[] = [];

  const emitPositions = () => {
    if (!tickCallback) return;
    tickCallback(
      internalNodes.map((n) => ({
        id: n.id,
        x: n.x ?? 0,
        y: n.y ?? 0,
        vx: n.vx,
        vy: n.vy,
        fx: n.fx,
        fy: n.fy,
      })),
    );
  };

  return {
    setGraph(nodes: GraphNode[], edges: GraphEdge[]) {
      storedEdges = edges;
      const nodeIds = new Set(nodes.map((n) => n.id));
      degreeMap = new Map();
      collisionMap = new Map();

      for (const edge of edges) {
        if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
          degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
          degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
        }
      }

      const existingPositions = new Map(
        internalNodes.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }]),
      );

      const isExpansion = nodes.length > prevNodeCount && prevNodeCount > 0;
      const spawnAngles = new Map<string, number>();

      internalNodes = nodes.map((node) => {
        const degree = degreeMap.get(node.id) ?? 0;
        const fontSize = computeFontSize(degree, false);
        const dotRadius = computeNodeRadius(degree, false, 1);
        const collisionRadius = computeCollisionRadius(dotRadius, node.label, fontSize);
        collisionMap.set(node.id, collisionRadius);

        const prev = existingPositions.get(node.id);
        let x: number;
        let y: number;

        if (prev) {
          x = prev.x;
          y = prev.y;
        } else if (isExpansion) {
          const spawned = spawnPositionForNewNode(
            node.id,
            edges,
            existingPositions,
            spawnAngles,
          );
          x = spawned.x;
          y = spawned.y;
          existingPositions.set(node.id, { x, y });
        } else {
          x = (Math.random() - 0.5) * 200;
          y = (Math.random() - 0.5) * 200;
        }

        return {
          id: node.id,
          viewType: node.viewTypes[0] ?? 'unknown',
          collisionRadius,
          x,
          y,
        };
      });

      buildSimulation(isExpansion);
      simulation?.alpha(isExpansion ? EXPANSION_ALPHA : 0.8).restart();
      prevNodeCount = nodes.length;

      emitPositions();
    },

    setParams(newParams: ForceParams) {
      params = newParams;
      if (!simulation) return;

      applyForces(buildLinks());
      simulation.alpha(0.35).restart();
    },

    onTick(callback: (nodes: SimNode[]) => void) {
      tickCallback = callback;
    },

    reheat(alpha = 1) {
      if (!simulation) return;
      const prevDecay = simulation.alphaDecay();
      simulation.alphaDecay(0.015).alpha(alpha).restart();
      simulation.on('end.reheatRestore', () => {
        simulation?.alphaDecay(prevDecay);
        simulation?.on('end.reheatRestore', null);
      });
    },

    setFixed(id: string, x: number, y: number) {
      const node = internalNodes.find((n) => n.id === id);
      if (node) {
        node.fx = x;
        node.fy = y;
      }
      simulation?.alphaTarget(0.3).restart();
    },

    releaseFixed(id: string) {
      const node = internalNodes.find((n) => n.id === id);
      if (node) {
        node.fx = null;
        node.fy = null;
      }
      simulation?.alphaTarget(0);
    },

    getNodePositions() {
      const map = new Map<string, { x: number; y: number }>();
      for (const n of internalNodes) {
        map.set(n.id, { x: n.x ?? 0, y: n.y ?? 0 });
      }
      return map;
    },

    dispose() {
      simulation?.stop();
      simulation = null;
      tickCallback = null;
      internalNodes = [];
      prevNodeCount = 0;
    },
  };
}
