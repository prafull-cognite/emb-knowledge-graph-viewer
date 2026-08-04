import { describe, expect, it } from 'vitest';

import {
  isGraph3DLink,
  isGraph3DNode,
  parseGraph3DLink,
  parseGraph3DNode,
} from './graphAdapter';

describe('graphAdapter', () => {
  it('should accept valid nodes and links', () => {
    expect(isGraph3DNode({ id: 'space:node-1', name: 'Pump' })).toBe(true);
    expect(isGraph3DLink({ source: 'a', target: 'b' })).toBe(true);
    expect(parseGraph3DNode({ id: 'x' })).toEqual({ id: 'x' });
    expect(parseGraph3DLink({ source: 'a', target: 'b' })).toEqual({ source: 'a', target: 'b' });
    expect(parseGraph3DLink({ source: { id: 'a' }, target: { id: 'b' } })).toEqual({
      source: 'a',
      target: 'b',
    });
  });

  it('should reject malformed values', () => {
    expect(isGraph3DNode(null)).toBe(false);
    expect(isGraph3DNode({ name: 'no-id' })).toBe(false);
    expect(isGraph3DLink({ source: 'a' })).toBe(false);
    expect(parseGraph3DNode(undefined)).toBeNull();
    expect(parseGraph3DLink('bad')).toBeNull();
  });
});
