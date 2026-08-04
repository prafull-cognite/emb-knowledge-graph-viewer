import ForceGraph3D from '3d-force-graph';

import { parseGraph3DLink, parseGraph3DNode } from './graphAdapter';
import type { LandingForceParams } from './layoutSettings';
import { createOrphanPullForce } from './orphanPullForce';

/** Minimal node shape passed to the 3D renderer. */
export interface Graph3DNode {
  id: string;
  name?: string;
  val?: number;
  x?: number;
  y?: number;
  z?: number;
}

/** Minimal link shape passed to the 3D renderer. */
export interface Graph3DLink {
  source: string;
  target: string;
}

export type NodeColorAccessor = (node: Graph3DNode) => string;
export type NodeValAccessor = (node: Graph3DNode) => number;
export type LinkColorAccessor = (link: Graph3DLink) => string;
export type NodeClickHandler = (node: Graph3DNode) => void;
export type NodeHoverHandler = (node: Graph3DNode | null) => void;
export type NodeLabelAccessor = (node: Graph3DNode) => string;

/** Narrow surface the app uses from `3d-force-graph`. */
export interface Graph3DRenderer {
  graphData(nodes: Graph3DNode[], links: Graph3DLink[]): Graph3DRenderer;
  nodeColor(accessor: NodeColorAccessor): Graph3DRenderer;
  nodeVal(accessor: NodeValAccessor): Graph3DRenderer;
  linkColor(accessor: LinkColorAccessor): Graph3DRenderer;
  onNodeClick(handler: NodeClickHandler): Graph3DRenderer;
  onNodeHover(handler: NodeHoverHandler): Graph3DRenderer;
  nodeLabel(accessor: NodeLabelAccessor): Graph3DRenderer;
  onEngineTick(handler: () => void): Graph3DRenderer;
  enableNodeDrag(enable?: boolean): Graph3DRenderer;
  pauseAnimation(): void;
  cameraPosition(
    position: { x: number; y: number; z: number },
    lookAt?: { x: number; y: number; z: number },
    transitionMs?: number,
  ): Graph3DRenderer;
  focusOnNode(node: Graph3DNode, transitionMs?: number): Graph3DRenderer;
  setForceLayout(
    params: LandingForceParams,
    degreesById: Map<string, number>,
  ): Graph3DRenderer;
  dispose(): void;
}

export interface RendererFactory {
  create(container: HTMLElement): Graph3DRenderer;
}

export interface StubRendererFactory extends RendererFactory {
  readonly renderer: Graph3DRenderer;
  readonly disposeCalls: number;
}

type ForceGraphInstance = InstanceType<typeof ForceGraph3D>;

type D3Force = {
  distance?: (value: number) => D3Force;
  strength?: (value: number) => D3Force;
  distanceMax?: (value: number) => D3Force;
};

function applyForceLayout(
  instance: ForceGraphInstance,
  params: LandingForceParams,
  degreesById: Map<string, number>,
): void {
  try {
    const linkForce = instance.d3Force('link') as D3Force | undefined;
    if (linkForce?.distance) {
      linkForce.distance(params.linkDistance);
    }

    const chargeForce = instance.d3Force('charge') as D3Force | undefined;
    if (chargeForce?.strength) {
      chargeForce.strength(params.chargeStrength);
    }
    if (chargeForce?.distanceMax) {
      chargeForce.distanceMax(params.linkDistance * 12);
    }

    const centerForce = instance.d3Force('center') as D3Force | undefined;
    if (centerForce?.strength) {
      centerForce.strength(params.centerStrength);
    }

    instance.d3Force(
      'orphanPull',
      createOrphanPullForce(params.orphanPullStrength, degreesById) as Parameters<
        ForceGraphInstance['d3Force']
      >[1],
    );

    const reheat = instance.d3ReheatSimulation as (() => void) | undefined;
    if (reheat) {
      reheat();
    }
  } catch (error) {
    console.warn('[ProjectGraph3D] setForceLayout failed', error);
  }
}

