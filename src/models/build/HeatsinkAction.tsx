import { useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { AsideContext, ScrewAnimation, ScrewContext, ease, screwTiming, type ScrewSpot } from '../../scene/ScrewAnimation';
import { M2Heatsink } from '../motherboard/parts/Slots';
import { useAnimationFrame } from '../../scene/frameBudget';
import type { Vec2 } from '../motherboard/layout';

/** Lift off, then slide clear of the slot (mm, seconds). */
const LIFT = 35;
const SLIDE = 50;
const MOVE = 0.6;

/** Hides the board's own slot-1 heatsink while a lesson step has it off (animating, or set aside). */
export function HiddenDuringHeatsinkAction({ active, children }: { active: boolean; children: ReactNode }) {
  const screws = useContext(ScrewContext);
  const aside = useContext(AsideContext);
  return <group visible={!(active && (screws?.site === 'm2-heatsink' || aside === 'm2-heatsink'))}>{children}</group>;
}

/** The heatsink resting where the removal animation leaves it, while later steps work on the slot. */
export function HeatsinkAside({ center }: { center: Vec2 }) {
  return (
    <group position={[0, SLIDE, LIFT]}>
      <M2Heatsink center={center} back={false} screw={false} />
    </group>
  );
}

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Removing (`out`): the screw comes out, then the heatsink lifts and slides clear.
 * Refitting (`in`): the heatsink slides back and lowers onto the drive, then the
 * screw goes in. One clock drives both so they stay in step on every loop.
 */
export function HeatsinkAction({ center, action }: { center: Vec2; action: 'in' | 'out' }) {
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const clock = useRef(performance.now());
  const sink = useRef<THREE.Group>(null);
  const still = useMemo(reducedMotion, []);
  const spots: ScrewSpot[] = useMemo(() => [{ position: [center[0] + 37.5, center[1], 5.2], axis: [0, 0, 1], size: 'm2', onPart: true }], [center]);
  const delay = action === 'in' ? MOVE * 2 + 0.1 : 0;
  const tail = action === 'out' ? MOVE * 2 + 0.4 : 0;
  const { screwsEnd, loop } = useMemo(() => screwTiming(spots, delay, tail), [spots, delay, tail]);

  useEffect(() => {
    clock.current = performance.now();
    invalidate();
  }, [action, invalidate]);

  useFrame(() => {
    const g = sink.current;
    if (!g) return;
    // How far through "lift then slide" the heatsink is (0 = on the slot, 2 = fully clear).
    // Reduced motion: a still frame with the heatsink on the slot and the screw mid-turn.
    let away = 0;
    if (!still) {
      const t = ((performance.now() - clock.current) / 1000) % loop;
      away = action === 'out' ? Math.max(0, t - screwsEnd) / MOVE : Math.max(0, delay - t) / MOVE;
    }
    g.position.z = LIFT * ease(Math.min(away, 1));
    g.position.y = SLIDE * ease(Math.min(Math.max(away - 1, 0), 1));
    if (!still) nextFrame();
  });

  return (
    <>
      <group ref={sink}>
        <M2Heatsink center={center} back={false} screw={false} />
      </group>
      <ScrewAnimation spots={spots} action={action} delay={delay} tail={tail} clock={clock} />
    </>
  );
}
