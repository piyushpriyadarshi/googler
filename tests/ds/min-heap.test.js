import { describe, it, expect } from 'vitest';
import { MinHeap } from '#ds/min-heap.js';

describe('MinHeap', () => {
  it('extracts in order', () => {
    const h = new MinHeap();
    [5, 3, 7, 1, 4].forEach(x => h.insert(x));
    const out = [];
    while (!h.isEmpty()) out.push(h.extractMin());
    expect(out).toEqual([1, 3, 4, 5, 7]);
  });
});
