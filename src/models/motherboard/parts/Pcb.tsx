import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PCB_THICKNESS, type MotherboardLayout } from '../layout';
import { materials } from '../../shared/materials';
import { pcbMaterial } from '../materials';

const HOLE_R = 2;
const RING_R = 4.2;
const ringGeometry = new THREE.RingGeometry(HOLE_R, RING_R, 40);

/** Board outline with mounting holes, extruded 1.6 mm down from z = 0. */
export function Pcb({ layout, seed }: { layout: MotherboardLayout; seed: string }) {
  const { width: w, height: h, holes } = layout;

  const geometry = useMemo(() => {
    const r = 3;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2);
    shape.lineTo(w / 2 - r, -h / 2);
    shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    shape.lineTo(w / 2, h / 2 - r);
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    shape.lineTo(-w / 2 + r, h / 2);
    shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    shape.lineTo(-w / 2, -h / 2 + r);
    shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    for (const [x, y] of holes) {
      const hole = new THREE.Path();
      hole.absarc(x, y, HOLE_R, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: PCB_THICKNESS, bevelEnabled: false, curveSegments: 16 });
    geo.translate(0, 0, -PCB_THICKNESS);
    return geo;
  }, [w, h, holes]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const top = useMemo(() => pcbMaterial(layout, seed), [layout, seed]);

  return (
    <group>
      <mesh geometry={geometry} material={[top, materials.pcbEdge]} />
      {holes.map(([x, y], i) => (
        <mesh key={i} geometry={ringGeometry} material={materials.gold} position={[x, y, 0.03]} />
      ))}
    </group>
  );
}
