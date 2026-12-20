import { useContext, useRef } from 'react';
import * as THREE from 'three';
import type { SocketKind, Vec2 } from '../layout';
import { pgaHoleTexture } from '../materials';
import { Box, Cyl, RBox } from '../../shared/primitives';
import { SocketContext, useOpenMotion } from '../../../scene/InstallAnim';
import { ease } from '../../../scene/ScrewAnimation';

const HALF_PI = Math.PI / 2;
const DEG = Math.PI / 180;

/** LGA (AM5, LGA1700/1851): steel load plate with a protective cap. PGA (AM4): cream ZIF socket with lever. */
export function CpuSocket({ center, kind, size, occupied = false }: { center: Vec2; kind: SocketKind; size: Vec2; occupied?: boolean }) {
  const [sw, sh] = size;
  return (
    <group position={[center[0], center[1], 0]}>{kind === 'lga' ? <Lga sw={sw} sh={sh} occupied={occupied} /> : <Pga sw={sw} sh={sh} />}</group>
  );
}

/** Socket lever/plate motion, driven by the lesson's socket state. */
function useSocketMotion(duration: number, apply: (p: number) => void) {
  const { state, replay } = useContext(SocketContext);
  useOpenMotion(state, replay, duration, apply);
}

const phase = (p: number, from: number, span: number) => ease(Math.min(Math.max((p - from) / span, 0), 1));

/**
 * LGA socket. The moving parts (lever and load plate) are kept out of the
 * board's bake so they can open: the lever is pressed out from under its hook,
 * swings up on its axle, then the plate tilts open on its hinge, taking the
 * protective cap with it. Closing runs the same motion backwards.
 */
function Lga({ sw, sh, occupied }: { sw: number; sh: number; occupied: boolean }) {
  const plateW = sw - 12;
  const plateH = sh - 14;
  const winW = plateW * 0.66;
  const winH = plateH * 0.66;
  const barH = (plateH - winH) / 2;
  const barW = (plateW - winW) / 2;
  const z = 5;
  const axleX = sw / 2 - 1.5;
  const handleY = -(sh / 2 - 4);
  const lever = useRef<THREE.Group>(null);
  const plate = useRef<THREE.Group>(null);

  useSocketMotion(1.6, (p) => {
    if (lever.current) {
      lever.current.position.x = axleX + 1.5 * phase(p, 0, 0.15); // pressed out from under the hook
      lever.current.rotation.y = -125 * DEG * phase(p, 0.15, 0.35); // swings up on its axle
    }
    if (plate.current) plate.current.rotation.x = -105 * DEG * phase(p, 0.55, 0.45); // tilts open on its hinge
  });

  return (
    <>
      <RBox size={[sw - 8, sh - 8, 3]} position={[0, 0, 1.5]} material="blackPlastic" radius={1} />
      <RBox size={[sw - 4, sh - 6, 1.2]} position={[0, 0, 3.6]} material="darkSteel" radius={0.8} />
      {/* The hook the lever's handle locks under. */}
      <RBox size={[4, 4, 2]} position={[sw / 2 + 6, handleY, 3.4]} material="blackPlastic" radius={0.6} />

      {/* Load plate, hinged along its top edge. */}
      <group ref={plate} position={[0, plateH / 2, z]} userData={{ noBake: true }}>
        <group position={[0, -plateH / 2, 0]}>
          <Box size={[plateW, barH, 1]} position={[0, winH / 2 + barH / 2, 0]} material="steel" />
          <Box size={[plateW, barH, 1]} position={[0, -(winH / 2 + barH / 2), 0]} material="steel" />
          <Box size={[barW, winH, 1]} position={[-(winW / 2 + barW / 2), 0, 0]} material="steel" />
          <Box size={[barW, winH, 1]} position={[winW / 2 + barW / 2, 0, 0]} material="steel" />
          {!occupied && <RBox size={[winW + 2, winH + 2, 2.2]} position={[0, 0, 0.9]} material="blackPlastic" radius={0.8} />}
          {[-1, 1].flatMap((sx) =>
            [-1, 1].map((sy) => (
              <Cyl key={`${sx}${sy}`} radius={1.7} height={1.4} position={[sx * (plateW / 2 - 3), sy * (plateH / 2 - 3), 0.9]} material="steel" />
            )),
          )}
        </group>
      </group>

      {/* Retention lever: an axle along the right side with a handle that hooks under the tab. */}
      <group ref={lever} position={[axleX, 0, 3.4]} userData={{ noBake: true }}>
        <Cyl radius={0.9} height={sh - 8} position={[0, 0, 0]} rotation={[HALF_PI, 0, 0]} material="steel" />
        <Cyl radius={0.9} height={8} position={[3.5, handleY, 0]} rotation={[0, HALF_PI, 0]} material="steel" />
      </group>
    </>
  );
}

let pgaTop: THREE.MeshStandardMaterial | undefined;

/** AM4 ZIF socket: the lever pivots at its top end and lifts to 90° to release the pins. */
function Pga({ sw, sh }: { sw: number; sh: number }) {
  const top = (pgaTop ??= new THREE.MeshStandardMaterial({ color: '#e7e0cc', roughness: 0.6, bumpMap: pgaHoleTexture(), bumpScale: 2 }));
  const lever = useRef<THREE.Group>(null);
  const rod = sh - 6;
  useSocketMotion(0.9, (p) => {
    if (lever.current) lever.current.rotation.x = -90 * DEG * phase(p, 0, 1);
  });
  return (
    <>
      <RBox size={[sw - 6, sh - 6, 6]} position={[0, 0, 3]} material="creamPlastic" radius={1} />
      <mesh position={[0, 0, 6.02]} material={top}>
        <planeGeometry args={[sw - 12, sh - 16]} />
      </mesh>
      <RBox size={[sw - 6, 8, 7]} position={[0, sh / 2 - 7, 3.5]} material="creamPlastic" radius={1} />
      <group ref={lever} position={[sw / 2 - 1, sh / 2 - 3, 2.5]} userData={{ noBake: true }}>
        <Cyl radius={1} height={rod} position={[0, -rod / 2, 0]} rotation={[HALF_PI, 0, 0]} material="steel" />
        <Cyl radius={1} height={5} position={[2.5, -rod, 0]} rotation={[0, HALF_PI, 0]} material="steel" />
      </group>
    </>
  );
}
