import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { qualityStore, type Tier } from '../app/stores';
import { materials } from '../models/shared/materials';
import { pcbMaterials } from '../models/motherboard/materials';
import { setLowDetail } from './materialQuality';

export type { Tier };

export interface QualitySettings {
  tier: Tier;
  /** Canvas device pixel ratio range. */
  dpr: [number, number];
  /** Lowest fraction of `dpr` AdaptiveDpr may drop to while orbiting. */
  regressMin: number;
  ao: false | 'medium' | 'performance';
  bloom: boolean;
  smaa: boolean;
  shadows: boolean;
  shadowMapSize: number;
  contactShadowRes: number;
  envRes: number;
  /** Strip clearcoat / sheen / anisotropy / bump from materials. */
  lowDetailMaterials: boolean;
  /** Max frames per second for continuous animations; 0 = display rate. */
  frameCap: number;
  /** GPU fans spin by default. */
  spinFans: boolean;
}

export const QUALITY: Record<Tier, QualitySettings> = {
  high: { tier: 'high', dpr: [1, 1.5], regressMin: 0.5, ao: 'medium', bloom: true, smaa: true, shadows: true, shadowMapSize: 2048, contactShadowRes: 1024, envRes: 512, lowDetailMaterials: false, frameCap: 0, spinFans: true },
  balanced: { tier: 'balanced', dpr: [1, 1.25], regressMin: 0.6, ao: 'performance', bloom: false, smaa: true, shadows: true, shadowMapSize: 1024, contactShadowRes: 512, envRes: 256, lowDetailMaterials: false, frameCap: 60, spinFans: true },
  low: { tier: 'low', dpr: [0.75, 1], regressMin: 0.75, ao: false, bloom: false, smaa: false, shadows: false, shadowMapSize: 512, contactShadowRes: 256, envRes: 128, lowDetailMaterials: true, frameCap: 30, spinFans: false },
};

/** Tier used before the GPU has been identified (first visit). */
const UNDETECTED: Tier = 'balanced';

export function resolveTier(q: { choice: string; detected?: Tier }): Tier {
  return q.choice === 'auto' ? (q.detected ?? UNDETECTED) : (q.choice as Tier);
}

/** The active quality settings. Works inside and outside the Canvas. */
export function useQuality(): QualitySettings {
  return QUALITY[resolveTier(qualityStore.use())];
}

const ORDER: Tier[] = ['high', 'balanced', 'low'];
const lower = (t: Tier): Tier => ORDER[Math.min(ORDER.indexOf(t) + 1, ORDER.length - 1)];

/** Best guess from the GPU's name and the machine's size. */
export function guessTier(renderer: string): Tier {
  const r = renderer.toLowerCase();
  let tier: Tier;
  if (/swiftshader|llvmpipe|software|microsoft basic|mali|adreno|powervr|intel|uhd|iris/.test(r)) tier = 'low';
  else if (/radeon\(tm\) graphics|radeon graphics|vega|apple m\d(?! (pro|max|ultra))/.test(r)) tier = 'balanced';
  else tier = 'high';
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) || (nav.deviceMemory && nav.deviceMemory <= 4)) tier = lower(tier);
  } catch {
    // ignore
  }
  return tier;
}

/**
 * Inside the Canvas: identifies the GPU once per device (for Auto), keeps the
 * shared materials in step with the tier, and steps Auto down one tier if the
 * frame rate stays low while the scene is actually animating or orbiting.
 */
export function QualityManager({ onChange }: { onChange: () => void }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const q = qualityStore.use();
  const settings = QUALITY[resolveTier(q)];

  useEffect(() => {
    if (q.detected) return;
    let name = '';
    try {
      const ctx = gl.getContext();
      const ext = ctx.getExtension('WEBGL_debug_renderer_info');
      name = String(ctx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) ?? '');
    } catch {
      // unknown GPU: keep the default
    }
    qualityStore.set((cur) => ({ ...cur, detected: guessTier(name) }));
  }, [gl, q.detected]);

  useEffect(() => {
    setLowDetail(settings.lowDetailMaterials, [...Object.values(materials), ...pcbMaterials()]);
    onChange();
    invalidate();
  }, [settings.lowDetailMaterials, onChange, invalidate]);

  // Frame-rate watch: only consecutive frames count (the canvas idles between interactions).
  const last = useRef(0);
  const samples = useRef<number[]>([]);
  const cooldownUntil = useRef(0);
  useFrame(() => {
    const now = performance.now();
    const dt = now - last.current;
    last.current = now;
    if (q.choice !== 'auto' || settings.tier === 'low' || now < cooldownUntil.current) return;
    if (dt > 200) {
      samples.current = []; // a gap: the scene was idle or the tab was hidden
      return;
    }
    samples.current.push(dt);
    if (samples.current.length < 90) return;
    const avg = samples.current.reduce((a, b) => a + b, 0) / samples.current.length;
    samples.current = [];
    if (1000 / avg < 28) {
      cooldownUntil.current = now + 5000;
      qualityStore.set((cur) => ({ ...cur, detected: lower(settings.tier) }));
    }
  });
  return null;
}
