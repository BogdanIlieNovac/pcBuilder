import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimationFrame } from './frameBudget';

/** Lets an animation ask Studio to re-render its static shadows once things settle. */
export const ShadowRefreshContext = createContext<() => void>(() => {});

/**
 * Which part a lesson step is installing, and a counter that replays it. Read
 * through context (not props) so a step change re-renders only the animated
 * part, never the board, whose parts would otherwise all re-bake.
 */
export const InstallContext = createContext<{ installing?: string; removing?: string; replay: number }>({ replay: 0 });

/** Thermal paste to show on the CPU for the current step. */
export const PasteContext = createContext<'old' | 'new' | undefined>(undefined);

/** A hinged part (socket lever and plate, RAM latches): shut, open, or animating between the two. */
export type SocketState = 'closed' | 'open' | 'opening' | 'closing';
export type OpenState = SocketState;
export const SocketContext = createContext<{ state: SocketState; replay: number }>({ state: 'closed', replay: 0 });

export interface LatchState {
  state: OpenState;
  /** Which slots' latches move (slot indices). */
  slots: number[];
  /** Seconds to hold a close until the part has dropped in. */
  delay: number;
  replay: number;
}
const CLOSED_LATCHES: LatchState = { state: 'closed', slots: [], delay: 0, replay: 0 };

/**
 * Cables in a lesson: `shown` lists the cable key prefixes plugged in so far
 * (undefined = all, outside lessons); `plugging` the ones this step plugs in.
 */
export const CableContext = createContext<{ shown?: string[]; plugging: string[]; replay: number }>({ plugging: [], replay: 0 });

/** RAM slot latches. */
export const LatchContext = createContext<LatchState>(CLOSED_LATCHES);
/** PCIe slot retention clips. */
export const PcieLatchContext = createContext<LatchState>(CLOSED_LATCHES);

/**
 * How far open a hinged part is (0 shut → 1 open): held at 0 or 1, or animated
 * over `duration` seconds after `delay` when opening/closing, replayed when
 * `replay` changes. `apply` poses the parts. Reduced motion jumps to the end.
 */
export function useOpenMotion(state: OpenState, replay: number, duration: number, apply: (p: number) => void, delay = 0) {
  const refreshShadows = useContext(ShadowRefreshContext);
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const start = useRef<number | null>(null);
  const still = useMemo(reducedMotion, []);

  useLayoutEffect(() => {
    const animate = (state === 'opening' || state === 'closing') && !still;
    const target = state === 'open' || state === 'opening' ? 1 : 0;
    start.current = animate ? performance.now() + delay * 1000 : null;
    // Animations start from the other end; otherwise (or with reduced motion) jump to the target.
    apply(animate ? 1 - target : target);
    invalidate();
    // `apply` is recreated each render; re-run only when the lesson's state changes.
  }, [state, replay, still, delay, invalidate]);

  useFrame(() => {
    if (start.current === null) return;
    const t = Math.min(1, Math.max(0, (performance.now() - start.current) / 1000 / duration));
    apply(state === 'closing' ? 1 - t : t);
    if (t < 1) nextFrame();
    else {
      start.current = null;
      refreshShadows();
    }
  });
}

const DURATION = 1100;

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Lowers its children into place along +Z (the board's normal, millimetres) when
 * the current step installs `part`, or lifts them away and hides them when it
 * removes it; replays either. Wraps a part from outside its Hoverable, so the
 * baked meshes move as a whole and nothing is rebaked. With reduced motion it
 * shows the end state straight away.
 */
export function InstallAnim({ part, distance = 120, children }: { part: string; distance?: number; children: ReactNode }) {
  const { installing, removing, replay } = useContext(InstallContext);
  const active = installing === part;
  const leaving = removing === part;
  const group = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const refreshShadows = useContext(ShadowRefreshContext);

  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    g.visible = true;
    if ((!active && !leaving) || reducedMotion()) {
      g.position.z = 0;
      g.visible = !leaving;
      start.current = null;
      return;
    }
    g.position.z = leaving ? 0 : distance;
    start.current = performance.now();
    invalidate();
  }, [active, leaving, replay, distance, invalidate]);

  useFrame(() => {
    const g = group.current;
    if (!g || start.current === null) return;
    const t = Math.min(1, (performance.now() - start.current) / DURATION);
    // In: ease out as it settles. Out: ease in as it lifts, then it's gone.
    g.position.z = leaving ? distance * Math.pow(t, 3) : distance * Math.pow(1 - t, 3);
    if (t < 1) nextFrame();
    else {
      start.current = null;
      if (leaving) g.visible = false;
      refreshShadows();
    }
  });

  return <group ref={group}>{children}</group>;
}
