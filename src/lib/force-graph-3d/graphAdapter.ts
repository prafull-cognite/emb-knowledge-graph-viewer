import type { Graph3DLink, Graph3DNode } from './rendererFactory';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isGraph3DNode(value: unknown): value is Graph3DNode {
  if (!isRecord(value)) {
    return false;
  }
  return typeof value.id === 'string';
}

export function parseGraph3DNode(value: unknown): Graph3DNode | null {
  if (!isGraph3DNode(value)) {
    return null;
  }
  return value;
}

function linkEndpoint(value: unknown): string | null {
  if (typeof value === 'string') {
    return value;
  }
  if (isGraph3DNode(value)) {
    return value.id;
  }
  if (isRecord(value) && typeof value.id === 'string') {
    return value.id;
  }
  return null;
}

export function isGraph3DLink(value: unknown): value is Graph3DLink {
  if (!isRecord(value)) {
    return false;
  }
  return linkEndpoint(value.source) !== null && linkEndpoint(value.target) !== null;
}

export function parseGraph3DLink(value: unknown): Graph3DLink | null {
  if (!isRecord(value)) {
    return null;
  }
  const source = linkEndpoint(value.source);
  const target = linkEndpoint(value.target);
  if (!source || !target) {
    return null;
  }
  return { source, target };
}
