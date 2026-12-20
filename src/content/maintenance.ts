import type { LessonContext, LessonEntry } from './lesson';
import type { PartKey } from '../data/build';
import type { IconName } from '../ui/Icon';
import { FULL_BUILD } from './lessons/assemble';

// Maintenance procedures. They reuse the lesson format (steps, 3D, animations)
// on the finished build, but live in their own section and don't count toward
// the build guide's progress.

export type Frequency = 'monthly' | 'quarterly' | 'yearly' | 'years' | 'as-needed';

export interface MaintenanceEntry extends LessonEntry {
  track: 'maintain';
  component: string;
  icon: IconName;
  frequency: Frequency;
  /** Shown next to the frequency, e.g. "every 2–3 years". */
  when: string;
  minutes: number;
  difficulty: 'Easy' | 'Moderate' | 'Advanced';
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  monthly: 'Monthly',
  quarterly: 'Every 3–6 months',
  yearly: 'Once a year',
  years: 'Every few years',
  'as-needed': 'When needed',
};

const BUILT = { visible: FULL_BUILD, inCase: true };

/** Frame a part if the build has it, otherwise the motherboard. */
const partOrBoard = (part: PartKey, id: string = part) => ({ build }: LessonContext) => (build[part] ? [id] : ['board']);

const POWER_OFF = {
  text: 'Shut the PC down, switch the PSU off at its rear switch and unplug the power cable. Press the power button once to drain what’s left, then touch bare metal to discharge yourself.',
  focus: partOrBoard('psu'),
};

