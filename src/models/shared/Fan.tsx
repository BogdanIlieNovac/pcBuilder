import { Box, Cyl, RBox } from './primitives';

const BLADES = 7;

/**
 * Square case/cooler fan (120 or 140 mm), facing +Z with its thickness along Z
 * and its centre at the origin. Static: animate only via a `noBake` group.
 */
export function SquareFan({ size = 120, thickness = 25 }: { size?: number; thickness?: number }) {
  const r = size / 2 - 4;
  const bar = 6;
  const t = thickness;
  return (
    <group>
      {/* Frame: four sides, corner mounting pads, dark throat. */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[size, bar, t]} position={[0, s * (size / 2 - bar / 2), 0]} material="blackPlastic" />
          <Box size={[bar, size - 2 * bar, t]} position={[s * (size / 2 - bar / 2), 0, 0]} material="blackPlastic" />
        </group>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <RBox key={`${sx}${sy}`} size={[16, 16, t]} position={[sx * (size / 2 - 8), sy * (size / 2 - 8), 0]} material="blackPlastic" radius={1.5} />
        )),
      )}
      <Cyl radius={r} height={1} position={[0, 0, -t / 2 + 2.5]} material="cavity" />
      {/* Motor struts on the back, hub and blades on the front. */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, 0, (i * Math.PI) / 2 + Math.PI / 4]}>
          <Box size={[r, 3, 2]} position={[r / 2, 0, -t / 2 + 1]} material="blackPlastic" />
        </group>
      ))}
      <Cyl radius={r * 0.32} height={t - 4} position={[0, 0, 0]} material="blackPlastic" />
      {Array.from({ length: BLADES }, (_, i) => (
        <group key={i} rotation={[0, 0, (i / BLADES) * Math.PI * 2]}>
          <Box size={[r * 0.66, r * 0.42, 1]} position={[r * 0.62, 0, t / 2 - 5]} rotation={[0.55, 0, 0.18]} material="blackPlastic" />
        </group>
      ))}
    </group>
  );
}
