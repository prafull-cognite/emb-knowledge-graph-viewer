/**
 * PixiJS v8 WebGL renderer for the force-directed graph.
 * Uses raw imperative Pixi (no @pixi/react — requires React 19).
 *
 * Fusion-hosted apps use a strict CSP without unsafe-eval — load the patch first.
 */
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { Viewport } from 'pixi-viewport';

import type { PixiGraphRenderer, RenderDebugInfo, RenderEdgeStyle, RenderNodeStyle } from './types';
import {
  buildQuadraticEdgePath,
  sampleQuadraticPath,
} from './edgeRouting';

const TOOLBAR_ZOOM_FACTOR = 1.9;
const HIT_RADIUS_PADDING = 4;
/** Cap bitmap text resolution so zoomed labels stay sharp without huge textures. */
const LABEL_RESOLUTION_CAP = 4;

function hexToNumber(hex: string): number {
  const parsed = parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(parsed) ? parsed : 0x2563eb;
}

/**
 * Pixi Text is a raster texture. Labels live under the Viewport, so zoom
 * upscales that bitmap. Match texture resolution to DPR × zoom or labels
 * look soft while vector nodes stay crisp.
 */
function labelTextureResolution(zoom: number): number {
  const dpr = window.devicePixelRatio || 1;
  const scaled = dpr * Math.max(1, zoom);
  // Quantize to 0.5 steps so small zoom ticks do not constantly re-rasterize.
  return Math.min(LABEL_RESOLUTION_CAP, Math.ceil(scaled * 2) / 2);
}

