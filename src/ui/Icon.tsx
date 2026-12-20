// One inline icon set, drawn on a 24 px grid with currentColor strokes.
const PATHS = {
  cpu: 'M7 7h10v10H7zM9.5 9.5h5v5h-5zM9 3v4M12 3v4M15 3v4M9 17v4M12 17v4M15 17v4M3 9h4M3 12h4M3 15h4M17 9h4M17 12h4M17 15h4',
  cooler: 'M12 3v18M5.5 6.5l13 11M18.5 6.5l-13 11M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  ram: 'M3 7h18v8H3zM6 10h2v2H6zM10 10h2v2h-2zM14 10h2v2h-2zM5 15v2M9 15v2M13 15v2M17 15v2M19 15v2',
  gpu: 'M3 7h18v10H3zM8.5 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM15.5 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6 17v3',
  storage: 'M4 8h16v8H4zM7 12h4M15.5 11.2a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z',
  psu: 'M3 6h18v12H3zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 9v1M6 14v1',
  case: 'M7 3h10v18H7zM10 6h4M10 9h4M12 15.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  board: 'M4 4h16v16H4zM8 8h5v5H8zM15 7v6M7 16h10',
  power: 'M12 3v8M7.5 6.5a7 7 0 1 0 9 0',
  wrench: 'M14.5 5.5a4 4 0 0 0 4.9 4.9l-9.2 9.2a2 2 0 0 1-2.8-2.8l9.2-9.2a4 4 0 0 1-2.1-2.1z',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  replay: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
  sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  warn: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  gauge: 'M4.5 17a8 8 0 1 1 15 0M12 13l3.5-4.5M12 13.2a.8.8 0 1 1 0 .1',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
