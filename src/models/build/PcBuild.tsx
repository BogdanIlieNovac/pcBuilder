import { memo, useContext, useMemo } from 'react';
import * as THREE from 'three';
import type { ResolvedBuild } from '../../data/build';
import { Hoverable } from '../../scene/hover';
import { Motherboard, MM } from '../motherboard/Motherboard';
import { motherboardLayout, type MotherboardLayout } from '../motherboard/layout';
import { cpuTopZ } from '../cpu/Cpu';
import { BRACKET_TO_FINGERS } from '../gpu/Gpu';
import { CpuCooler, PUMP_PORTS, Radiator, Tube, radiatorPorts, radiatorSpec } from '../cooler/Cooler';
import { Psu, psuSize } from '../psu/Psu';
import { Hdd35, Ssd25, DRIVE_SIZE } from '../storage/Storage';
import { PcCase, caseFrame, type CaseFrame } from '../case/Case';
import { describeCase, describeCooler, describePsu, describeStorage } from './describe';
import { Cables } from './Cables';
import { RBox } from '../shared/primitives';
import { materials } from '../shared/materials';
import { InstallAnim, PasteContext } from '../../scene/InstallAnim';
import { LessonScrews, type ScrewInputs } from './LessonScrews';
import type { AssemblyStage, StagePart } from '../../content/lesson';

// Everything is placed in the motherboard's millimetre frame (board faces +Z,
// rear I/O at -X, top edge +Y). With a case, the build lies on its side with
// the side panel off; without one, it's a test bench: PSU and drives on the
// table beside the board, an AIO radiator lying behind it.

/** Height of the table below the board's top surface on the bench: 1.6 mm PCB + 4 mm feet. */
const BENCH_TABLE_Z = -5.6;
const HALF_PI = Math.PI / 2;

type Placement = { position: [number, number, number]; rotation?: [number, number, number] };

/** Name of the root group; the camera framing looks it up to fit the build. */
export const BUILD_OBJECT_NAME = 'pc-build';

/**
 * `stage` limits the scene to the parts a lesson has reached so far, on the bench
 * until the board goes into the case. Without it, the whole build is shown.
 */
