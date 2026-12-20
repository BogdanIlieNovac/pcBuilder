import { useMemo } from 'react';
import type { Cpu, Motherboard } from '../../data/catalog';
import { useHover } from '../../scene/hover';
import { describeParts } from './describe';
import { motherboardLayout, type MotherboardLayout } from './layout';
import { LINK_COLORS, LINK_KIND_NAMES, boardWiring, linksFor } from './wiring';

/** DOM panel listing what the clicked part connects to and why. */
export function ConnectionsPanel({ board, cpu }: { board: Motherboard; cpu?: Cpu }) {
  const api = useHover();
  const focused = api?.focused ?? null;
  const { layout, wiring, info } = useMemo(() => {
    const layout = motherboardLayout(board);
    return { layout, wiring: boardWiring(board, layout), info: describeParts(board, layout) };
  }, [board]);

  if (!focused) return null;
  const links = linksFor(wiring, focused);
  const notes = wiring.notes[focused] ?? [];
  if (!links.length && !notes.length) return null;

  const title = (node: string) => nodeTitle(node, layout, info, cpu);

  return (
    <aside style={panel} aria-label="Connections">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <div style={{ fontWeight: 600, fontSize: 16, flex: 1 }}>{title(focused)}</div>
        <button type="button" onClick={() => api?.setFocused(null)} style={closeButton} aria-label="Close">
          ×
        </button>
      </div>
      <div style={{ color: 'var(--muted)', margin: '2px 0 10px' }}>How it connects</div>
      {links.map((l) => {
        const outgoing = l.from === focused;
        const other = outgoing ? l.to : l.from;
        return (
          <div key={`${l.from}>${l.to}`} style={row}>
            <span style={{ ...swatch, background: LINK_COLORS[l.kind] }} />
            <div style={{ minWidth: 0 }}>
              <div>
                <span style={{ color: LINK_COLORS[l.kind], fontWeight: 600 }}>{l.label}</span>
                <span style={{ opacity: 0.75 }}>
                  {' '}
                  {outgoing ? '→' : '←'} {title(other)}
                </span>
              </div>
              <div style={{ opacity: 0.6 }}>
                {LINK_KIND_NAMES[l.kind]} · {l.detail}
              </div>
            </div>
          </div>
        );
      })}
      {notes.map((n) => (
        <div key={n} style={{ ...row, opacity: 0.75 }}>
          <span style={{ ...swatch, background: 'var(--muted)' }} />
          <div>{n}</div>
        </div>
      ))}
      <div style={{ opacity: 0.5, marginTop: 12 }}>
        Typical {board.socket} / {board.chipset} wiring; exact lane routing varies between boards. Esc or click empty space to close.
      </div>
    </aside>
  );
}

function nodeTitle(node: string, layout: MotherboardLayout, info: ReturnType<typeof describeParts>, cpu?: Cpu): string {
  if (node === 'socket') return cpu ? `${cpu.brand} ${cpu.name} (CPU)` : info.socket.title;
  const [kind, n] = node.split(/-(?=\d+$)/);
  const i = Number(n);
  switch (kind) {
    case 'dimm':
      return info.dimm(i).title;
    case 'pcie':
      return `${info.pcie(i, layout.pcie[i].kind).title} #${i + 1}`;
    case 'm2':
      return info.m2(i, layout.m2[i].back).title;
    case 'header':
      return info.header(i, layout.headers[i].kind).title;
  }
  const fixed: Record<string, { title: string }> = {
    vrm: info.vrm,
    chokes: info.chokes,
    caps: info.caps,
    eps: info.eps,
    atx24: info.atx24,
    chipset: info.chipset,
    sata: info.sata,
    io: info.io,
    battery: info.battery,
  };
  return fixed[node]?.title ?? node;
}

// Sits in the bottom-right corner of the 3D stage it's rendered in.
const panel: React.CSSProperties = {
  position: 'absolute',
  right: 12,
  bottom: 12,
  zIndex: 2,
  width: 'min(440px, calc(100% - 24px))',
  maxHeight: 'calc(100% - 24px)',
  overflowY: 'auto',
  padding: '16px 18px',
  background: 'color-mix(in srgb, var(--surface) 94%, transparent)',
  border: '1px solid var(--line)',
  borderRadius: 'var(--radius-l)',
  fontSize: 14,
  lineHeight: 1.5,
  color: 'var(--ink)',
  backdropFilter: 'blur(8px)',
};
const row: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 };
const swatch: React.CSSProperties = { flex: '0 0 auto', width: 12, height: 12, borderRadius: 3, marginTop: 5 };
const closeButton: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'var(--muted)',
  fontSize: 22,
  lineHeight: 1,
  cursor: 'pointer',
  padding: '0 2px',
};
