import type { Ram } from '../../data/catalog';
import type { PartInfo } from '../../scene/hover';

export function describeRamStick(kit: Ram, index: number, slot: number): PartInfo {
  return {
    id: `ram-${index}`,
    node: `dimm-${slot}`,
    title: `${kit.brand} ${kit.name}`,
    lines: [
      `Stick ${index + 1} of ${kit.modules} · ${kit.capacityPerModuleGB} GB · in slot ${slot + 1}`,
      `Kit: ${kit.totalCapacityGB} GB ${kit.type}-${kit.speedMTs}, CL${kit.casLatency}`,
      `${kit.heightMm} mm tall${kit.rgb ? ' · RGB lighting' : ''}`,
    ],
  };
}
