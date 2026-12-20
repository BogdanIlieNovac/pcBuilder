import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import type { Gpu, Psu, Storage } from '../../data/catalog';
import { Hoverable, type PartInfo } from '../../scene/hover';
import type { MotherboardLayout } from '../motherboard/layout';
import type { CaseFrame } from '../case/Case';
import { psuCablePort, psuSize } from '../psu/Psu';
import { gpuPowerSockets, gpuThickness } from '../gpu/Gpu';
import { drivePorts } from '../storage/Storage';
import { materials, type MaterialName } from '../shared/materials';
import { RBox, type V3 } from '../shared/primitives';
import { CableContext, ShadowRefreshContext } from '../../scene/InstallAnim';
import { ease } from '../../scene/ScrewAnimation';
import { useAnimationFrame } from '../../scene/frameBudget';

// Power and SATA cables, in the motherboard's millimetre frame. Each cable is
// a ribbon of individual sleeved wires following a smooth route: out of the
// PSU, along the tray (or table), up a column beside the board where the
// case's grommets are, then into the connector from above.

export interface Placement {
  position: V3;
  rotation?: V3;
}

interface Plug {
  position: V3;
  size: V3;
  rotation?: V3;
}

interface CableSpec {
  key: string;
  info: PartInfo;
  /** Route control points, from the source (PSU / board) to the device end. */
  points: THREE.Vector3[];
  /** Direction the wires fan out across at the device end, matching the connector's pin rows. */
  endLateral: THREE.Vector3;
  strands: number;
  pitch: number;
  radius: number;
  material: MaterialName;
  plugs: Plug[];
}

