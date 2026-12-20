import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { Gpu as GpuPart } from '../../data/catalog';
import { PowerConnector } from '../motherboard/parts/Connectors';
import { labelMaterial, type MaterialName } from '../shared/materials';
import { Box, Cyl, RBox } from '../shared/primitives';
import { Bake } from '../../scene/Bake';

// Millimetres. Length runs along +X from the bracket (x = 0). The PCB sits in
// the XZ plane at y = 0 with the cooler and fans on the -Y side and the
// backplate on +Y. The card's bottom edge (PCIe fingers) is at z = 0 and its
// top edge, with the power connectors and printed name, faces +Z.

export const SLOT_PITCH = 20.32;

/** Whether GPU fans spin. Provided by the app; spinning keeps the Canvas rendering. */
export const FanSpinContext = createContext(true);
/** Frame rate used to animate the fans; lower than the display rate to keep the GPU cool. */
const SPIN_FPS = 30;
/** Radians per second; slow enough that 9 blades don't strobe at SPIN_FPS. */
const SPIN_SPEED = 6;
/** Distance from the bracket to the start of the PCIe fingers. */
export const BRACKET_TO_FINGERS = 42;

type Style = 'nvidia-fe' | 'amd' | 'intel' | 'partner';

function styleOf(gpu: GpuPart): Style {
  if (gpu.chipVendor === 'AMD') return 'amd';
  if (gpu.chipVendor === 'Intel') return 'intel';
  return /founders/i.test(gpu.name) ? 'nvidia-fe' : 'partner';
}

/**
 * The catalog has no card height or fan count; these are typical values for
 * the card's size and design.
 */
function shape(gpu: GpuPart, style: Style) {
  const L = gpu.lengthMm;
  const T = gpu.slots * SLOT_PITCH - 2;
  const H = gpu.slots >= 3 ? 132 : L < 215 ? 108 : 118;
  const fans = style === 'nvidia-fe' || L < 285 ? 2 : 3;
  return { L, T, H, fans };
}

const SHROUD_BOTTOM = 11;

export function Gpu({ gpu }: { gpu: GpuPart }) {
  const style = styleOf(gpu);
  const { L, T, H, fans } = shape(gpu, style);
  const label = useMemo(() => labelMaterial(gpu.name), [gpu.name]);
  useEffect(
    () => () => {
      label?.map?.dispose();
      label?.dispose();
    },
    [label],
  );

  const shroud: MaterialName = style === 'nvidia-fe' ? 'darkSteel' : 'anodized';
  const shroudDepth = T - 7;
  const shroudY = -1.5 - shroudDepth / 2;
  const faceY = -1.5 - shroudDepth;
  const shroudH = H - SHROUD_BOTTOM;
  const zMid = SHROUD_BOTTOM + shroudH / 2;
  const bracketW = Math.ceil(gpu.slots) * SLOT_PITCH - 2;
  const fanD = Math.min(shroudH - 12, (L - 30) / fans - 6);
  const fanXs = Array.from({ length: fans }, (_, i) => 10 + ((L - 14) * (i + 0.5)) / fans);

  return (
    <group>
      <SpinDriver />
      {/* PCB, backplate and shroud. */}
      <Box size={[L - 10, 1.6, H - 6]} position={[6 + (L - 10) / 2, 0.8, (H - 6) / 2]} material="blackPlastic" />
      <RBox size={[L - 8, 2, H - 8]} position={[8 + (L - 8) / 2, 2.6, 4 + (H - 8) / 2]} material={style === 'nvidia-fe' ? 'aluminium' : 'anodized'} radius={0.8} />
      {[0.3, 0.5, 0.7].map((f) => (
        <Box key={f} size={[L * 0.35, 0.3, 2]} position={[L * 0.6, 3.65, H * f]} material="cavity" />
      ))}
      <RBox size={[L - 6, shroudDepth, shroudH]} position={[6 + (L - 6) / 2, shroudY, zMid]} material={shroud} radius={2.5} />

      {/* Style accents. */}
      {style === 'nvidia-fe' &&
        [SHROUD_BOTTOM + 2, H - 2].map((z) => (
          <RBox key={z} size={[L - 6, shroudDepth + 0.6, 4]} position={[6 + (L - 6) / 2, shroudY, z]} material="aluminium" radius={1.2} />
        ))}
      {style === 'amd' && <Box size={[L - 30, 0.4, 2.5]} position={[L / 2 + 6, faceY - 0.2, SHROUD_BOTTOM + 6]} material="usbRed" />}
      {style === 'intel' && <Box size={[L - 40, 0.4, 2]} position={[L / 2 + 6, faceY - 0.2, H - 6]} material="whiteLed" />}
      {style === 'partner' && <Box size={[L - 20, 0.4, 3]} position={[L / 2 + 6, faceY - 0.2, H - 7]} material="darkSteel" />}

      {fanXs.map((x) => (
        <Fan key={x} position={[x, faceY, zMid]} diameter={fanD} />
      ))}

      {/* Top edge: printed name and power connectors. */}
      {label && (
        <mesh material={label} position={[style === 'nvidia-fe' ? L * 0.3 : L * 0.4, shroudY, H + 0.05]}>
          <planeGeometry args={[Math.min(L * 0.4, 130), Math.min(L * 0.4, 130) / 8]} />
        </mesh>
      )}
      <PowerConnectors gpu={gpu} />

      {/* Bracket with display outputs and vents, at the rear of the case. */}
      <Box size={[1.2, bracketW, H + 6]} position={[0.6, 4 - bracketW / 2, (H - 6) / 2]} material="steel" />
      {[18, 36, 54, 72].map((z, i) => (
        <Box key={z} size={[0.4, i === 1 ? 14 : 16, 5.5]} position={[-0.1, -9, z]} material="cavity" />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} size={[0.4, bracketW - SLOT_PITCH - 6, 2.4]} position={[-0.1, 4 - SLOT_PITCH - (bracketW - SLOT_PITCH) / 2, 20 + i * 8]} material="cavity" />
      ))}
    </group>
  );
}

