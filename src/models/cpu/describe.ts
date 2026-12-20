import type { Cpu } from '../../data/catalog';
import type { PartInfo } from '../../scene/hover';

export function describeCpu(cpu: Cpu): PartInfo {
  return {
    id: 'cpu',
    node: 'socket',
    title: `${cpu.brand} ${cpu.name}`,
    lines: [
      `${cpu.cores} cores / ${cpu.threads} threads`,
      `${cpu.baseClockGHz} GHz base, up to ${cpu.boostClockGHz} GHz boost`,
      `${cpu.tdpW} W TDP · ${cpu.socket} socket`,
      `Memory: ${cpu.memoryTypes.join(' or ')}`,
      cpu.integratedGraphics ? `Integrated graphics: ${cpu.integratedGraphics}` : 'No integrated graphics: needs a graphics card',
      cpu.includesCooler ? 'Cooler included in the box' : 'No cooler included',
    ],
  };
}
