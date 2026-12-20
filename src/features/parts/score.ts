import type { BasePart, CategoryDef, SpecDef } from '../../content/parts/categories';

// Spec scores: each scored spec is scaled 0–1 against the whole category
// (not just the parts on screen), so a score means the same on every page.
// The overall score is the weighted average, out of 100.

/** Numeric value used for ranking, or null when a spec can't be ranked for this part. */
export function rankValue<T>(spec: SpecDef<T>, p: T): number | null {
  if (spec.rank) return spec.rank(p);
  const v = spec.get(p);
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return null;
}

export function formatSpec<T>(spec: SpecDef<T>, p: T): string {
  if (spec.format) return spec.format(p);
  const v = spec.get(p);
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') return `${v.toLocaleString()}${spec.unit ? ` ${spec.unit}` : ''}`;
  return v;
}

export const isScored = <T,>(s: SpecDef<T>) => !!s.better && (s.weight ?? 0) > 0;
export const isComparable = <T,>(s: SpecDef<T>) => !!s.better;

const rangeCache = new WeakMap<object, Map<string, [number, number]>>();

/** Min and max of a spec across the category. */
export function specRange<T extends BasePart>(cat: CategoryDef<T>, spec: SpecDef<T>): [number, number] {
  let m = rangeCache.get(cat);
  if (!m) rangeCache.set(cat, (m = new Map()));
  const hit = m.get(spec.key);
  if (hit) return hit;
  const vals = cat.items.map((p) => rankValue(spec, p)).filter((v): v is number => v !== null);
  const range: [number, number] = vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 0];
  m.set(spec.key, range);
  return range;
}

/** 0–1 position of a part on a spec within its category, where 1 is best. */
export function specFraction<T extends BasePart>(cat: CategoryDef<T>, spec: SpecDef<T>, p: T): number | null {
  const v = rankValue(spec, p);
  if (v === null || !spec.better) return null;
  const [lo, hi] = specRange(cat, spec);
  if (hi === lo) return 1;
  const f = (v - lo) / (hi - lo);
  return spec.better === 'higher' ? f : 1 - f;
}

export function partScore<T extends BasePart>(cat: CategoryDef<T>, p: T): number {
  let sum = 0;
  let weight = 0;
  for (const spec of cat.specs) {
    if (!isScored(spec)) continue;
    const f = specFraction(cat, spec, p);
    if (f === null) continue;
    sum += f * spec.weight!;
    weight += spec.weight!;
  }
  return weight ? Math.round((sum / weight) * 100) : 0;
}

/** Parts sorted by score, best first, with their 1-based rank. */
export function ranking<T extends BasePart>(cat: CategoryDef<T>) {
  return cat.items
    .map((p) => ({ part: p, score: partScore(cat, p) }))
    .sort((a, b) => b.score - a.score || b.part.tierRank - a.part.tierRank)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export interface SpecRow<T> {
  spec: SpecDef<T>;
  /** Ids of the parts with the best value on this row (ties share it); empty if not comparable or all equal. */
  winners: string[];
}

export interface Comparison<T> {
  rows: SpecRow<T>[];
  scores: Record<string, number>;
  wins: Record<string, number>;
  /** Best overall by spec score; null when scores tie. */
  best: T | null;
  /** Plain-language explanation of the verdict. */
  verdict: string;
  /** "Best for …" highlights: spec label → winner names. */
  highlights: { label: string; ids: string[] }[];
}

export function compare<T extends BasePart>(cat: CategoryDef<T>, parts: T[]): Comparison<T> {
  const rows: SpecRow<T>[] = cat.specs.map((spec) => {
    if (!isComparable(spec) || parts.length < 2) return { spec, winners: [] };
    const vals = parts.map((p) => ({ id: p.id, v: rankValue(spec, p) })).filter((x): x is { id: string; v: number } => x.v !== null);
    if (vals.length < 2) return { spec, winners: [] };
    const best = spec.better === 'higher' ? Math.max(...vals.map((x) => x.v)) : Math.min(...vals.map((x) => x.v));
    const winners = vals.filter((x) => x.v === best).map((x) => x.id);
    // A row where everyone ties says nothing about which part is better.
    return { spec, winners: winners.length === vals.length ? [] : winners };
  });

  const scores = Object.fromEntries(parts.map((p) => [p.id, partScore(cat, p)]));
  // Only scored rows count as "wins"; practical rows (size, length) are shown but don't decide.
  const scoredRows = rows.filter((r) => isScored(r.spec));
  const wins = Object.fromEntries(parts.map((p) => [p.id, scoredRows.filter((r) => r.winners.includes(p.id)).length]));
  const sorted = [...parts].sort((a, b) => scores[b.id] - scores[a.id]);
  const top = sorted[0];
  const runnerUp = sorted[1];
  const tie = !top || (runnerUp && scores[top.id] === scores[runnerUp.id]);
  const decisive = scoredRows.filter((r) => r.winners.length > 0).length;

  let verdict: string;
  if (parts.length < 2) verdict = `Add another ${cat.singular} to compare.`;
  else if (tie) verdict = `It’s a tie on specs: ${sorted.filter((p) => scores[p.id] === scores[top.id]).map(cat.displayName).join(' and ')} score the same. Pick on price, looks or the specs that matter most to you.`;
  else {
    const lead = scores[top.id] - scores[runnerUp.id];
    const strength = lead >= 15 ? 'clearly the strongest' : lead >= 5 ? 'the strongest' : 'narrowly ahead';
    const topRows = rows.filter((r) => r.winners.includes(top.id) && isScored(r.spec)).sort((a, b) => (b.spec.weight ?? 0) - (a.spec.weight ?? 0));
    const reasons = topRows.slice(0, 3).map((r) => r.spec.label.toLowerCase());
    verdict = `${cat.displayName(top)} is ${strength} on specs: ${scores[top.id]}/100 vs ${scores[runnerUp.id]}/100, winning ${wins[top.id]} of ${decisive} rows${
      reasons.length ? `, including ${reasons.join(', ')}` : ''
    }.`;
  }

  const highlights = rows
    .filter((r) => r.winners.length > 0 && r.winners.length < parts.length && isScored(r.spec) && (r.spec.weight ?? 0) >= 2)
    .map((r) => ({ label: r.spec.label, ids: r.winners }));

  return { rows, scores, wins, best: tie || parts.length < 2 ? null : top, verdict, highlights };
}
