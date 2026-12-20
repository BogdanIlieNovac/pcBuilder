import {
  caseMismatch,
  coolerMismatch,
  cpuMismatch,
  getCase,
  getCooler,
  getCpu,
  getGpu,
  getMotherboard,
  getPsu,
  getRam,
  getStorage,
  gpuMismatch,
  motherboards,
  psuMismatch,
  ramMismatch,
  storageMismatch,
} from './catalog';

/** A build is one part id per category; null = None. The motherboard is always present. */
export interface BuildIds {
  board: string;
  cpu: string | null;
  cooler: string | null;
  ram: string | null;
  gpu: string | null;
  storage: string | null;
  psu: string | null;
  case: string | null;
}

export type PartKey = Exclude<keyof BuildIds, 'board'>;

export function resolveBuild(ids: BuildIds) {
  const board = getMotherboard(ids.board) ?? motherboards[0];
  return {
    board,
    cpu: ids.cpu ? getCpu(ids.cpu) : undefined,
    cooler: ids.cooler ? getCooler(ids.cooler) : undefined,
    ram: ids.ram ? getRam(ids.ram) : undefined,
    gpu: ids.gpu ? getGpu(ids.gpu) : undefined,
    storage: ids.storage ? getStorage(ids.storage) : undefined,
    psu: ids.psu ? getPsu(ids.psu) : undefined,
    case: ids.case ? getCase(ids.case) : undefined,
  };
}

export type ResolvedBuild = ReturnType<typeof resolveBuild>;

/**
 * Drops every part that no longer fits, in dependency order (board → CPU → case →
 * parts the case constrains → cooler), and says why. Run after every change.
 */
export function validateBuild(ids: BuildIds): { ids: BuildIds; removed: string[] } {
  const next = { ...ids };
  const removed: string[] = [];
  const b = resolveBuild(next);
  const drop = (key: PartKey, name: string, why: string | null) => {
    if (!why) return;
    removed.push(`${name} ${why}`);
    next[key] = null;
  };
  if (b.cpu) drop('cpu', b.cpu.name, cpuMismatch(b.board, b.cpu));
  if (b.ram) drop('ram', b.ram.name, ramMismatch(b.board, b.ram));
  if (b.case) drop('case', b.case.name, caseMismatch(b.board, b.case));
  if (b.storage) drop('storage', b.storage.name, storageMismatch(b.board, b.storage));
  const pcCase = next.case ? b.case : undefined;
  const cpu = next.cpu ? b.cpu : undefined;
  if (b.gpu) drop('gpu', b.gpu.name, gpuMismatch(pcCase, b.gpu));
  if (b.psu) drop('psu', b.psu.name, psuMismatch(pcCase, b.psu));
  if (b.cooler) drop('cooler', b.cooler.name, coolerMismatch(b.board, cpu, pcCase, b.cooler));
  return { ids: next, removed };
}