export interface CableInputs {
  layout: MotherboardLayout;
  frame: CaseFrame | null;
  floorZ: number;
  psu?: { part: Psu; placement: Placement };
  gpu?: { part: Gpu; origin: V3 };
  drive?: { part: Storage; placement: Placement; form: '2.5in' | '3.5in' };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Z_DOWN = v(0, 0, -1);
const X_AXIS = v(1, 0, 0);
const Y_AXIS = v(0, 1, 0);
/** Plugs on board/GPU connectors are 9 mm tall; wires leave from their top. */
const PLUG_H = 9;
/** Spacing between cables sharing the routing column beside the board. */
const LANE = 12;

function place(local: V3, p: Placement): THREE.Vector3 {
  return v(...local).applyEuler(new THREE.Euler(...(p.rotation ?? [0, 0, 0]))).add(v(...p.position));
}
function turn(dir: THREE.Vector3, p: Placement): THREE.Vector3 {
  return dir.clone().applyEuler(new THREE.Euler(...(p.rotation ?? [0, 0, 0])));
}

/** Route: leave `start` along `startDir`, pass the `vias`, arrive at `end` travelling along `endDir`. */
function route(start: THREE.Vector3, startDir: THREE.Vector3, vias: THREE.Vector3[], end: THREE.Vector3, endDir: THREE.Vector3) {
  return [start, start.clone().addScaledVector(startDir, 18), ...vias, end.clone().addScaledVector(endDir, -22), end];
}

export function cableSpecs({ layout, frame, floorZ, psu, gpu, drive }: CableInputs): CableSpec[] {
  const specs: CableSpec[] = [];
  const sideX = layout.width / 2 + 16;
  const boardTop = layout.height / 2;
  let lane = 0;
  let socket = 0;

  // PSU end of cable: start point, direction, and the plug in the PSU socket (modular units).
  const fromPsu = (mainCable: boolean) => {
    if (!psu) return null;
    const port = psuCablePort(psu.part, socket, mainCable);
    if (port.socket) socket++;
    const [, H, W] = psuSize(psu.part);
    const dir = turn(X_AXIS, psu.placement);
    const at = place(port.position, psu.placement);
    const plugs: Plug[] = port.socket
      ? [{ position: place([port.position[0] + 5, port.position[1], port.position[2]], psu.placement).toArray() as V3, size: [10, H * 0.18 + 1, W * 0.13 + 1], rotation: psu.placement.rotation }]
      : [];
    return { start: at.addScaledVector(dir, port.socket ? 10 : 0), dir, plugs };
  };

  const column = () => sideX + lane++ * LANE;

  // 24-pin ATX: two rows of 12 along the board's Y.
  const atx = fromPsu(true);
  if (atx) {
    const [ax, ay] = layout.atx24;
    const x = column();
    specs.push({
      key: 'atx24',
      info: { id: 'cable-atx24', node: 'atx24', title: '24-pin ATX power cable', lines: ['Main power from the PSU to the motherboard'] },
      points: route(atx.start, atx.dir, [v(x, atx.start.y, floorZ), v(x, ay, floorZ), v(x, ay, 34)], v(ax, ay, 13 + PLUG_H), Z_DOWN),
      endLateral: Y_AXIS,
      strands: 12,
      pitch: 4.2,
      radius: 1.9,
      material: 'cableSleeve',
      plugs: [...atx.plugs, { position: [ax, ay, 13 + PLUG_H / 2], size: [10.6, 52.6, PLUG_H] }],
    });
  }

  // 8-pin EPS: up the column, along the board's top edge, down into the connector.
  layout.eps.forEach(([ex, ey], i) => {
    const from = fromPsu(true);
    if (!from) return;
    const x = column();
    const runY = boardTop + 16 + i * LANE;
    specs.push({
      key: `eps-${i}`,
      info: { id: `cable-eps-${i}`, node: 'eps', title: '8-pin EPS CPU power cable', lines: ['12 V from the PSU to the CPU power stages'] },
      points: route(from.start, from.dir, [v(x, from.start.y, floorZ), v(x, runY, floorZ), v(ex, runY, floorZ), v(ex, runY, 36)], v(ex, ey, 13 + PLUG_H), Z_DOWN),
      endLateral: X_AXIS,
      strands: 4,
      pitch: 4.2,
      radius: 1.9,
      material: 'cableSleeve',
      plugs: [...from.plugs, { position: [ex, ey, 13 + PLUG_H / 2], size: [18.8, 10.6, PLUG_H] }],
    });
  });

  // GPU power: up the column on the fan side of the card, over its top edge, down into each socket.
  if (gpu) {
    // Just past the card's fan side, but never below the case floor.
    const below = Math.max(gpu.origin[1] - gpuThickness(gpu.part) - 14, frame ? frame.y0 + 10 : -Infinity);
    gpuPowerSockets(gpu.part).forEach((s, i) => {
      const from = fromPsu(false);
      if (!from) return;
      const at = v(gpu.origin[0] + s.position[0], gpu.origin[1] + s.position[1], gpu.origin[2] + s.position[2]);
      // Arch over the card's top edge, staying inside the case's open side.
      const top = Math.max(at.z + PLUG_H + 8, Math.min(at.z + PLUG_H + 26, frame ? frame.z1 - 4 : Infinity));
      const x = column();
      const micro = s.cols === 6;
      specs.push({
        key: `gpu-${i}`,
        info: {
          id: `cable-gpu-${i}`,
          node: 'pcie-0',
          title: `${s.kind} GPU power cable`,
          lines: ['Feeds the graphics card straight from the PSU', `${gpu.part.tdpW} W card: the slot supplies up to 75 W, these cables the rest`],
        },
        points: route(from.start, from.dir, [v(x, from.start.y, floorZ), v(x, below, floorZ), v(x, below, top), v(at.x, below, top), v(at.x, at.y, top)], at.clone().setZ(at.z + PLUG_H), Z_DOWN),
        endLateral: X_AXIS,
        strands: s.cols,
        pitch: s.pitch,
        radius: micro ? 1.3 : 1.9,
        material: 'cableSleeve',
        plugs: [...from.plugs, { position: [at.x, at.y, at.z + PLUG_H / 2], size: [s.cols * s.pitch + 2, 2 * s.pitch + 2, PLUG_H] }],
      });
    });
  }

  // SATA drive: data from the board's SATA port, power from the PSU.
  if (drive) {
    const ports = drivePorts(drive.form);
    const into = turn(X_AXIS, drive.placement);
    const lat = turn(Y_AXIS, drive.placement);
    const endOf = (p: V3) => place([p[0] - 8, p[1], p[2]], drive.placement);
    const drivePlug = (p: V3, width: number): Plug => ({
      position: place([p[0] - 4, p[1], p[2]], drive.placement).toArray() as V3,
      size: [8, width, 5],
      rotation: drive.placement.rotation,
    });

    const [sx, sy] = layout.sata[0];
    const dataStart = v(sx + 5.5 + 8, sy, 3.6);
    const dataEnd = endOf(ports.data);
    const x = column();
    specs.push({
      key: 'sata-data',
      info: { id: 'cable-sata-data', node: 'sata', title: 'SATA data cable', lines: ['6 Gb/s link from the motherboard (chipset) to the drive'] },
      points: route(dataStart, X_AXIS, [v(x, sy, floorZ), v(x, dataEnd.y, floorZ)], dataEnd, into),
      endLateral: lat,
      strands: 4,
      pitch: 1.8,
      radius: 0.8,
      material: 'sataData',
      plugs: [{ position: [sx + 5.5 + 4, sy, 3.6], size: [8, 9, 6] }, drivePlug(ports.data, 12)],
    });

    const from = fromPsu(false);
    if (from) {
      const powerEnd = endOf(ports.power);
      const px = column();
      specs.push({
        key: 'sata-power',
        info: { id: 'cable-sata-power', node: null, title: 'SATA power cable', lines: ['3.3 / 5 / 12 V from the PSU to the drive'] },
        points: route(from.start, from.dir, [v(px, from.start.y, floorZ), v(px, powerEnd.y, floorZ)], powerEnd, into),
        endLateral: lat,
        strands: 5,
        pitch: 2.2,
        radius: 0.9,
        material: 'cableSleeve',
        plugs: [...from.plugs, drivePlug(ports.power, 24)],
      });
    }
  }

  return specs;
}

/**
 * Straight runs joined by rounded corners. Unlike a spline through the same
 * points, a corner curve stays inside the corner, so cables that run along the
 * tray or table never dip through it.
 */
export function cablePath(points: THREE.Vector3[], radius = 18): THREE.CurvePath<THREE.Vector3> {
  const pts = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]) > 0.01);
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cursor = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]];
    const toA = a.clone().sub(p);
    const toB = b.clone().sub(p);
    const p1 = p.clone().addScaledVector(toA.normalize(), Math.min(radius, a.distanceTo(p) / 2));
    const p2 = p.clone().addScaledVector(toB.normalize(), Math.min(radius, b.distanceTo(p) / 2));
    if (cursor.distanceTo(p1) > 0.01) path.add(new THREE.LineCurve3(cursor, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, p, p2));
    cursor = p2;
  }
  path.add(new THREE.LineCurve3(cursor, pts[pts.length - 1]));
  return path;
}

