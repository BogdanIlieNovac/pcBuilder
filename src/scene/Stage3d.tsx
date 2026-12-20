import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import type { BuildIds, ResolvedBuild } from '../data/build';
import type { AssemblyStage } from '../content/lesson';
import { PcBuild } from '../models/build/PcBuild';
import { themeStore } from '../app/stores';
import { CableContext, InstallContext, LatchContext, PasteContext, PcieLatchContext, SocketContext, type LatchState, type OpenState, type SocketState } from './InstallAnim';
import { AsideContext, ScrewContext } from './ScrewAnimation';
import type { ScrewAction } from '../content/lesson';
import { Studio } from './Studio';
import { AirBlower } from './AirBlower';
import { useQuality } from './quality';
import s from './Stage3d.module.css';

/** The page background colour, re-read when the theme or the OS colour scheme changes. */
export function useBackground() {
  const theme = themeStore.use();
  const [bg, setBg] = useState('#0c0e11');
  useEffect(() => {
    const read = () => {
      try {
        setBg(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0c0e11');
      } catch {
        // keep the default
      }
    };
    read();
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', read);
    } catch {
      // ignore
    }
    return () => mq?.removeEventListener('change', read);
  }, [theme]);
  return bg;
}

type LatchInput = { state: OpenState; slots: number[]; delay?: number };

/** Latch context value, memoised by content: callers build a new object each render. */
function useLatchState(input: LatchInput | undefined, replay: number): LatchState {
  const key = input ? `${input.state}|${input.slots.join(',')}|${input.delay ?? 0}` : '';
  return useMemo(
    () => ({ state: input?.state ?? 'closed', slots: input?.slots ?? [], delay: input?.delay ?? 0, replay }),
    // Keyed by value (`key`), not by the input object's identity.
    [key, replay],
  );
}

/**
 * The 3D build, used by every screen. `stage` limits it to the parts a lesson
 * has reached; `installing`/`replay` animate one part in; `focus` frames parts.
 * Children render over the canvas (callouts, panels).
 */
export function Stage3d({
  ids,
  build,
  stage,
  installing,
  removing,
  paste,
  replay = 0,
  focus,
  screws,
  aside,
  socket = 'closed',
  latches,
  pcieLatch,
  cables,
  air,
  perf = false,
  className = '',
  children,
}: {
  ids: BuildIds;
  build: ResolvedBuild;
  stage?: AssemblyStage;
  installing?: string;
  /** Part the step takes out; it lifts away. */
  removing?: string;
  /** Thermal paste on the CPU for the step. */
  paste?: 'old' | 'new';
  replay?: number;
  focus?: string[];
  /** The lesson step's screws to animate. */
  screws?: ScrewAction;
  /** A part set aside during the lesson step. */
  aside?: string;
  /** CPU socket lever/plate state for the lesson step. */
  socket?: SocketState;
  /** RAM latch state for the given slots; `delay` (s) holds a close until the sticks land. */
  latches?: LatchInput;
  /** PCIe slot clip state, same shape as `latches`. */
  pcieLatch?: LatchInput;
  /** Lesson cable state: which cables are in so far, and which this step plugs in. */
  cables?: { shown: string[]; plugging: string[] };
  /** Compressed air at these part ids. */
  air?: { ids: string[]; fans?: boolean };
  perf?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const background = useBackground();
  const quality = useQuality();
  const install = useMemo(() => ({ installing, removing, replay }), [installing, removing, replay]);
  const socketState = useMemo(() => ({ state: socket, replay }), [socket, replay]);
  const latchState = useLatchState(latches, replay);
  const pcieLatchState = useLatchState(pcieLatch, replay);
  const cableKey = cables ? `${cables.shown.join(',')}|${cables.plugging.join(',')}` : '';
  const cableState = useMemo(
    () => (cables ? { shown: cables.shown, plugging: cables.plugging, replay } : { plugging: [], replay }),
    // Keyed by value (`cableKey`), not by the input object's identity.
    [cableKey, replay],
  );
  const buildKey = [...Object.values(ids), stage ? `${stage.visible.join(',')}:${stage.inCase}` : 'all'].join('|');
  return (
    <div className={`${s.stage} ${className}`}>
      {/* Own stacking context: trace labels (drei <Html>) stay above the 3D view but below page UI. */}
      <Canvas
        className={s.canvas}
        frameloop="demand"
        shadows={quality.shadows ? 'soft' : false}
        dpr={quality.dpr}
        performance={{ min: quality.regressMin }}
        gl={{ antialias: false }}
        camera={{ position: [0.16, 0.3, 0.34], fov: 30, near: 0.01, far: 10 }}
      >
        <InstallContext.Provider value={install}>
          <ScrewContext.Provider value={screws}>
            <AsideContext.Provider value={aside}>
              <SocketContext.Provider value={socketState}>
                <LatchContext.Provider value={latchState}>
                  <PcieLatchContext.Provider value={pcieLatchState}>
                    <CableContext.Provider value={cableState}>
                      <PasteContext.Provider value={paste}>
                        <Studio buildKey={buildKey} focus={focus} background={background} perf={perf}>
                          <PcBuild build={build} stage={stage} />
                          {air && air.ids.length > 0 && <AirBlower ids={air.ids} fans={air.fans} />}
                        </Studio>
                      </PasteContext.Provider>
                    </CableContext.Provider>
                  </PcieLatchContext.Provider>
                </LatchContext.Provider>
              </SocketContext.Provider>
            </AsideContext.Provider>
          </ScrewContext.Provider>
        </InstallContext.Provider>
      </Canvas>
      {children}
    </div>
  );
}
