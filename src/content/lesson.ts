import type { PartKey, ResolvedBuild } from '../data/build';
import type { HeaderKind, MotherboardLayout } from '../models/motherboard/layout';
import { ramSlots } from '../models/ram/RamModule';

/** What a lesson's text and targets can depend on: the user's build and the board's layout. */
export interface LessonContext {
  build: ResolvedBuild;
  layout: MotherboardLayout;
  /** DIMM slot indices the RAM kit uses (board-maker order). */
  ramSlotIds: number[];
  /** Hover/part id of the first header of a kind, e.g. `header-4`. */
  header: (kind: HeaderKind) => string | undefined;
}

export function lessonContext(build: ResolvedBuild, layout: MotherboardLayout): LessonContext {
  return {
    build,
    layout,
    ramSlotIds: build.ram ? ramSlots(layout.dimms.length, build.ram.modules) : [],
    header: (kind) => {
      const i = layout.headers.findIndex((h) => h.kind === kind);
      return i >= 0 ? `header-${i}` : undefined;
    },
  };
}

/** A value fixed in the content, or computed from the build. */
export type Dyn<T> = T | ((ctx: LessonContext) => T);
export const resolve = <T>(v: Dyn<T>, ctx: LessonContext): T => (typeof v === 'function' ? (v as (c: LessonContext) => T)(ctx) : v);

/**
 * Parts that appear in the 3D stage: catalog categories, plus the cables, and
 * `drive` for a SATA drive (which goes in much later than an NVMe `storage` drive).
 */
export type StagePart = PartKey | 'cables' | 'drive';

/** What the 3D shows while a lesson is open. Parts are added in build order. */
export interface AssemblyStage {
  visible: StagePart[];
  /** Bench layout until the board is mounted; the case layout after. */
  inCase: boolean;
}

/** Where a step's screws are; the 3D scene works out their exact positions from the build. */
export type ScrewSite = 'm2-heatsink' | 'cooler' | 'board' | 'psu' | 'slot-covers' | 'gpu-bracket' | 'drive';

export interface ScrewAction {
  site: ScrewSite;
  /** `out` = loosen and remove (anticlockwise); `in` = drive in and tighten (clockwise). */
  action: 'in' | 'out';
}

export interface LessonStep {
  text: Dyn<string>;
  /** Screws this step loosens or tightens; animated with a screwdriver at their real spots. */
  screws?: ScrewAction;
  /** A part that's been taken off and is sitting to one side during this step. */
  aside?: 'm2-heatsink';
  /** CPU socket state: `opening`/`closing` animate the lever and load plate. */
  socket?: 'open' | 'opening' | 'closing';
  /** Latches on the RAM kit's slots; `closing` on a step that installs RAM waits for the sticks to land. */
  latches?: 'open' | 'opening' | 'closing';
  /**
   * Cables this step plugs in, by key prefix (`atx24`, `eps`, `gpu`, `sata-power`, `sata-data`).
   * A cable appears in the 3D once a step (in this or an earlier lesson) plugs it in.
   */
  plugs?: string[];
  /** Retention clip on the top x16 slot; `closing` on a step that installs the GPU waits for the card to land. */
  pcieLatch?: 'open' | 'opening' | 'closing';
  /** Part this step puts in; it animates into place when the step is selected. */
  installs?: StagePart;
  /** Part this step takes out; it lifts away, and stays out until a later step `installs` it again. */
  removes?: StagePart;
  /** Thermal paste shown on the CPU: dried `old` paste to clean off, or a fresh `new` dot. */
  paste?: 'old' | 'new';
  /** Compressed air blown at these parts (hover ids); `fans` adds the "hold fans still" reminder. */
  air?: { targets: Dyn<string[]>; fans?: boolean };
  /** Part ids (hover ids: `socket`, `dimm-1`, `cpu`, `cable-atx24`…) to frame with the camera. */
  focus?: Dyn<string[]>;
  /** Part ids to outline. Defaults to `focus`. */
  highlight?: Dyn<string[]>;
  /** Wiring node whose traces to show (the click-to-explore overlay). */
  wiring?: string;
}

export interface LessonEntry {
  id: string;
  track: TrackId;
  title: string;
  /** One-line goal at the top of the sheet. */
  goal: Dyn<string>;
  /** Build parts the lesson is about; missing ones get a "pick one" prompt. */
  needs: PartKey[];
  tools?: string[];
  stage: AssemblyStage;
  steps: LessonStep[];
  /** "Watch out" notes: the common mistakes. */
  gotchas: Dyn<string[]>;
}

export type TrackId = 'plan' | 'assemble' | 'power' | 'maintain';