const UP = new THREE.Vector3(0, 0, 1);

/** How far the plug starts above its socket, and how much of the cable bends with it (mm). */
const PLUG_LIFT = 28;
const PLUG_TAIL = 70;
const PLUG_SECONDS = 0.7;

/**
 * One merged mesh for all the cable's wires. The ribbon lies flat on the
 * tray/table along horizontal runs, and is carried back from the device end so
 * it lines up with the connector's pins where it plugs in.
 *
 * A morph target lifts the device end of every wire (fading out over the last
 * PLUG_TAIL mm): influence 1 = plug held above the socket, 0 = plugged in.
 */
function cableGeometry(spec: CableSpec): { geometry: THREE.BufferGeometry; lift: THREE.Vector3 } {
  const curve = cablePath(spec.points);
  const N = Math.max(48, Math.round(curve.getLength() / 4));
  const pts = curve.getSpacedPoints(N);
  const tangents = pts.map((_, i) => curve.getTangentAt(i / N).normalize());
  const orth = (l: THREE.Vector3, t: THREE.Vector3) => {
    const p = l.clone().addScaledVector(t, -l.dot(t));
    return p.lengthSq() > 1e-6 ? p.normalize() : null;
  };
  const lateral: THREE.Vector3[] = new Array(N + 1);
  lateral[N] = orth(spec.endLateral, tangents[N]) ?? new THREE.Vector3().crossVectors(tangents[N], UP).normalize();
  for (let i = N - 1; i >= 0; i--) {
    const t = tangents[i];
    const carried = orth(lateral[i + 1], t) ?? lateral[i + 1];
    // Horizontal runs: spread the wires across the run, flat against the surface.
    const flat = new THREE.Vector3().crossVectors(UP, t);
    const w = THREE.MathUtils.clamp((0.9 - Math.abs(t.dot(UP))) / 0.6, 0, 1) * (flat.lengthSq() > 1e-6 ? 1 : 0);
    if (w > 0 && flat.normalize().dot(carried) < 0) flat.negate();
    lateral[i] = orth(carried.multiplyScalar(1 - w).addScaledVector(flat, w), t) ?? carried;
  }

  // The plug comes in along the route's last leg, so it's held back along the reverse of it.
  const n = spec.points.length;
  const lift = spec.points[n - 2].clone().sub(spec.points[n - 1]).normalize();
  const RADIAL = 6;

  const strands = Array.from({ length: spec.strands }, (_, k) => {
    const off = (k - (spec.strands - 1) / 2) * spec.pitch;
    const strand = new THREE.CatmullRomCurve3(pts.map((p, i) => p.clone().addScaledVector(lateral[i], off)));
    const geo = new THREE.TubeGeometry(strand, N, spec.radius, RADIAL, false);
    const length = strand.getLength();
    const pos = geo.attributes.position;
    const lifted = new Float32Array(pos.array.length);
    for (let v = 0; v < pos.count; v++) {
      const ring = Math.floor(v / (RADIAL + 1));
      const fromEnd = (1 - ring / N) * length;
      const w = THREE.MathUtils.smootherstep(1 - fromEnd / PLUG_TAIL, 0, 1);
      lifted[v * 3] = pos.getX(v) + lift.x * PLUG_LIFT * w;
      lifted[v * 3 + 1] = pos.getY(v) + lift.y * PLUG_LIFT * w;
      lifted[v * 3 + 2] = pos.getZ(v) + lift.z * PLUG_LIFT * w;
    }
    geo.morphAttributes.position = [new THREE.Float32BufferAttribute(lifted, 3)];
    return geo;
  });
  const geometry = mergeGeometries(strands, false) ?? strands[0];
  if (geometry !== strands[0]) strands.forEach((g) => g.dispose());
  return { geometry, lift };
}

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * A cable, shown once a lesson has reached it and plugged in when its step comes
 * up: the plug pushes down into the socket and the end of the cable bends with
 * it. Not baked (its end moves); its wires are already one mesh.
 */
