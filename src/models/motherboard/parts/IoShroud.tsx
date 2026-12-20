import { useEffect, useMemo } from 'react';
import type { Vec2 } from '../layout';
import { labelMaterial, type MaterialName } from '../../shared/materials';
import { Box, Cyl, RBox } from '../../shared/primitives';

const SHROUD_H = 36;

type PortKind = 'usb-blue' | 'usb-red' | 'rj45' | 'usbc' | 'audio';
const STACK: { kind: PortKind; width: number }[] = [
  { kind: 'usb-red', width: 15 },
  { kind: 'usb-blue', width: 15 },
  { kind: 'rj45', width: 17 },
  { kind: 'usbc', width: 12 },
  { kind: 'usb-blue', width: 15 },
  { kind: 'usb-blue', width: 15 },
  { kind: 'audio', width: 22 },
];

/** Rear I/O: shroud over the port stacks, ports visible on the rear edge, printed product name on top. */
export function IoShroud({ center, size, wifi, label }: { center: Vec2; size: Vec2; wifi: boolean; label: string }) {
  const [w, h] = size;
  const labelMat = useMemo(() => labelMaterial(label), [label]);
  useEffect(
    () => () => {
      labelMat?.map?.dispose();
      labelMat?.dispose();
    },
    [labelMat],
  );

  const rear = -w / 2;
  let y = h / 2 - (wifi ? 22 : 6);
  const ports = STACK.filter((p) => {
    if (y - p.width < -h / 2 + 4) return false;
    y -= p.width + 2;
    return true;
  });
  y = h / 2 - (wifi ? 22 : 6);

  return (
    <group position={[center[0], center[1], 0]}>
      <RBox size={[w - 2, h, SHROUD_H]} position={[1, 0, SHROUD_H / 2]} material="anodized" radius={2.5} />
      <RBox size={[w - 8, h - 24, 0.8]} position={[1, 0, SHROUD_H + 0.3]} material="aluminium" radius={0.5} />
      {labelMat && (
        <mesh material={labelMat} position={[1, 0, SHROUD_H + 0.75]} rotation={[0, 0, Math.PI / 2]}>
          <planeGeometry args={[(h - 30) * 0.9, ((h - 30) * 0.9) / 8]} />
        </mesh>
      )}
      {ports.map((p, i) => {
        const cy = y - p.width / 2;
        y -= p.width + 2;
        return <Port key={i} kind={p.kind} x={rear} y={cy} width={p.width} />;
      })}
      {wifi &&
        [h / 2 - 7, h / 2 - 16].map((ay) => (
          <group key={ay}>
            <Cyl radius={3.2} height={2} position={[rear - 1, ay, 9]} rotation={[0, Math.PI / 2, 0]} material="darkSteel" />
            <Cyl radius={2.6} height={7} position={[rear - 5, ay, 9]} rotation={[0, Math.PI / 2, 0]} material="gold" />
          </group>
        ))}
    </group>
  );
}

/** One port stack: a steel shell protruding past the board edge with openings on its face. */
function Port({ kind, x, y, width }: { kind: PortKind; x: number; y: number; width: number }) {
  const depth = 8;
  const height = kind === 'audio' ? 30 : kind === 'rj45' ? 28 : kind === 'usbc' ? 12 : 15;
  const shell: MaterialName = kind === 'audio' ? 'blackPlastic' : 'steel';
  const face = x - 2;
  const openings: { z: number; size: [number, number]; tongue?: MaterialName }[] = [];
  if (kind === 'usb-blue' || kind === 'usb-red') {
    const tongue: MaterialName = kind === 'usb-blue' ? 'usbBlue' : 'usbRed';
    openings.push({ z: 4, size: [12, 5], tongue }, { z: 11, size: [12, 5], tongue });
  } else if (kind === 'rj45') {
    openings.push({ z: 22, size: [14, 12] }, { z: 7, size: [12, 5], tongue: 'usbBlue' });
  } else if (kind === 'usbc') {
    openings.push({ z: 4, size: [9, 3] }, { z: 9, size: [9, 3] });
  }
  return (
    <group>
      <RBox size={[depth, width, height]} position={[x + depth / 2 - 2, y, height / 2]} material={shell} radius={0.6} />
      {openings.map((o, i) => (
        <group key={i}>
          <Box size={[0.4, o.size[0], o.size[1]]} position={[face - 0.1, y, o.z]} material="cavity" />
          {o.tongue && <Box size={[0.6, o.size[0] - 2, o.size[1] * 0.35]} position={[face - 0.05, y, o.z - o.size[1] * 0.18]} material={o.tongue} />}
        </group>
      ))}
      {kind === 'audio' &&
        [6, 15, 24].map((z) => <Cyl key={z} radius={2.6} height={0.6} position={[face - 0.2, y, z]} rotation={[0, Math.PI / 2, 0]} material="cavity" />)}
    </group>
  );
}
