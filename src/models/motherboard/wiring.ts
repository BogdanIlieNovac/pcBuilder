import type { Motherboard } from '../../data/catalog';
import type { MotherboardLayout, Vec2 } from './layout';

// How a board's parts are electrically connected, for the click-to-explore view.
// The catalog has no lane data, so this is the *typical* topology of each
// platform (socket + chipset). Individual boards differ in which slots hang
// off the CPU vs the chipset; the UI says so.

export type LinkKind = 'power' | 'memory' | 'pcie' | 'chipset' | 'usb' | 'sata' | 'audio';

export interface Link {
  from: string;
  to: string;
  kind: LinkKind;
  /** Short label, shown on the board at the far end. */
  label: string;
  /** One-line explanation for the side panel. */
  detail: string;
  /** Trace width in pixels; roughly follows lane count. */
  width: number;
}

export interface Wiring {
  links: Link[];
  /** Board-space anchor (mm, scene coords) for every node a link can touch. */
  points: Record<string, Vec2>;
  /** Extra facts for parts whose partner chip isn't modelled. */
  notes: Record<string, string[]>;
}

export const LINK_COLORS: Record<LinkKind, string> = {
  power: '#ff7a45',
  memory: '#3ddc97',
  pcie: '#4da3ff',
  chipset: '#c77dff',
  usb: '#2ee6d6',
  sata: '#ffd166',
  audio: '#ff5fa2',
};

export const LINK_KIND_NAMES: Record<LinkKind, string> = {
  power: 'Power',
  memory: 'Memory',
  pcie: 'PCIe',
  chipset: 'CPU–chipset link',
  usb: 'USB / network',
  sata: 'SATA',
  audio: 'Audio',
};

interface PlatformSpec {
  /** PCIe generation of the CPU's x16 graphics lanes. */
  gpuGen: number;
  /** PCIe generation of each CPU-attached M.2 slot, in slot order. */
  cpuM2: number[];
  chipsetLink: string;
  /** PCIe generation of chipset-attached slots and M.2. */
  chipsetGen: number;
  /** AMD CPUs have USB controllers built in; Intel desktop CPUs route USB through the chipset. */
  cpuUsb: boolean;
}

