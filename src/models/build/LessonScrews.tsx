import { useContext, useMemo } from 'react';
import * as THREE from 'three';
import type { Cooler, Gpu, Psu } from '../../data/catalog';
import type { MotherboardLayout } from '../motherboard/layout';
import type { CaseFrame } from '../case/Case';
import { cpuTopZ } from '../cpu/Cpu';
import { gpuHeight } from '../gpu/Gpu';
import { psuSize } from '../psu/Psu';
import { DRIVE_SIZE } from '../storage/Storage';
import { AsideContext, ScrewAnimation, ScrewContext, type ScrewSpot } from '../../scene/ScrewAnimation';
import { HeatsinkAction, HeatsinkAside } from './HeatsinkAction';
import type { ScrewSite } from '../../content/lesson';
import type { V3 } from '../shared/primitives';

type Placement = { position: V3; rotation?: V3 };

export interface ScrewInputs {
  layout: MotherboardLayout;
  frame: CaseFrame | null;
  socket?: string;
  cooler?: Cooler;
  psu?: { part: Psu; placement: Placement };
  gpu?: { part: Gpu; origin: V3 };
  drive?: { placement: Placement; form: '2.5in' | '3.5in' };
}

const SLOT_PITCH = 20.32;

/** Converts a point/direction from a part's own frame to the board frame. */
function inFrame(p: Placement, local: V3, dir: V3): { position: V3; axis: V3 } {
  const e = new THREE.Euler(...(p.rotation ?? [0, 0, 0]));
  return {
    position: new THREE.Vector3(...local).applyEuler(e).add(new THREE.Vector3(...p.position)).toArray() as V3,
    axis: new THREE.Vector3(...dir).applyEuler(e).toArray() as V3,
  };
}

/** Where each kind of screw is on this build. Empty when the part isn't there (e.g. PSU screws without a case). */
export function screwSpots(site: ScrewSite, b: ScrewInputs): ScrewSpot[] {
  const { layout } = b;
  const up: V3 = [0, 0, 1];
  const m2 = layout.m2[0];
  switch (site) {
    case 'm2-heatsink':
      // On this model the heatsink's screw also holds the drive down.
      return m2 ? [{ position: [m2.center[0] + 37.5, m2.center[1], 5.2], axis: up, size: 'm2', onPart: true }] : [];
    case 'cooler': {
      if (!b.cooler || !b.socket) return [];
      const [sx, sy] = layout.socket.center;
      const z = cpuTopZ(b.socket);
      const tower = b.cooler.type === 'Air' && (b.cooler.heightMm ?? 0) >= 100;
      if (tower) return [-1, 1].map((s) => ({ position: [sx + s * 40, sy, z + 9] as V3, axis: up, size: 'case' as const }));
      // Low-profile and AIO pumps: four corner screws, tightened in diagonal pairs.
      const d = b.cooler.type === 'AIO' ? 30 : 40;
      const ox = b.cooler.type === 'AIO' ? 0 : -6;
      return ([[1, 1], [-1, -1], [1, -1], [-1, 1]] as const).map(([x, y]) => ({ position: [sx + ox + x * d, sy + y * d, z + 4] as V3, axis: up, size: 'case' as const }));
    }
    case 'board':
      return layout.holes.map(([x, y]) => ({ position: [x, y, 0] as V3, axis: up, size: 'case' as const }));
    case 'psu': {
      if (!b.psu || !b.frame) return [];
      const [L, H, W] = psuSize(b.psu.part);
      return ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([y, z]) => ({
        ...inFrame(b.psu!.placement, [-L / 2 - 0.5, y * (H / 2 - 10), z * (W / 2 - 12)], [-1, 0, 0]),
        size: 'case' as const,
      }));
    }
    case 'slot-covers':
    case 'gpu-bracket': {
      // One screw per slot the card covers, on the bracket tabs at the card's top edge.
      const slot = layout.pcie[0];
      if (!slot) return [];
      const slots = b.gpu ? Math.ceil(b.gpu.part.slots) : 2;
      const x = slot.center[0] - slot.length / 2 - 42 - 3;
      const top = 3 + (b.gpu ? gpuHeight(b.gpu.part) : 118) + 4;
      return Array.from({ length: slots }, (_, k) => ({ position: [x, slot.center[1] - 9 - k * SLOT_PITCH, top] as V3, axis: up, size: 'case' as const }));
    }
    case 'drive': {
      if (!b.drive || !b.frame) return [];
      const [L, Wd, T] = DRIVE_SIZE[b.drive.form];
      // Side mounting holes on the long edge that faces the open side of the case.
      const side = b.drive.form === '2.5in' ? 1 : -1;
      return [-1, 1].map((s) => ({
        ...inFrame(b.drive!.placement, [s * (L / 2 - 28), side * (Wd / 2 + 0.3), T / 2], [0, side, 0]),
        size: 'case' as const,
      }));
    }
  }
}

/** The current lesson step's screws, if any. Reads the step from context, so the board doesn't re-render. */
export function LessonScrews({ inputs }: { inputs: ScrewInputs }) {
  const action = useContext(ScrewContext);
  const aside = useContext(AsideContext);
  const spots = useMemo(() => (action ? screwSpots(action.site, inputs) : []), [action, inputs]);
  if (!action && aside === 'm2-heatsink' && inputs.layout.m2[0]) return <HeatsinkAside center={inputs.layout.m2[0].center} />;
  if (!action || spots.length === 0) return null;
  // The M.2 heatsink comes off (or goes back on) with its screw.
  if (action.site === 'm2-heatsink') return <HeatsinkAction center={inputs.layout.m2[0].center} action={action.action} />;
  return <ScrewAnimation spots={spots} action={action.action} />;
}
