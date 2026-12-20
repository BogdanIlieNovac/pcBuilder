import type { Gpu } from '../../data/catalog';
import type { PartInfo } from '../../scene/hover';

export function describeGpu(gpu: Gpu): PartInfo {
  return {
    id: 'gpu',
    node: 'pcie-0',
    title: `${gpu.brand === gpu.chipVendor ? '' : `${gpu.brand} `}${gpu.name}`,
    lines: [
      `${gpu.vramGB} GB ${gpu.vramType}`,
      `${gpu.tdpW} W · ${gpu.recommendedPsuW} W power supply recommended`,
      `${gpu.lengthMm} mm long · ${gpu.slots}-slot thick`,
      `Power: ${gpu.powerConnectors.join(' + ')}`,
    ],
  };
}
