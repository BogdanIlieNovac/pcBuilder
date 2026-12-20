import { createContext, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { ScrewAction } from '../content/lesson';
import { materials } from '../models/shared/materials';
import { useAnimationFrame } from './frameBudget';
import type { V3 } from '../models/shared/primitives';

/** The current step's screw action, read through context so only the screw overlay re-renders. */
export const ScrewContext = createContext<ScrewAction | undefined>(undefined);

/** A part the current step has set aside (shown off to the side rather than fitted). */
export const AsideContext = createContext<string | undefined>(undefined);

export type ScrewSize = 'm2' | 'case';

/** One screw: where its head sits (mm, board frame) and the direction it points out of the surface. */
export interface ScrewSpot {
  position: V3;
  axis: V3;
  size: ScrewSize;
  /**
   * The part's own model already shows a screw here: the hole cover is raised to the
   * head's top so it hides that static screw while the animated one is out.
   */
  coversModel?: boolean;
  /** The hole is in a part that moves away (e.g. a heatsink): show it only while the screw is in it. */
  onPart?: boolean;
}

const DIMS: Record<ScrewSize, { headR: number; headH: number; shankR: number; shankL: number; travel: number; driverR: number; turnSec: number }> = {
  m2: { headR: 2, headH: 1, shankR: 0.9, shankL: 3, travel: 3, driverR: 1.2, turnSec: 1.4 },
  case: { headR: 3.3, headH: 2.2, shankR: 1.6, shankL: 6, travel: 6, driverR: 2.2, turnSec: 1.6 },
};

// Timeline per screw, in seconds: driver comes in, turns, the screw (out) or driver (in) leaves, short gap.
const APPROACH = 0.45;
const LEAVE = 0.45;
const GAP = 0.3;
const END_PAUSE = 1;
const TURNS = 3;

const unit = new THREE.CylinderGeometry(0.5, 0.5, 1, 24).rotateX(Math.PI / 2);
const box = new THREE.BoxGeometry(1, 1, 1);
const arc = new THREE.TorusGeometry(1, 0.08, 8, 40, Math.PI * 1.5);
const arrowHead = new THREE.ConeGeometry(0.22, 0.45, 12);
const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a4d').multiplyScalar(2.4), depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
const holeMat = new THREE.MeshBasicMaterial({ color: '#050506' });

export const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

/**
 * Timing of one loop: `delay` before the first screw, each screw's slot, then
 * `tail` (other animation, e.g. a part moving) and a pause before it repeats.
 */
export function screwTiming(spots: ScrewSpot[], delay = 0, tail = 0) {
  const turnScale = spots.length > 4 ? 0.55 : 1; // many screws (a board has up to 9) turn quicker
  const turnSec = spots.map((sp) => DIMS[sp.size].turnSec * turnScale);
  const slots = turnSec.map((t) => APPROACH + t + LEAVE + GAP);
  const screwsEnd = delay + slots.reduce((a, b) => a + b, 0);
  return { turnSec, slots, screwsEnd, loop: screwsEnd + tail + END_PAUSE };
}
const UP = new THREE.Vector3(0, 0, 1);

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Loosens (`out`) or tightens (`in`) each screw in turn with a screwdriver, a
 * glowing direction arrow and a label, looping while the step is shown. Renders
 * in the board's millimetre frame. Reduced motion shows a still frame mid-turn.
 */
export function ScrewAnimation({
  spots,
  action,
  delay = 0,
  tail = 0,
  clock,
}: {
  spots: ScrewSpot[];
  action: 'in' | 'out';
  delay?: number;
  tail?: number;
  /** Shared loop start (ms), so another animation can stay in step with the screws. */
  clock?: { current: number };
}) {
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const ownClock = useRef(performance.now());
  const start = clock ?? ownClock;
  const still = useMemo(reducedMotion, []);
  const refs = useRef<{ screw: THREE.Group | null; driver: THREE.Group | null; ring: THREE.Group | null; hole: THREE.Mesh | null }[]>([]);
  const label = useRef<THREE.Group>(null);
  const labelText = useRef<HTMLSpanElement>(null);
  const sign = action === 'out' ? 1 : -1; // anticlockwise (seen from the head) loosens

  const { turnSec, slots, loop } = useMemo(() => screwTiming(spots, delay, tail), [spots, delay, tail]);

  useEffect(() => {
    start.current = performance.now();
    invalidate();
  }, [spots, action, invalidate, start]);

  useFrame(() => {
    const t = (still ? slots[0] * 0.55 : ((performance.now() - start.current) / 1000) % loop) - delay;
    let activeIndex = -1;
    spots.forEach((sp, i) => {
      const d = DIMS[sp.size];
      const r = refs.current[i];
      if (!r?.screw || !r.driver || !r.ring || !r.hole) return;
      const begin = slots.slice(0, i).reduce((a, b) => a + b, 0);
      const local = t - begin;
      const turnEnd = APPROACH + turnSec[i];
      let offset: number; // screw height above seated
      let visible = true;
      let angle = 0;
      let driverLift = 60; // driver tip distance above the head (60 = away)
      if (local < 0) {
        offset = action === 'out' ? 0 : d.travel + 2;
        visible = action === 'out';
      } else if (local >= slots[i]) {
        offset = action === 'out' ? d.travel + 14 : 0;
        visible = action === 'in';
      } else {
        activeIndex = i;
        const turnT = (local - APPROACH) / turnSec[i];
        if (local < APPROACH) {
          offset = action === 'out' ? 0 : d.travel;
          driverLift = 30 * (1 - ease(local / APPROACH));
        } else if (local < turnEnd) {
          offset = action === 'out' ? d.travel * turnT : d.travel * (1 - turnT);
          angle = sign * turnT * TURNS * Math.PI * 2;
          driverLift = 0;
        } else {
          const k = ease((local - turnEnd) / LEAVE);
          offset = action === 'out' ? d.travel + 14 * k : 0;
          angle = sign * TURNS * Math.PI * 2;
          driverLift = action === 'out' ? 14 * k : 30 * k;
        }
      }
      r.screw.visible = visible;
      // A hole in a part that moves away only shows while the screw is in it.
      r.hole.visible = !sp.onPart || (action === 'out' ? local < slots[i] : local >= 0);
      r.screw.position.z = offset;
      r.screw.rotation.z = angle;
      r.driver.visible = activeIndex === i;
      r.driver.position.z = offset + d.headH + driverLift;
      r.driver.rotation.z = angle;
      r.ring.visible = activeIndex === i;
      r.ring.position.z = offset + d.headH + 2;
      r.ring.rotation.z = (performance.now() / 1000) * 2.2 * sign;
    });

    const lbl = label.current;
    if (lbl) {
      lbl.visible = activeIndex >= 0;
      if (activeIndex >= 0) {
        const sp = spots[activeIndex];
        lbl.position.set(...sp.position).addScaledVector(new THREE.Vector3(...sp.axis), DIMS[sp.size].headR * 6 + 12);
      }
    }
    if (labelText.current) labelText.current.textContent = activeIndex >= 0 && spots.length > 1 ? `${action === 'out' ? 'Loosen ↺' : 'Tighten ↻'} ${activeIndex + 1}/${spots.length}` : action === 'out' ? 'Loosen ↺' : 'Tighten ↻';
    if (!still) nextFrame();
  });

  return (
    <group>
      {spots.map((sp, i) => {
        const d = DIMS[sp.size];
        const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...sp.axis).normalize());
        const ringR = d.headR * 2.4;
        return (
          <group key={i} position={sp.position} quaternion={q}>
            {/* Hole: shows where the screw goes; raised over a model's static screw so it hides it. */}
            <mesh
              ref={(m) => void ((refs.current[i] ??= { screw: null, driver: null, ring: null, hole: null }).hole = m)}
              geometry={unit}
              material={holeMat}
              position={[0, 0, sp.coversModel ? d.headH + 0.05 : 0.05]}
              scale={[d.headR * 2.1, d.headR * 2.1, 0.1]}
            />
            <group ref={(g) => void ((refs.current[i] ??= { screw: null, driver: null, ring: null, hole: null }).screw = g)}>
              <mesh geometry={unit} material={materials.steel} position={[0, 0, d.headH / 2]} scale={[d.headR * 2, d.headR * 2, d.headH]} />
              {/* Phillips cross. */}
              <mesh geometry={box} material={materials.cavity} position={[0, 0, d.headH + 0.01]} scale={[d.headR * 1.3, d.headR * 0.28, 0.1]} />
              <mesh geometry={box} material={materials.cavity} position={[0, 0, d.headH + 0.01]} scale={[d.headR * 0.28, d.headR * 1.3, 0.1]} />
              <mesh geometry={unit} material={materials.darkSteel} position={[0, 0, -d.shankL / 2]} scale={[d.shankR * 2, d.shankR * 2, d.shankL]} />
            </group>
            <group ref={(g) => void ((refs.current[i] ??= { screw: null, driver: null, ring: null, hole: null }).driver = g)} visible={false}>
              <mesh geometry={unit} material={materials.steel} position={[0, 0, 30]} scale={[d.driverR * 2, d.driverR * 2, 60]} />
              <mesh geometry={unit} material={materials.darkSteel} position={[0, 0, 62]} scale={[d.driverR * 4, d.driverR * 4, 4]} />
              <mesh geometry={unit} material={materials.driverHandle} position={[0, 0, 64 + 35]} scale={[d.driverR * 7, d.driverR * 7, 70]} />
              <mesh geometry={unit} material={materials.rubber} position={[0, 0, 64 + 35]} scale={[d.driverR * 7.3, d.driverR * 7.3, 30]} />
            </group>
            <group ref={(g) => void ((refs.current[i] ??= { screw: null, driver: null, ring: null, hole: null }).ring = g)} visible={false} scale={[ringR, ringR, ringR]}>
              <mesh geometry={arc} material={glow} renderOrder={12} />
              {/* Arrowhead at the arc's end, pointing along the turning direction. */}
              <mesh
                geometry={arrowHead}
                material={glow}
                renderOrder={12}
                position={sign > 0 ? [0, -1, 0] : [1, 0, 0]}
                rotation={[0, 0, sign > 0 ? -Math.PI / 2 : 0]}
                scale={sign > 0 ? [1, 1, 1] : [1, -1, 1]}
              />
            </group>
          </group>
        );
      })}
      <group ref={label} visible={false}>
        <Html center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
          <span
            ref={labelText}
            style={{
              display: 'inline-block',
              whiteSpace: 'nowrap',
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 700,
              color: '#ff9a4d',
              background: 'rgba(12, 14, 17, 0.88)',
              border: '1px solid #ff9a4d',
            }}
          />
        </Html>
      </group>
    </group>
  );
}
