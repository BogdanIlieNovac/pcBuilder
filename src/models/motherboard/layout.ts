import type { FormFactor, Motherboard } from '../../data/catalog';

// Everything here is in millimetres. Rules are written in "board coords": x runs
// right from the rear (I/O) edge, y runs down from the top edge, matching how a
// board sits in a tower case. `toScene` converts to the model's frame: centred
// on the board, +Y up, components standing on the PCB top surface at z = 0.

export type Vec2 = [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SocketKind = 'lga' | 'pga';
export type PcieKind = 'x16-armored' | 'x16' | 'x1';

export interface PcieSlotLayout {
  center: Vec2;
  length: number;
  kind: PcieKind;
}

export interface M2Layout {
  center: Vec2;
  back: boolean;
}

export type HeaderKind = 'front-panel' | 'usb2' | 'audio' | 'sys-fan' | 'cpu-fan';

export interface HeaderLayout {
  kind: HeaderKind;
  center: Vec2;
  cols: number;
  rows: number;
  vertical: boolean;
}

export interface MotherboardLayout {
  width: number;
  height: number;
  holes: Vec2[];
  io: { center: Vec2; size: Vec2 };
  socket: { center: Vec2; kind: SocketKind; size: Vec2 };
  vrm: { center: Vec2; size: Vec2 }[];
  chokes: Vec2[];
  caps: Vec2[];
  eps: Vec2[];
  dimms: { center: Vec2; length: number }[];
  atx24: Vec2;
  pcie: PcieSlotLayout[];
  m2: M2Layout[];
  chipset: { center: Vec2; size: number } | null;
  sata: Vec2[];
  battery: Vec2 | null;
  headers: HeaderLayout[];
  /** Board-coord rects already occupied; used to scatter SMD parts into the gaps. */
  occupied: Rect[];
}

export const BOARD_SIZE: Record<FormFactor, Vec2> = {
  ATX: [244, 305],
  'E-ATX': [277, 305],
  'Micro-ATX': [244, 244],
  'Mini-ITX': [170, 170],
};

export const PCB_THICKNESS = 1.6;
export const PCIE_PITCH = 20.32;
export const DIMM_LENGTH = 141;

const IO_W = 26;
const PCIE_COUNT: Record<FormFactor, number> = { ATX: 3, 'E-ATX': 3, 'Micro-ATX': 2, 'Mini-ITX': 1 };
const M2_SIZE: Vec2 = [80, 22];

export function motherboardLayout(mb: Motherboard): MotherboardLayout {
  const [w, h] = BOARD_SIZE[mb.formFactor] ?? BOARD_SIZE.ATX;
  const itx = mb.formFactor === 'Mini-ITX';
  const occupied: Rect[] = [];
  const toScene = (x: number, y: number): Vec2 => [x - w / 2, h / 2 - y];
  const take = (x: number, y: number, rw: number, rh: number) => occupied.push({ x, y, w: rw, h: rh });
  // Centre-based helper: reserve the rect and return its scene centre.
  const place = (cx: number, cy: number, rw: number, rh: number): Vec2 => {
    take(cx - rw / 2, cy - rh / 2, rw, rh);
    return toScene(cx, cy);
  };

  // Rear I/O shroud along the left edge.
  const ioH = Math.min(158, h - 12);
  const io = { center: place(IO_W / 2, 6 + ioH / 2, IO_W, ioH), size: [IO_W, ioH] as Vec2 };

  // CPU socket.
  const pga = mb.socket === 'AM4';
  const lgaIntel = mb.socket.startsWith('LGA');
  const socketSize: Vec2 = pga ? [56, 62] : lgaIntel ? [62, 76] : [66, 76];
  const sx = itx ? 92 : 108;
  const sy = itx ? 70 : 84;
  const socket = { center: place(sx, sy, socketSize[0] + 4, socketSize[1] + 4), kind: (pga ? 'pga' : 'lga') as SocketKind, size: socketSize };

  // EPS 8-pin connectors in the top-left corner, VRM heatsinks wrapping the socket.
  const eps: Vec2[] = [place(IO_W + 22, 9, 20, 10)];
  if (mb.tierRank >= 3 && !itx) eps.push(place(IO_W + 46, 9, 20, 10));
  const vrmTopX0 = eps.length > 1 ? IO_W + 60 : IO_W + 36;
  const vrmTopX1 = sx + socketSize[0] / 2 + 6;
  // Mini-ITX squeezes a slimmer heatsink between the EPS connector and the socket.
  const vrmTopY = itx ? 17 : 24;
  const vrmTopH = itx ? 16 : 20;
  const vrm = [
    { center: place((vrmTopX0 + vrmTopX1) / 2, vrmTopY, vrmTopX1 - vrmTopX0, vrmTopH), size: [vrmTopX1 - vrmTopX0, vrmTopH] as Vec2 },
    { center: place(IO_W + 12, 26 + (sy + 34 - 26) / 2, 20, sy + 34 - 26), size: [20, sy + 34 - 26] as Vec2 },
  ];
  const chokes: Vec2[] = [];
  // No room for exposed chokes on Mini-ITX; they sit under the heatsinks there.
  if (!itx) {
    for (let x = vrmTopX0 + 6; x < vrmTopX1 - 4; x += 11) chokes.push(place(x, 39, 9, 9));
    for (let y = 45; y < sy + 30; y += 11) chokes.push(place(IO_W + 29, y, 9, 9));
  }
  const caps: Vec2[] = [];
  if (!itx) for (let y = 50; y < sy + 20; y += 22) caps.push(place(IO_W + 40, y, 8, 8));

  // DIMM slots to the right of the socket, with a wider gap between channels.
  const dimms: { center: Vec2; length: number }[] = [];
  const dimmX0 = sx + socketSize[0] / 2 + (itx ? 10 : 14);
  const dimmLen = Math.min(DIMM_LENGTH, h - 30);
  const dimmY = 12 + dimmLen / 2;
  for (let i = 0; i < mb.memorySlots; i++) {
    const x = dimmX0 + i * 9.5 + (i >= mb.memorySlots / 2 ? 4 : 0);
    dimms.push({ center: place(x, dimmY, 7, dimmLen), length: dimmLen });
  }

  // 24-pin ATX power on the right edge, beside the DIMMs.
  const atx24Y = itx ? 48 : 98;
  const atx24 = place(w - 9, atx24Y, 12, 54);

  // PCIe slots below the socket at the standard expansion-slot pitch.
  const pcie: PcieSlotLayout[] = [];
  const count = PCIE_COUNT[mb.formFactor] ?? 1;
  // Mini-ITX: x16 slot near the bottom edge so a card's backplate clears the DIMM slots.
  const slotY0 = itx ? h - 14 : sy + 74;
  const slotStep = count > 2 ? PCIE_PITCH * 2 : mb.formFactor === 'Micro-ATX' ? PCIE_PITCH * 2.5 : PCIE_PITCH;
  for (let i = 0; i < count; i++) {
    const kind: PcieKind = i === 0 ? (mb.tierRank >= 2 ? 'x16-armored' : 'x16') : i === count - 1 ? 'x16' : 'x1';
    const length = kind === 'x1' ? 25 : 89;
    const y = slotY0 + i * slotStep;
    pcie.push({ center: place(IO_W + 14 + length / 2, y, length, 8), length, kind });
  }

  // M.2 slots: above the first PCIe slot, then between/below slots, then on the back.
  const m2Spots: number[] = [];
  if (!itx) m2Spots.push(slotY0 - 22);
  for (let i = 0; i < count - 1; i++) m2Spots.push(slotY0 + i * slotStep + slotStep / 2);
  if (!itx && slotY0 + (count - 1) * slotStep + 26 + M2_SIZE[1] / 2 < h - 6) m2Spots.push(slotY0 + (count - 1) * slotStep + 26);
  if (itx) m2Spots.push(slotY0 - 22);
  const m2: M2Layout[] = [];
  const m2X = IO_W + 12 + M2_SIZE[0] / 2;
  for (let i = 0; i < mb.m2Slots; i++) {
    const y = m2Spots[i];
    if (y !== undefined) m2.push({ center: place(m2X, y, M2_SIZE[0], M2_SIZE[1]), back: false });
    else m2.push({ center: toScene(w / 2, h / 2 + (i - m2Spots.length) * 28), back: true });
  }

  // Chipset heatsink in the lower right (Mini-ITX boards fold it into the I/O area).
  const chipset = itx ? null : { center: place(w - 58, h - (mb.formFactor === 'Micro-ATX' ? 62 : 68), 46, 46), size: 46 };

  // SATA ports stacked along the right edge.
  const sata: Vec2[] = [];
  const sataY0 = Math.max(atx24Y + 42, itx ? 0 : h - 140);
  for (let i = 0; i < mb.sataPorts; i++) {
    const col = Math.floor(i / 4);
    sata.push(place(w - 8 - col * 16, sataY0 + (i % 4) * 15, 12, 10));
  }

  // CMOS battery and pin headers along the bottom edge.
  // Mini-ITX boards usually hide the battery on the back or on a cable.
  const battery = itx ? null : place(IO_W + 14 + 89 + 20, slotY0 + slotStep / 2, 21, 21);
  const headers: HeaderLayout[] = [];
  const headerY = h - 7;
  // Placed right to left from the bottom-right corner, where the front-panel header usually sits.
  const headerSpecs: { kind: HeaderKind; cols: number; rows: number }[] = itx
    ? [{ kind: 'front-panel', cols: 5, rows: 2 }]
    : [
        { kind: 'front-panel', cols: 5, rows: 2 },
        { kind: 'usb2', cols: 5, rows: 2 },
        { kind: 'sys-fan', cols: 4, rows: 1 },
        { kind: 'audio', cols: 5, rows: 2 },
      ];
  let hx = itx ? w - 12 : w - 18;
  for (const spec of headerSpecs) {
    const hw = spec.cols * 2.54 + 2;
    hx -= hw / 2;
    headers.push({ kind: spec.kind, center: place(hx, headerY, hw, spec.rows * 2.54 + 2), cols: spec.cols, rows: spec.rows, vertical: false });
    hx -= hw / 2 + 8;
  }
  // CPU fan header just above the socket.
  headers.push({ kind: 'cpu-fan', center: place(sx + 24, 6, 4 * 2.54 + 2, 4.5), cols: 4, rows: 1, vertical: false });

  return {
    width: w,
    height: h,
    holes: mountingHoles(w, h, itx).map(([x, y]) => toScene(x, y)),
    io,
    socket,
    vrm,
    chokes,
    caps,
    eps,
    dimms,
    atx24,
    pcie,
    m2,
    chipset,
    sata,
    battery,
    headers,
    occupied,
  };
}

// Approximate ATX-family mounting hole positions in board coords.
function mountingHoles(w: number, h: number, itx: boolean): Vec2[] {
  if (itx) return [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]];
  const ys = h > 260 ? [10, 155, h - 10] : [10, h - 10];
  const xs = [33, 157, w - 7];
  const holes: Vec2[] = [];
  for (const x of xs) for (const y of ys) holes.push([x, y]);
  return holes;
}

// Small deterministic PRNG so scattered details look the same on every load.
export function seededRandom(seed: string): () => number {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
