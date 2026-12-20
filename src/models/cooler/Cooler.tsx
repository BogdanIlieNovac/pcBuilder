import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Cooler as CoolerPart } from '../../data/catalog';
import { labelMaterial, materials } from '../shared/materials';
import { Box, Cyl, RBox } from '../shared/primitives';
import { SquareFan } from '../shared/Fan';

// Millimetres, in the motherboard's frame: origin at the centre of the CPU's
// heatspreader top, +Z away from the board, +X toward the DIMM slots (case
// front), +Y toward the board's top edge.

const HALF_PI = Math.PI / 2;

/** CPU-side part of the cooler: air heatsink, or the AIO pump block. */
export function CpuCooler({ cooler }: { cooler: CoolerPart }) {
  if (cooler.type === 'AIO') return <Pump cooler={cooler} />;
  const h = cooler.heightMm ?? 150;
  return h < 100 ? <LowProfile height={h} /> : <Tower height={h} />;
}

/**
 * Single-tower heatsink. The fin stack is offset toward the rear (-X) so the
 * front fan clears the first DIMM slot, as offset designs do on real coolers.
 */
function Tower({ height: H }: { height: number }) {
  const stackX = -10;
  const finCount = Math.floor((H - 40) / 2.4);
  return (
    <group>
      <RBox size={[40, 40, 6]} position={[0, 0, 3]} material="copper" radius={1} />
      <Box size={[86, 10, 3]} position={[0, 0, 7.5]} material="steel" />
      {[-27, -9, 9, 27].map((y) => (
        <Cyl key={y} radius={3} height={H - 12} position={[stackX, y, H / 2]} material="copper" />
      ))}
      {Array.from({ length: finCount }, (_, k) => (
        <Box key={k} size={[50, 125, 0.4]} position={[stackX, 0, 36 + k * 2.4]} material="aluminium" />
      ))}
      <RBox size={[52, 127, 4]} position={[stackX, 0, H - 2]} material="anodized" radius={1.2} />
      <group position={[stackX + 25 + 12.5, 0, H - 62]} rotation={[0, -HALF_PI, 0]}>
        <SquareFan size={120} />
      </group>
    </group>
  );
}

/** Top-down cooler: short fin block with the fan on top blowing at the board. */
function LowProfile({ height: H }: { height: number }) {
  const F = H < 50 ? 92 : 95;
  const fanT = H < 50 ? 14 : 25;
  const finsH = H - 4 - fanT - 1;
  const ox = -6;
  const count = Math.floor(F / 2.5);
  return (
    <group position={[ox, 0, 0]}>
      <RBox size={[40, 40, 4]} position={[0, 0, 2]} material="copper" radius={1} />
      {Array.from({ length: count }, (_, k) => (
        <Box key={k} size={[F, 0.4, finsH]} position={[0, -F / 2 + 1.25 + k * 2.5, 4 + finsH / 2]} material="aluminium" />
      ))}
      <group position={[0, 0, H - fanT / 2]}>
        <SquareFan size={F} thickness={fanT} />
      </group>
    </group>
  );
}

const PUMP_R = 33;
const PUMP_H = 38;
/** Where the AIO tubes leave the pump, relative to the cooler origin; they exit toward +Y. */
export const PUMP_PORTS: [number, number, number][] = [
  [-9, PUMP_R + 8, 26],
  [9, PUMP_R + 8, 26],
];

function Pump({ cooler }: { cooler: CoolerPart }) {
  const label = useMemo(() => labelMaterial(cooler.brand), [cooler.brand]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );
  return (
    <group>
      <RBox size={[56, 56, 4]} position={[0, 0, 2]} material="copper" radius={1} />
      <Cyl radius={PUMP_R} height={PUMP_H} position={[0, 0, 4 + PUMP_H / 2]} material="anodized" />
      <Cyl radius={PUMP_R - 3} height={1.5} position={[0, 0, 4 + PUMP_H + 0.75]} material="aluminium" />
      {label && (
        <mesh material={label} position={[0, 0, 4 + PUMP_H + 1.55]}>
          <planeGeometry args={[46, 46 / 8]} />
        </mesh>
      )}
      {PUMP_PORTS.map(([x, , z]) => (
        <Cyl key={x} radius={5} height={10} position={[x, PUMP_R + 3, z]} rotation={[HALF_PI, 0, 0]} material="darkSteel" />
      ))}
    </group>
  );
}

export interface RadiatorSpec {
  length: number;
  width: number;
  fanSize: number;
  fans: number;
}

/** 280 and 420 mm radiators use 140 mm fans; the rest 120 mm. End tanks add ~36 mm (a 360 is ~396 mm long). */
export function radiatorSpec(radiatorMm: number): RadiatorSpec {
  const fanSize = radiatorMm % 140 === 0 ? 140 : 120;
  return { length: radiatorMm + 36, width: fanSize + 4, fanSize, fans: Math.round(radiatorMm / fanSize) };
}

const CORE_T = 27;
const FAN_T = 25;
/** Total radiator + fan thickness (along -Y in its own frame). */
export const RADIATOR_DEPTH = CORE_T + FAN_T;

/** Tube ports on the -X end tank, in the radiator's own frame. */
export function radiatorPorts(spec: RadiatorSpec): [number, number, number][] {
  return [
    [-spec.length / 2 - 8, -CORE_T / 2, -12],
    [-spec.length / 2 - 8, -CORE_T / 2, 12],
  ];
}

/**
 * Radiator in its own frame: length along X, width along Z, core in y ∈ [-27, 0]
 * (the side that mounts against a panel), fans below it facing -Y.
 */
export function Radiator({ spec }: { spec: RadiatorSpec }) {
  const { length: L, width: W, fanSize, fans } = spec;
  const core = L - 36;
  return (
    <group>
      {[-1, 1].map((s) => (
        <RBox key={s} size={[18, CORE_T, W]} position={[s * (L / 2 - 9), -CORE_T / 2, 0]} material="caseSteel" radius={1.5} />
      ))}
      <Box size={[core, CORE_T - 2, W - 6]} position={[0, -CORE_T / 2, 0]} material="anodized" />
      {[-1, 1].map((s) => (
        <Box key={s} size={[core, CORE_T, 3]} position={[0, -CORE_T / 2, s * (W / 2 - 1.5)]} material="caseSteel" />
      ))}
      {radiatorPorts(spec).map(([x, y, z]) => (
        <Cyl key={z} radius={5} height={10} position={[x + 3, y, z]} rotation={[0, HALF_PI, 0]} material="darkSteel" />
      ))}
      {Array.from({ length: fans }, (_, i) => (
        <group key={i} position={[-core / 2 + fanSize * (i + 0.5), -CORE_T - FAN_T / 2, 0]} rotation={[HALF_PI, 0, 0]}>
          <SquareFan size={fanSize} thickness={FAN_T} />
        </group>
      ))}
    </group>
  );
}

/** Flexible coolant tube between two points, leaving/arriving along the given directions. */
export function Tube({ from, fromDir, to, toDir }: { from: THREE.Vector3; fromDir: THREE.Vector3; to: THREE.Vector3; toDir: THREE.Vector3 }) {
  const geometry = useMemo(() => {
    const reach = Math.max(40, from.distanceTo(to) * 0.3);
    const curve = new THREE.CubicBezierCurve3(
      from,
      from.clone().addScaledVector(fromDir, reach),
      to.clone().addScaledVector(toDir, -reach),
      to,
    );
    return new THREE.TubeGeometry(curve, 64, 5, 12, false);
  }, [from, fromDir, to, toDir]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={materials.rubber} />;
}