const HALF_PI = Math.PI / 2;
const BLADES = 9;

/** Axial fan facing -Y: dark opening, frame ring, pitched blades and hub. */
function Fan({ position, diameter }: { position: [number, number, number]; diameter: number }) {
  const r = diameter / 2;
  return (
    <group position={position} rotation={[HALF_PI, 0, 0]}>
      <Cyl radius={r + 1.5} height={0.8} position={[0, 0, 0.2]} material="darkSteel" />
      <Cyl radius={r} height={0.6} position={[0, 0, 0.5]} material="cavity" />
      <Rotor r={r} />
    </group>
  );
}

/** Blades and hub. Left out of the card's bake so they can turn; baked on their own into 2 draw calls. */
function Rotor({ r }: { r: number }) {
  const ref = useRef<THREE.Group>(null);
  const spinning = useContext(FanSpinContext);
  useFrame((_, delta) => {
    if (spinning && ref.current) ref.current.rotation.z += Math.min(delta, 0.1) * SPIN_SPEED;
  });
  return (
    <group ref={ref} userData={{ noBake: true }}>
      <Bake>
        {Array.from({ length: BLADES }, (_, i) => (
          <group key={i} rotation={[0, 0, (i / BLADES) * Math.PI * 2]}>
            <Box size={[r * 0.68, r * 0.34, 0.7]} position={[r * 0.55, 0, 2]} rotation={[0.5, 0, 0.12]} material="blackPlastic" />
          </group>
        ))}
        <Cyl radius={r * 0.3} height={2.4} position={[0, 0, 2]} material="anodized" />
      </Bake>
    </group>
  );
}

/** The Canvas renders on demand; request frames at SPIN_FPS while the fans spin. */
function SpinDriver() {
  const spinning = useContext(FanSpinContext);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!spinning) return;
    const id = setInterval(() => invalidate(), 1000 / SPIN_FPS);
    return () => clearInterval(id);
  }, [spinning, invalidate]);
  return null;
}

export interface GpuPowerSocket {
  /** Socket centre in the card's frame; `z` is the housing's top, where the cable plug sits. */
  position: [number, number, number];
  cols: number;
  pitch: number;
  kind: string;
}

const CONNECTOR_HEIGHT = 13;

/**
 * Power sockets on the card's top edge. Founders Edition cards put the
 * connector mid-card; others near the end.
 */
export function gpuPowerSockets(gpu: GpuPart): GpuPowerSocket[] {
  const style = styleOf(gpu);
  const { L, T, H } = shape(gpu, style);
  const y = -1.5 - (T - 7) / 2;
  let x = style === 'nvidia-fe' ? L * 0.6 : L - 34;
  return gpu.powerConnectors.map((kind) => {
    const micro = !/^\d-pin$/.test(kind);
    const cols = micro ? 6 : kind.startsWith('6') ? 3 : 4;
    const pitch = micro ? 3 : 4.2;
    const socket: GpuPowerSocket = { position: [x, y, H - 9 + CONNECTOR_HEIGHT], cols, pitch, kind };
    x -= cols * pitch + 6;
    return socket;
  });
}

/** Thickness of the card below the slot centre line (toward the fans). */
export function gpuThickness(gpu: GpuPart) {
  return shape(gpu, styleOf(gpu)).T;
}

/** Height of the card from its PCIe edge to its top edge (where the bracket's screw tab is). */
export function gpuHeight(gpu: GpuPart) {
  return shape(gpu, styleOf(gpu)).H;
}

function PowerConnectors({ gpu }: { gpu: GpuPart }) {
  return (
    <>
      {gpuPowerSockets(gpu).map((s, i) => (
        <group key={i} position={[0, 0, s.position[2] - CONNECTOR_HEIGHT]}>
          <PowerConnector center={[s.position[0], s.position[1]]} cols={s.cols} rows={2} pitch={s.pitch} />
        </group>
      ))}
    </>
  );
}
