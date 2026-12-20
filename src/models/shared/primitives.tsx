import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { materials, unitBox, unitCylinder, type MaterialName } from './materials';

export type V3 = [number, number, number];

interface BoxProps {
  size: V3;
  /** Centre of the box. Use `z = bottom + height / 2` to stand it on the PCB. */
  position: V3;
  material: MaterialName;
  rotation?: V3;
}

/** Sharp box on the shared unit geometry; for fins, pins and other small detail. */
export function Box({ size, position, material, rotation }: BoxProps) {
  return <mesh geometry={unitBox} material={materials[material]} position={position} rotation={rotation} scale={size} />;
}

/** Beveled box; rounded edges catch highlights and stop parts looking like CG cubes. */
export function RBox({ size, position, material, rotation, radius = 0.6 }: BoxProps & { radius?: number }) {
  const r = Math.min(radius, Math.min(...size) / 2 - 0.01);
  return (
    <RoundedBox args={size} radius={r} smoothness={3} position={position} rotation={rotation} material={materials[material]} />
  );
}

/** Cylinder standing along +Z (rotate [PI/2, 0, 0] to lay it along Y, [0, PI/2, 0] along X). */
export function Cyl({ radius, height, position, material, rotation }: { radius: number; height: number; position: V3; material: MaterialName; rotation?: V3 }) {
  return <mesh geometry={unitCylinder} material={materials[material]} position={position} rotation={rotation} scale={[radius * 2, radius * 2, height]} />;
}

export interface BoxInstance {
  position: V3;
  size: V3;
}

const noRaycast = () => {};

/**
 * Many small boxes in one draw call (pins, SMD parts). `raycast={false}` skips
 * them in pointer tests; hovering then falls through to the larger part beneath.
 */
export function InstancedBoxes({ items, material, raycast = true }: { items: BoxInstance[]; material: MaterialName; raycast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    items.forEach((it, i) => {
      m.compose(new THREE.Vector3(...it.position), q, new THREE.Vector3(...it.size));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (items.length === 0) return null;
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      args={[unitBox, materials[material], items.length]}
      raycast={raycast ? undefined : noRaycast}
    />
  );
}
