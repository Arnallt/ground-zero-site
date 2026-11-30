export interface Cell { x: number; y: number; z: number }

// Fill order within one 3x3 layer: centre first, then edges, then corners (reads as a stack, not a grid).
const ORDER: [number, number][] = [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 2], [2, 0], [0, 2]];

/** Deterministic cell for the i-th block; a guest's recorded `position` wins. Pure. */
export function blockCell(i: number, pos?: Cell): Cell {
  if (pos) return pos;
  const [x, y] = ORDER[i % 9];
  return { x, y, z: Math.floor(i / 9) };
}