// Typical platform capabilities per chipset. Keep in one place so it's easy to correct.
const PLATFORMS: Record<string, PlatformSpec> = {
  A520: { gpuGen: 3, cpuM2: [3], chipsetLink: 'PCIe 3.0 x4', chipsetGen: 3, cpuUsb: true },
  B450: { gpuGen: 3, cpuM2: [3], chipsetLink: 'PCIe 3.0 x4', chipsetGen: 2, cpuUsb: true },
  B550: { gpuGen: 4, cpuM2: [4], chipsetLink: 'PCIe 3.0 x4', chipsetGen: 3, cpuUsb: true },
  X570: { gpuGen: 4, cpuM2: [4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  A620: { gpuGen: 4, cpuM2: [4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 3, cpuUsb: true },
  B650: { gpuGen: 4, cpuM2: [4, 4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  B650E: { gpuGen: 5, cpuM2: [5, 4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  B850: { gpuGen: 4, cpuM2: [5, 4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  X670E: { gpuGen: 5, cpuM2: [5, 5], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  X870: { gpuGen: 5, cpuM2: [5, 4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  X870E: { gpuGen: 5, cpuM2: [5, 5], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: true },
  H610: { gpuGen: 4, cpuM2: [4], chipsetLink: 'DMI 4.0 x4', chipsetGen: 3, cpuUsb: false },
  B760: { gpuGen: 4, cpuM2: [4], chipsetLink: 'DMI 4.0 x4', chipsetGen: 4, cpuUsb: false },
  Z790: { gpuGen: 5, cpuM2: [4], chipsetLink: 'DMI 4.0 x8', chipsetGen: 4, cpuUsb: false },
  B860: { gpuGen: 5, cpuM2: [4], chipsetLink: 'DMI 4.0 x4', chipsetGen: 4, cpuUsb: false },
  Z890: { gpuGen: 5, cpuM2: [5, 4], chipsetLink: 'DMI 4.0 x8', chipsetGen: 4, cpuUsb: false },
};

const FALLBACK: PlatformSpec = { gpuGen: 4, cpuM2: [4], chipsetLink: 'PCIe 4.0 x4', chipsetGen: 4, cpuUsb: false };

export function boardWiring(mb: Motherboard, layout: MotherboardLayout): Wiring {
  const spec = PLATFORMS[mb.chipset] ?? FALLBACK;
  const links: Link[] = [];
  const points: Record<string, Vec2> = {};
  const notes: Record<string, string[]> = {};
  const add = (from: string, to: string, kind: LinkKind, label: string, detail: string, width: number) =>
    links.push({ from, to, kind, label, detail, width });

  points.socket = layout.socket.center;
  points.io = layout.io.center;
  points.vrm = layout.vrm[0].center;
  points.eps = layout.eps[0];
  points.atx24 = layout.atx24;
  if (layout.chokes.length) points.chokes = layout.chokes[Math.floor(layout.chokes.length / 2)];
  if (layout.caps.length) points.caps = layout.caps[0];
  if (layout.chipset) points.chipset = layout.chipset.center;
  if (layout.sata.length) points.sata = layout.sata[0];
  if (layout.battery) points.battery = layout.battery;
  layout.dimms.forEach((d, i) => (points[`dimm-${i}`] = d.center));
  layout.pcie.forEach((p, i) => (points[`pcie-${i}`] = [p.center[0] - p.length / 2 + 8, p.center[1]]));
  layout.m2.forEach((m, i) => (points[`m2-${i}`] = m.center));
  layout.headers.forEach((h, i) => (points[`header-${i}`] = h.center));

  // Mini-ITX boards tuck the chipset under the I/O cover; route its links there.
  const chipset = layout.chipset ? 'chipset' : 'io';

  // CPU power: EPS 12 V → power stages → chokes → output capacitors → CPU.
  const chain = ['eps', 'vrm', ...(points.chokes ? ['chokes'] : []), ...(points.caps ? ['caps'] : []), 'socket'];
  const chainLabels: Record<string, [string, string]> = {
    vrm: ['12 V in', "12 V from the power supply's CPU cable feeds the power stages"],
    chokes: ['Switched power', 'The power stages switch the 12 V rapidly; the chokes smooth the pulses'],
    caps: ['Smoothed', 'Capacitors filter the remaining ripple'],
    socket: ['Vcore ≈ 1–1.4 V', 'Regulated core voltage delivered to the CPU'],
  };
  for (let i = 0; i < chain.length - 1; i++) {
    const [label, detail] = chainLabels[chain[i + 1]];
    add(chain[i], chain[i + 1], 'power', label, detail, 4);
  }

  // Memory: two channels, slots split A/B.
  const half = Math.max(1, layout.dimms.length / 2);
  layout.dimms.forEach((_, i) => {
    const channel = i < half ? 'A' : 'B';
    add('socket', `dimm-${i}`, 'memory', `${mb.memoryType} ch. ${channel}`, `Memory channel ${channel}: the CPU's memory controller talks to this slot directly`, 5);
  });

  // CPU PCIe lanes.
  const gpu = layout.pcie[0];
  if (gpu) add('socket', 'pcie-0', 'pcie', `PCIe ${spec.gpuGen}.0 x16`, 'Graphics card lanes straight from the CPU', 6);
  layout.m2.forEach((_, i) => {
    const gen = spec.cpuM2[i];
    if (gen) add('socket', `m2-${i}`, 'pcie', `PCIe ${gen}.0 x4`, 'NVMe SSD lanes straight from the CPU', 3.5);
  });
  add(
    'socket',
    chipset,
    'chipset',
    spec.chipsetLink,
    chipset === 'io'
      ? 'Link to the chipset, which sits under the I/O cover on Mini-ITX boards; everything on it shares this link'
      : 'Everything on the chipset shares this one link back to the CPU',
    4.5,
  );
  if (spec.cpuUsb && chipset !== 'io') add('socket', 'io', 'usb', 'USB', 'Some rear USB ports come straight from the CPU', 2.5);

  // Chipset-attached devices.
  layout.m2.forEach((_, i) => {
    if (!spec.cpuM2[i]) add(chipset, `m2-${i}`, 'pcie', `PCIe ${spec.chipsetGen}.0 x4`, 'NVMe SSD lanes from the chipset', 3.5);
  });
  layout.pcie.forEach((p, i) => {
    if (i === 0) return;
    const lanes = p.kind === 'x1' ? 'x1' : 'x4';
    add(chipset, `pcie-${i}`, 'pcie', `PCIe ${spec.chipsetGen}.0 ${lanes}`, `Expansion slot wired ${lanes} from the chipset`, lanes === 'x1' ? 2 : 3.5);
  });
  if (points.sata) add(chipset, 'sata', 'sata', `SATA 6 Gb/s ×${layout.sata.length}`, 'SATA drives connect through the chipset', 3);
  if (chipset !== 'io')
    add(chipset, 'io', 'usb', mb.wifi ? 'USB · LAN · Wi-Fi' : 'USB · LAN', 'Rear USB, Ethernet and Wi-Fi hang off the chipset', 3);

  // Board power from the 24-pin.
  if (gpu) add('atx24', 'pcie-0', 'power', 'Up to 75 W', 'The x16 slot can supply up to 75 W to the graphics card', 4);
  add('atx24', chipset, 'power', '3.3 / 5 / 12 V', 'Main board power: chipset, slots, USB and fans', 4);
  if (points.battery) add('battery', chipset, 'power', '3 V standby', "Keeps the chipset's real-time clock and BIOS settings alive", 2);

  // Headers.
  layout.headers.forEach((h, i) => {
    const id = `header-${i}`;
    if (h.kind === 'usb2') add(chipset, id, 'usb', 'USB 2.0', 'Front-panel USB 2.0 ports from the chipset', 2);
    if (h.kind === 'audio') add('io', id, 'audio', 'Analog audio', 'From the audio codec beside the rear audio jacks', 2);
    if (h.kind === 'front-panel') notes[id] = ['Wired to the Super I/O / embedded controller chip (not modelled)'];
    if (h.kind === 'sys-fan' || h.kind === 'cpu-fan')
      notes[id] = ['Fan speed is set by the Super I/O chip (not modelled)', '12 V power comes from the 24-pin'];
  });

  return { links, points, notes };
}

/** Links that touch `node`, oriented so `from` is the clicked node's side when it is the source. */
export function linksFor(wiring: Wiring, node: string): Link[] {
  return wiring.links.filter((l) => l.from === node || l.to === node);
}

/**
 * Board-surface route between two nodes: horizontal, a 45° bend, then
 * vertical, like real traces. `offset` (mm) separates parallel routes.
 */
export function routeTrace(a: Vec2, b: Vec2, offset: number): Vec2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const sx = Math.sign(dx) || 1;
  const sy = Math.sign(dy) || 1;
  const c = Math.min(8, Math.abs(dx) / 2, Math.abs(dy) / 2);
  const y = a[1] + offset;
  const x = b[0] + offset;
  return [a, [a[0], y], [x - sx * c, y], [x, y + sy * c], [x, b[1]], b];
}
