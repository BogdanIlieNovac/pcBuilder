import { useMemo } from 'react';
import type { Case as CasePart } from '../../data/catalog';
import type { MotherboardLayout } from '../motherboard/layout';
import { Box, Cyl, InstancedBoxes, RBox, type BoxInstance } from '../shared/primitives';
import { SquareFan } from '../shared/Fan';

// The case is modelled in the motherboard's frame (millimetres): the build lies
// on its side with the side panel removed, so the board faces +Z as usual.
// Case depth runs along X (rear at -X, where the board's I/O is), case height
// along Y (top at +Y), case width along Z (motherboard tray at the bottom).

export interface CaseFrame {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Outer face of the panel under the motherboard tray; the case rests on it. */
  z0: number;
  z1: number;
  /** Interior centre along Z, where the PSU and drives line up. */
  zc: number;
  /** Top surface of the PSU shroud, or null when the case has none / it wouldn't clear the board. */
  shroudTop: number | null;
  shroudX1: number;
  /** Z of the motherboard tray surface. */
  tray: number;
  sff: boolean;
}

const WALL = 2;

/**
 * Places the case around the board. Real layouts differ per model; this keeps
 * the standard ATX relationships: board I/O just inside the rear panel, room
 * above the board for top fans/radiators, PSU at the bottom rear.
 */
export function caseFrame(pcCase: CasePart, layout: MotherboardLayout): CaseFrame {
  const sff = pcCase.type === 'SFF';
  const mini = pcCase.type === 'Mini Tower';
  let { width: W, height: H, depth: D } = pcCase.dimensionsMm;
  // Some SFF cases are "wide" rather than tall; lay their long side along the board.
  if (sff && D < H) [D, H] = [H, D];
  const bw = layout.width;
  const bh = layout.height;
  const x0 = -bw / 2 - 16;
  const y1 = bh / 2 + (sff ? 22 : mini ? 32 : 40);
  const y0 = y1 - H;
  // Tray 6.4 mm under the board (standoff height); the panel's outer face is the case's resting side.
  // Towers keep ~20 mm of cable space behind the tray, which isn't modelled.
  const tray = -1.6 - 6.4;
  const z0 = tray - WALL;
  const z1 = z0 + W - (sff ? 6 : 20);
  // Tall enough for an 86 mm ATX PSU on 6 mm rails.
  const shroud = sff ? null : y0 + 98;
  return {
    x0,
    x1: x0 + D,
    y0,
    y1,
    z0,
    z1,
    zc: (z0 + WALL + z1) / 2,
    shroudTop: shroud !== null && shroud < -bh / 2 - 6 ? shroud : null,
    shroudX1: x0 + D - 175,
    tray,
    sff,
  };
}

export function PcCase({ pcCase, frame, layout }: { pcCase: CasePart; frame: CaseFrame; layout: MotherboardLayout }) {
  const { x0, x1, y0, y1, z0, z1, tray, shroudTop, shroudX1 } = frame;
  const D = x1 - x0;
  const H = y1 - y0;
  const W = z1 - z0;
  const xc = (x0 + x1) / 2;
  const yc = (y0 + y1) / 2;
  const zIn = (tray + z1) / 2;
  const inW = z1 - tray;

  // Front mesh: a grid of dark perforations over the front panel.
  const perforations = useMemo(() => {
    const items: BoxInstance[] = [];
    const step = 7;
    for (let y = y0 + 30; y < y1 - 30; y += step)
      for (let z = z0 + 20; z < z1 - 20; z += step) items.push({ position: [x1 + 0.2, y, z], size: [0.4, 4, 4] });
    return items;
  }, [x1, y0, y1, z0, z1]);

  // Intakes start 60 mm below the top so a top radiator's fans clear them.
  const frontFans = frame.sff ? 0 : Math.min(3, Math.floor((H - 100) / 126));
  const fanSize = 120;
  const boardHalfW = layout.width / 2;
  const boardTop = layout.height / 2;

  return (
    <group>
      {/* Shell: tray-side panel, top, bottom, rear and front. The window side (+Z) is open. */}
      <Box size={[D, H, WALL]} position={[xc, yc, z0 + WALL / 2]} material="caseSteel" />
      <RBox size={[D, WALL, W]} position={[xc, y1 - WALL / 2, z0 + W / 2]} material="caseSteel" radius={0.8} />
      <RBox size={[D, WALL, W]} position={[xc, y0 + WALL / 2, z0 + W / 2]} material="caseSteel" radius={0.8} />
      <Box size={[WALL, H, W]} position={[x0 + WALL / 2, yc, z0 + W / 2]} material="caseSteel" />
      <RBox size={[WALL * 2, H, W]} position={[x1 - WALL, yc, z0 + W / 2]} material="caseSteel" radius={1.5} />
      <InstancedBoxes items={perforations} material="cavity" raycast={false} />

      {/* Rear panel: I/O cut-out around the board's I/O and expansion slot covers below it. */}
      <Box size={[0.4, layout.io.size[1] + 4, 46]} position={[x0 - 0.2, layout.io.center[1], 18]} material="cavity" />
      {Array.from({ length: frame.sff ? 2 : 7 }, (_, i) => (
        <Box key={i} size={[0.6, 15, 120]} position={[x0 - 0.3, layout.pcie[0].center[1] - 2 - i * 20.32, 70]} material="darkSteel" />
      ))}

      {/* Feet on the bottom panel. */}
      {[x0 + 50, x1 - 50].flatMap((x) =>
        [z0 + 30, z1 - 30].map((z) => <RBox key={`${x}${z}`} size={[40, 10, 20]} position={[x, y0 - 5, z]} material="rubber" radius={3} />),
      )}

      {/* Motherboard standoffs from the tray up to the board's underside. */}
      {layout.holes.map(([x, y], i) => (
        <Cyl key={i} radius={3} height={-1.6 - tray} position={[x, y, (tray - 1.6) / 2]} material="gold" />
      ))}
      {/* Cable grommets beside the board. */}
      {[0.2, 0.5, 0.8].map((f) => (
        <RBox key={f} size={[14, 50, 1]} position={[boardHalfW + 18, boardTop - layout.height * f, tray + 0.5]} material="rubber" radius={3} />
      ))}

      {/* PSU shroud: top plate and front edge; open toward the window so the PSU shows. */}
      {shroudTop !== null && (
        <>
          <Box size={[shroudX1 - x0 - WALL, WALL, inW]} position={[(x0 + WALL + shroudX1) / 2, shroudTop - WALL / 2, zIn]} material="caseSteel" />
          <Box size={[WALL, shroudTop - y0 - WALL, inW]} position={[shroudX1 - WALL / 2, (shroudTop + y0 + WALL) / 2, zIn]} material="caseSteel" />
        </>
      )}

      {/* Rear exhaust fan, level with the CPU area, and front intakes. */}
      {!frame.sff && (
        // Beside the I/O cover (which stands 36 mm off the board), not over it.
        <group position={[x0 + WALL + 12.5, boardTop - 70, Math.max(zIn + 5, 40 + fanSize / 2)]} rotation={[0, Math.PI / 2, 0]}>
          <SquareFan size={fanSize} />
        </group>
      )}
      {Array.from({ length: frontFans }, (_, i) => (
        <group key={i} position={[x1 - WALL * 2 - 12.5, y1 - 60 - fanSize / 2 - i * (fanSize + 6), zIn]} rotation={[0, -Math.PI / 2, 0]}>
          <SquareFan size={fanSize} />
        </group>
      ))}
    </group>
  );
}
