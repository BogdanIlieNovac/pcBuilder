import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import * as C from '../../data/catalog';
import type { CategorySlug } from '../../content/parts/categories';
import { Studio } from '../../scene/Studio';
import { Bake } from '../../scene/Bake';
import { BUILD_OBJECT_NAME } from '../../models/build/PcBuild';
import { Motherboard, MM } from '../../models/motherboard/Motherboard';
import { motherboardLayout } from '../../models/motherboard/layout';
import { Cpu } from '../../models/cpu/Cpu';
import { RamModule } from '../../models/ram/RamModule';
import { Gpu } from '../../models/gpu/Gpu';
import { NvmeDrive, Ssd25, Hdd35 } from '../../models/storage/Storage';
import { Psu } from '../../models/psu/Psu';
import { CpuCooler, Radiator, radiatorSpec } from '../../models/cooler/Cooler';
import { PcCase, caseFrame } from '../../models/case/Case';
import { useBackground } from '../../scene/Stage3d';
import { useQuality } from '../../scene/quality';

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/** The part's model in millimetres, oriented to sit on the table. */
function PartModel({ slug, id }: { slug: CategorySlug; id: string }) {
  switch (slug) {
    case 'cpus': {
      const p = C.getCpu(id)!;
      return <group rotation={FLAT} scale={MM}><Cpu cpu={p} /></group>;
    }
    case 'motherboards':
      return <Motherboard part={C.getMotherboard(id)!} rotation={FLAT} />;
    case 'ram': {
      const kit = C.getRam(id)!;
      // The kit's sticks side by side, as they'd sit in neighbouring slots.
      return (
        <group rotation={FLAT} scale={MM}>
          {Array.from({ length: kit.modules }, (_, i) => (
            <group key={i} position={[i * 12, 0, 0]}><RamModule kit={kit} /></group>
          ))}
        </group>
      );
    }
    case 'gpus':
      return <group rotation={FLAT} scale={MM}><Gpu gpu={C.getGpu(id)!} /></group>;
    case 'storage': {
      const d = C.getStorage(id)!;
      return (
        <group rotation={FLAT} scale={MM}>
          {d.type === 'NVMe' ? <NvmeDrive drive={d} /> : d.formFactor === '3.5in' ? <Hdd35 drive={d} /> : <Ssd25 drive={d} />}
        </group>
      );
    }
    case 'psus':
      return <group scale={MM}><Psu psu={C.getPsu(id)!} /></group>;
    case 'coolers': {
      const c = C.getCooler(id)!;
      if (c.type === 'Air') return <group rotation={FLAT} scale={MM}><CpuCooler cooler={c} /></group>;
      // AIO: the pump, with its radiator standing beside it, fans to the front.
      const spec = radiatorSpec(c.radiatorMm ?? 240);
      return (
        <group scale={MM}>
          <group rotation={FLAT}><CpuCooler cooler={c} /></group>
          <group position={[60 + spec.length / 2, spec.width / 2, 0]} rotation={FLAT}><Radiator spec={spec} /></group>
        </group>
      );
    }
    case 'cases': {
      const pc = C.getCase(id)!;
      // Laid out around the largest board it supports, standing upright, open side to the front.
      const order = ['E-ATX', 'ATX', 'Micro-ATX', 'Mini-ITX'];
      const form = order.find((f) => pc.supportedBoards.includes(f as C.FormFactor)) ?? 'ATX';
      const board = C.motherboards.find((m) => m.formFactor === form) ?? C.motherboards[0];
      const layout = motherboardLayout(board);
      return <group scale={MM}><PcCase pcCase={pc} frame={caseFrame(pc, layout)} layout={layout} /></group>;
    }
  }
}

/** Centres the model, puts its lowest point on the floor, and reports its size (bounding radius, metres). */
function OnFloor({ children, onMeasure }: { children: React.ReactNode; onMeasure?: (radius: number) => void }) {
  const inner = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const g = inner.current;
    if (!g) return;
    g.position.set(0, 0, 0);
    g.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(g);
    const c = box.getCenter(new THREE.Vector3());
    g.position.set(-c.x, -box.min.y, -c.z);
    onMeasure?.(box.getBoundingSphere(new THREE.Sphere()).radius);
    invalidate();
  });
  return <group ref={inner}>{children}</group>;
}

/**
 * A single part on the studio table: no board or case around it. Side-by-side
 * viewers pass the largest `fitRadius` among them so parts show at the same scale.
 */
export function PartViewer({
  slug,
  id,
  className,
  fitRadius,
  onMeasure,
}: {
  slug: CategorySlug;
  id: string;
  className?: string;
  fitRadius?: number;
  onMeasure?: (radius: number) => void;
}) {
  const background = useBackground();
  const quality = useQuality();
  const model = useMemo(() => <PartModel slug={slug} id={id} />, [slug, id]);
  return (
    <div className={className} style={{ position: 'relative' }}>
      <Canvas
        style={{ position: 'absolute', inset: 0 }}
        frameloop="demand"
        shadows={quality.shadows ? 'soft' : false}
        dpr={quality.dpr}
        gl={{ antialias: false }}
        camera={{ position: [0.16, 0.22, 0.34], fov: 30, near: 0.005, far: 10 }}
      >
        <Studio buildKey={`${slug}:${id}`} background={background} fitRadius={fitRadius}>
          <group name={BUILD_OBJECT_NAME}>
            <OnFloor onMeasure={onMeasure}>
              <Bake key={id}>{model}</Bake>
            </OnFloor>
          </group>
        </Studio>
      </Canvas>
    </div>
  );
}