function wrapForceGraph(instance: ForceGraphInstance): Graph3DRenderer {
  const renderer: Graph3DRenderer = {
    graphData(nodes, links) {
      instance.graphData({ nodes, links });
      return renderer;
    },
    nodeColor(accessor) {
      instance.nodeColor((node) => {
        const parsed = parseGraph3DNode(node);
        return parsed ? accessor(parsed) : '#888888';
      });
      return renderer;
    },
    nodeVal(accessor) {
      instance.nodeVal((node) => {
        const parsed = parseGraph3DNode(node);
        return parsed ? accessor(parsed) : 1;
      });
      return renderer;
    },
    linkColor(accessor) {
      instance.linkColor((link) => {
        const parsed = parseGraph3DLink(link);
        return parsed ? accessor(parsed) : '#888888';
      });
      return renderer;
    },
    onNodeClick(handler) {
      instance.onNodeClick((node) => {
        const parsed = parseGraph3DNode(node);
        if (parsed) {
          handler(parsed);
        }
      });
      return renderer;
    },
    onNodeHover(handler) {
      instance.onNodeHover((node) => {
        handler(node ? parseGraph3DNode(node) : null);
      });
      return renderer;
    },
    nodeLabel(accessor) {
      instance.nodeLabel((node) => {
        const parsed = parseGraph3DNode(node);
        return parsed ? accessor(parsed) : '';
      });
      return renderer;
    },
    onEngineTick(handler) {
      instance.onEngineTick(handler);
      return renderer;
    },
    enableNodeDrag(enable = true) {
      instance.enableNodeDrag(enable);
      return renderer;
    },
    pauseAnimation() {
      instance.pauseAnimation();
    },
    cameraPosition(position, lookAt, transitionMs) {
      instance.cameraPosition(position, lookAt, transitionMs);
      return renderer;
    },
    focusOnNode(node, transitionMs = 1000) {
      if (node.x !== undefined && node.y !== undefined && node.z !== undefined) {
        const distance = 200;
        instance.cameraPosition(
          {
            x: node.x + distance,
            y: node.y + distance / 2,
            z: node.z + distance,
          },
          { x: node.x, y: node.y, z: node.z },
          transitionMs,
        );
      }
      return renderer;
    },
    setForceLayout(params, degreesById) {
      applyForceLayout(instance, params, degreesById);
      return renderer;
    },
    dispose() {
      instance._destructor();
    },
  };
  return renderer;
}

export function createRendererFactory(): RendererFactory {
  return {
    create(container: HTMLElement): Graph3DRenderer {
      const instance = new ForceGraph3D(container);
      return wrapForceGraph(instance);
    },
  };
}

/** Test factory — never constructs WebGL. */
export function createStubRendererFactory(
  overrides?: Partial<Graph3DRenderer>,
): StubRendererFactory {
  let disposeCalls = 0;

  const renderer: Graph3DRenderer = {
    ...overrides,
    graphData() {
      return renderer;
    },
    nodeColor() {
      return renderer;
    },
    nodeVal() {
      return renderer;
    },
    linkColor() {
      return renderer;
    },
    onNodeClick() {
      return renderer;
    },
    onNodeHover() {
      return renderer;
    },
    nodeLabel() {
      return renderer;
    },
    onEngineTick() {
      return renderer;
    },
    enableNodeDrag() {
      return renderer;
    },
    pauseAnimation() {
      overrides?.pauseAnimation?.();
    },
    cameraPosition() {
      return renderer;
    },
    focusOnNode() {
      return renderer;
    },
    setForceLayout() {
      return renderer;
    },
    dispose() {
      disposeCalls += 1;
      overrides?.dispose?.();
    },
  };

  const factory: StubRendererFactory = {
    renderer,
    get disposeCalls() {
      return disposeCalls;
    },
    create() {
      return renderer;
    },
  };

  return factory;
}
