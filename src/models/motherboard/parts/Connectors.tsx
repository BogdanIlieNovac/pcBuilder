import { useMemo } from 'react';
import type { HeaderLayout, Vec2 } from '../layout';
import { Box, Cyl, InstancedBoxes, RBox, type BoxInstance } from '../../shared/primitives';

const PSU_PITCH = 4.2;
const PIN_PITCH = 2.54;

/**
 * Mini-Fit power connector (24-pin ATX, 8-pin EPS/PCIe): a housing with a grid
 * of square sockets on top. `pitch` 3.0 gives a Micro-Fit (12VHPWR / 12V-2x6).
 */
export function PowerConnector({ center, cols, rows, pitch = PSU_PITCH }: { center: Vec2; cols: number; rows: number; pitch?: number }) {
  const w = cols * pitch + 1.6;
  const h = rows * pitch + 1.6;
  const height = 13;
  const holes = useMemo(() => {
    const items: BoxInstance[] = [];
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++)
        items.push({
          position: [center[0] + (c - (cols - 1) / 2) * pitch, center[1] + (r - (rows - 1) / 2) * pitch, height + 0.05],
          size: [pitch * 0.72, pitch * 0.72, 0.2],
        });
    return items;
  }, [center, cols, rows, pitch]);
  return (
    <>
      <RBox size={[w, h, height]} position={[center[0], center[1], height / 2]} material="blackPlastic" radius={0.5} />
      {/* Latch ridge on the outer side. */}
      <RBox size={[cols > rows ? 6 : 2, cols > rows ? 2 : 6, 5]} position={[center[0] + (cols > rows ? 0 : w / 2 + 0.8), center[1] + (cols > rows ? h / 2 + 0.8 : 0), height - 4]} material="blackPlastic" radius={0.4} />
      <InstancedBoxes items={holes} material="cavity" raycast={false} />
    </>
  );
}

/** Right-angle SATA port: opening faces the board edge (+X). */
export function SataPort({ center }: { center: Vec2 }) {
  return (
    <group position={[center[0], center[1], 0]}>
      <RBox size={[11, 9, 6.5]} position={[0, 0, 3.25]} material="blackPlastic" radius={0.4} />
      <Box size={[0.4, 7, 1.6]} position={[5.55, 0, 3.6]} material="cavity" />
      <Box size={[0.4, 1.6, 3]} position={[5.55, -2.7, 2.4]} material="cavity" />
    </group>
  );
}

/** CR2032 coin cell in its holder. */
export function Battery({ center }: { center: Vec2 }) {
  return (
    <group position={[center[0], center[1], 0]}>
      <Cyl radius={11} height={1.6} position={[0, 0, 0.8]} material="blackPlastic" />
      <Cyl radius={10} height={3.2} position={[0, 0, 3.2]} material="steel" />
      <Box size={[4, 8, 0.5]} position={[0, -6, 5]} material="darkSteel" />
    </group>
  );
}

/** 2.54 mm pin header: black base with gold pins. */
export function PinHeader({ header }: { header: HeaderLayout }) {
  const { center, cols, rows } = header;
  const pins = useMemo(() => {
    const items: BoxInstance[] = [];
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++)
        items.push({
          position: [center[0] + (c - (cols - 1) / 2) * PIN_PITCH, center[1] + (r - (rows - 1) / 2) * PIN_PITCH, 5.2],
          size: [0.64, 0.64, 6],
        });
    return items;
  }, [center, cols, rows]);
  return (
    <>
      <RBox size={[cols * PIN_PITCH + 0.4, rows * PIN_PITCH + 0.4, 2.5]} position={[center[0], center[1], 1.25]} material="blackPlastic" radius={0.3} />
      <InstancedBoxes items={pins} material="gold" raycast={false} />
    </>
  );
}
