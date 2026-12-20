import catalog from '../jsonData/pc-hardware.json';

export type Tier = 'good' | 'better' | 'great' | 'best';
export type FormFactor = 'ATX' | 'E-ATX' | 'Micro-ATX' | 'Mini-ITX';

export interface Motherboard {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  socket: string;
  chipset: string;
  formFactor: FormFactor;
  memoryType: string;
  memorySlots: number;
  maxMemoryGB: number;
  m2Slots: number;
  sataPorts: number;
  wifi: boolean;
}

export const motherboards = catalog.motherboards as Motherboard[];

export const DEFAULT_MOTHERBOARD_ID = 'msi-mag-x870-tomahawk-wifi';

export function getMotherboard(id: string): Motherboard | undefined {
  return motherboards.find((mb) => mb.id === id);
}

export interface Cpu {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  socket: string;
  cores: number;
  threads: number;
  baseClockGHz: number;
  boostClockGHz: number;
  tdpW: number;
  memoryTypes: string[];
  integratedGraphics: string | null;
  includesCooler: boolean;
}

export interface Ram {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  type: string;
  modules: number;
  capacityPerModuleGB: number;
  totalCapacityGB: number;
  speedMTs: number;
  casLatency: number;
  heightMm: number;
  rgb: boolean;
}

export const cpus = catalog.cpus as Cpu[];
export const ram = catalog.ram as Ram[];

export const getCpu = (id: string) => cpus.find((c) => c.id === id);
export const getRam = (id: string) => ram.find((r) => r.id === id);


export const DEFAULT_CPU_ID = 'amd-ryzen-7-9800x3d';
export const DEFAULT_RAM_ID = 'g-skill-trident-z5-neo-rgb-ddr5-32gb-2x16-6000-cl30';

/** Why a part doesn't fit, or null if it does. */
export function cpuMismatch(mb: Motherboard, cpu: Cpu): string | null {
  if (cpu.socket !== mb.socket) return `needs an ${cpu.socket} socket, the board has ${mb.socket}`;
  if (!cpu.memoryTypes.includes(mb.memoryType)) return `doesn't support the board's ${mb.memoryType} memory`;
  return null;
}

export function ramMismatch(mb: Motherboard, kit: Ram): string | null {
  if (kit.type !== mb.memoryType) return `is ${kit.type}, the board takes ${mb.memoryType}`;
  if (kit.modules > mb.memorySlots) return `has ${kit.modules} sticks, the board has ${mb.memorySlots} slots`;
  return null;
}

export const cpuFits = (mb: Motherboard, cpu: Cpu) => cpuMismatch(mb, cpu) === null;
export const ramFits = (mb: Motherboard, kit: Ram) => ramMismatch(mb, kit) === null;

export interface Gpu {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  chipVendor: string;
  vramGB: number;
  vramType: string;
  lengthMm: number;
  slots: number;
  tdpW: number;
  recommendedPsuW: number;
  powerConnectors: string[];
}

export const gpus = catalog.gpus as Gpu[];
export const getGpu = (id: string) => gpus.find((g) => g.id === id);
export const DEFAULT_GPU_ID = 'nvidia-geforce-rtx-5070-founders-edition';

export interface Cooler {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  type: 'Air' | 'AIO';
  sockets: string[];
  /** Air coolers: height above the CPU. Null for AIOs. */
  heightMm: number | null;
  /** AIOs: radiator size (240/280/360/420). Null for air coolers. */
  radiatorMm: number | null;
  ratedTdpW: number;
}

export interface Storage {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  type: 'NVMe' | 'SATA SSD' | 'HDD';
  formFactor: 'M.2 2280' | '2.5in' | '3.5in';
  interface: string;
  capacityGB: number;
  seqReadMBs: number;
}

export interface Psu {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  wattage: number;
  efficiency: string;
  modular: 'None' | 'Semi' | 'Full';
  formFactor: 'ATX' | 'SFX' | 'SFX-L';
  atx3: boolean;
  lengthMm: number;
}

export interface Case {
  id: string;
  brand: string;
  name: string;
  tier: Tier;
  tierRank: number;
  releaseYear: number;
  type: 'Mini Tower' | 'Mid Tower' | 'Full Tower' | 'SFF';
  supportedBoards: FormFactor[];
  supportedPsu: Psu['formFactor'][];
  maxGpuLengthMm: number;
  maxCoolerHeightMm: number;
  /** Largest radiator it mounts; 0 = no radiator support. */
  maxRadiatorMm: number;
  dimensionsMm: { width: number; height: number; depth: number };
}

export const coolers = catalog.coolers as Cooler[];
export const storage = catalog.storage as Storage[];
export const psus = catalog.psus as Psu[];
export const cases = catalog.cases as Case[];

export const getCooler = (id: string) => coolers.find((c) => c.id === id);
export const getStorage = (id: string) => storage.find((s) => s.id === id);
export const getPsu = (id: string) => psus.find((p) => p.id === id);
export const getCase = (id: string) => cases.find((c) => c.id === id);

export function caseMismatch(mb: Motherboard, pcCase: Case): string | null {
  if (!pcCase.supportedBoards.includes(mb.formFactor)) return `doesn't fit a ${mb.formFactor} board`;
  return null;
}

export function gpuMismatch(pcCase: Case | undefined, gpu: Gpu): string | null {
  if (pcCase && gpu.lengthMm > pcCase.maxGpuLengthMm) return `is ${gpu.lengthMm} mm long, the case fits ${pcCase.maxGpuLengthMm} mm`;
  return null;
}

export function coolerMismatch(mb: Motherboard, cpu: Cpu | undefined, pcCase: Case | undefined, cooler: Cooler): string | null {
  if (!cpu) return 'needs a CPU to mount on';
  if (!cooler.sockets.includes(mb.socket)) return `doesn't support the ${mb.socket} socket`;
  if (pcCase && cooler.type === 'Air' && cooler.heightMm && cooler.heightMm > pcCase.maxCoolerHeightMm)
    return `is ${cooler.heightMm} mm tall, the case fits ${pcCase.maxCoolerHeightMm} mm`;
  if (pcCase && cooler.type === 'AIO' && cooler.radiatorMm && cooler.radiatorMm > pcCase.maxRadiatorMm)
    return pcCase.maxRadiatorMm ? `needs a ${cooler.radiatorMm} mm radiator mount, the case fits ${pcCase.maxRadiatorMm} mm` : 'needs a radiator mount, the case has none';
  return null;
}

export function psuMismatch(pcCase: Case | undefined, psu: Psu): string | null {
  if (pcCase && !pcCase.supportedPsu.includes(psu.formFactor)) return `is ${psu.formFactor}, the case takes ${pcCase.supportedPsu.join(' / ')}`;
  return null;
}

export function storageMismatch(mb: Motherboard, drive: Storage): string | null {
  if (drive.type === 'NVMe' && mb.m2Slots < 1) return 'needs an M.2 slot';
  if (drive.type !== 'NVMe' && mb.sataPorts < 1) return 'needs a SATA port';
  return null;
}
