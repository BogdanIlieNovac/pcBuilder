import { useMemo } from 'react';
import { DEFAULT_CPU_ID, DEFAULT_GPU_ID, DEFAULT_MOTHERBOARD_ID, DEFAULT_RAM_ID, motherboards } from '../data/catalog';
import { resolveBuild, validateBuild, type BuildIds, type PartKey } from '../data/build';
import { createPersistentStore } from './persist';

const PART_KEYS: PartKey[] = ['cpu', 'cooler', 'ram', 'gpu', 'storage', 'psu', 'case'];

const DEFAULT_BUILD: BuildIds = {
  board: DEFAULT_MOTHERBOARD_ID,
  cpu: DEFAULT_CPU_ID,
  cooler: null,
  ram: DEFAULT_RAM_ID,
  gpu: DEFAULT_GPU_ID,
  storage: null,
  psu: null,
  case: null,
};

/** Unknown or incompatible ids from storage or old links are dropped, never trusted. */
function sanitize(raw: unknown): BuildIds {
  const r = (raw ?? {}) as Partial<Record<keyof BuildIds, unknown>>;
  const ids: BuildIds = { ...DEFAULT_BUILD, board: typeof r.board === 'string' && motherboards.some((m) => m.id === r.board) ? r.board : DEFAULT_BUILD.board };
  for (const k of PART_KEYS) if (k in r) ids[k] = typeof r[k] === 'string' ? (r[k] as string) : null;
  const resolved = resolveBuild(ids);
  for (const k of PART_KEYS) if (ids[k] && !resolved[k]) ids[k] = null;
  return validateBuild(ids).ids;
}

// Links made before the guide existed carried the build as ?id=&cpu=…; import them once.
const LEGACY: Record<keyof BuildIds, string> = { board: 'id', cpu: 'cpu', cooler: 'cooler', ram: 'ram', gpu: 'gpu', storage: 'storage', psu: 'psu', case: 'case' };
function legacyBuild(): BuildIds | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (![...params.keys()].some((k) => Object.values(LEGACY).includes(k))) return null;
    const raw: Record<string, string | null> = {};
    for (const [key, param] of Object.entries(LEGACY)) {
      const v = params.get(param);
      if (v !== null) raw[key] = v === 'none' ? null : v;
    }
    return sanitize({ ...DEFAULT_BUILD, ...raw });
  } catch {
    return null;
  }
}

export const buildStore = createPersistentStore<BuildIds>('pcb-build', DEFAULT_BUILD, sanitize);
const imported = legacyBuild();
if (imported) {
  buildStore.set(imported);
  // Drop the query so a reload doesn't re-import over later changes.
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  } catch {
    // ignore
  }
}

/** Sets one part, drops whatever no longer fits, and returns the reasons. */
export function setPart(key: keyof BuildIds, value: string | null): string[] {
  const next = { ...buildStore.get(), [key]: value };
  const { ids, removed } = validateBuild(next);
  buildStore.set(ids);
  return removed;
}

export function useBuild() {
  const ids = buildStore.use();
  return { ids, build: useMemo(() => resolveBuild(ids), [ids]) };
}

/** Ticked step indices per lesson, plus the last lesson opened. */
export interface Progress {
  ticks: Record<string, number[]>;
  last: string | null;
}

export const progressStore = createPersistentStore<Progress>('pcb-progress', { ticks: {}, last: null }, (raw) => {
  const r = (raw ?? {}) as Partial<Progress>;
  const ticks: Record<string, number[]> = {};
  if (r.ticks && typeof r.ticks === 'object')
    for (const [id, list] of Object.entries(r.ticks)) if (Array.isArray(list)) ticks[id] = list.filter((n) => Number.isInteger(n));
  return { ticks, last: typeof r.last === 'string' ? r.last : null };
});

export function toggleTick(lesson: string, step: number) {
  progressStore.set((p) => {
    const cur = new Set(p.ticks[lesson] ?? []);
    if (cur.has(step)) cur.delete(step);
    else cur.add(step);
    return { ...p, ticks: { ...p.ticks, [lesson]: [...cur].sort((a, b) => a - b) } };
  });
}

export function clearTicks(lesson: string) {
  progressStore.set((p) => ({ ...p, ticks: { ...p.ticks, [lesson]: [] } }));
}

export function markOpened(lesson: string) {
  if (progressStore.get().last !== lesson) progressStore.set((p) => ({ ...p, last: lesson }));
}

export type Theme = 'system' | 'light' | 'dark';
export const themeStore = createPersistentStore<Theme>('pcb-theme', 'system', (raw) => (raw === 'light' || raw === 'dark' ? raw : 'system'));

export function applyTheme(theme: Theme) {
  try {
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  } catch {
    // ignore
  }
}

/** Parts picked for comparison, per category (at most COMPARE_MAX each). */
export const COMPARE_MAX = 4;
export const compareStore = createPersistentStore<Record<string, string[]>>('pcb-compare', {}, (raw) => {
  const out: Record<string, string[]> = {};
  if (raw && typeof raw === 'object')
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === 'string').slice(0, COMPARE_MAX);
  return out;
});

export function toggleCompare(slug: string, id: string) {
  compareStore.set((c) => {
    const cur = c[slug] ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < COMPARE_MAX ? [...cur, id] : cur;
    return { ...c, [slug]: next };
  });
}

export function setCompare(slug: string, ids: string[]) {
  compareStore.set((c) => ({ ...c, [slug]: ids.slice(0, COMPARE_MAX) }));
}

export type Tier = 'high' | 'balanced' | 'low';
export type QualityChoice = 'auto' | Tier;

/** Graphics quality: the user's choice, and (for Auto) the tier detected for this device. */
export const qualityStore = createPersistentStore<{ choice: QualityChoice; detected?: Tier }>('pcb-quality', { choice: 'auto' }, (raw) => {
  const r = (raw ?? {}) as { choice?: unknown; detected?: unknown };
  const tiers = ['high', 'balanced', 'low'];
  return {
    choice: r.choice === 'auto' || tiers.includes(r.choice as string) ? (r.choice as QualityChoice) : 'auto',
    detected: tiers.includes(r.detected as string) ? (r.detected as Tier) : undefined,
  };
});
