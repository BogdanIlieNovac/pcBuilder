import type { Case, Cooler, Psu, Storage } from '../../data/catalog';
import type { PartInfo } from '../../scene/hover';

const capacity = (gb: number) => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

/** `fanHeader` is the wiring node of the board's CPU fan header, which powers the cooler. */
export function describeCooler(cooler: Cooler, fanHeader: string | undefined): PartInfo {
  return {
    id: 'cooler',
    node: fanHeader,
    title: `${cooler.brand} ${cooler.name}`,
    lines: [
      cooler.type === 'AIO' ? `${cooler.radiatorMm} mm all-in-one liquid cooler` : `Air cooler · ${cooler.heightMm} mm tall`,
      `Rated for CPUs up to ${cooler.ratedTdpW} W`,
      `Fits ${cooler.sockets.join(', ')}`,
      cooler.type === 'AIO' ? 'Pump and fans run from the CPU fan header' : 'Fan runs from the CPU fan header',
    ],
  };
}

export function describeStorage(drive: Storage): PartInfo {
  return {
    id: 'storage',
    node: drive.type === 'NVMe' ? 'm2-0' : 'sata',
    title: `${drive.brand} ${drive.name}`,
    lines: [
      `${capacity(drive.capacityGB)} ${drive.type} · ${drive.formFactor}`,
      `${drive.interface} · up to ${drive.seqReadMBs.toLocaleString()} MB/s read`,
      drive.type === 'NVMe' ? 'In the first M.2 slot (heatsink hidden to show the drive)' : 'Needs a SATA data cable and SATA power from the PSU',
    ],
  };
}

export function describePsu(psu: Psu, gpuRecommendedW: number | undefined): PartInfo {
  const short = gpuRecommendedW !== undefined && psu.wattage < gpuRecommendedW;
  return {
    id: 'psu',
    node: 'atx24',
    title: `${psu.brand} ${psu.name}`,
    lines: [
      `${psu.wattage} W · 80+ ${psu.efficiency}`,
      `${psu.formFactor} · ${psu.modular === 'None' ? 'non-modular' : `${psu.modular.toLowerCase()} modular`}${psu.atx3 ? ' · ATX 3.x' : ''} · ${psu.lengthMm} mm long`,
      ...(short ? [`⚠ Below the graphics card's recommended ${gpuRecommendedW} W`] : []),
    ],
  };
}

export function describeCase(pcCase: Case): PartInfo {
  const d = pcCase.dimensionsMm;
  return {
    id: 'case',
    node: null,
    title: `${pcCase.brand} ${pcCase.name}`,
    lines: [
      `${pcCase.type} · ${d.width} × ${d.height} × ${d.depth} mm`,
      `Boards: ${pcCase.supportedBoards.join(', ')} · PSU: ${pcCase.supportedPsu.join(', ')}`,
      `GPU up to ${pcCase.maxGpuLengthMm} mm · air cooler up to ${pcCase.maxCoolerHeightMm} mm`,
      pcCase.maxRadiatorMm ? `Radiators up to ${pcCase.maxRadiatorMm} mm` : 'No radiator mounts',
      'Shown lying on its side with the side panel off',
    ],
  };
}
