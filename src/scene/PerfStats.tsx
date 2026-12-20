import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { StatsGl } from '@react-three/drei';

/**
 * Debug overlay (`?perf=1`): FPS / CPU / GPU graphs plus draw calls and
 * triangles for the last full frame, summed across all post-processing passes.
 */
export function PerfStats() {
  const gl = useThree((s) => s.gl);
  const label = useRef<HTMLDivElement | null>(null);
  // Frames actually rendered; stops climbing when the scene is idle (on-demand rendering).
  const frames = useRef(0);

  useEffect(() => {
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'fixed',
      bottom: '12px',
      left: '16px',
      zIndex: '3',
      font: '12px ui-monospace, monospace',
      color: '#9fe3a5',
      background: 'rgba(0,0,0,0.6)',
      padding: '4px 8px',
      borderRadius: '4px',
      pointerEvents: 'none',
    });
    document.body.appendChild(el);
    label.current = el;
    // Composer passes each call render(); keep counting until we reset per frame.
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
      el.remove();
    };
  }, [gl]);

  // Negative priority runs before the composer renders: report the previous frame, then reset.
  useFrame(() => {
    if (label.current) {
      const { calls, triangles } = gl.info.render;
      frames.current++;
      label.current.textContent = `draw calls ${calls} · triangles ${(triangles / 1000).toFixed(0)}k · frames rendered ${frames.current}`;
    }
    gl.info.reset();
  }, -1);

  return <StatsGl className="perf-stats" />;
}
