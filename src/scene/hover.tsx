import { createContext, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Select } from '@react-three/postprocessing';
import { useThree } from '@react-three/fiber';
import { Bake } from './Bake';

/** What the hover tooltip shows for one part. `id` must be unique within the scene. */
export interface PartInfo {
  id: string;
  title: string;
  lines: string[];
  /**
   * Wiring node this part belongs to (e.g. a RAM stick → its DIMM slot). Defaults to `id`;
   * null means clicking it shows no wiring.
   */
  node?: string | null;
}

/** The node a part selects when clicked, or null. */
export const nodeOf = (info: PartInfo) => (info.node === undefined ? info.id : info.node);

interface HoverApi {
  hovered: PartInfo | null;
  setHovered: Dispatch<SetStateAction<PartInfo | null>>;
  /** Clicked wiring node whose connections are shown, or null. */
  focused: string | null;
  setFocused: Dispatch<SetStateAction<string | null>>;
  /** Part ids outlined by the page (e.g. what a lesson step is about). */
  highlighted: string[];
  setHighlighted: Dispatch<SetStateAction<string[]>>;
}

// R3F bridges React context into the Canvas, so one provider serves both the scene and the DOM tooltip.
const HoverContext = createContext<HoverApi | null>(null);

export function HoverProvider({ children }: { children: ReactNode }) {
  const [hovered, setHovered] = useState<PartInfo | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string[]>([]);
  const value = useMemo(() => ({ hovered, setHovered, focused, setFocused, highlighted, setHighlighted }), [hovered, focused, highlighted]);
  return <HoverContext.Provider value={value}>{children}</HoverContext.Provider>;
}

export function useHover() {
  return useContext(HoverContext);
}

/** Pixels the pointer may travel between down and up and still count as a click (not an orbit drag). */
const CLICK_SLOP = 4;

/** Scene-object name of a part's group, used by the camera and callouts to find it. */
export const partObjectName = (id: string) => `part:${id}`;

/**
 * Makes its subtree one hoverable part: the nearest Hoverable under the cursor
 * wins, gets an outline (via the Outline effect in Studio) and drives the tooltip.
 * Clicking focuses the part's wiring node; clicking the bare board clears focus.
 * The subtree is static, so it's baked into one mesh per material.
 */
export function Hoverable({ info, children }: { info: PartInfo; children: ReactNode }) {
  const api = useContext(HoverContext);
  const node = nodeOf(info);
  const active = api?.hovered?.id === info.id || (node !== null && api?.focused === node) || !!api?.highlighted.includes(info.id);
  return (
    <Select
      name={partObjectName(info.id)}
      enabled={active}
      onClick={(e) => {
        if (e.delta > CLICK_SLOP) return;
        e.stopPropagation();
        api?.setFocused(node === 'board' ? null : node);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        api?.setHovered(info);
      }}
      onPointerOut={() => api?.setHovered((cur) => (cur?.id === info.id ? null : cur))}
    >
      <Bake>{children}</Bake>
    </Select>
  );
}

/** Clears the clicked part on Esc or a click on empty space. Mount inside the Canvas. */
export function ClearFocusOnMiss() {
  const setFocused = useContext(HoverContext)?.setFocused;
  const set = useThree((s) => s.set);
  useEffect(() => {
    if (!setFocused) return;
    set({ onPointerMissed: () => setFocused(null) });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFocused(null);
    window.addEventListener('keydown', onKey);
    return () => {
      set({ onPointerMissed: undefined });
      window.removeEventListener('keydown', onKey);
    };
  }, [set, setFocused]);
  return null;
}

const OFFSET = 16;

/** DOM tooltip that follows the pointer. Positioned imperatively so moving the mouse doesn't re-render React. */
export function HoverTooltip() {
  const api = useContext(HoverContext);
  const ref = useRef<HTMLDivElement>(null);
  const hovered = api?.hovered ?? null;

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const { offsetWidth: w, offsetHeight: h } = el;
      const x = e.clientX + OFFSET + w > window.innerWidth ? e.clientX - OFFSET - w : e.clientX + OFFSET;
      const y = e.clientY + OFFSET + h > window.innerHeight ? e.clientY - OFFSET - h : e.clientY + OFFSET;
      el.style.transform = `translate(${Math.max(4, x)}px, ${Math.max(4, y)}px)`;
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'help' : '';
  }, [hovered]);

  return (
    <div ref={ref} style={{ ...tooltip, visibility: hovered ? 'visible' : 'hidden' }} role="tooltip">
      {hovered && (
        <>
          <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{hovered.title}</div>
          {hovered.lines.map((line, i) => (
            <div key={i} style={{ opacity: 0.75 }}>
              {line}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const tooltip: React.CSSProperties = {
  position: 'fixed',
  left: 0,
  top: 0,
  zIndex: 2,
  maxWidth: 340,
  padding: '10px 14px',
  background: 'color-mix(in srgb, var(--surface) 94%, transparent)',
  border: '1px solid var(--line)',
  borderRadius: 'var(--radius-m)',
  fontSize: 14,
  lineHeight: 1.45,
  color: 'var(--ink)',
  pointerEvents: 'none',
  backdropFilter: 'blur(6px)',
};
