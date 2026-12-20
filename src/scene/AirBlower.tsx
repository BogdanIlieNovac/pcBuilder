import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { materials } from '../models/shared/materials';
import { partObjectName } from './hover';
import { useAnimationFrame } from './frameBudget';

// Compressed air blowing dust off parts, in world space (metres). The can is
// placed from the targets' bounds, above and in front of them (the open side
// of the case faces up), so it works for any part on any build.

const AIR_COUNT = 36;
const DUST_COUNT = 70;
const BURST = 1.0; // seconds per cycle
const BURST_ON = 0.55; // air flows for this part of each cycle
const AIR_SPEED = 1.6; // m/s along the stream
const DUST_LIFE = 1.1;

const sphere = new THREE.SphereGeometry(1, 8, 6);
const airMat = new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.45, depthWrite: false });
const dustMat = new THREE.MeshBasicMaterial({ color: '#a39d90', transparent: true, opacity: 0.75, depthWrite: false });
const canMat = new THREE.MeshStandardMaterial({ color: '#2f6fd6', roughness: 0.35, metalness: 0.5 });
const labelMat = new THREE.MeshStandardMaterial({ color: '#f2f4f7', roughness: 0.6 });
const strawMat = new THREE.MeshStandardMaterial({ color: '#d0312d', roughness: 0.5 });
const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);

/** Above the part and toward the viewer's usual side. */
const FROM = new THREE.Vector3(0.35, 0.85, 0.4).normalize();

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function AirBlower({ ids, fans = false }: { ids: string[]; fans?: boolean }) {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const can = useRef<THREE.Group>(null);
  const air = useRef<THREE.InstancedMesh>(null);
  const dust = useRef<THREE.InstancedMesh>(null);
  const label = useRef<THREE.Group>(null);
  const still = useMemo(reducedMotion, []);
  const target = useRef<{ center: THREE.Vector3; size: THREE.Vector3; radius: number } | null>(null);
  const motes = useRef(Array.from({ length: DUST_COUNT }, () => ({ born: -10, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 0.002 })));
  const start = useRef(performance.now());
  const key = ids.join('|');

  // Measure the targets once the scene has them (after layout effects and any install animation).
  useEffect(() => {
    const box = new THREE.Box3();
    for (const id of ids) {
      const o = scene.getObjectByName(partObjectName(id));
      if (o) box.expandByObject(o);
    }
    if (box.isEmpty()) {
      target.current = null;
      return;
    }
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    target.current = { center, size, radius: box.getBoundingSphere(new THREE.Sphere()).radius };
    start.current = performance.now();
    motes.current.forEach((m) => (m.born = -10));
    invalidate();
  }, [key, scene, invalidate]); // `ids` is read via `key`

  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const s = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const tgt = target.current;
    const g = can.current;
    if (!tgt || !g || !air.current || !dust.current) return;
    const t = still ? 0.3 : (performance.now() - start.current) / 1000;
    const cycle = t % BURST;
    const blowing = cycle < BURST_ON;

    // Sweep the aim slowly across the part's footprint.
    const aim = tgt.center.clone();
    aim.x += Math.sin(t * 1.4) * tgt.size.x * 0.3;
    aim.z += Math.cos(t * 1.1) * tgt.size.z * 0.3;
    aim.y = tgt.center.y + tgt.size.y * 0.25;

    const tip = aim.clone().addScaledVector(FROM, tgt.radius * 0.6 + 0.07);
    g.position.copy(tip).addScaledVector(FROM, blowing && !still ? 0.002 * Math.sin(t * 90) : 0); // a little recoil while it blows
    g.lookAt(aim);
    label.current?.position.copy(tip).addScaledVector(FROM, 0.13);

    // Air: puffs travelling along the stream while the trigger is held.
    const dir = aim.clone().sub(tip);
    const len = dir.length();
    dir.normalize();
    for (let i = 0; i < AIR_COUNT; i++) {
      const phase = (i / AIR_COUNT + (t * AIR_SPEED) / len) % 1;
      const p = tip.clone().addScaledVector(dir, phase * len);
      const spread = 0.004 + phase * 0.012;
      p.x += Math.sin(i * 12.9898 + t * 7) * spread;
      p.y += Math.sin(i * 78.233 + t * 5) * spread;
      p.z += Math.sin(i * 39.425 + t * 6) * spread;
      const r = blowing ? 0.0015 + phase * 0.003 : 0;
      m.compose(p, q, s.setScalar(r));
      air.current.setMatrixAt(i, m);
    }
    air.current.instanceMatrix.needsUpdate = true;

    // Dust: kicked off where the air hits, flying back up and out, shrinking as it settles.
    const now = t;
    motes.current.forEach((d, i) => {
      if (blowing && now - d.born > DUST_LIFE && Math.random() < 0.08) {
        d.born = now;
        d.pos.copy(aim).add(new THREE.Vector3((Math.random() - 0.5) * 0.02, 0, (Math.random() - 0.5) * 0.02));
        // Back toward the nozzle side and outward, plus a lift.
        const out = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
        d.vel.copy(FROM).multiplyScalar(0.12 + Math.random() * 0.1).addScaledVector(out, 0.1 + Math.random() * 0.12);
        d.vel.y += 0.05;
        d.size = 0.0015 + Math.random() * 0.0025;
      }
      const age = now - d.born;
      if (age < 0 || age > DUST_LIFE) {
        m.compose(d.pos, q, s.setScalar(0));
      } else {
        const p = d.pos.clone().addScaledVector(d.vel, age);
        p.y -= 0.04 * age * age; // settles
        m.compose(p, q, s.setScalar(d.size * (1 + age) * (1 - age / DUST_LIFE)));
      }
      dust.current!.setMatrixAt(i, m);
    });
    dust.current.instanceMatrix.needsUpdate = true;

    if (!still) nextFrame();
  });

  return (
    <group>
      {/* The can: straw pointing at the target (+Z after lookAt), body behind and below its head. */}
      <group ref={can}>
        <group scale={0.001}>
          <mesh geometry={cyl} material={strawMat} position={[0, 0, -50]} rotation={[Math.PI / 2, 0, 0]} scale={[1.6, 100, 1.6]} />
          <mesh geometry={cyl} material={materials.blackPlastic} position={[0, 4, -106]} scale={[14, 18, 14]} />
          <mesh geometry={cyl} material={canMat} position={[0, -78, -112]} scale={[26, 150, 26]} />
          <mesh geometry={cyl} material={labelMat} position={[0, -78, -112]} scale={[26.4, 60, 26.4]} />
        </group>
      </group>
      <instancedMesh ref={air} args={[sphere, airMat, AIR_COUNT]} frustumCulled={false} raycast={() => {}} />
      <instancedMesh ref={dust} args={[sphere, dustMat, DUST_COUNT]} frustumCulled={false} raycast={() => {}} />
      <group ref={label}>
        <Html center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
          <span
            style={{
              display: 'inline-block',
              whiteSpace: 'nowrap',
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 700,
              color: '#8fc2ff',
              background: 'rgba(12, 14, 17, 0.88)',
              border: '1px solid #8fc2ff',
            }}
          >
            Short bursts{fans ? ' · hold fans still' : ''}
          </span>
        </Html>
      </group>
    </group>
  );
}
