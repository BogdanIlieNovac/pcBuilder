import { memo, useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Layer the source meshes are moved to: no camera, shadow camera or raycaster looks at it. */
const HIDDEN_LAYER = 31;

/**
 * Merges every static mesh in its subtree into one mesh per material, so a
 * part made of dozens of beveled boxes costs a handful of draw calls.
 *
 * The React-managed source meshes stay in the tree (R3F owns them) but move to
 * HIDDEN_LAYER. The merged meshes are plain children of this group, so pointer
 * events and outline selection on ancestors still work. Instanced meshes and
 * multi-material meshes are left as they are, and so is any subtree whose root
 * has `userData.noBake` (moving parts; they can nest their own Bake).
 */
export const Bake = memo(function Bake({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    const root = group.current;
    if (!root) return;
    root.updateWorldMatrix(true, true);
    const toLocal = root.matrixWorld.clone().invert();

    const byMaterial = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; sources: THREE.Mesh[] }>();
    const visit = (o: THREE.Object3D) => {
      if (o !== root && o.userData.noBake) return;
      o.children.forEach(visit);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || mesh.userData.baked) return;
      // Already merged by a nested Bake: its merged copy is drawn, the source stays hidden.
      if (mesh.userData.bakedBy && mesh.userData.bakedBy !== root.uuid) return;
      if (Array.isArray(mesh.material)) return;
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      geo.morphAttributes = {};
      const entry = byMaterial.get(mesh.material) ?? { geos: [], sources: [] };
      entry.geos.push(geo);
      entry.sources.push(mesh);
      byMaterial.set(mesh.material, entry);
    };
    visit(root);

    const baked: THREE.Mesh[] = [];
    for (const [material, { geos, sources }] of byMaterial) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) geos.forEach((g) => g.dispose());
      // Mismatched attributes: leave these meshes drawing on their own.
      if (!merged) {
        sources.forEach((m) => m.layers.enable(0));
        continue;
      }
      sources.forEach((m) => {
        m.layers.set(HIDDEN_LAYER);
        m.userData.bakedBy = root.uuid;
      });
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.userData.baked = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      baked.push(mesh);
    }
    invalidate();

    return () => {
      for (const mesh of baked) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
    };
  });

  return <group ref={group}>{children}</group>;
});
