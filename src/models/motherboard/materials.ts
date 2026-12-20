import * as THREE from 'three';
import { makeCanvas } from '../shared/materials';
import { adjustMaterial } from '../../scene/materialQuality';
import { seededRandom, type MotherboardLayout } from './layout';

const pcbCache = new Map<string, THREE.MeshPhysicalMaterial>();

/** Every PCB material made so far (the quality tier adjusts them). */
export const pcbMaterials = () => pcbCache.values();

/**
 * Solder-mask material with a procedural copper-trace pattern: a colour map
 * where traces read slightly lighter, and a bump map so they catch the light.
 * UVs on the extruded PCB cap are in millimetres, centred, hence repeat/offset.
 */
export function pcbMaterial(layout: MotherboardLayout, seed: string): THREE.MeshPhysicalMaterial {
  const key = `${layout.width}x${layout.height}:${seed}`;
  const cached = pcbCache.get(key);
  if (cached) return cached;

  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpScale: 1.5 });
  const pxPerMm = 8;
  const W = Math.round(layout.width * pxPerMm);
  const H = Math.round(layout.height * pxPerMm);
  const colorCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const c = colorCanvas?.getContext('2d');
  const b = bumpCanvas?.getContext('2d');
  if (!c || !b || !colorCanvas || !bumpCanvas) {
    mat.color.set('#16191c');
    pcbCache.set(key, mat);
    adjustMaterial(mat);
    return mat;
  }

  c.fillStyle = '#14171a';
  c.fillRect(0, 0, W, H);
  b.fillStyle = '#000';
  b.fillRect(0, 0, W, H);

  const rand = seededRandom(seed);
  const traces = new Path2D();
  const vias: [number, number][] = [];
  // Buses of parallel traces routed with 45° bends, like real board routing.
  for (let bus = 0; bus < 140; bus++) {
    const lanes = 2 + Math.floor(rand() * 7);
    const gap = 0.55 * pxPerMm;
    let x = rand() * W;
    let y = rand() * H;
    let dir = Math.floor(rand() * 8);
    const segments = 2 + Math.floor(rand() * 4);
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < segments; s++) {
      const len = (8 + rand() * 45) * pxPerMm;
      const a = (dir * Math.PI) / 4;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      pts.push([x, y]);
      dir = (dir + (rand() < 0.5 ? 1 : 7)) % 8;
    }
    for (let l = 0; l < lanes; l++) {
      const off = (l - lanes / 2) * gap;
      traces.moveTo(pts[0][0] + off, pts[0][1] - off);
      for (const [px, py] of pts.slice(1)) traces.lineTo(px + off, py - off);
      if (rand() < 0.3) vias.push([pts[pts.length - 1][0] + off, pts[pts.length - 1][1] - off]);
    }
  }
  for (let i = 0; i < 900; i++) vias.push([rand() * W, rand() * H]);

  c.strokeStyle = '#1d2226';
  c.lineWidth = 0.22 * pxPerMm;
  c.lineJoin = 'round';
  c.stroke(traces);
  b.strokeStyle = '#8a8a8a';
  b.lineWidth = 0.22 * pxPerMm;
  b.lineJoin = 'round';
  b.filter = 'blur(1px)';
  b.stroke(traces);
  b.filter = 'none';

  for (const [vx, vy] of vias) {
    c.fillStyle = '#2a2f33';
    c.beginPath();
    c.arc(vx, vy, 0.3 * pxPerMm, 0, Math.PI * 2);
    c.fill();
    b.fillStyle = '#b0b0b0';
    b.beginPath();
    b.arc(vx, vy, 0.3 * pxPerMm, 0, Math.PI * 2);
    b.fill();
  }

  // Silkscreen: thin white component outlines and reference designators.
  c.strokeStyle = 'rgba(225,228,230,0.55)';
  c.fillStyle = 'rgba(225,228,230,0.55)';
  c.lineWidth = 0.15 * pxPerMm;
  c.font = `${1.4 * pxPerMm}px monospace`;
  const prefixes = ['C', 'R', 'U', 'Q', 'L', 'D', 'J'];
  for (let i = 0; i < 160; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const bw = (1.5 + rand() * 4) * pxPerMm;
    const bh = (1 + rand() * 2.5) * pxPerMm;
    c.strokeRect(x, y, bw, bh);
    c.fillText(`${prefixes[i % prefixes.length]}${100 + Math.floor(rand() * 900)}`, x, y - 0.4 * pxPerMm);
  }

  const toTexture = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.repeat.set(1 / layout.width, 1 / layout.height);
    tex.offset.set(0.5, 0.5);
    return tex;
  };
  mat.map = toTexture(colorCanvas, true);
  mat.bumpMap = toTexture(bumpCanvas, false);
  pcbCache.set(key, mat);
  adjustMaterial(mat);
  return mat;
}

let pgaTexture: THREE.CanvasTexture | null | undefined;

/** Pin-hole grid for the top of an AM4 (PGA) socket, used as a bump map. */
export function pgaHoleTexture(): THREE.CanvasTexture | null {
  if (pgaTexture !== undefined) return pgaTexture;
  const canvas = makeCanvas(512, 512);
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return (pgaTexture = null);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#000';
  const n = 36;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i > 12 && i < 23 && j > 12 && j < 23) continue;
      ctx.beginPath();
      ctx.arc(((i + 0.5) / n) * 512, ((j + 0.5) / n) * 512, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  return (pgaTexture = new THREE.CanvasTexture(canvas));
}