// Memoised: pages re-render on hover and step changes, and re-rendering the
// board would re-bake every part. Callers pass memoised `build` and `stage`.
export const PcBuild = memo(function PcBuild({ build, stage }: { build: ResolvedBuild; stage?: AssemblyStage }) {
  const shows = (part: StagePart) => !stage || stage.visible.includes(part);
  const { board } = build;
  const cpu = shows('cpu') ? build.cpu : undefined;
  const ram = shows('ram') ? build.ram : undefined;
  const gpu = shows('gpu') ? build.gpu : undefined;
  const cooler = shows('cooler') ? build.cooler : undefined;
  // `storage` stages the NVMe drive (installed early, on the bench); `drive` a SATA drive (installed in the case).
  const storage = build.storage && shows(build.storage.type === 'NVMe' ? 'storage' : 'drive') ? build.storage : undefined;
  const psu = shows('psu') ? build.psu : undefined;
  const pcCase = shows('case') && (stage?.inCase ?? true) ? build.case : undefined;
  const cables = shows('cables');
  const layout = useMemo(() => motherboardLayout(board), [board]);
  const frame = useMemo(() => (pcCase ? caseFrame(pcCase, layout) : null), [pcCase, layout]);
  // The case rests on the panel under the tray; the bench board rests on its feet.
  const lift = frame ? -frame.z0 : -BENCH_TABLE_Z;
  const benchX = benchColumnX(layout, gpu?.lengthMm);
  const fanHeader = layout.headers.findIndex((h) => h.kind === 'cpu-fan');
  const sataDrive = storage && storage.type !== 'NVMe' ? storage : undefined;
  const driveForm = sataDrive?.formFactor as '2.5in' | '3.5in' | undefined;

  // Placements shared by the parts and the cables that plug into them.
  const psuAt = useMemo(() => (psu ? psuPlacement(psuSize(psu), layout, frame, benchX) : null), [psu, layout, frame, benchX]);
  const driveAt = useMemo(() => (driveForm ? drivePlacement(driveForm, layout, frame, benchX) : null), [driveForm, layout, frame, benchX]);
  const cableInputs = useMemo(() => {
    const slot = layout.pcie[0];
    return {
      layout,
      frame,
      floorZ: frame ? frame.tray + 5 : BENCH_TABLE_Z + 2.5,
      psu: psu && psuAt ? { part: psu, placement: psuAt } : undefined,
      gpu: gpu && slot ? { part: gpu, origin: [slot.center[0] - slot.length / 2 - BRACKET_TO_FINGERS, slot.center[1], 3] as [number, number, number] } : undefined,
      drive: sataDrive && driveAt && driveForm ? { part: sataDrive, placement: driveAt, form: driveForm } : undefined,
    };
  }, [layout, frame, psu, psuAt, gpu, sataDrive, driveAt, driveForm]);

  // Positions the current lesson step's screw animation needs. Uses the full build's parts
  // (not just the visible ones): e.g. the slot-cover screws sit where the GPU will go.
  const screwInputs: ScrewInputs = useMemo(
    () => ({
      layout,
      frame,
      socket: build.cpu?.socket,
      cooler: cooler,
      psu: cableInputs.psu,
      gpu: build.gpu && layout.pcie[0] ? { part: build.gpu, origin: [layout.pcie[0].center[0] - layout.pcie[0].length / 2 - BRACKET_TO_FINGERS, layout.pcie[0].center[1], 3] } : undefined,
      drive: driveAt && driveForm ? { placement: driveAt, form: driveForm } : undefined,
    }),
    [layout, frame, build.cpu, build.gpu, cooler, cableInputs, driveAt, driveForm],
  );

  return (
    <Motherboard
      key={board.id}
      name={BUILD_OBJECT_NAME}
      part={board}
      cpu={cpu}
      ram={ram}
      gpu={gpu}
      nvme={storage?.type === 'NVMe' ? storage : undefined}
      rotation={[-HALF_PI, 0, 0]}
      position={[0, lift * MM, 0]}
    >
      {pcCase && frame && (
        <Hoverable info={describeCase(pcCase)}>
          <PcCase pcCase={pcCase} frame={frame} layout={layout} />
        </Hoverable>
      )}

      {cpu && <CpuPaste center={layout.socket.center} z={cpuTopZ(cpu.socket)} />}

      {cooler && cpu && (
        <InstallAnim part="cooler">
          <Hoverable info={describeCooler(cooler, fanHeader >= 0 ? `header-${fanHeader}` : undefined)}>
            <group position={[layout.socket.center[0], layout.socket.center[1], cpuTopZ(cpu.socket)]}>
              <CpuCooler cooler={cooler} />
            </group>
            {cooler.type === 'AIO' && cooler.radiatorMm && (
              <AioLoop radiatorMm={cooler.radiatorMm} layout={layout} frame={frame} pumpBase={cpuTopZ(cpu.socket)} />
            )}
          </Hoverable>
        </InstallAnim>
      )}

      {psu && (
        <InstallAnim part="psu">
          <Hoverable info={describePsu(psu, gpu?.recommendedPsuW)}>
            <group {...psuAt}>
              <Psu psu={psu} />
            </group>
          </Hoverable>
        </InstallAnim>
      )}

      {sataDrive && (
        <InstallAnim part="drive">
          <Hoverable info={describeStorage(sataDrive)}>
            <group {...driveAt}>{driveForm === '3.5in' ? <Hdd35 drive={sataDrive} /> : <Ssd25 drive={sataDrive} />}</group>
          </Hoverable>
        </InstallAnim>
      )}

      <LessonScrews inputs={screwInputs} />

      {cables && <Cables inputs={cableInputs} />}
    </Motherboard>
  );
});

/**
 * Thermal paste on the CPU's heatspreader for maintenance steps: an uneven
 * dried layer to clean off, or a fresh pea-sized dot. Reads the step through
 * context, so the board doesn't re-render.
 */
function CpuPaste({ center, z }: { center: [number, number]; z: number }) {
  const paste = useContext(PasteContext);
  if (!paste) return null;
  return (
    <group position={[center[0], center[1], z]}>
      {paste === 'old' ? (
        // Dried paste: squashed flat into a rough patch, thicker in the middle.
        <>
          <RBox size={[30, 28, 0.25]} position={[0, 0, 0.12]} material="driedPaste" radius={0.12} />
          <RBox size={[18, 20, 0.5]} position={[1, -1, 0.25]} material="driedPaste" radius={0.24} />
        </>
      ) : (
        <mesh position={[0, 0, 0.9]} scale={[2.5, 2.5, 1]} material={materials.paste}>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
      )}
    </group>
  );
}

/** Left edge of the bench column to the right of the board, clear of an overhanging GPU. */
function benchColumnX(layout: MotherboardLayout, gpuLength: number | undefined) {
  const slot = layout.pcie[0];
  const gpuEnd = gpuLength && slot ? slot.center[0] - slot.length / 2 - BRACKET_TO_FINGERS + gpuLength : -Infinity;
  return Math.max(layout.width / 2, gpuEnd) + 30;
}