export const MAINTENANCE: MaintenanceEntry[] = [
  {
    id: 'thermal-paste',
    track: 'maintain',
    component: 'CPU',
    icon: 'cpu',
    frequency: 'years',
    when: 'every 2–3 years, or when CPU temperatures creep up',
    minutes: 30,
    difficulty: 'Moderate',
    title: 'Replace the thermal paste',
    goal: ({ build }) =>
      `Take the ${build.cooler ? `${build.cooler.brand} ${build.cooler.name}` : 'cooler'} off, clean away the old paste and apply fresh paste so heat flows from the CPU to the cooler again.`,
    needs: ['cpu', 'cooler'],
    tools: ['Thermal paste', 'Isopropyl alcohol (90% or stronger)', 'Lint-free cloth or coffee filters', 'Phillips #2 screwdriver'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      {
        text: ({ build }) => `Unplug the cooler’s ${build.cooler?.type === 'AIO' ? 'pump and fan cables' : 'fan cable'} from the CPU_FAN header.`,
        focus: ({ header }) => ['cooler', header('cpu-fan') ?? ''].filter(Boolean),
        highlight: ({ header }) => [header('cpu-fan') ?? ''].filter(Boolean),
      },
      {
        text: ({ build }) =>
          build.cooler?.type === 'AIO'
            ? 'Loosen the pump’s screws a few turns at a time, diagonally, until they’re free. The radiator can stay mounted in the case.'
            : 'Loosen the cooler’s screws a few turns at a time, alternating sides, until they’re free.',
        focus: ['cooler'],
        screws: { site: 'cooler', action: 'out' },
      },
      {
        text: 'Twist the cooler gently side to side to break the paste’s grip, then lift it straight up and set it down on its side.',
        focus: ['cooler', 'cpu'],
        removes: 'cooler',
        paste: 'old',
      },
      {
        text: 'Wipe the old paste off the CPU and off the cooler’s base with isopropyl alcohol on a lint-free cloth, until both are clean and shiny.',
        focus: ['cpu'],
        paste: 'old',
      },
      {
        text: 'Put a pea-sized dot of new paste (about 4–5 mm) in the centre of the CPU. Don’t spread it: the cooler’s pressure does that evenly.',
        focus: ['cpu'],
        paste: 'new',
      },
      {
        text: 'Lower the cooler straight down onto the paste and tighten the screws a few turns at a time, diagonally, until snug.',
        installs: 'cooler',
        focus: ['cooler'],
        screws: { site: 'cooler', action: 'in' },
      },
      {
        text: 'Reconnect the cooler’s cable to CPU_FAN, plug the PC back in and check the CPU temperature in the BIOS or a monitoring app.',
        focus: ({ header }) => ['cooler', header('cpu-fan') ?? ''].filter(Boolean),
        highlight: ({ header }) => [header('cpu-fan') ?? ''].filter(Boolean),
      },
    ],
    gotchas: ({ build }) => [
      ...(build.board.socket === 'AM4'
        ? ['On AM4, old paste can glue the CPU to the cooler and pull it out of the socket with the lever still down, bending pins. Always twist before you lift.']
        : []),
      'More paste isn’t better: too much insulates instead of conducting. A pea-sized dot is right for desktop CPUs.',
      'Use isopropyl alcohol, never water. Let it evaporate fully before applying new paste.',
    ],
  },
  {
    id: 'dust-filters',
    track: 'maintain',
    component: 'Case',
    icon: 'case',
    frequency: 'monthly',
    when: 'monthly, more often with pets',
    minutes: 5,
    difficulty: 'Easy',
    title: 'Clean the dust filters',
    goal: 'Keep air flowing into the case by clearing the mesh filters before dust builds up inside.',
    needs: ['case'],
    stage: BUILT,
    steps: [
      { text: 'Pull out the front, bottom and top dust filters. Most slide or snap out; some are magnetic.', focus: ['case'] },
      { text: 'Vacuum them or rinse them under the tap, and let them dry completely.', focus: ['case'] },
      { text: 'Clip them back in. Clean filters mean the fans can run slower and quieter.', focus: ['case'] },
    ],
    gotchas: ['Never put a wet filter back in a running PC.'],
  },
  {
    id: 'dust-inside',
    track: 'maintain',
    component: 'Whole PC',
    icon: 'cooler',
    frequency: 'quarterly',
    when: 'every 3–6 months',
    minutes: 20,
    difficulty: 'Easy',
    title: 'Dust the inside',
    goal: 'Blow the dust out of the heatsinks, fans and radiator so everything runs cool and quiet.',
    needs: [],
    tools: ['Compressed air (can or electric duster)', 'Soft brush'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      { text: 'Take the PC somewhere you don’t mind dust flying (outdoors is ideal) and remove the side panel.', focus: partOrBoard('case') },
      {
        text: 'Hold each fan still with a finger, then blow short bursts of air through it and the heatsink behind it. Start with the CPU cooler.',
        focus: partOrBoard('cooler'),
        air: { targets: partOrBoard('cooler'), fans: true },
      },
      { text: 'Do the same for the graphics card: hold its fans and blow through the fins from both sides.', focus: partOrBoard('gpu'), air: { targets: partOrBoard('gpu'), fans: true } },
      { text: 'Blow out the PSU’s intake from outside the case, and the case fans.', focus: partOrBoard('psu'), air: { targets: partOrBoard('psu'), fans: true } },
      { text: 'Brush dust off the board’s heatsinks and slots, then put the side panel back.', focus: ['board'] },
    ],
    gotchas: [
      'Letting fans spin freely in the airflow can over-spin them and wear the bearings.',
      'Keep the can upright and use short bursts, or it can spray freezing liquid propellant.',
      'Don’t vacuum inside the case: vacuum nozzles build up static.',
    ],
  },
  {
    id: 'gpu-care',
    track: 'maintain',
    component: 'Graphics card',
    icon: 'gpu',
    frequency: 'quarterly',
    when: 'every 3–6 months, with the dusting',
    minutes: 15,
    difficulty: 'Easy',
    title: 'Graphics card care',
    goal: ({ build }) => `Keep the ${build.gpu?.name ?? 'graphics card'} cool, secure and well powered.`,
    needs: ['gpu'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      { text: 'Hold the card’s fans and blow air through the heatsink fins until no more dust comes out.', focus: ['gpu'], air: { targets: ['gpu'], fans: true } },
      {
        text: ({ build }) =>
          build.gpu?.powerConnectors.some((c) => !/^\d-pin$/.test(c))
            ? 'Check the power plug is pushed fully home with no gap. A half-seated 12VHPWR / 12V-2x6 plug can overheat.'
            : 'Check the power cables are pushed fully home.',
        focus: ({ build }) => ['gpu', ...(build.gpu?.powerConnectors.map((_, i) => `cable-gpu-${i}`) ?? [])],
      },
      { text: 'Look along the card: if it sags toward the case floor, fit the support bracket that came with it.', focus: ['gpu'] },
      { text: 'Update the graphics driver from NVIDIA, AMD or Intel for fixes and performance.' },
    ],
    gotchas: ['Replacing a card’s own thermal paste or pads is an advanced job and can void its warranty. Leave it unless temperatures are clearly too high.'],
  },
  {
    id: 'cooler-check',
    track: 'maintain',
    component: 'Cooler',
    icon: 'cooler',
    frequency: 'yearly',
    when: 'once a year',
    minutes: 10,
    difficulty: 'Easy',
    title: 'Cooler check',
    goal: 'Make sure the CPU cooler’s fans and pump are healthy.',
    needs: ['cooler'],
    stage: BUILT,
    steps: [
      {
        text: ({ build }) =>
          build.cooler?.type === 'AIO'
            ? 'Listen to the pump with the PC on: a steady hum is normal; grinding, rattling or loud gurgling is not.'
            : 'With the PC on, listen to the cooler fan: clicking or grinding means a worn bearing.',
        focus: ['cooler'],
      },
      { text: 'Check idle and full-load CPU temperatures; if they’ve crept up a lot since new, it’s time to dust or repaste.', focus: ['cpu', 'cooler'] },
      {
        text: ({ build }) =>
          build.cooler?.type === 'AIO'
            ? 'All-in-one coolers slowly lose liquid; plan to replace one after roughly 5–7 years.'
            : 'Air cooler fans are standard sizes, so a worn one is cheap to replace.',
        focus: ['cooler'],
      },
    ],
    gotchas: ['If the pump stops, the CPU throttles hard within seconds. A sudden temperature spike at idle is the warning sign.'],
  },
  {
    id: 'psu-check',
    track: 'maintain',
    component: 'Power supply',
    icon: 'psu',
    frequency: 'yearly',
    when: 'once a year',
    minutes: 10,
    difficulty: 'Easy',
    title: 'Power supply check',
    goal: 'Keep the PSU breathing and its cables secure, and know the signs it’s failing.',
    needs: ['psu'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      { text: 'Clean the PSU’s bottom filter and blow dust out of its fan from outside the case.', focus: ['psu'], air: { targets: ['psu'], fans: true } },
      { text: 'Check the 24-pin, CPU and GPU power plugs are fully seated and no cable is bent sharply at the plug.', focus: ['cable-atx24', 'psu'] },
      { text: 'Know the signs of a failing PSU: random shutdowns under load, a burning smell, or loud buzzing. Replace it rather than repair it.', focus: ['psu'] },
    ],
    gotchas: ['Never open a power supply. Its capacitors can hold a dangerous charge even when unplugged.'],
  },
  {
    id: 'storage-health',
    track: 'maintain',
    component: 'Storage',
    icon: 'storage',
    frequency: 'quarterly',
    when: 'every few months',
    minutes: 10,
    difficulty: 'Easy',
    title: 'Drive health check',
    goal: ({ build }) => `Catch a failing drive early and keep the ${build.storage ? `${build.storage.brand} ${build.storage.name}` : 'drive'} fast.`,
    needs: ['storage'],
    stage: BUILT,
    steps: [
      {
        text: ({ build }) =>
          `Check the drive’s health (SMART) with ${build.storage?.brand ? `${build.storage.brand}’s own tool` : 'the maker’s tool'} or a free one like CrystalDiskInfo. “Good” is what you want.`,
        focus: ['storage'],
      },
      { text: 'Install firmware updates from the same tool: they often fix bugs and improve reliability.', focus: ['storage'] },
      { text: 'Keep 10–20% of an SSD free; it slows down and wears faster when nearly full.', focus: ['storage'] },
      {
        text: ({ build }) =>
          build.storage?.type === 'HDD'
            ? 'Hard drives benefit from defragmenting now and then (Windows does it on a schedule).'
            : 'Don’t defragment an SSD. Windows “optimises” it with TRIM instead, which is what you want.',
      },
      { text: 'Back up what matters: keep copies on another drive and off-site (cloud). Drives fail without warning.' },
    ],
    gotchas: ['A rising count of “reallocated sectors” or “media errors” in SMART means back up now and replace the drive.'],
  },
  {
    id: 'cmos-battery',
    track: 'maintain',
    component: 'Motherboard',
    icon: 'board',
    frequency: 'as-needed',
    when: 'when the clock or BIOS settings keep resetting (usually after 5+ years)',
    minutes: 10,
    difficulty: 'Easy',
    title: 'Replace the CMOS battery',
    goal: 'Swap the board’s coin cell so it keeps the clock and BIOS settings while unplugged.',
    needs: [],
    tools: ['A new CR2032 coin cell'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      {
        text: ({ layout }) =>
          layout.battery
            ? 'Find the coin cell on the board. If the graphics card covers it, take the card out first.'
            : 'On this board the battery isn’t on the top surface: Mini-ITX boards often put it on a cable or on the back. Check the manual.',
        focus: ({ layout }) => (layout.battery ? ['battery'] : ['board']),
      },
      { text: 'Press the small metal clip beside it and the battery pops up. Lift it out.', focus: ({ layout }) => (layout.battery ? ['battery'] : ['board']) },
      { text: 'Push in a new CR2032, + side up, until it clicks.', focus: ({ layout }) => (layout.battery ? ['battery'] : ['board']) },
      {
        text: ({ build }) =>
          `Power on and re-enter your BIOS settings: date and time, boot order, and ${build.board.socket.startsWith('LGA') ? 'XMP' : 'EXPO'} for the memory.`,
      },
    ],
    gotchas: ['A flat battery is harmless but annoying: the PC still works, it just forgets its settings every time it’s unplugged.'],
  },
  {
    id: 'bios-update',
    track: 'maintain',
    component: 'Motherboard',
    icon: 'board',
    frequency: 'as-needed',
    when: 'for new CPU support, security fixes, or a known bug',
    minutes: 15,
    difficulty: 'Moderate',
    title: 'Update the BIOS',
    goal: ({ build }) => `Update the ${build.board.brand} ${build.board.name}’s firmware safely.`,
    needs: [],
    tools: ['A USB stick (FAT32)'],
    stage: BUILT,
    steps: [
      {
        text: ({ build }) => `Note the exact board model (${build.board.name}) and the current BIOS version, shown on the BIOS’s main screen.`,
        focus: ['board'],
      },
      { text: ({ build }) => `Download the newest BIOS for exactly that model from ${build.board.brand}’s support site, and read what it changes.` },
      { text: 'Copy the file to a FAT32-formatted USB stick.' },
      {
        text: ({ build }) =>
          `Use the BIOS’s built-in updater (${{ ASUS: 'EZ Flash', MSI: 'M-Flash', Gigabyte: 'Q-Flash', ASRock: 'Instant Flash' }[build.board.brand] ?? 'the flash tool'}) or the board’s BIOS Flashback button, and pick the file.`,
        focus: ['io'],
      },
      { text: 'Wait without touching anything until it restarts on its own; it may reboot several times. Then re-apply your settings.' },
    ],
    gotchas: ['Never switch off during an update. If it does fail, BIOS Flashback (a button on the rear I/O on many boards) can recover it.'],
  },
  {
    id: 'reseat-ram',
    track: 'maintain',
    component: 'Memory',
    icon: 'ram',
    frequency: 'as-needed',
    when: 'when the PC won’t start, crashes, or shows less memory',
    minutes: 10,
    difficulty: 'Easy',
    title: 'Reseat the memory',
    goal: 'Take the RAM out and put it back firmly: it fixes a surprising number of start-up problems.',
    needs: ['ram'],
    stage: BUILT,
    steps: [
      POWER_OFF,
      { text: 'Push the latches on the memory slots outward to release the sticks.', focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`), latches: 'opening' },
      {
        text: 'Lift the sticks straight out, holding them by the edges.',
        focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`),
        removes: 'ram',
        latches: 'open',
      },
      {
        text: 'Blow any dust out of the empty slots.',
        focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`),
        latches: 'open',
        air: { targets: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`) },
      },
      {
        text: 'Line up the notches and press each stick down on both ends until the latches click shut.',
        focus: ({ ramSlotIds }) => ramSlotIds.map((_, i) => `ram-${i}`),
        installs: 'ram',
        latches: 'closing',
      },
    ],
    gotchas: ['If the PC still won’t start, try one stick at a time to find a faulty stick or slot.'],
  },
];

export const maintenanceById = (id: string) => MAINTENANCE.find((m) => m.id === id);
