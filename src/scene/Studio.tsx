import { use, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, Outline, SMAA, Selection, ToneMapping, selectionContext } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { PerfStats } from './PerfStats';
import { ClearFocusOnMiss, partObjectName } from './hover';
import { ShadowRefreshContext } from './InstallAnim';
import { useAnimationFrame } from './frameBudget';
import { QualityManager, useQuality } from './quality';
import { BUILD_OBJECT_NAME } from '../models/build/PcBuild';

/**
 * Product-photography setup. The environment is built from Lightformers (no
 * HDRI download), which gives metal parts studio-style reflections to pick up.
 *
 * Rendering is on demand and the scene is static between builds, so shadows
 * are drawn once per `buildKey` (and again when an install animation settles)
 * instead of every frame. `focus` frames the given part ids with the camera.
 */
export function Studio({
  children,
  buildKey,
  focus,
  fitRadius,
  background = '#0c0e11',
  perf = false,
}: {
  children: ReactNode;
  buildKey: string;
  focus?: string[];
  /** Frame as if the scene were at least this big (metres), so side-by-side viewers share a scale. */
  fitRadius?: number;
  background?: string;
  perf?: boolean;
}) {
  const [epoch, setEpoch] = useState(0);
  const refreshShadows = useCallback(() => setEpoch((e) => e + 1), []);
  const q = useQuality();
  // Shadows are rebaked when the build, an animation or the quality tier changes.
  const shadowKey = `${buildKey}:${epoch}:${q.tier}`;
  return (
    <Selection>
      <QualityManager onChange={refreshShadows} />
      <StaticShadows buildKey={shadowKey} />
      <CameraRig buildKey={buildKey} focus={focus} fitRadius={fitRadius} />
      <InvalidateOnSelection />
      <ClearFocusOnMiss />
      <AdaptiveDpr />
      {perf && <PerfStats />}
      <color attach="background" args={[background]} />

      <Environment key={q.envRes} resolution={q.envRes} frames={1}>
        <Lightformer form="rect" intensity={4} position={[0, 4, 0]} scale={[6, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.5} position={[-4, 2, 1]} scale={[4, 1.5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} position={[4, 1.5, -2]} scale={[4, 1, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.2} position={[1, 2, 4]} scale={2} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.6} color="#9fb8ff" position={[0, -3, 0]} scale={[8, 8, 1]} target={[0, 0, 0]} />
      </Environment>

      <ambientLight intensity={0.08} />
      <directionalLight
        position={[0.25, 0.55, 0.3]}
        intensity={1.6}
        castShadow={q.shadows}
        shadow-mapSize={[q.shadowMapSize, q.shadowMapSize]}
        shadow-camera-left={-0.45}
        shadow-camera-right={0.45}
        shadow-camera-top={0.45}
        shadow-camera-bottom={-0.45}
        shadow-camera-near={0.05}
        shadow-camera-far={2}
        shadow-bias={-0.0002}
        shadow-normalBias={0.0004}
      />

      <ShadowRefreshContext.Provider value={refreshShadows}>{children}</ShadowRefreshContext.Provider>

      <ContactShadows key={shadowKey} frames={1} position={[0, 0, 0]} scale={1.2} resolution={q.contactShadowRes} blur={2.4} far={0.25} opacity={0.75} />
      <OrbitControls makeDefault enableDamping regress target={[0, 0.01, 0]} minDistance={0.12} maxDistance={2.5} maxPolarAngle={Math.PI / 2.05} />

      {/* Outline needs autoClear off; with it on, the outline pass clears the frame mid-render and flickers. */}
      <EffectComposer multisampling={0} autoClear={false}>
        {/* Effects drop out on lower quality tiers; the hover outline only costs while hovering. */}
        {q.ao && <N8AO aoRadius={0.012} distanceFalloff={1} intensity={2.2} quality={q.ao} halfRes />}
        {/* Highlights whatever <Hoverable> is under the pointer. */}
        <Outline visibleEdgeColor={0x7fb2ff} hiddenEdgeColor={0x2a4a80} edgeStrength={6} blur />
        {q.bloom && <Bloom luminanceThreshold={0.95} intensity={0.25} mipmapBlur />}
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        {q.smaa && <SMAA />}
      </EffectComposer>
    </Selection>
  );
}

/** Renders the shadow map once per build; the light and the parts don't move in between. */
function StaticShadows({ buildKey }: { buildKey: string }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, buildKey, invalidate]);
  return null;
}

