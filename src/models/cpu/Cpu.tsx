import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Cpu as CpuPart } from '../../data/catalog';
import { labelMaterial, materials } from '../shared/materials';
import { Box, RBox } from '../shared/primitives';

// Millimetres. The package lies flat facing +Z with its underside at z = 0;
// for Intel the long side runs along Y, matching the socket's orientation.

export type CpuPackage = 'am5' | 'am4' | 'intel';

export function cpuPackage(socket: string): CpuPackage {
  if (socket === 'AM4') return 'am4';
  if (socket.startsWith('LGA')) return 'intel';
  return 'am5';
}

const SUBSTRATE = 1.2;

export function Cpu({ cpu }: { cpu: CpuPart }) {
  const pkg = cpuPackage(cpu.socket);
  const [pw, ph] = pkg === 'intel' ? [37.5, 45] : [40, 40];
  const label = useMemo(() => labelMaterial(`${cpu.brand} ${cpu.name}`), [cpu.brand, cpu.name]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );
  const ihsTop = packageHeight(pkg);
  const labelW = pkg === 'intel' ? 24 : 28;

  return (
    <group>
      <RBox size={[pw, ph, SUBSTRATE]} position={[0, 0, SUBSTRATE / 2]} material="greenPcb" radius={0.5} />
      {/* Pin-1 marker in the corner. */}
      <Box size={[3, 3, 0.1]} position={[-pw / 2 + 2.2, -ph / 2 + 2.2, SUBSTRATE + 0.05]} rotation={[0, 0, Math.PI / 4]} material="gold" />
      {pkg === 'am5' && <Am5Ihs />}
      {pkg === 'am4' && (
        <>
          <RBox size={[37, 37, 1.2]} position={[0, 0, SUBSTRATE + 0.6]} material="nickel" radius={0.5} />
          <RBox size={[33, 33, 2.2]} position={[0, 0, SUBSTRATE + 2.3]} material="nickel" radius={1} />
        </>
      )}
      {pkg === 'intel' && (
        <>
          {/* Wings that the load plate presses down on, and the raised centre. */}
          <RBox size={[29, 40, 1]} position={[0, 0, SUBSTRATE + 0.5]} material="nickel" radius={0.6} />
          <RBox size={[27, 31, 2.6]} position={[0, 0, SUBSTRATE + 2.3]} material="nickel" radius={1} />
        </>
      )}
      {label && (
        <mesh material={label} position={[0, pkg === 'intel' ? 4 : 3, ihsTop + 0.02]}>
          <planeGeometry args={[labelW, labelW / 8]} />
        </mesh>
      )}
    </group>
  );
}

// AM5's heatspreader has cut-outs along two sides for the capacitors underneath.
const am5Geometry = (() => {
  const s = 17;
  const notchW = 6;
  const notchD = 4;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s);
  shape.lineTo(s, -s);
  for (const y of [-9, 9]) {
    shape.lineTo(s, y - notchW / 2);
    shape.lineTo(s - notchD, y - notchW / 2);
    shape.lineTo(s - notchD, y + notchW / 2);
    shape.lineTo(s, y + notchW / 2);
  }
  shape.lineTo(s, s);
  shape.lineTo(-s, s);
  for (const y of [9, -9]) {
    shape.lineTo(-s, y + notchW / 2);
    shape.lineTo(-s + notchD, y + notchW / 2);
    shape.lineTo(-s + notchD, y - notchW / 2);
    shape.lineTo(-s, y - notchW / 2);
  }
  shape.lineTo(-s, -s);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 });
  geo.translate(0, 0, SUBSTRATE + 0.4);
  return geo;
})();

const am5Caps = [-1, 1].flatMap((side) =>
  [-9, 9].flatMap((y) =>
    [-1.5, 0, 1.5].map((dy) => ({ x: side * 15.2, y: y + dy })),
  ),
);

function Am5Ihs() {
  return (
    <>
      <mesh geometry={am5Geometry} material={materials.nickel} />
      {am5Caps.map((c, i) => (
        <Box key={i} size={[2, 1, 0.5]} position={[c.x, c.y, SUBSTRATE + 0.25]} material="smdCap" />
      ))}
    </>
  );
}

/** Height of the heatspreader's top above the package underside. */
function packageHeight(pkg: CpuPackage): number {
  return SUBSTRATE + (pkg === 'am4' ? 3.4 : pkg === 'intel' ? 3.6 : 3.8);
}

/** Height of the heatspreader's top above the PCB when seated: where a cooler's base sits. */
export function cpuTopZ(socket: string): number {
  return cpuSeatZ(socket) + packageHeight(cpuPackage(socket));
}

/** Height of the CPU's underside above the PCB when seated in its socket. */
export function cpuSeatZ(socket: string): number {
  return cpuPackage(socket) === 'am4' ? 6.05 : 3.2;
}
