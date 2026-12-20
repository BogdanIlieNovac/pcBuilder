import * as THREE from 'three';

// Shared, cached materials and geometry for every part model. Never dispose these from a component;
// only label materials (userData.disposableMaterial) are per-instance.

const physical = (params: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(params);
const standard = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(params);

export const materials = {
  pcbEdge: standard({ color: '#202226', roughness: 0.7 }),
  aluminium: physical({ color: '#a9adb3', metalness: 1, roughness: 0.3, anisotropy: 0.5 }),
  anodized: physical({ color: '#3b3e44', metalness: 0.85, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.5 }),
  steel: physical({ color: '#d0d3d8', metalness: 1, roughness: 0.2 }),
  darkSteel: physical({ color: '#7d8188', metalness: 1, roughness: 0.32 }),
  gold: physical({ color: '#e0b25a', metalness: 1, roughness: 0.22 }),
  blackPlastic: standard({ color: '#151618', roughness: 0.62 }),
  greyPlastic: standard({ color: '#585b61', roughness: 0.55 }),
  creamPlastic: standard({ color: '#e7e0cc', roughness: 0.6 }),
  thermalPad: standard({ color: '#8c8f94', roughness: 0.9 }),
  cavity: standard({ color: '#050506', roughness: 0.95 }),
  ferrite: physical({ color: '#4b4d52', metalness: 0.35, roughness: 0.55 }),
  capCan: physical({ color: '#b9bec5', metalness: 1, roughness: 0.28 }),
  smdCap: standard({ color: '#86735a', roughness: 0.5 }),
  smdRes: standard({ color: '#1b1b1c', roughness: 0.45 }),
  chip: physical({ color: '#121214', roughness: 0.4, clearcoat: 0.3 }),
  usbBlue: standard({ color: '#1f5fd1', roughness: 0.5 }),
  usbRed: standard({ color: '#c42a2a', roughness: 0.5 }),
  audio: standard({ color: '#2a2b2e', roughness: 0.5 }),
  greenPcb: physical({ color: '#1f5a32', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  nickel: physical({ color: '#c6c9cd', metalness: 1, roughness: 0.3, anisotropy: 0.3 }),
  silverSpreader: physical({ color: '#b4b8be', metalness: 1, roughness: 0.38, anisotropy: 0.6 }),
  // Above Bloom's luminance threshold, so the bar glows.
  copper: physical({ color: '#c8794a', metalness: 1, roughness: 0.28 }),
  caseSteel: physical({ color: '#17191c', metalness: 0.55, roughness: 0.48, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
  rubber: standard({ color: '#0f1012', roughness: 0.85 }),
  // Braided sleeving: the sheen gives the soft fabric highlight.
  cableSleeve: physical({ color: '#141518', roughness: 0.62, sheen: 0.8, sheenRoughness: 0.45, sheenColor: '#5c6068' }),
  sataData: standard({ color: '#a31d24', roughness: 0.5 }),
  paste: physical({ color: '#b7bbc0', roughness: 0.32, metalness: 0.15, clearcoat: 0.3 }),
  driedPaste: standard({ color: '#8f9398', roughness: 0.8 }),
  driverHandle: physical({ color: '#c8512a', roughness: 0.45, clearcoat: 0.4 }),
  whiteLed: standard({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 2.6, roughness: 0.6 }),
  rgbDiffuser: standard({ color: '#ffffff', emissive: '#8a6cff', emissiveIntensity: 3.2, roughness: 0.6 }),
};

export type MaterialName = keyof typeof materials;

export const unitBox = new THREE.BoxGeometry(1, 1, 1);
// Cylinders stand along +Z (the board normal).
export const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 32).rotateX(Math.PI / 2);

export const hasDom = typeof document !== 'undefined';

export function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (!hasDom) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Per-instance label material (printed product name). Marked disposable so
 * the component that owns it disposes it on unmount.
 */
export function labelMaterial(text: string): THREE.MeshStandardMaterial | null {
  const canvas = makeCanvas(1024, 128);
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return null;
  ctx.clearRect(0, 0, 1024, 128);
  ctx.fillStyle = '#e9ebee';
  ctx.font = '600 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), 512, 64, 1000);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = standard({ map: tex, transparent: true, roughness: 0.4, metalness: 0.2 });
  mat.userData.disposableMaterial = true;
  return mat;
}
