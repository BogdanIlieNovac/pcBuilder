import { useEffect, useMemo } from 'react';
import type { Storage } from '../../data/catalog';
import { labelMaterial } from '../shared/materials';
import { Box, Cyl, RBox } from '../shared/primitives';

// Millimetres. Each drive lies in its own frame with its broad, labelled face
// toward +Z and its underside at z = 0 (2.5"/3.5"), or seated in an M.2 slot
// centred on the slot (NVMe).

function useLabel(text: string) {
  const label = useMemo(() => labelMaterial(text), [text]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );
  return label;
}

/** M.2 2280 SSD: gold fingers toward -X (into the slot connector), screw notch at +X. */
export function NvmeDrive({ drive }: { drive: Storage }) {
  const label = useLabel(`${drive.brand} ${drive.name}`);
  return (
    <group>
      <Box size={[80, 22, 0.8]} position={[0, 0, 2.6]} material="blackPlastic" />
      <Box size={[6, 20, 0.85]} position={[-37, 0, 2.6]} material="gold" />
      <RBox size={[14, 14, 1.2]} position={[-24, 0, 3.6]} material="chip" radius={0.3} />
      {[0, 22].map((x) => (
        <RBox key={x} size={[18, 14, 1.2]} position={[x - 2, 0, 3.6]} material="chip" radius={0.3} />
      ))}
      {/* Label sticker over the NAND packages. */}
      <Box size={[62, 19, 0.15]} position={[4, 0, 4.3]} material="darkSteel" />
      {label && (
        <mesh material={label} position={[4, 0, 4.4]}>
          <planeGeometry args={[56, 7]} />
        </mesh>
      )}
      <Cyl radius={2.2} height={1.2} position={[38, 0, 3.4]} material="steel" />
    </group>
  );
}

/** 2.5" SATA SSD: 100 × 69.85 × 7 mm, connectors on the -X end. */
export function Ssd25({ drive }: { drive: Storage }) {
  const label = useLabel(`${drive.brand} ${drive.name}`);
  return (
    <group>
      <RBox size={[100, 69.85, 7]} position={[0, 0, 3.5]} material="anodized" radius={1.2} />
      <Box size={[70, 40, 0.15]} position={[4, 0, 7.05]} material="darkSteel" />
      {label && (
        <mesh material={label} position={[4, 0, 7.15]}>
          <planeGeometry args={[64, 8]} />
        </mesh>
      )}
      <SataConnectors x={-50} z={3.5} />
    </group>
  );
}

/** 3.5" hard drive: 147 × 101.6 × 26.1 mm with a machined top cover. */
export function Hdd35({ drive }: { drive: Storage }) {
  const label = useLabel(`${drive.brand} ${drive.name}`);
  return (
    <group>
      <RBox size={[147, 101.6, 26.1]} position={[0, 0, 13.05]} material="aluminium" radius={1.5} />
      <RBox size={[120, 80, 0.6]} position={[6, 0, 26.3]} material="steel" radius={4} />
      <Box size={[90, 50, 0.15]} position={[6, 0, 26.65]} material="darkSteel" />
      {label && (
        <mesh material={label} position={[6, 0, 26.75]}>
          <planeGeometry args={[80, 10]} />
        </mesh>
      )}
      {/* Underside circuit board, visible along the edge. */}
      <Box size={[110, 80, 1.2]} position={[10, 0, 0.6]} material="greenPcb" />
      <SataConnectors x={-73.5} z={8} />
    </group>
  );
}

/** SATA power (15-pin, wide) and data (7-pin) sockets on a drive's end face; see `drivePorts`. */
function SataConnectors({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x - 0.2, 0, z]}>
      <Box size={[0.6, 22, 2.5]} position={[0, -8, 0]} material="cavity" />
      <Box size={[0.6, 10, 2.5]} position={[0, 14, 0]} material="cavity" />
    </group>
  );
}

/** SATA sockets in the drive's frame, both opening toward -X: 15-pin power (wide) and 7-pin data. */
export function drivePorts(form: '2.5in' | '3.5in'): { data: [number, number, number]; power: [number, number, number] } {
  const x = form === '2.5in' ? -50 : -73.5;
  const z = form === '2.5in' ? 3.5 : 8;
  return { power: [x, -8, z], data: [x, 14, z] };
}

export const DRIVE_SIZE = {
  '2.5in': [100, 69.85, 7] as const,
  '3.5in': [147, 101.6, 26.1] as const,
};