export function createPixiGraphRenderer(): PixiGraphRenderer {
  let app: Application | null = null;
  let viewport: Viewport | null = null;
  let linksGraphics: Graphics | null = null;
  let nodesGraphics: Graphics | null = null;
  let labelsContainer: Container | null = null;

  const nodeLabels = new Map<string, Text>();
  const nodeData = new Map<string, RenderNodeStyle>();
  const edgeLabels = new Map<string, Text>();

  let onNodeClickCb: ((id: string) => void) | null = null;
  let onNodeDoubleClickCb: ((id: string) => void) | null = null;
  let onNodeRightClickCb: ((id: string, sx: number, sy: number) => void) | null = null;
  let onBackgroundClickCb: (() => void) | null = null;
  let onNodeHoverCb: ((id: string | null) => void) | null = null;
  let onNodeDragCb: ((id: string, wx: number, wy: number) => void) | null = null;
  let onNodeDragEndCb: ((id: string) => void) | null = null;

  let lastRenderNodes: RenderNodeStyle[] = [];
  let lastRenderEdges: RenderEdgeStyle[] = [];
  let isDark = false;
  let lastDebug: RenderDebugInfo = {
    rendererReady: false,
    canvasWidth: 0,
    canvasHeight: 0,
    viewportZoom: 1,
    viewportCenterX: 0,
    viewportCenterY: 0,
    renderedNodes: 0,
    renderedEdges: 0,
    spriteCount: 0,
  };

  let draggingNodeId: string | null = null;
  let lastClickTime = 0;
  let lastClickId: string | null = null;

  const findNodeAt = (worldX: number, worldY: number): string | null => {
    for (const [id, style] of nodeData) {
      if (!style.visible) continue;
      const dx = worldX - style.x;
      const dy = worldY - style.y;
      const r = style.radius + HIT_RADIUS_PADDING;
      if (dx * dx + dy * dy <= r * r) return id;
    }
    return null;
  };

  const drawNodes = (nodes: RenderNodeStyle[]) => {
    if (!nodesGraphics) return;
    nodesGraphics.clear();

    for (const node of nodes) {
      if (!node.visible) continue;
      const alpha = node.displayAlpha;
      const color = hexToNumber(node.color);
      const border = hexToNumber(node.borderColor);

      nodesGraphics
        .circle(node.x, node.y, node.radius)
        .fill({ color, alpha });

      nodesGraphics
        .circle(node.x, node.y, node.radius)
        .stroke({ width: 1.5, color: border, alpha: alpha * 0.6 });

      // Multi-view ring segments: one arc per additional leaf-view colour.
      const secondary = node.secondaryColors ?? [];
      if (secondary.length > 0) {
        const segment = (Math.PI * 2) / secondary.length;
        for (let i = 0; i < secondary.length; i++) {
          const secondaryColor = secondary[i];
          if (!secondaryColor) continue;
          nodesGraphics
            .arc(
              node.x,
              node.y,
              node.radius + 2.5,
              i * segment + 0.08,
              (i + 1) * segment - 0.08,
            )
            .stroke({ width: 2.5, color: hexToNumber(secondaryColor), alpha });
        }
      }

      if (node.focusRingAlpha > 0.01) {
        nodesGraphics
          .circle(node.x, node.y, node.radius + 3)
          .stroke({ width: 2, color: 0xffffff, alpha: node.focusRingAlpha * 0.85 });
      }
    }
  };

  const drawStrokeAlongPoints = (
    points: Array<{ x: number; y: number }>,
    width: number,
    color: number,
    alpha: number,
    dashed: boolean,
  ) => {
    if (points.length < 2) return;

    if (!dashed) {
      linksGraphics!.moveTo(points[0]!.x, points[0]!.y);
      for (let i = 1; i < points.length; i++) {
        linksGraphics!.lineTo(points[i]!.x, points[i]!.y);
      }
      linksGraphics!.stroke({ width, color, alpha, cap: 'round', join: 'round' });
      return;
    }

    let drawing = true;
    const dashLen = 6;
    const gapLen = 4;

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 0.01) continue;

      let t = 0;
      while (t < segLen) {
        const patternLen = drawing ? dashLen : gapLen;
        const tEnd = Math.min(t + patternLen, segLen);
        if (drawing) {
          const x1 = a.x + ((b.x - a.x) * t) / segLen;
          const y1 = a.y + ((b.y - a.y) * t) / segLen;
          const x2 = a.x + ((b.x - a.x) * tEnd) / segLen;
          const y2 = a.y + ((b.y - a.y) * tEnd) / segLen;
          linksGraphics!.moveTo(x1, y1).lineTo(x2, y2);
        }
        t = tEnd;
        drawing = !drawing;
      }
    }
    linksGraphics!.stroke({ width, color, alpha, cap: 'round', join: 'round' });
  };

  const drawLinks = (
    edges: RenderEdgeStyle[],
    nodes: RenderNodeStyle[],
    showArrows: boolean,
    edgeCurveStrength: number,
  ) => {
    if (!linksGraphics) return;
    linksGraphics.clear();

    const posMap = new Map(nodes.map((n) => [n.id, n]));

    for (const edge of edges) {
      if (!edge.visible) continue;
      const src = posMap.get(edge.sourceId);
      const tgt = posMap.get(edge.targetId);
      if (!src || !tgt) continue;

      const alpha = edge.displayAlpha;
      const color = hexToNumber(edge.color);
      const strength = edgeCurveStrength;

      const path = buildQuadraticEdgePath(
        { x: src.x, y: src.y, radius: src.radius },
        { x: tgt.x, y: tgt.y, radius: tgt.radius },
        edge.curveOffset,
        strength,
      );

      const points =
        strength > 0.02
          ? sampleQuadraticPath(path, 24)
          : [path.start, path.end];

      drawStrokeAlongPoints(points, edge.width, color, alpha, edge.dashed);

      if (showArrows) {
        const { end, endTangent: tan } = path;
        // Scale with line width so heads stay legible at zoom 1 (FR-019).
        const arrowLen = 6 + edge.width * 1.8;
        const perpX = -tan.y * arrowLen * 0.42;
        const perpY = tan.x * arrowLen * 0.42;
        linksGraphics!
          .moveTo(end.x, end.y)
          .lineTo(end.x - tan.x * arrowLen + perpX, end.y - tan.y * arrowLen + perpY)
          .lineTo(end.x - tan.x * arrowLen - perpX, end.y - tan.y * arrowLen - perpY)
          .closePath()
          .fill({ color, alpha });
      }
    }
  };

  const updateNodeLabels = (nodes: RenderNodeStyle[]) => {
    const activeIds = new Set(nodes.map((n) => n.id));
    const textResolution = labelTextureResolution(viewport?.scale.x ?? 1);

    for (const id of nodeLabels.keys()) {
      if (!activeIds.has(id)) {
        nodeLabels.get(id)?.destroy();
        nodeLabels.delete(id);
        nodeData.delete(id);
      }
    }

    for (const style of nodes) {
      nodeData.set(style.id, style);

      let label = nodeLabels.get(style.id);
      if (!label && labelsContainer) {
        label = new Text({
          text: style.label,
          resolution: textResolution,
          roundPixels: true,
          style: new TextStyle({
            fontSize: style.fontSize,
            fill: isDark ? 0xf8fafc : 0x111827,
            fontFamily: 'Inter, system-ui, sans-serif',
            padding: 2,
          }),
        });
        label.anchor.set(0, 0.5);
        labelsContainer.addChild(label);
        nodeLabels.set(style.id, label);
      }

      if (label) {
        label.text = style.label;
        label.x = style.x + style.radius + 6;
        label.y = style.y;
        label.alpha = style.visible ? style.labelAlpha : 0;
        label.visible = style.visible && style.labelAlpha > 0.05;
        label.style.fontSize = style.fontSize;
        label.style.fill = isDark ? 0xf8fafc : 0x111827;
        label.style.fontWeight = style.focusRingAlpha > 0.5 ? 'bold' : 'normal';
        if (label.resolution !== textResolution) {
          label.resolution = textResolution;
        }
      }
    }
  };

  /** Midpoint edge-type labels for hovered/selected edges only (FR-019). */
  const updateEdgeLabels = (
    edges: RenderEdgeStyle[],
    nodes: RenderNodeStyle[],
    edgeCurveStrength: number,
  ) => {
    const posMap = new Map(nodes.map((n) => [n.id, n]));
    const activeIds = new Set<string>();
    const textResolution = labelTextureResolution(viewport?.scale.x ?? 1);

    for (const edge of edges) {
      if (!edge.visible || !edge.showLabel) continue;
      const src = posMap.get(edge.sourceId);
      const tgt = posMap.get(edge.targetId);
      if (!src || !tgt) continue;
      activeIds.add(edge.id);

      const path = buildQuadraticEdgePath(
        { x: src.x, y: src.y, radius: src.radius },
        { x: tgt.x, y: tgt.y, radius: tgt.radius },
        edge.curveOffset,
        edgeCurveStrength,
      );
      // Quadratic Bézier midpoint at t = 0.5.
      const midX = 0.25 * path.start.x + 0.5 * path.control.x + 0.25 * path.end.x;
      const midY = 0.25 * path.start.y + 0.5 * path.control.y + 0.25 * path.end.y;

      const labelText =
        edge.labelCount && edge.labelCount > 1
          ? `${edge.label} ×${edge.labelCount}`
          : edge.label;
      let label = edgeLabels.get(edge.id);
      if (!label && labelsContainer) {
        label = new Text({
          text: labelText,
          resolution: textResolution,
          roundPixels: true,
          style: new TextStyle({
            fontSize: 10,
            fill: isDark ? 0xf8fafc : 0x111827,
            fontFamily: 'Inter, system-ui, sans-serif',
            padding: 2,
          }),
        });
        label.anchor.set(0.5, 0.5);
        labelsContainer.addChild(label);
        edgeLabels.set(edge.id, label);
      }
      if (label) {
        label.text = labelText;
        label.x = midX;
        label.y = midY;
        label.alpha = Math.min(1, edge.displayAlpha + 0.35);
        label.visible = true;
        if (label.resolution !== textResolution) {
          label.resolution = textResolution;
        }
      }
    }

    for (const [id, label] of edgeLabels) {
      if (!activeIds.has(id)) {
        label.destroy();
        edgeLabels.delete(id);
      }
    }
  };

  const updateDebugInfo = () => {
    lastDebug = {
      rendererReady: Boolean(app && viewport),
      canvasWidth: app?.canvas.width ?? 0,
      canvasHeight: app?.canvas.height ?? 0,
      viewportZoom: viewport?.scale.x ?? 1,
      viewportCenterX: viewport?.center.x ?? 0,
      viewportCenterY: viewport?.center.y ?? 0,
      renderedNodes: lastRenderNodes.length,
      renderedEdges: lastRenderEdges.length,
      spriteCount: nodeLabels.size,
    };
  };

  const setupPointerEvents = () => {
    if (!viewport || !app) return;
    const canvas = app.canvas;

    canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!viewport) return;
      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const world = viewport.toWorld(screenX, screenY);
      const hitId = findNodeAt(world.x, world.y);

      if (e.button === 2 && hitId) {
        e.preventDefault();
        onNodeRightClickCb?.(hitId, e.clientX, e.clientY);
        return;
      }

      if (hitId) {
        const now = Date.now();
        if (hitId === lastClickId && now - lastClickTime < 300) {
          onNodeDoubleClickCb?.(hitId);
          lastClickId = null;
        } else {
          lastClickId = hitId;
          lastClickTime = now;
          onNodeClickCb?.(hitId);
        }
        draggingNodeId = hitId;
        viewport.plugins.pause('drag');
        canvas.style.cursor = 'grabbing';
        canvas.setPointerCapture(e.pointerId);
      } else {
        onBackgroundClickCb?.();
      }
    });

    canvas.addEventListener('pointermove', (e: PointerEvent) => {
      if (!viewport) return;
      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const world = viewport.toWorld(screenX, screenY);

      if (draggingNodeId) {
        onNodeDragCb?.(draggingNodeId, world.x, world.y);
        return;
      }

      const hitId = findNodeAt(world.x, world.y);
      canvas.style.cursor = hitId ? 'grab' : '';
      onNodeHoverCb?.(hitId);
    });

    canvas.addEventListener('pointerup', (e: PointerEvent) => {
      if (draggingNodeId) {
        onNodeDragEndCb?.(draggingNodeId);
        draggingNodeId = null;
      }
      if (viewport) viewport.plugins.resume('drag');
      canvas.style.cursor = '';
      canvas.releasePointerCapture(e.pointerId);
    });

    // Without this, moving the pointer off-canvas (onto the sidebar, toolbar,
    // a dropdown, or outside the window) leaves `hoveredNodeId` stuck on the
    // last-hit node — pointermove never fires again to clear it — so every
    // other node/edge stays dimmed with no way to trigger the undim animation.
    canvas.addEventListener('pointerleave', () => {
      if (!draggingNodeId) {
        canvas.style.cursor = '';
      }
      onNodeHoverCb?.(null);
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  };

  return {
    async init(container: HTMLElement, dark: boolean) {
      isDark = dark;
      app = new Application();
      await app.init({
        resizeTo: container,
        backgroundAlpha: 0,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
        roundPixels: true,
        preference: 'webgl',
        preferWebGLVersion: 2,
      });
      const canvas = app.canvas;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      container.appendChild(canvas);

      viewport = new Viewport({
        screenWidth: container.clientWidth,
        screenHeight: container.clientHeight,
        worldWidth: container.clientWidth,
        worldHeight: container.clientHeight,
        events: app.renderer.events,
      });

      viewport
        .drag()
        .pinch()
        .wheel({ smooth: 3 })
        .decelerate()
        .clampZoom({ minScale: 0.1, maxScale: 5 });

      // Keep label bitmap resolution in sync with zoom (Text textures do not
      // auto-upgrade when the Viewport scales them).
      viewport.on('zoomed', () => {
        if (lastRenderNodes.length === 0) return;
        updateNodeLabels(lastRenderNodes);
        updateDebugInfo();
      });

      app.stage.addChild(viewport);

      linksGraphics = new Graphics();
      nodesGraphics = new Graphics();
      labelsContainer = new Container();

      viewport.addChild(linksGraphics);
      viewport.addChild(nodesGraphics);
      viewport.addChild(labelsContainer);

      setupPointerEvents();
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (viewport && w > 0 && h > 0) {
        viewport.resize(w, h, w, h);
      }
      viewport.moveCenter(0, 0);
      updateDebugInfo();
    },

    resize(width: number, height: number) {
      if (!viewport || width <= 0 || height <= 0) return;
      viewport.resize(width, height, width, height);
      updateDebugInfo();
    },

    render(
      nodes: RenderNodeStyle[],
      edges: RenderEdgeStyle[],
      showArrows: boolean,
      edgeCurveStrength: number,
    ) {
      lastRenderNodes = nodes;
      lastRenderEdges = edges;

      drawNodes(nodes);
      drawLinks(edges, nodes, showArrows, edgeCurveStrength);
      updateNodeLabels(nodes);
      updateEdgeLabels(edges, nodes, edgeCurveStrength);
      updateDebugInfo();
    },

    getDebugInfo() {
      return { ...lastDebug };
    },

    screenToWorld(screenX: number, screenY: number) {
      if (!viewport) return { x: screenX, y: screenY };
      const p = viewport.toWorld(screenX, screenY);
      return { x: p.x, y: p.y };
    },

    worldToScreen(worldX: number, worldY: number) {
      if (!viewport) return { x: worldX, y: worldY };
      const p = viewport.toScreen(worldX, worldY);
      return { x: p.x, y: p.y };
    },

    getZoom() {
      return viewport?.scale.x ?? 1;
    },

    fitToContent(padding = 55) {
      if (!viewport || lastRenderNodes.length === 0) return;

      const xs = lastRenderNodes.map((n) => n.x);
      const ys = lastRenderNodes.map((n) => n.y);
      const radii = lastRenderNodes.map((n) => n.radius);
      const maxRadius = Math.max(...radii, 8);

      const minX = Math.min(...xs) - maxRadius - padding;
      const maxX = Math.max(...xs) + maxRadius + padding;
      const minY = Math.min(...ys) - maxRadius - padding;
      const maxY = Math.max(...ys) + maxRadius + padding;

      const width = Math.max(maxX - minX, 1);
      const height = Math.max(maxY - minY, 1);
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      viewport.moveCenter(centerX, centerY);
      const scaleX = viewport.screenWidth / width;
      const scaleY = viewport.screenHeight / height;
      viewport.setZoom(Math.min(scaleX, scaleY, 5), true);
      updateDebugInfo();
    },

    zoomIn() {
      if (!viewport) return;
      const newScale = viewport.scale.x * TOOLBAR_ZOOM_FACTOR;
      viewport.setZoom(newScale, true);
      updateDebugInfo();
    },

    zoomOut() {
      if (!viewport) return;
      const newScale = viewport.scale.x / TOOLBAR_ZOOM_FACTOR;
      viewport.setZoom(newScale, true);
      updateDebugInfo();
    },

    onNodeClick(cb) { onNodeClickCb = cb; },
    onNodeDoubleClick(cb) { onNodeDoubleClickCb = cb; },
    onNodeRightClick(cb) { onNodeRightClickCb = cb; },
    onEdgeClick(_cb) { /* edge hit-testing not yet implemented */ },
    onBackgroundClick(cb) { onBackgroundClickCb = cb; },
    onNodeHover(cb) { onNodeHoverCb = cb; },
    onNodeDrag(cb) { onNodeDragCb = cb; },
    onNodeDragEnd(cb) { onNodeDragEndCb = cb; },

    dispose() {
      app?.destroy(true, { children: true });
      app = null;
      viewport = null;
      nodeLabels.clear();
      nodeData.clear();
      linksGraphics = null;
      nodesGraphics = null;
      labelsContainer = null;
    },
  };
}
