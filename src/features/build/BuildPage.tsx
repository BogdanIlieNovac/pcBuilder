import { useMemo, useState } from 'react';
import {
  caseMismatch,
  cases,
  coolerMismatch,
  coolers,
  cpuFits,
  cpus,
  gpuMismatch,
  gpus,
  motherboards,
  psuMismatch,
  psus,
  ram as ramKits,
  ramFits,
  storage as drives,
  storageMismatch,
} from '../../data/catalog';
import type { BuildIds } from '../../data/build';
import { qualityStore, setPart, useBuild } from '../../app/stores';
import { QUALITY, resolveTier } from '../../scene/quality';
import { FanSpinContext } from '../../models/gpu/Gpu';
import { ConnectionsPanel } from '../../models/motherboard/ConnectionsPanel';
import { Stage3d } from '../../scene/Stage3d';
import { BuildProgress, type BuildStep } from '../../ui/BuildProgress';
import { ButtonLink } from '../../ui/Button';
import { Icon, type IconName } from '../../ui/Icon';
import { StateGlyph } from '../../ui/StateGlyph';
import s from './build.module.css';

const NONE = 'none';
const named = (p: { brand: string; name: string }) => (p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`);

function perfEnabled(): boolean {
  try {
    return new URLSearchParams(window.location.hash.split('?')[1] ?? window.location.search).has('perf');
  } catch {
    return false;
  }
}

interface Category {
  key: keyof BuildIds;
  label: string;
  icon: IconName;
  options: { id: string; text: string }[];
  /** One-line summary of the picked part. */
  spec?: string;
  /** Shown instead of the compatible count, e.g. when another part must come first. */
  empty?: string;
}

export function BuildPage() {
  const { ids, build } = useBuild();
  const { board, cpu, cooler, ram: kit, gpu, storage, psu, case: pcCase } = build;
  const [note, setNote] = useState<string | null>(null);
  const [spinFans, setSpinFans] = useState(() => QUALITY[resolveTier(qualityStore.get())].spinFans);
  const [perf] = useState(perfEnabled);

  const change = (key: keyof BuildIds, value: string) => {
    const removed = setPart(key, key !== 'board' && value === NONE ? null : value);
    setNote(removed.length ? `Removed: ${removed.join('; ')}.` : null);
  };

  // Each list shows only parts that fit what's already chosen.
  const categories: Category[] = useMemo(
    () => [
      {
        key: 'board',
        label: 'Motherboard',
        icon: 'board',
        options: motherboards.map((m) => ({ id: m.id, text: named(m) })),
        spec: `${board.formFactor} · ${board.socket} · ${board.chipset} · ${board.memorySlots}× ${board.memoryType} · ${board.m2Slots}× M.2${board.wifi ? ' · Wi-Fi' : ''}`,
      },
      {
        key: 'cpu',
        label: 'CPU',
        icon: 'cpu',
        options: cpus.filter((c) => cpuFits(board, c)).map((c) => ({ id: c.id, text: named(c) })),
        spec: cpu && `${cpu.cores} cores · ${cpu.boostClockGHz} GHz boost · ${cpu.tdpW} W`,
      },
      {
        key: 'cooler',
        label: 'Cooler',
        icon: 'cooler',
        options: coolers
          .filter((c) => !coolerMismatch(board, cpu, pcCase, c))
          .map((c) => ({ id: c.id, text: `${named(c)} · ${c.type === 'AIO' ? `${c.radiatorMm} mm AIO` : `${c.heightMm} mm air`}` })),
        spec: cooler && `Rated ${cooler.ratedTdpW} W`,
        empty: cpu ? undefined : 'pick a CPU first',
      },
      {
        key: 'ram',
        label: 'Memory',
        icon: 'ram',
        options: ramKits.filter((r) => ramFits(board, r)).map((r) => ({ id: r.id, text: named(r) })),
        spec: kit && `${kit.totalCapacityGB} GB · ${kit.speedMTs} MT/s CL${kit.casLatency}`,
      },
      {
        key: 'gpu',
        label: 'Graphics card',
        icon: 'gpu',
        options: gpus.filter((g) => !gpuMismatch(pcCase, g)).map((g) => ({ id: g.id, text: g.name })),
        spec: gpu && `${gpu.vramGB} GB ${gpu.vramType} · ${gpu.tdpW} W · ${gpu.lengthMm} mm`,
      },
      {
        key: 'storage',
        label: 'Storage',
        icon: 'storage',
        options: drives.filter((d) => !storageMismatch(board, d)).map((d) => ({ id: d.id, text: `${named(d)} · ${d.type}` })),
        spec: storage && `${storage.interface} · ${storage.seqReadMBs.toLocaleString()} MB/s`,
      },
      {
        key: 'psu',
        label: 'Power supply',
        icon: 'psu',
        options: psus
          .filter((p) => !psuMismatch(pcCase, p))
          .map((p) => ({ id: p.id, text: `${named(p)} · ${p.wattage} W${gpu && p.wattage < gpu.recommendedPsuW ? ` (below the GPU's ${gpu.recommendedPsuW} W)` : ''}` })),
        spec: psu && `${psu.wattage} W · 80+ ${psu.efficiency} · ${psu.modular === 'None' ? 'non-modular' : `${psu.modular.toLowerCase()} modular`}`,
      },
      {
        key: 'case',
        label: 'Case',
        icon: 'case',
        options: cases.filter((c) => !caseMismatch(board, c)).map((c) => ({ id: c.id, text: `${named(c)} · ${c.type}` })),
        spec: pcCase && `GPU ≤ ${pcCase.maxGpuLengthMm} mm · cooler ≤ ${pcCase.maxCoolerHeightMm} mm`,
      },
    ],
    [board, cpu, cooler, kit, gpu, storage, psu, pcCase],
  );

  const steps: BuildStep[] = categories.map((c) => {
    const part = c.key === 'board' ? board : build[c.key];
    return { key: c.key, label: c.label, done: !!part, detail: part && 'brand' in part ? named(part) : undefined };
  });

  return (
    <div className={s.page}>
      <div className={s.side}>
        <div className={s.head}>
          <h1>Plan your build</h1>
          <p>Each list only shows parts that fit what you’ve already picked.</p>
          <BuildProgress steps={steps} />
        </div>

        <div className={s.list}>
          {note && (
            <div className={s.note} role="status">
              <Icon name="warn" size={18} />
              {note}
            </div>
          )}
          {categories.map((c) => {
            const value = ids[c.key];
            return (
              <label key={c.key} className={s.card}>
                <Icon name={c.icon} />
                <span className={s.cardLabel}>{c.label}</span>
                {c.key === 'board' ? <span className={s.count}>{motherboards.length}</span> : <StateGlyph state={value ? 'done' : 'todo'} size={16} />}
                <select className={s.select} value={value ?? NONE} onChange={(e) => change(c.key, e.target.value)}>
                  {c.key !== 'board' && <option value={NONE}>None{c.empty ? ` (${c.empty})` : ` · ${c.options.length} compatible`}</option>}
                  {c.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.text}
                    </option>
                  ))}
                </select>
                {c.spec && <span className={s.spec}>{c.spec}</span>}
              </label>
            );
          })}
        </div>

        <div className={s.foot}>
          <ButtonLink href="#/lessons/workspace">
            Start assembling <Icon name="arrowRight" size={18} />
          </ButtonLink>
          {gpu && (
            <label className={s.toggle} title="Spinning fans keep the 3D view redrawing (30 fps)">
              <input type="checkbox" checked={spinFans} onChange={(e) => setSpinFans(e.target.checked)} />
              Spin GPU fans
            </label>
          )}
        </div>
      </div>

      <FanSpinContext.Provider value={spinFans}>
        <Stage3d ids={ids} build={build} perf={perf} className={s.stage}>
          <span className={s.hint}>Hover a part for details · click it to see how it’s wired</span>
          <ConnectionsPanel board={board} cpu={cpu} />
        </Stage3d>
      </FanSpinContext.Provider>
    </div>
  );
}
