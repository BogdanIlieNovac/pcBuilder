import * as C from '../../data/catalog';
import type { IconName } from '../../ui/Icon';

// The parts library: what each kind of component does, what its specs mean,
// and how specs are scored when parts are compared. All facts come from the
// catalog; the explanations are general knowledge, not per-model claims.

export interface BasePart {
  id: string;
  brand: string;
  name: string;
  tier: C.Tier;
  tierRank: number;
  releaseYear: number;
}

export type SpecValue = number | string | boolean | null;

export interface SpecDef<T> {
  key: string;
  label: string;
  /** Raw value used for display and, for scored specs, ranking. */
  get: (p: T) => SpecValue;
  /** Display text; defaults to the value with `unit`. */
  format?: (p: T) => string;
  unit?: string;
  /** Which way is better. Omit for facts that aren't better or worse (socket, form factor…). */
  better?: 'higher' | 'lower';
  /** Turns a non-numeric value into a rank for scoring (e.g. GDDR7 > GDDR6X > GDDR6). */
  rank?: (p: T) => number;
  /**
   * Share of the overall score. Unweighted specs with a `better` direction are
   * fit/practical facts (e.g. a shorter card fits more cases): comparisons mark
   * them, but they don't decide which part is best.
   */
  weight?: number;
  /** For unweighted comparable specs: why the winning value is nicer to have. */
  practical?: string;
  /** Shown in the category table. */
  column?: boolean;
  /** What the spec means, in plain words. */
  explain: string;
}

export interface CategoryDef<T extends BasePart = BasePart> {
  slug: CategorySlug;
  title: string;
  singular: string;
  icon: IconName;
  /** One-line summary for the library home. */
  summary: string;
  /** "What it does" paragraphs. */
  intro: string[];
  tips: string[];
  items: T[];
  specs: SpecDef<T>[];
  /** Display name with brand, without repeating it. */
  displayName: (p: T) => string;
}

export type CategorySlug = 'cpus' | 'motherboards' | 'ram' | 'gpus' | 'storage' | 'psus' | 'coolers' | 'cases';

