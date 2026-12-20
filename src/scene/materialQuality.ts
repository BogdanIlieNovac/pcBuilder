import type * as THREE from 'three';

// Low detail strips the costly extras from physical materials: three.js then
// compiles a cheaper shader. The original values are kept in userData so High
// can put them back. Kept dependency-free so material modules can import it.

type Extras = { clearcoat: number; sheen: number; anisotropy: number; bumpScale: number };
let lowDetail = false;

export function adjustMaterial(mat: THREE.Material) {
  const m = mat as THREE.MeshPhysicalMaterial;
  if (!('roughness' in m)) return;
  const saved = (m.userData.hq ??= {
    clearcoat: m.clearcoat ?? 0,
    sheen: m.sheen ?? 0,
    anisotropy: m.anisotropy ?? 0,
    bumpScale: m.bumpScale ?? 1,
  }) as Extras;
  const want: Extras = lowDetail ? { clearcoat: 0, sheen: 0, anisotropy: 0, bumpScale: 0 } : saved;
  let changed = false;
  for (const k of ['clearcoat', 'sheen', 'anisotropy'] as const)
    if (k in m && m[k] !== want[k]) {
      m[k] = want[k];
      changed = true;
    }
  if (m.bumpMap && m.bumpScale !== want.bumpScale) {
    m.bumpScale = want.bumpScale;
    changed = true;
  }
  if (changed) m.needsUpdate = true;
}

export function setLowDetail(low: boolean, mats: Iterable<THREE.Material>) {
  lowDetail = low;
  for (const m of mats) adjustMaterial(m);
}
