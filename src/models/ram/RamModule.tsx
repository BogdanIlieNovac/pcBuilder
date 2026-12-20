import { useEffect, useMemo } from 'react';
import type { Ram } from '../../data/catalog';
import { labelMaterial, type MaterialName } from '../shared/materials';
import { Box, RBox } from '../shared/primitives';

// Millimetres. The stick stands upright: length along Y, height along +Z,
// thickness along X, with its bottom edge at z = 0.

export const DIMM_MODULE_LENGTH = 133.35;
const PCB_T = 1.27;
const PCB_H = 31.25;

/** Short, unshrouded kits show their DRAM chips; everything else gets a heatspreader. */
export function hasHeatspreader(kit: Ram) {
  return kit.rgb || kit.heightMm > 32;
}

export function RamModule({ kit }: { kit: Ram }) {
  const L = DIMM_MODULE_LENGTH;
  const label = useMemo(() => (hasHeatspreader(kit) ? labelMaterial(kit.brand) : null), [kit]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );

  if (!hasHeatspreader(kit)) return <BareModule kit={kit} />;

  const spreader: MaterialName = kit.tierRank >= 3 ? 'anodized' : 'silverSpreader';
  const top = kit.heightMm;
  const barH = kit.rgb ? 6 : 0;
  const spreaderTop = top - barH;
  const spreaderBottom = 7;
  const spreaderH = spreaderTop - spreaderBottom;

  return (
    <group>
      <Box size={[PCB_T, L, PCB_H]} position={[0, 0, PCB_H / 2]} material="greenPcb" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <RBox size={[1.6, L, spreaderH]} position={[side * (PCB_T / 2 + 0.8), 0, spreaderBottom + spreaderH / 2]} material={spreader} radius={0.6} />
          {/* Two horizontal grooves pressed into the spreader. */}
          {[0.35, 0.55].map((f) => (
            <Box key={f} size={[0.3, L - 12, 1]} position={[side * (PCB_T / 2 + 1.65), 0, spreaderBottom + spreaderH * f]} material="cavity" />
          ))}
        </group>
      ))}
      {kit.rgb ? (
        <RBox size={[4.6, L - 2, barH]} position={[0, 0, spreaderTop + barH / 2]} material="rgbDiffuser" radius={1.2} />
      ) : (
        <RBox size={[5, L, 2]} position={[0, 0, spreaderTop - 1]} material={spreader} radius={0.8} />
      )}
      {label && (
        <mesh material={label} position={[PCB_T / 2 + 1.62, -L / 4, spreaderBottom + spreaderH * 0.78]} rotation={[0, Math.PI / 2, Math.PI / 2]}>
          <planeGeometry args={[40, 5]} />
        </mesh>
      )}
    </group>
  );
}

/** Plain green PCB with DRAM packages on both sides (and a PMIC on DDR5). */
function BareModule({ kit }: { kit: Ram }) {
  const L = DIMM_MODULE_LENGTH;
  const chipsPerSide = kit.capacityPerModuleGB >= 16 ? 8 : 4;
  const pitch = (L - 30) / 8;
  const xs = Array.from({ length: chipsPerSide }, (_, i) => (i - (chipsPerSide - 1) / 2) * pitch * (8 / chipsPerSide) * 0.9);
  return (
    <group>
      <Box size={[PCB_T, L, kit.heightMm]} position={[0, 0, kit.heightMm / 2]} material="greenPcb" />
      {[-1, 1].map((side) =>
        xs.map((y) => <RBox key={`${side}${y}`} size={[1, 9, 11]} position={[side * (PCB_T / 2 + 0.5), y, 18]} material="chip" radius={0.2} />),
      )}
      {kit.type === 'DDR5' && <RBox size={[1, 5, 5]} position={[PCB_T / 2 + 0.5, 0, 26]} material="chip" radius={0.2} />}
    </group>
  );
}

/**
 * Which slot indices a kit occupies, following board-maker guidance: two sticks
 * on a four-slot board go in slots 2 and 4 (A2/B2) for dual channel.
 */
export function ramSlots(slotCount: number, modules: number): number[] {
  if (modules === 2 && slotCount === 4) return [1, 3];
  return Array.from({ length: Math.min(modules, slotCount) }, (_, i) => i);
}

/** Height of the stick's bottom edge above the PCB when seated in a DIMM slot. */
export const RAM_SEAT_Z = 2;
