import type { Vec2 } from '../layout';
import { Box, Cyl, RBox } from '../../shared/primitives';

const VRM_BASE = 9;
const VRM_FIN = 16;

/** Finned VRM heatsink. Fins run across the long axis so they read from any angle. */
export function VrmHeatsink({ center, size }: { center: Vec2; size: Vec2 }) {
  const [w, h] = size;
  const alongX = w >= h;
  const length = alongX ? w : h;
  const depth = alongX ? h : w;
  const pitch = 3.2;
  const count = Math.floor((length - 4) / pitch);
  const fins = Array.from({ length: count }, (_, i) => -((count - 1) * pitch) / 2 + i * pitch);
  return (
    <group position={[center[0], center[1], 0]} rotation={[0, 0, alongX ? 0 : Math.PI / 2]}>
      <Box size={[length - 2, depth - 2, 1.2]} position={[0, 0, 0.6]} material="thermalPad" />
      <RBox size={[length, depth, VRM_BASE]} position={[0, 0, 1.2 + VRM_BASE / 2]} material="anodized" radius={1.2} />
      {fins.map((x) => (
        <RBox key={x} size={[1.3, depth - 3, VRM_FIN]} position={[x, 0, 1.2 + VRM_BASE + VRM_FIN / 2]} material="aluminium" radius={0.4} />
      ))}
      {/* Cap rails along both long edges tie the fins together. */}
      {[-1, 1].map((s) => (
        <RBox key={s} size={[length, 2.2, 3]} position={[0, s * (depth / 2 - 1.1), 1.2 + VRM_BASE + VRM_FIN - 1.5]} material="anodized" radius={0.6} />
      ))}
    </group>
  );
}

/** Low chipset heatsink with a brushed aluminium top plate. */
export function ChipsetHeatsink({ center, size }: { center: Vec2; size: number }) {
  return (
    <group position={[center[0], center[1], 0]}>
      <RBox size={[size, size, 7]} position={[0, 0, 3.5]} material="anodized" radius={2} />
      <RBox size={[size - 10, size - 10, 0.8]} position={[0, 0, 7.2]} material="aluminium" radius={0.6} />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <Cyl key={`${sx}${sy}`} radius={1.4} height={0.8} position={[sx * (size / 2 - 3), sy * (size / 2 - 3), 7.2]} material="steel" />
        )),
      )}
    </group>
  );
}

/** Power choke (ferrite inductor) and polymer capacitor that sit beside the VRM. */
export function Choke({ center }: { center: Vec2 }) {
  return <RBox size={[9, 9, 5.5]} position={[center[0], center[1], 2.75]} material="ferrite" radius={0.8} />;
}

export function Capacitor({ center }: { center: Vec2 }) {
  return (
    <group position={[center[0], center[1], 0]}>
      <Cyl radius={3.9} height={0.8} position={[0, 0, 0.4]} material="blackPlastic" />
      <Cyl radius={4} height={7.6} position={[0, 0, 4.6]} material="capCan" />
      <Box size={[5, 0.5, 0.2]} position={[0, 0, 8.45]} material="darkSteel" />
    </group>
  );
}
