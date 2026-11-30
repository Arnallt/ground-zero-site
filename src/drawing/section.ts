/** Pure geometry for "The Section": a building elevation, one floor per episode. No DOM. */
export interface FloorIn { number: number; status: 'upcoming' | 'released'; question: string }
export interface Layout { w: number; h: number; bx0: number; bx1: number; groundY: number; topPad: number }
export interface Slab { i: number; released: boolean; question: string; y: number; yBase: number; cy: number; x0: number; x1: number }

export const DESKTOP: Layout = { w: 1200, h: 760, bx0: 560, bx1: 840, groundY: 690, topPad: 150 };
export const MOBILE: Layout = { w: 360, h: 820, bx0: 130, bx1: 232, groundY: 760, topPad: 110 };

export function buildSection(floors: FloorIn[], progress: number, l: Layout) {
  const n = Math.max(floors.length, 1);
  const fh = (l.groundY - l.topPad) / n;
  const slabs: Slab[] = floors.map((f, i) => {
    const yBase = l.groundY - i * fh;
    return { i, released: f.status === 'released', question: f.question, y: yBase - fh, yBase, cy: yBase - fh / 2, x0: l.bx0, x1: l.bx1 };
  });
  const topY = l.groundY - n * fh;
  const objectiveY = topY - 36;
  const p = Math.min(1, Math.max(0, progress));
  return {
    ...l,
    floorH: fh,
    slabs,
    topY,
    objectiveY,
    progressY: l.groundY - p * (l.groundY - objectiveY), // 0 = ground, 1.00 = objective line
    columns: [l.bx0, l.bx1].map((x) => ({ x, y0: l.groundY, y1: topY })),
    datum: { x: l.bx0 - 64, y: l.groundY },
  };
}

/** Greedy word wrap for SVG text. */
export function wrap(text: string, max: number, maxLines = 3): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}
