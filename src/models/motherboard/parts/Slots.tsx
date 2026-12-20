import { useContext, useRef } from 'react';
import type * as THREE from 'three';
import type { PcieKind, Vec2 } from '../layout';
import { LatchContext, PcieLatchContext, useOpenMotion } from '../../../scene/InstallAnim';
import { Box, Cyl, RBox } from '../../shared/primitives';

/** DDR slot standing 8 mm tall, with a single latch at the top end. */
export function DimmSlot({ center, length, armored, index }: { center: Vec2; length: number; armored: boolean; index: number }) {
  return (
    <group position={[center[0], center[1], 0]}>
      <RBox size={[6.4, length, 8]} position={[0, 0, 4]} material="blackPlastic" radius={0.5} />
      <Box size={[1.6, length - 18, 0.4]} position={[0, -2, 8]} material="cavity" />
      <Latch index={index} length={length} />
      {armored &&
        [-1, 1].map((s) => <Box key={s} size={[0.4, length - 20, 6.5]} position={[s * 3.3, -2, 4.2]} material="steel" />)}
    </group>
  );
}

const LATCH_OPEN = (40 * Math.PI) / 180;

/**
 * The slot's latch, hinged at its outer bottom edge. It tips outward to open and
 * snaps back upright to lock a stick in. Kept out of the board's bake so it can move.
 */
function Latch({ index, length }: { index: number; length: number }) {
  const { state, slots, delay, replay } = useContext(LatchContext);
  const mine = slots.includes(index);
  const hinge = useRef<THREE.Group>(null);
  useOpenMotion(mine ? state : 'closed', replay, 0.45, (p) => {
    if (hinge.current) hinge.current.rotation.x = -LATCH_OPEN * p;
  }, delay);
  return (
    <group ref={hinge} position={[0, length / 2 + 1, 0]} userData={{ noBake: true }}>
      <RBox size={[7.4, 9, 10]} position={[0, -4.5, 5]} material="greyPlastic" radius={0.8} />
    </group>
  );
}

const CLIP_OPEN = (35 * Math.PI) / 180;

/**
 * The retention clip at the end of an x16-size slot, hinged at its outer bottom
 * edge: it tips outward to release a card and snaps upright to lock one in.
 */
function PcieClip({ index, length }: { index: number; length: number }) {
  const { state, slots, delay, replay } = useContext(PcieLatchContext);
  const hinge = useRef<THREE.Group>(null);
  useOpenMotion(slots.includes(index) ? state : 'closed', replay, 0.45, (p) => {
    if (hinge.current) hinge.current.rotation.y = CLIP_OPEN * p;
  }, delay);
  return (
    <group ref={hinge} position={[length / 2 + 6.5, 0, 0]} userData={{ noBake: true }}>
      <RBox size={[7, 8, 12.5]} position={[-3.5, 0, 6.25]} material="greyPlastic" radius={0.8} />
    </group>
  );
}

/** PCIe slot. The armored x16 gets a steel shield; x16/x1 slots get a retention clip. */
export function PcieSlot({ center, length, kind, index }: { center: Vec2; length: number; kind: PcieKind; index: number }) {
  const armored = kind === 'x16-armored';
  return (
    <group position={[center[0], center[1], 0]}>
      {armored ? (
        <>
          <RBox size={[length + 2, 8.8, 11.4]} position={[0, 0, 5.7]} material="steel" radius={0.8} />
          <Box size={[length - 2, 2, 0.4]} position={[0, 0, 11.3]} material="cavity" />
        </>
      ) : (
        <>
          <RBox size={[length, 7.4, 11]} position={[0, 0, 5.5]} material="blackPlastic" radius={0.5} />
          <Box size={[length - 3, 1.8, 0.4]} position={[0, 0, 10.9]} material="cavity" />
        </>
      )}
      {/* Key between the short and long contact sections. */}
      <Box size={[1.6, 2.2, 0.6]} position={[-length / 2 + 11.6, 0, armored ? 11.4 : 11]} material="blackPlastic" />
      {kind !== 'x1' && <PcieClip index={index} length={length} />}
    </group>
  );
}

/**
 * 2280 M.2 slot covered by a finned heatsink. Back-side slots (`back`) are
 * bare, as on real boards: just the connector and the screw standoff.
 */
export function M2Heatsink({ center, back, screw = true }: { center: Vec2; back: boolean; screw?: boolean }) {
  const fins = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5];
  if (back)
    return (
      <group position={[center[0], center[1], -1.6]} rotation={[Math.PI, 0, 0]}>
        <RBox size={[4, 22, 3]} position={[-41.5, 0, 1.5]} material="blackPlastic" radius={0.4} />
        <Cyl radius={2.2} height={3} position={[37.5, 0, 1.5]} material="gold" />
      </group>
    );
  return (
    <group position={[center[0], center[1], 0]}>
      <Box size={[78, 20, 1.2]} position={[0, 0, 0.6]} material="thermalPad" />
      <RBox size={[80, 22, 4]} position={[0, 0, 3.2]} material="anodized" radius={0.9} />
      {fins.map((y) => (
        <RBox key={y} size={[74, 1.4, 1.6]} position={[-2, y, 5.8]} material="aluminium" radius={0.5} />
      ))}
      {screw && <Cyl radius={2} height={1.4} position={[37.5, 0, 5.6]} material="steel" />}
      {/* Connector at the far end, peeking out from under the heatsink. */}
      <RBox size={[4, 22, 3]} position={[-41.5, 0, 1.5]} material="blackPlastic" radius={0.4} />
    </group>
  );
}