function Cable({ spec }: { spec: CableSpec }) {
  const { shown, plugging, replay } = useContext(CableContext);
  const refreshShadows = useContext(ShadowRefreshContext);
  const invalidate = useThree((s) => s.invalidate);
  const nextFrame = useAnimationFrame();
  const visible = !shown || shown.some((p) => spec.key.startsWith(p));
  const plugs = visible && plugging.some((p) => spec.key.startsWith(p));
  const { geometry, lift } = useMemo(() => cableGeometry(spec), [spec]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const wires = useRef<THREE.Mesh>(null);
  const endPlug = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const apply = (k: number) => {
    if (wires.current?.morphTargetInfluences) wires.current.morphTargetInfluences[0] = k;
    endPlug.current?.position.copy(lift).multiplyScalar(PLUG_LIFT * k);
  };

  useLayoutEffect(() => {
    const animate = plugs && !reducedMotion();
    start.current = animate ? performance.now() : null;
    apply(animate ? 1 : 0);
    invalidate();
    // Pose only changes with the step (plugs/replay) or a rebuilt geometry.
  }, [plugs, replay, geometry, invalidate]);

  useFrame(() => {
    if (start.current === null) return;
    const t = Math.min(1, (performance.now() - start.current) / 1000 / PLUG_SECONDS);
    apply(1 - ease(t));
    if (t < 1) nextFrame();
    else {
      start.current = null;
      refreshShadows();
    }
  });

  // Shadows are rendered once per build; redo them when a cable appears or goes.
  useEffect(() => refreshShadows(), [visible, refreshShadows]);

  if (!visible) return null;
  const devicePlug = spec.plugs[spec.plugs.length - 1];
  return (
    <Hoverable info={spec.info}>
      <group userData={{ noBake: true }}>
        <mesh ref={wires} geometry={geometry} material={materials[spec.material]} morphTargetInfluences={[0]} />
        {spec.plugs.slice(0, -1).map((p, i) => (
          <RBox key={i} size={p.size} position={p.position} rotation={p.rotation} material="blackPlastic" radius={0.6} />
        ))}
        <group ref={endPlug}>
          <RBox size={devicePlug.size} position={devicePlug.position} rotation={devicePlug.rotation} material="blackPlastic" radius={0.6} />
        </group>
      </group>
    </Hoverable>
  );
}

/** `inputs` should be memoised (PcBuild does), so routes and geometry rebuild only when the build changes. */
export function Cables({ inputs }: { inputs: CableInputs }) {
  const specs = useMemo(() => cableSpecs(inputs), [inputs]);
  return (
    <>
      {specs.map((s) => (
        <Cable key={s.key} spec={s} />
      ))}
    </>
  );
}