/**
 * The Canvas renders on demand. Hover changes the outline selection in a React
 * effect, outside R3F's props, so request a frame once the selection has
 * actually changed. Invalidating on the hover state instead raced the selection
 * update and drew frames without the outline (visible as blinking).
 */
function InvalidateOnSelection() {
  const selected = use(selectionContext)?.selected;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [selected, invalidate]);
  return null;
}

type Controls = { target: THREE.Vector3; maxDistance: number; update: () => void; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Eases the camera to frame what matters, keeping the user's viewing angle:
 * the `focus` parts when given, otherwise the whole build (refitted only when
 * its size changes noticeably, e.g. adding a case). Bigger builds get a steeper
 * angle so the case's near wall doesn't hide the inside. Orbiting cancels it.
 */
function CameraRig({ buildKey, focus, fitRadius }: { buildKey: string; focus?: string[]; fitRadius?: number }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as Controls | null;
  const invalidate = useThree((s) => s.invalidate);
  const lastRadius = useRef(0);
  const wasFocused = useRef(false);
  const framed = useRef(false);
  const lastFit = useRef(fitRadius);
  const nextFrame = useAnimationFrame();
  const anim = useRef<{ t0: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3 } | null>(null);
  const focusKey = focus?.join('|') ?? '';

  useEffect(() => {
    if (!controls) return;
    const cancel = () => (anim.current = null);
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  // Passive effect: runs after every part's layout effects, so the build is fully mounted.
  useEffect(() => {
    const build = scene.getObjectByName(BUILD_OBJECT_NAME);
    if (!build || !controls) return;
    const box = new THREE.Box3();
    const targets = (focus ?? []).map((id) => scene.getObjectByName(partObjectName(id))).filter((o): o is THREE.Object3D => !!o);
    targets.forEach((o) => box.expandByObject(o));
    const focused = targets.length > 0;
    if (!focused) box.setFromObject(build);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const r = Math.max(sphere.radius, 0.03, focused ? 0 : (fitRadius ?? 0));

    const fitChanged = lastFit.current !== fitRadius;
    lastFit.current = fitRadius;
    if (!focused && !fitChanged) {
      const sameSize = lastRadius.current && Math.abs(r - lastRadius.current) / lastRadius.current < 0.15;
      if (sameSize && !wasFocused.current) return;
    }
    const grew = !focused && r > lastRadius.current;
    if (!focused) lastRadius.current = r;
    wasFocused.current = focused;

    const dir = camera.position.clone().sub(controls.target).normalize();
    const minElevation = !focused && r > 0.28 ? 0.95 : 0.5; // radians
    if ((grew || focused) && Math.asin(dir.y) < minElevation) {
      const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
      dir.copy(flat.multiplyScalar(Math.cos(minElevation))).setY(Math.sin(minElevation));
    }
    // A sphere fit is conservative for a flat, wide build; 0.65 fills the view. Small parts get more room.
    const fit = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * (focused ? 1.3 : 0.65);
    const dist = Math.max(fit, 0.16);
    controls.maxDistance = Math.max(2.5, dist * 2.5);
    const toT = sphere.center.clone();
    const toP = sphere.center.clone().addScaledVector(dir, dist);
    // The first framing jumps into place; later ones ease.
    if (reducedMotion() || !framed.current) {
      framed.current = true;
      controls.target.copy(toT);
      camera.position.copy(toP);
      controls.update();
      invalidate();
      return;
    }
    anim.current = { t0: performance.now(), fromT: controls.target.clone(), toT, fromP: camera.position.clone(), toP };
    invalidate();
    // `focus` is read through `focusKey`, so a new array with the same ids doesn't refit.
  }, [buildKey, focusKey, fitRadius, scene, camera, controls, invalidate]);

  useFrame(() => {
    const a = anim.current;
    if (!a || !controls) return;
    const t = Math.min(1, (performance.now() - a.t0) / 700);
    const k = 1 - Math.pow(1 - t, 3);
    controls.target.lerpVectors(a.fromT, a.toT, k);
    camera.position.lerpVectors(a.fromP, a.toP, k);
    controls.update();
    if (t < 1) nextFrame();
    else anim.current = null;
  });
  return null;
}
