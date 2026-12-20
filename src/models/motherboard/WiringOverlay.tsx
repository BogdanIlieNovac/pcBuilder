import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import type { Line2 } from 'three-stdlib';
import { useHover } from '../../scene/hover';
import { useAnimationFrame } from '../../scene/frameBudget';
import { LINK_COLORS, linksFor, routeTrace, type Link, type LinkKind, type Wiring } from './wiring';

// Traces float just above the PCB but ignore depth, so they read through
// heatsinks like an x-ray of the copper underneath.
const Z = 0.6;
const FLOW_SPEED = 60; // mm per second
const PARALLEL_GAP = 3; // mm between traces leaving the same node

// Colours above 1.0 so Bloom makes the traces glow.
const glow = (kind: LinkKind, k = 2.2) => new THREE.Color(LINK_COLORS[kind]).multiplyScalar(k);

const dotGeometry = new THREE.CircleGeometry(2.6, 24);
const dotMaterials = new Map<LinkKind, THREE.MeshBasicMaterial>();
function dotMaterial(kind: LinkKind) {
  let m = dotMaterials.get(kind);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: glow(kind, 3), depthTest: false, depthWrite: false, toneMapped: false, transparent: true });
    dotMaterials.set(kind, m);
  }
  return m;
}

/**
 * Shows the overlay for the clicked part. Reads the hover context here, not in
 * Motherboard, so hovering doesn't re-render (and re-bake) the whole board.
 */
export function FocusedWiring({ wiring }: { wiring: Wiring }) {
  const focused = useHover()?.focused ?? null;
  if (!focused || linksFor(wiring, focused).length === 0) return null;
  return <WiringOverlay wiring={wiring} focused={focused} />;
}

/** Animated traces from the focused node to everything it's wired to. Renders in the board's mm space. */
export function WiringOverlay({ wiring, focused }: { wiring: Wiring; focused: string }) {
  const links = useMemo(() => linksFor(wiring, focused), [wiring, focused]);
  const dashed = useRef<(Line2 | null)[]>([]);
  const nextFrame = useAnimationFrame();

  // The Canvas renders on demand; keep frames coming while the overlay animates.
  useFrame((_, delta) => {
    for (const line of dashed.current) if (line) line.material.dashOffset -= Math.min(delta, 0.1) * FLOW_SPEED;
    nextFrame();
  });

  // Spread traces that share an endpoint so they don't sit on top of each other.
  const offsets = useMemo(() => {
    const seen = new Map<string, number>();
    return links.map((l) => {
      const key = l.from === focused ? l.from : l.to;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      return (n % 2 ? 1 : -1) * Math.ceil(n / 2) * PARALLEL_GAP;
    });
  }, [links, focused]);

  return (
    <group renderOrder={10}>
      {links.map((link, i) => {
        const a = wiring.points[link.from];
        const b = wiring.points[link.to];
        if (!a || !b) return null;
        const points = routeTrace(a, b, offsets[i]).map(([x, y]) => [x, y, Z] as [number, number, number]);
        const far = link.from === focused ? b : a;
        return (
          <group key={`${link.from}>${link.to}`}>
            <Trace link={link} points={points} solid />
            <Trace link={link} points={points} ref={(l) => void (dashed.current[i] = l)} />
            {[a, b].map((p, j) => (
              <mesh key={j} geometry={dotGeometry} material={dotMaterial(link.kind)} position={[p[0], p[1], Z]} renderOrder={11} userData={{ noShadow: true }} />
            ))}
            <Html position={[far[0], far[1], Z]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
              <span style={{ ...pill, borderColor: LINK_COLORS[link.kind], color: LINK_COLORS[link.kind] }}>{link.label}</span>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function Trace({ link, points, solid = false, ref }: { link: Link; points: [number, number, number][]; solid?: boolean; ref?: (l: Line2 | null) => void }) {
  return (
    <Line
      ref={ref as never}
      points={points}
      color={glow(link.kind, solid ? 0.9 : 2.4)}
      lineWidth={solid ? link.width : link.width * 0.8}
      transparent
      opacity={solid ? 0.45 : 1}
      dashed={!solid}
      dashSize={7}
      gapSize={5}
      depthTest={false}
      depthWrite={false}
      toneMapped={false}
      renderOrder={solid ? 10 : 11}
      userData={{ noShadow: true }}
    />
  );
}

const pill: React.CSSProperties = {
  display: 'inline-block',
  whiteSpace: 'nowrap',
  padding: '3px 10px',
  fontSize: 14,
  fontWeight: 600,
  background: 'rgba(12, 14, 17, 0.85)',
  border: '1px solid',
  borderRadius: 999,
  transform: 'translateY(-20px)',
};
