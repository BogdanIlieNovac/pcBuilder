import { useMemo } from 'react';
import { seededRandom, type MotherboardLayout } from '../layout';
import { InstancedBoxes, type BoxInstance } from '../../shared/primitives';

// SMD footprints in mm: [length, width, height].
const PASSIVES: [number, number, number][] = [
  [1, 0.5, 0.35], // 0402
  [1.6, 0.8, 0.45], // 0603
  [2, 1.25, 0.5], // 0805
];

/**
 * Seeded scatter of tiny resistors, capacitors and ICs into the free board
 * area. Parts come in tidy rows the way pick-and-place lays them out, which
 * reads far more like a real board than uniform noise.
 */
export function SmdScatter({ layout, seed }: { layout: MotherboardLayout; seed: string }) {
  const { caps, resistors, chips } = useMemo(() => scatter(layout, seed), [layout, seed]);
  return (
    <>
      <InstancedBoxes items={caps} material="smdCap" raycast={false} />
      <InstancedBoxes items={resistors} material="smdRes" raycast={false} />
      <InstancedBoxes items={chips} material="chip" raycast={false} />
    </>
  );
}

function scatter(layout: MotherboardLayout, seed: string) {
  const { width: w, height: h, occupied, holes } = layout;
  const rand = seededRandom(`${seed}:smd`);
  const margin = 1.2;
  // Board coords (x right, y down from the top-left corner), like `occupied`.
  const free = (x: number, y: number, sx: number, sy: number) => {
    if (x - sx / 2 < 3 || y - sy / 2 < 3 || x + sx / 2 > w - 3 || y + sy / 2 > h - 3) return false;
    for (const r of occupied)
      if (x + sx / 2 > r.x - margin && x - sx / 2 < r.x + r.w + margin && y + sy / 2 > r.y - margin && y - sy / 2 < r.y + r.h + margin)
        return false;
    for (const [hx, hy] of holes) {
      const dx = x - (hx + w / 2);
      const dy = y - (h / 2 - hy);
      if (dx * dx + dy * dy < 36) return false;
    }
    return true;
  };
  const toScene = (x: number, y: number, z: number, size: [number, number, number]): BoxInstance => ({
    position: [x - w / 2, h / 2 - y, z],
    size,
  });

  const chips: BoxInstance[] = [];
  const placedChips: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < 60 && chips.length < 18; i++) {
    const s = 4 + Math.floor(rand() * 6);
    const x = rand() * w;
    const y = rand() * h;
    if (!free(x, y, s + 3, s + 3)) continue;
    chips.push(toScene(x, y, 0.5, [s, s, 1]));
    placedChips.push({ x, y, s: s + 3 });
  }
  const clearOfChips = (x: number, y: number) => placedChips.every((c) => Math.abs(x - c.x) > c.s / 2 || Math.abs(y - c.y) > c.s / 2);

  const caps: BoxInstance[] = [];
  const resistors: BoxInstance[] = [];
  for (let cluster = 0; cluster < 420; cluster++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const [len, wid, ht] = PASSIVES[Math.floor(rand() * PASSIVES.length)];
    const horizontal = rand() < 0.5;
    const count = 3 + Math.floor(rand() * 9);
    const rows = 1 + Math.floor(rand() * 2);
    const target = rand() < 0.55 ? caps : resistors;
    const stepAlong = wid + 0.7;
    const stepAcross = len + 1;
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < count; i++) {
        const along = i * stepAlong;
        const across = r * stepAcross;
        const x = cx + (horizontal ? along : across);
        const y = cy + (horizontal ? across : along);
        const sx = horizontal ? wid : len;
        const sy = horizontal ? len : wid;
        if (!free(x, y, sx, sy) || !clearOfChips(x, y)) continue;
        target.push(toScene(x, y, ht / 2, [sx, sy, ht]));
      }
  }
  return { caps, resistors, chips };
}