function psuPlacement([L, H, W]: [number, number, number], layout: MotherboardLayout, frame: CaseFrame | null, benchX: number): Placement {
  if (!frame) {
    // On the bench: fan toward the table, cable end facing the board (-X), width along Y.
    return { position: [benchX + L / 2, layout.height / 2 - 20 - W / 2, BENCH_TABLE_Z + H / 2], rotation: [-HALF_PI, 0, Math.PI] };
  }
  const zc = (frame.tray + frame.z1) / 2;
  // Front-mounted PSUs are turned round (about Y) so their cable end faces the board.
  if (frame.sff) return { position: [frame.x1 - 8 - L / 2, frame.y1 - 6 - H / 2, zc], rotation: [0, Math.PI, 0] };
  // Bottom rear under the shroud, fan facing the case floor. Cases without room for a
  // shroud (e.g. dual-chamber designs, whose PSU really sits behind the tray) get it front-bottom, clear of the board.
  if (frame.shroudTop === null) return { position: [frame.x1 - 6 - L / 2, frame.y0 + 6 + H / 2, zc], rotation: [0, Math.PI, 0] };
  return { position: [frame.x0 + 4 + L / 2, frame.y0 + 6 + H / 2, zc] };
}

function drivePlacement(form: '2.5in' | '3.5in', layout: MotherboardLayout, frame: CaseFrame | null, benchX: number): Placement {
  const [L, Wd] = DRIVE_SIZE[form];
  if (!frame) {
    const y = layout.height / 2 - (form === '2.5in' ? 210 : 230) - Wd / 2;
    return { position: [benchX + L / 2, y, BENCH_TABLE_Z] };
  }
  const zc = (frame.tray + frame.z1) / 2;
  if (form === '2.5in') {
    // Standing on the PSU shroud against the tray, label toward the window.
    if (frame.shroudTop !== null) return { position: [frame.shroudX1 - 20 - L / 2, frame.shroudTop + Wd / 2 + 1, frame.tray + 1] };
  }
  // Lying flat on the floor: front bay under a shroud, otherwise at the rear (the PSU takes the
  // front), turned so the SATA ports face into the case rather than the rear wall.
  if (frame.shroudTop !== null) return { position: [frame.x1 - 10 - L / 2, frame.y0 + 4, zc], rotation: [-HALF_PI, 0, 0] };
  return { position: [frame.x0 + 6 + L / 2, frame.y0 + 4, zc], rotation: [-HALF_PI, 0, Math.PI] };
}

/** AIO radiator (case top, or flat behind the board on the bench) and the two tubes to the pump. */
function AioLoop({ radiatorMm, layout, frame, pumpBase }: { radiatorMm: number; layout: MotherboardLayout; frame: CaseFrame | null; pumpBase: number }) {
  const spec = radiatorSpec(radiatorMm);
  const placement: Placement = useMemo(() => {
    if (!frame) return { position: [0, layout.height / 2 + 30 + spec.width / 2, BENCH_TABLE_Z], rotation: [-HALF_PI, 0, 0] };
    // Under the top panel: toward the rear when there's room, centred when it's tight.
    const room = frame.x1 - frame.x0 - 4 - (spec.length + 8);
    const x = room >= 64 ? Math.min(frame.x0 + 32 + spec.length / 2, frame.x1 - 32 - spec.length / 2) : (frame.x0 + frame.x1) / 2 + 4;
    return { position: [x, frame.y1 - 3, (frame.tray + frame.z1) / 2] };
  }, [frame, layout.height, spec.length, spec.width]);

  const tubes = useMemo(() => {
    const rot = new THREE.Euler(...(placement.rotation ?? [0, 0, 0]));
    const origin = new THREE.Vector3(...placement.position);
    const into = new THREE.Vector3(1, 0, 0).applyEuler(rot);
    const [sx, sy] = layout.socket.center;
    return radiatorPorts(spec).map((port, i) => ({
      from: new THREE.Vector3(sx + PUMP_PORTS[i][0], sy + PUMP_PORTS[i][1], pumpBase + PUMP_PORTS[i][2]),
      to: new THREE.Vector3(...port).applyEuler(rot).add(origin),
      into,
    }));
  }, [placement, layout.socket.center, spec, pumpBase]);

  return (
    <>
      <group position={placement.position} rotation={placement.rotation}>
        <Radiator spec={spec} />
      </group>
      {tubes.map((t, i) => (
        <Tube key={i} from={t.from} fromDir={UP_Y} to={t.to} toDir={t.into} />
      ))}
    </>
  );
}

const UP_Y = new THREE.Vector3(0, 1, 0);

