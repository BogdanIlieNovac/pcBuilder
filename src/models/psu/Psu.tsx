import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Psu as PsuPart } from '../../data/catalog';
import { labelMaterial, materials } from '../shared/materials';
import { Box, Cyl, RBox } from '../shared/primitives';

// Millimetres, centred. Length along X with the rear (mains socket, switch,
// vent) facing -X, height along Y with the fan grille facing -Y, width along Z
// with the printed label facing +Z.

export function psuSize(psu: PsuPart): [number, number, number] {
  return psu.formFactor === 'ATX' ? [psu.lengthMm, 86, 150] : [psu.lengthMm, 63.5, 125];
}

const HALF_PI = Math.PI / 2;

const SOCKET_COLS = 5;
function socketCount(psu: PsuPart) {
  return psu.modular === 'Full' ? 10 : psu.modular === 'Semi' ? 4 : 0;
}
function socketPosition(i: number, [L, H, W]: [number, number, number]): [number, number, number] {
  return [L / 2 + 0.2, (Math.floor(i / SOCKET_COLS) - 0.5) * H * 0.3, -W * 0.36 + (i % SOCKET_COLS) * W * 0.18];
}

/**
 * Where a cable leaves the PSU, in its frame; cables leave along +X. Fixed
 * cables (all of them on non-modular units; 24-pin and CPU on semi-modular)
 * come out of the grommet; the rest plug into front socket `i`.
 */
export function psuCablePort(psu: PsuPart, i: number, mainCable: boolean): { position: [number, number, number]; socket: boolean } {
  const size = psuSize(psu);
  const n = socketCount(psu);
  const fixed = n === 0 || (psu.modular === 'Semi' && mainCable);
  if (fixed) return { position: [size[0] / 2 + 12, 0, 0], socket: false };
  return { position: socketPosition(i % n, size), socket: true };
}
const ringGeometries = new Map<number, THREE.TorusGeometry>();
function ring(radius: number) {
  let g = ringGeometries.get(radius);
  if (!g) {
    g = new THREE.TorusGeometry(radius, 0.7, 6, 48);
    ringGeometries.set(radius, g);
  }
  return g;
}

export function Psu({ psu }: { psu: PsuPart }) {
  const [L, H, W] = psuSize(psu);
  const label = useMemo(() => labelMaterial(`${psu.brand} ${psu.name} · ${psu.wattage} W · 80+ ${psu.efficiency}`), [psu]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );
  const fanR = Math.min(L, W) * 0.42;
  const rear = -L / 2;

  return (
    <group>
      <RBox size={[L, H, W]} position={[0, 0, 0]} material="caseSteel" radius={2} />

      {/* Fan grille on the underside. */}
      <group position={[0, -H / 2 - 0.3, 0]} rotation={[HALF_PI, 0, 0]}>
        <Cyl radius={fanR} height={0.4} position={[0, 0, 0]} material="cavity" />
        {[0.3, 0.55, 0.8, 1].map((f) => (
          <mesh key={f} geometry={ring(Math.round(fanR * f))} material={materials.darkSteel} position={[0, 0, -0.3]} />
        ))}
        <Cyl radius={fanR * 0.18} height={0.8} position={[0, 0, -0.3]} material="darkSteel" />
      </group>

      {/* Rear: honeycomb vent, mains socket and switch. */}
      <Box size={[0.4, H * 0.62, W * 0.5]} position={[rear - 0.2, 0, W * 0.2]} material="cavity" />
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} size={[0.6, H * 0.62, 0.8]} position={[rear - 0.3, 0, W * 0.2 - W * 0.25 + (i + 0.5) * (W * 0.5) / 6]} material="darkSteel" />
      ))}
      <Box size={[1, 20, 27]} position={[rear - 0.5, H * 0.12, -W * 0.28]} material="blackPlastic" />
      <Box size={[1.2, 12, 20]} position={[rear - 0.6, H * 0.12, -W * 0.28]} material="cavity" />
      <RBox size={[2.5, 13, 8]} position={[rear - 1.2, -H * 0.28, -W * 0.28]} material="blackPlastic" radius={0.6} />

      {/* Front: modular cable sockets. */}
      {Array.from({ length: socketCount(psu) }, (_, i) => (
        <Box key={i} size={[0.5, H * 0.18, W * 0.13]} position={socketPosition(i, [L, H, W])} material="cavity" />
      ))}
      {psu.modular !== 'Full' && <Cyl radius={8} height={12} position={[L / 2 + 6, 0, 0]} rotation={[0, HALF_PI, 0]} material="rubber" />}

      {label && (
        <mesh material={label} position={[0, 0, W / 2 + 0.05]}>
          <planeGeometry args={[L * 0.86, (L * 0.86) / 8]} />
        </mesh>
      )}
    </group>
  );
}