const withBrand = (p: BasePart) => (p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`);
const TIER_LABEL: Record<C.Tier, string> = { good: 'Good', better: 'Better', great: 'Great', best: 'Best' };

/** Every category ends with these two rows. The catalog's tier is its own good→best grouping. */
function common<T extends BasePart>(tierWeight: number): SpecDef<T>[] {
  return [
    {
      key: 'tier',
      label: 'Catalog tier',
      get: (p) => p.tierRank,
      format: (p) => TIER_LABEL[p.tier],
      better: 'higher',
      weight: tierWeight,
      column: true,
      explain: 'Where this part sits in the catalog’s Good → Better → Great → Best grouping, which also reflects things specs can’t show (architecture, cache, build quality).',
    },
    { key: 'year', label: 'Released', get: (p) => p.releaseYear, better: 'higher', weight: 0.5, explain: 'Newer parts usually bring newer standards and better efficiency.' },
  ];
}

const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

const cpus: CategoryDef<C.Cpu> = {
  slug: 'cpus',
  title: 'Processors (CPUs)',
  singular: 'CPU',
  icon: 'cpu',
  summary: 'The brain: runs your programs and games’ logic.',
  intro: [
    'The CPU runs the operating system, your programs and the parts of games that aren’t graphics: physics, AI, game logic. It sits in the motherboard’s socket under the cooler.',
    'More cores help with work that splits up well (video editing, compiling, streaming while gaming). Higher boost clocks help with work that doesn’t, which includes most games.',
  ],
  tips: [
    'The CPU’s socket must match the motherboard’s (AM5, AM4, LGA1700, LGA1851).',
    'For gaming, 6–8 fast cores is plenty; more cores pay off for creative work.',
    'Check whether a cooler is included. Many high-end CPUs ship without one.',
    'No integrated graphics means you need a graphics card to see anything.',
  ],
  items: C.cpus,
  displayName: withBrand,
  specs: [
    { key: 'cores', label: 'Cores', get: (p) => p.cores, better: 'higher', weight: 3, column: true, explain: 'Independent processing units. More cores run more things at once.' },
    { key: 'threads', label: 'Threads', get: (p) => p.threads, better: 'higher', weight: 1.5, explain: 'Tasks the CPU can juggle at once; usually two per core with simultaneous multithreading.' },
    { key: 'boost', label: 'Boost clock', get: (p) => p.boostClockGHz, unit: 'GHz', better: 'higher', weight: 2.5, column: true, explain: 'Top speed of a single core under load. Matters most for games and snappy desktop use.' },
    { key: 'base', label: 'Base clock', get: (p) => p.baseClockGHz, unit: 'GHz', better: 'higher', weight: 1, explain: 'Speed the CPU guarantees with all cores busy.' },
    { key: 'tdp', label: 'TDP', get: (p) => p.tdpW, unit: 'W', column: true, explain: 'Heat the cooler must handle, roughly its power draw. Higher-performing chips usually draw more, so it isn’t scored either way.' },
    { key: 'socket', label: 'Socket', get: (p) => p.socket, explain: 'The motherboard socket it fits.' },
    { key: 'memory', label: 'Memory support', get: (p) => p.memoryTypes.join(' / '), explain: 'RAM generations its memory controller supports.' },
    {
      key: 'igpu',
      label: 'Integrated graphics',
      get: (p) => p.integratedGraphics ?? 'None',
      rank: (p) => (p.integratedGraphics ? 1 : 0),
      better: 'higher',
      weight: 0.5,
      explain: 'Built-in graphics let you use the PC without a graphics card (fine for desktop work, light games).',
    },
    { key: 'cooler', label: 'Cooler in the box', get: (p) => p.includesCooler, format: (p) => yesNo(p.includesCooler), rank: (p) => (p.includesCooler ? 1 : 0), better: 'higher', weight: 0.25, explain: 'Whether a stock cooler is included, saving you buying one.' },
    ...common<C.Cpu>(3),
  ],
};

const DDR = (t: string) => (t === 'DDR5' ? 2 : 1);

const motherboards: CategoryDef<C.Motherboard> = {
  slug: 'motherboards',
  title: 'Motherboards',
  singular: 'motherboard',
  icon: 'board',
  summary: 'Connects everything; decides what you can plug in.',
  intro: [
    'Every other part plugs into the motherboard. Its socket and chipset decide which CPUs fit, its slots decide how much memory and how many drives you can add, and its power delivery feeds the CPU.',
    'The form factor (ATX, Micro-ATX, Mini-ITX, E-ATX) is its size, which decides which cases it fits.',
  ],
  tips: [
    'Pick the CPU first, then a board with the same socket.',
    'Count your drives: each NVMe SSD needs an M.2 slot.',
    'Built-in Wi-Fi saves a separate card if you can’t run a network cable.',
    'Smaller boards (Mini-ITX) have fewer slots but fit tiny cases.',
  ],
  items: C.motherboards,
  displayName: withBrand,
  specs: [
    { key: 'socket', label: 'Socket', get: (p) => p.socket, column: true, explain: 'Which CPUs fit.' },
    { key: 'chipset', label: 'Chipset', get: (p) => p.chipset, column: true, explain: 'The chip that adds extra USB, SATA and PCIe lanes; higher-end chipsets add more and allow overclocking.' },
    { key: 'form', label: 'Form factor', get: (p) => p.formFactor, column: true, explain: 'The board’s size standard; the case must support it.' },
    { key: 'memtype', label: 'Memory type', get: (p) => p.memoryType, rank: (p) => DDR(p.memoryType), better: 'higher', weight: 1, explain: 'DDR5 is the current, faster generation; DDR4 boards are cheaper and work with older RAM.' },
    { key: 'slots', label: 'Memory slots', get: (p) => p.memorySlots, better: 'higher', weight: 1, explain: 'Four slots leave room to add RAM later; two is normal on small boards.' },
    { key: 'maxmem', label: 'Max memory', get: (p) => p.maxMemoryGB, unit: 'GB', better: 'higher', weight: 1, explain: 'The most RAM the board supports.' },
    { key: 'm2', label: 'M.2 slots', get: (p) => p.m2Slots, better: 'higher', weight: 2, column: true, explain: 'Slots for fast NVMe SSDs.' },
    { key: 'sata', label: 'SATA ports', get: (p) => p.sataPorts, better: 'higher', weight: 1, explain: 'Connections for 2.5" SSDs and hard drives.' },
    { key: 'wifi', label: 'Wi-Fi', get: (p) => p.wifi, format: (p) => yesNo(p.wifi), rank: (p) => (p.wifi ? 1 : 0), better: 'higher', weight: 1, explain: 'Built-in wireless networking (and usually Bluetooth).' },
    ...common<C.Motherboard>(2),
  ],
};

const ram: CategoryDef<C.Ram> = {
  slug: 'ram',
  title: 'Memory (RAM)',
  singular: 'memory kit',
  icon: 'ram',
  summary: 'Short-term workspace for everything running right now.',
  intro: [
    'RAM holds whatever the CPU is working on right now: open programs, the game you’re playing, browser tabs. It’s wiped when the PC turns off. Too little and the PC slows down as it swaps to the drive.',
    'Speed (MT/s) and latency (CL) together decide how quickly the CPU gets its data. A kit is sold as matching sticks so they run in dual channel.',
  ],
  tips: [
    'DDR4 and DDR5 are not interchangeable; match the motherboard.',
    '16 GB is the minimum for gaming today; 32 GB is comfortable; 64 GB+ for heavy creative work.',
    'Buy one kit with all the sticks you need rather than mixing kits.',
    'Tall heatspreaders can clash with big air coolers.',
  ],
  items: C.ram,
  displayName: withBrand,
  specs: [
    { key: 'capacity', label: 'Capacity', get: (p) => p.totalCapacityGB, format: (p) => `${p.totalCapacityGB} GB (${p.modules} × ${p.capacityPerModuleGB} GB)`, better: 'higher', weight: 3, column: true, explain: 'Total memory in the kit, and how it’s split across sticks.' },
    { key: 'type', label: 'Type', get: (p) => p.type, rank: (p) => DDR(p.type), better: 'higher', weight: 1, column: true, explain: 'Memory generation; must match the motherboard.' },
    { key: 'speed', label: 'Speed', get: (p) => p.speedMTs, unit: 'MT/s', better: 'higher', weight: 2, column: true, explain: 'Data transfers per second. Higher moves more data.' },
    { key: 'cl', label: 'CAS latency', get: (p) => p.casLatency, format: (p) => `CL${p.casLatency}`, better: 'lower', weight: 1, explain: 'Clock cycles before data arrives. Lower is quicker, but compare it together with speed.' },
    {
      key: 'latency',
      label: 'True latency',
      get: (p) => Math.round(((p.casLatency * 2000) / p.speedMTs) * 100) / 100,
      unit: 'ns',
      better: 'lower',
      weight: 2,
      explain: 'CAS latency turned into nanoseconds (CL × 2000 ÷ MT/s): the real delay, so kits of different speeds compare fairly.',
    },
    { key: 'height', label: 'Height', get: (p) => p.heightMm, unit: 'mm', explain: 'Matters for clearance under large air coolers.' },
    { key: 'rgb', label: 'RGB lighting', get: (p) => p.rgb, format: (p) => yesNo(p.rgb), explain: 'Looks only; doesn’t affect performance.' },
    ...common<C.Ram>(1),
  ],
};

const VRAM = (t: string) => (t === 'GDDR7' ? 3 : t === 'GDDR6X' ? 2 : 1);

const gpus: CategoryDef<C.Gpu> = {
  slug: 'gpus',
  title: 'Graphics cards (GPUs)',
  singular: 'graphics card',
  icon: 'gpu',
  summary: 'Draws every frame you see; the key part for gaming.',
  intro: [
    'The graphics card renders everything on screen. In games it’s usually the part that decides your frame rate and how high you can set the graphics. It also speeds up video editing, 3D work and AI tools.',
    'Video memory (VRAM) holds textures and frames; running out causes stutter at high resolutions. The card plugs into the top PCIe x16 slot and takes its own power cables from the PSU.',
  ],
  tips: [
    'Check the card’s length against the case’s maximum GPU length.',
    'Your PSU should meet the card’s recommended wattage and have the right connectors.',
    'For 1440p and 4K gaming, more VRAM (12–16 GB+) ages better.',
    'Specs don’t capture everything: newer architectures do more per clock. The catalog tier reflects that.',
  ],
  items: C.gpus,
  displayName: (p) => (p.brand === p.chipVendor ? p.name : withBrand(p)),
  specs: [
    { key: 'vram', label: 'Video memory', get: (p) => p.vramGB, unit: 'GB', better: 'higher', weight: 3, column: true, explain: 'Memory on the card for textures and frames. More helps at high resolution and settings.' },
    { key: 'vramtype', label: 'Memory type', get: (p) => p.vramType, rank: (p) => VRAM(p.vramType), better: 'higher', weight: 1.5, explain: 'Generation of the video memory: GDDR7 is faster than GDDR6X, which is faster than GDDR6.' },
    { key: 'tdp', label: 'Power draw', get: (p) => p.tdpW, unit: 'W', column: true, explain: 'Typical board power. Faster cards usually draw more, so it isn’t scored either way, but it decides your PSU and cooling.' },
    { key: 'psu', label: 'Recommended PSU', get: (p) => p.recommendedPsuW, unit: 'W', explain: 'Total power supply wattage the maker recommends for a PC with this card.' },
    { key: 'length', label: 'Length', get: (p) => p.lengthMm, unit: 'mm', better: 'lower', practical: 'fits more cases', column: true, explain: 'Shorter cards fit more cases. It doesn’t make a card better, so it isn’t scored.' },
    { key: 'slots', label: 'Thickness', get: (p) => p.slots, format: (p) => `${p.slots} slots`, better: 'lower', practical: 'leaves more slots free', explain: 'How many expansion slots it covers. Thicker cards cool better but block slots below.' },
    { key: 'power', label: 'Power connectors', get: (p) => p.powerConnectors.join(' + '), explain: 'Cables it needs from the PSU. 12VHPWR / 12V-2x6 need a matching cable or adapter.' },
    { key: 'vendor', label: 'Chip maker', get: (p) => p.chipVendor, explain: 'Who designed the graphics chip: NVIDIA, AMD or Intel.' },
    ...common<C.Gpu>(4),
  ],
};

const STORAGE_TYPE = (t: string) => (t === 'NVMe' ? 3 : t === 'SATA SSD' ? 2 : 1);

const storage: CategoryDef<C.Storage> = {
  slug: 'storage',
  title: 'Storage drives',
  singular: 'drive',
  icon: 'storage',
  summary: 'Keeps your files, games and operating system.',
  intro: [
    'Drives keep everything when the PC is off: the operating system, games, photos. The drive’s speed decides how fast the PC boots and games load.',
    'NVMe SSDs plug straight into an M.2 slot and are the fastest. SATA SSDs are slower but still far quicker than hard drives, which are cheapest per terabyte and best for bulk storage.',
  ],
  tips: [
    'Put the operating system and games on an SSD; NVMe is ideal.',
    'Leave 10–20% free; SSDs slow down when nearly full.',
    'PCIe 4.0 and 5.0 drives need a matching M.2 slot to reach full speed.',
    'Hard drives are fine for backups and media libraries.',
  ],
  items: C.storage,
  displayName: withBrand,
  specs: [
    { key: 'capacity', label: 'Capacity', get: (p) => p.capacityGB, format: (p) => (p.capacityGB >= 1000 ? `${p.capacityGB / 1000} TB` : `${p.capacityGB} GB`), better: 'higher', weight: 2, column: true, explain: 'How much it holds.' },
    { key: 'read', label: 'Sequential read', get: (p) => p.seqReadMBs, unit: 'MB/s', better: 'higher', weight: 3, column: true, explain: 'Top speed reading large files, like loading a game.' },
    { key: 'type', label: 'Type', get: (p) => p.type, rank: (p) => STORAGE_TYPE(p.type), better: 'higher', weight: 1, column: true, explain: 'NVMe SSD > SATA SSD > hard drive for speed, especially for small random reads.' },
    { key: 'iface', label: 'Interface', get: (p) => p.interface, explain: 'How it connects. PCIe generations double in bandwidth each time.' },
    { key: 'form', label: 'Form factor', get: (p) => p.formFactor, explain: 'Physical size: M.2 stick, 2.5" or 3.5".' },
    ...common<C.Storage>(1),
  ],
};

const EFFICIENCY: Record<string, number> = { White: 1, Bronze: 2, Silver: 3, Gold: 4, Platinum: 5, Titanium: 6 };
const MODULAR: Record<string, number> = { None: 1, Semi: 2, Full: 3 };

const psus: CategoryDef<C.Psu> = {
  slug: 'psus',
  title: 'Power supplies (PSUs)',
  singular: 'power supply',
  icon: 'psu',
  summary: 'Turns wall power into the voltages your parts need.',
  intro: [
    'The PSU converts mains power into the 12 V, 5 V and 3.3 V the parts run on, and feeds them through cables to the motherboard, CPU, graphics card and drives.',
    'A good PSU is the part you shouldn’t skimp on: a cheap one can be unstable under load, and a failing one can damage other parts.',
  ],
  tips: [
    'Size it for your graphics card’s recommended wattage, plus some headroom.',
    'The 80 Plus rating is efficiency: Gold or better wastes less power as heat.',
    'Modular PSUs let you plug in only the cables you need, which keeps the case tidy.',
    'ATX 3.x units have the native 12V-2x6 cable newer GPUs use.',
  ],
  items: C.psus,
  displayName: withBrand,
  specs: [
    { key: 'watts', label: 'Wattage', get: (p) => p.wattage, unit: 'W', better: 'higher', weight: 3, column: true, explain: 'The most continuous power it can deliver.' },
    { key: 'eff', label: '80 Plus rating', get: (p) => p.efficiency, rank: (p) => EFFICIENCY[p.efficiency] ?? 0, better: 'higher', weight: 2, column: true, explain: 'Efficiency certification: Bronze < Silver < Gold < Platinum < Titanium. Higher wastes less power as heat and noise.' },
    { key: 'mod', label: 'Modular cables', get: (p) => p.modular, rank: (p) => MODULAR[p.modular] ?? 0, better: 'higher', weight: 1, column: true, explain: 'Fully modular means every cable detaches, for easier, tidier builds.' },
    { key: 'atx3', label: 'ATX 3.x', get: (p) => p.atx3, format: (p) => yesNo(p.atx3), rank: (p) => (p.atx3 ? 1 : 0), better: 'higher', weight: 1, explain: 'Newer standard with a native 12V-2x6 GPU cable and better handling of power spikes.' },
    { key: 'form', label: 'Form factor', get: (p) => p.formFactor, explain: 'ATX for most cases; SFX / SFX-L for small cases.' },
    { key: 'length', label: 'Length', get: (p) => p.lengthMm, unit: 'mm', better: 'lower', practical: 'more room for cables', explain: 'Shorter units leave more room for cables in the case.' },
    ...common<C.Psu>(1),
  ],
};

const coolers: CategoryDef<C.Cooler> = {
  slug: 'coolers',
  title: 'CPU coolers',
  singular: 'cooler',
  icon: 'cooler',
  summary: 'Carries heat away from the CPU so it stays fast and quiet.',
  intro: [
    'The cooler pulls heat out of the CPU. A CPU that runs too hot slows itself down, so a better cooler means more sustained speed and less fan noise.',
    'Air coolers use heatpipes and fins with a fan. All-in-one (AIO) liquid coolers pump liquid to a radiator mounted on the case, which moves the heat out of the case directly.',
  ],
  tips: [
    'Its rated TDP should comfortably exceed your CPU’s.',
    'Check air-cooler height against the case’s maximum cooler height.',
    'AIO radiators need a matching mount (240, 280, 360 mm…) in the case.',
    'Big air coolers can overhang the RAM slots; tall RAM may not fit.',
  ],
  items: C.coolers,
  displayName: withBrand,
  specs: [
    { key: 'tdp', label: 'Rated for', get: (p) => p.ratedTdpW, unit: 'W', better: 'higher', weight: 3, column: true, explain: 'How much CPU heat it’s designed to handle.' },
    { key: 'type', label: 'Type', get: (p) => p.type, format: (p) => (p.type === 'AIO' ? 'All-in-one liquid' : 'Air'), column: true, explain: 'Air (heatsink + fan) or all-in-one liquid (pump + radiator).' },
    { key: 'size', label: 'Size', get: (p) => p.heightMm ?? p.radiatorMm, format: (p) => (p.type === 'AIO' ? `${p.radiatorMm} mm radiator` : `${p.heightMm} mm tall`), column: true, explain: 'Air coolers: height above the CPU (check the case limit). AIOs: radiator length (check the case’s radiator mounts).' },
    { key: 'sockets', label: 'Sockets', get: (p) => p.sockets.length, format: (p) => p.sockets.join(', '), better: 'higher', weight: 0.5, explain: 'CPU sockets it has mounting hardware for.' },
    ...common<C.Cooler>(1),
  ],
};

const BOARD_SIZES = ['Mini-ITX', 'Micro-ATX', 'ATX', 'E-ATX'];

const cases: CategoryDef<C.Case> = {
  slug: 'cases',
  title: 'Cases',
  singular: 'case',
  icon: 'case',
  summary: 'Holds and protects everything, and moves air through it.',
  intro: [
    'The case holds every part, protects it, and channels air through it: in at the front, out at the back and top. Its size decides which motherboards, graphics cards, coolers and radiators fit.',
    'Mid towers suit most builds; full towers give room for big radiators and many drives; small-form-factor (SFF) cases fit Mini-ITX builds in a fraction of the space, with tighter limits.',
  ],
  tips: [
    'Check four limits: board size, GPU length, air-cooler height and radiator size.',
    'Mesh front panels breathe better than solid glass fronts.',
    'Small cases often need SFX power supplies and low-profile coolers.',
  ],
  items: C.cases,
  displayName: withBrand,
  specs: [
    { key: 'type', label: 'Type', get: (p) => p.type, column: true, explain: 'Rough size class.' },
    { key: 'boards', label: 'Motherboards', get: (p) => p.supportedBoards.length, format: (p) => [...p.supportedBoards].sort((a, b) => BOARD_SIZES.indexOf(a) - BOARD_SIZES.indexOf(b)).join(', '), better: 'higher', weight: 1, explain: 'Board sizes it fits.' },
    { key: 'gpu', label: 'Max GPU length', get: (p) => p.maxGpuLengthMm, unit: 'mm', better: 'higher', weight: 2, column: true, explain: 'Longest graphics card that fits.' },
    { key: 'cooler', label: 'Max cooler height', get: (p) => p.maxCoolerHeightMm, unit: 'mm', better: 'higher', weight: 2, column: true, explain: 'Tallest air cooler that fits.' },
    { key: 'rad', label: 'Max radiator', get: (p) => p.maxRadiatorMm, format: (p) => (p.maxRadiatorMm ? `${p.maxRadiatorMm} mm` : 'None'), better: 'higher', weight: 2, explain: 'Largest AIO radiator it can mount.' },
    { key: 'psu', label: 'PSU types', get: (p) => p.supportedPsu.join(', '), explain: 'Power supply sizes it takes.' },
    {
      key: 'volume',
      label: 'Volume',
      get: (p) => Math.round((p.dimensionsMm.width * p.dimensionsMm.height * p.dimensionsMm.depth) / 1e6 * 10) / 10,
      unit: 'L',
      format: (p) => `${Math.round((p.dimensionsMm.width * p.dimensionsMm.height * p.dimensionsMm.depth) / 1e5) / 10} L (${p.dimensionsMm.width} × ${p.dimensionsMm.height} × ${p.dimensionsMm.depth} mm)`,
      explain: 'Outside size. Smaller takes less desk space; bigger is easier to build in and cool.',
    },
    ...common<C.Case>(1),
  ],
};

export const CATEGORIES: CategoryDef[] = [cpus, motherboards, ram, gpus, storage, psus, coolers, cases] as unknown as CategoryDef[];

export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
