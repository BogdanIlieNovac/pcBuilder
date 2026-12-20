import type { LessonEntry, StagePart } from '../lesson';

// Assembly in the usual real-world order: as much as possible on the bench,
// then into the case. Each lesson's stage adds its part to the previous one.

const BENCH: StagePart[] = [];
const WITH_CPU: StagePart[] = ['cpu'];
const WITH_SSD: StagePart[] = [...WITH_CPU, 'storage'];
const WITH_RAM: StagePart[] = [...WITH_SSD, 'ram'];
const WITH_COOLER: StagePart[] = [...WITH_RAM, 'cooler'];
const IN_CASE: StagePart[] = [...WITH_COOLER, 'case'];
const WITH_PSU: StagePart[] = [...IN_CASE, 'psu'];
const WITH_GPU: StagePart[] = [...WITH_PSU, 'gpu'];
const WITH_DRIVE: StagePart[] = [...WITH_GPU, 'drive'];
export const FULL_BUILD: StagePart[] = [...WITH_DRIVE, 'cables'];

const slotList = (slots: number[]) => slots.map((s) => s + 1).join(slots.length === 2 ? ' and ' : ', ');

export const assembleLessons: LessonEntry[] = [
  {
    id: 'workspace',
    track: 'assemble',
    title: 'Prepare your workspace',
    goal: 'Set up a safe, static-free space and get to know your motherboard before anything goes on it.',
    needs: [],
    tools: ['Phillips #2 screwdriver', 'A bowl or tray for screws', 'Anti-static wrist strap (optional)', 'Zip or Velcro ties'],
    stage: { visible: BENCH, inCase: false },
    steps: [
      { text: 'Clear a large, hard table with good light. Avoid carpet: walking on it builds up static.' },
      {
        text: 'Discharge yourself before touching parts: touch bare metal on a grounded object, or wear an anti-static strap clipped to bare metal.',
      },
      {
        text: ({ build }) =>
          `Lay the ${build.board.brand} ${build.board.name} on top of its box, not on the anti-static bag (the outside of the bag can conduct). Hold boards by their edges.`,
        focus: ['board'],
      },
      {
        text: ({ build }) =>
          `Keep the ${build.board.name} manual open (or the PDF from ${build.board.brand}'s site). Header pinouts and slot rules differ between boards, and later lessons point you to it.`,
      },
    ],
    gotchas: ['Never touch the gold contacts or the pins in the CPU socket.', 'Keep drinks and pets away from the bench.'],
  },
  {
    id: 'cpu',
    track: 'assemble',
    title: 'Install the CPU',
    goal: ({ build }) => (build.cpu ? `Seat the ${build.cpu.brand} ${build.cpu.name} in the ${build.board.socket} socket.` : `Seat the CPU in the ${build.board.socket} socket.`),
    needs: ['cpu'],
    stage: { visible: WITH_CPU, inCase: false },
    steps: [
      {
        text: ({ build }) =>
          build.board.socket === 'AM4'
            ? 'Lift the socket lever all the way up, to about 90°.'
            : 'Open the socket: press the retention lever down and out from under its hook, swing it up, then lift the metal load plate.',
        focus: ['socket'],
        socket: 'opening',
      },
      {
        text: ({ build }) =>
          build.board.socket.startsWith('LGA')
            ? 'Find the small gold triangle on one corner of the CPU and match it to the triangle on the socket. The notches on the CPU edges line up with keys in the socket.'
            : 'Find the small gold triangle on one corner of the CPU and match it to the triangle marked on the socket.',
        focus: ['socket'],
        socket: 'open',
      },
      {
        text: 'Hold the CPU by its edges and lower it straight down. It drops into place under its own weight. Don’t press or slide it.',
        installs: 'cpu',
        focus: ['cpu'],
        socket: 'open',
      },
      {
        text: ({ build }) =>
          build.board.socket === 'AM4'
            ? 'Lower the lever back down until it clicks under its hook.'
            : 'Lower the load plate, then push the lever down and under its hook. It takes firm pressure, which is normal. The plastic socket cover pops off; keep it in case the board ever goes back for repair.',
        focus: ['cpu'],
        socket: 'closing',
      },
    ],
    gotchas: ({ build }) => [
      build.board.socket === 'AM4'
        ? 'On AM4 the pins are on the CPU. A bent pin is the classic expensive mistake, so never set the CPU down pins-first.'
        : 'On LGA sockets the pins are in the socket. Never touch them or drop anything on them: bent socket pins are an expensive repair.',
      'If the CPU doesn’t sit flat, lift it out and check the triangle. Never force it.',
    ],
  },
  {
    id: 'ssd',
    track: 'assemble',
    title: 'Install the M.2 SSD',
    goal: ({ build }) =>
      build.storage?.type === 'NVMe'
        ? `Fit the ${build.storage.brand} ${build.storage.name} in the first M.2 slot, the fast one wired to the CPU.`
        : build.storage
          ? 'Your drive is SATA, so it goes in later, in the “Install the SATA drive” lesson. You can skip this one.'
          : 'Fit an NVMe SSD in the first M.2 slot.',
    needs: ['storage'],
    tools: ['Small Phillips screwdriver (#0 or #1)'],
    stage: { visible: WITH_SSD, inCase: false },
    steps: [
      {
        text: 'Unscrew the heatsink over the first M.2 slot, lift it off and set it aside. Put the screw in your bowl.',
        focus: ['m2-0', 'storage'],
        wiring: 'm2-0',
        screws: { site: 'm2-heatsink', action: 'out' },
      },
      { text: 'Peel the clear protective film off the heatsink’s thermal pad. Forgetting it is very common.', focus: ['m2-0', 'storage'], aside: 'm2-heatsink' },
      {
        text: 'Slide the SSD into the slot at about a 30° angle, gold contacts first, until they disappear into the connector.',
        aside: 'm2-heatsink',
        installs: 'storage',
        focus: ['storage', 'm2-0'],
      },
      {
        text: 'Press the free end down, lay the heatsink back on top and tighten its screw. On this board that screw also holds the drive; some boards use a separate screw or a tool-less latch under the heatsink.',
        focus: ['storage', 'm2-0'],
        screws: { site: 'm2-heatsink', action: 'in' },
      },
    ],
    gotchas: [
      'Some M.2 slots share lanes with SATA ports or a PCIe slot and switch them off when used. The manual has a table.',
      'After this lesson the 3D view leaves the heatsink off so you can see the drive. On your board it stays on.',
    ],
  },
  {
    id: 'ram',
    track: 'assemble',
    title: 'Install the memory',
    goal: ({ build, ramSlotIds }) =>
      build.ram
        ? `Fit your ${build.ram.modules}-stick ${build.ram.type} kit in slots ${slotList(ramSlotIds)}.`
        : `Fit ${build.board.memoryType} memory in the right slots.`,
    needs: ['ram'],
    stage: { visible: WITH_RAM, inCase: false },
    steps: [
      {
        text: ({ build, ramSlotIds }) =>
          build.ram && build.ram.modules === 2 && build.board.memorySlots === 4
            ? `With two sticks on a four-slot board, use slots ${slotList(ramSlotIds)} (counting from the CPU). That gives dual-channel speed. Check the manual: it may call them A2 and B2.`
            : `Use slots ${slotList(ramSlotIds)}, counting from the CPU.`,
        focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`),
        wiring: 'socket',
      },
      { text: 'Open the latches on those slots: push each one outward until it tips back.', focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`), latches: 'opening' },
      {
        text: ({ build }) =>
          `Line up the notch in the stick’s gold edge with the key in the slot. ${build.board.memoryType} only fits one way round, and only in ${build.board.memoryType} slots.`,
        focus: ({ ramSlotIds }) => ramSlotIds.map((i) => `dimm-${i}`),
        latches: 'open',
      },
      {
        text: 'Press down firmly on both ends at once until the latches click shut. It takes more force than you’d expect.',
        installs: 'ram',
        latches: 'closing',
        focus: ({ ramSlotIds }) => ramSlotIds.map((_, i) => `ram-${i}`),
      },
    ],
    gotchas: ['A half-seated stick is the most common reason a new PC won’t start. Both latches must be fully closed.'],
  },
  {
    id: 'cooler',
    track: 'assemble',
    title: 'Install the CPU cooler',
    goal: ({ build }) =>
      build.cooler
        ? `Mount the ${build.cooler.brand} ${build.cooler.name}${build.cooler.type === 'AIO' ? ' pump on the CPU (the radiator goes in with the case)' : ''}.`
        : 'Mount a cooler on the CPU.',
    needs: ['cooler'],
    stage: { visible: WITH_COOLER, inCase: false },
    steps: [
      {
        text: ({ build }) =>
          build.board.socket.startsWith('LGA')
            ? 'Fit the cooler’s backplate and standoffs for Intel sockets, following its manual.'
            : 'AMD coolers usually reuse the board’s stock backplate: remove the plastic retention clips, then fit the cooler’s brackets.',
        focus: ['socket', 'cpu'],
      },
      {
        text: 'Thermal paste: if the cooler’s base has paste pre-applied, just remove its cover. Otherwise put a pea-sized dot in the centre of the CPU. The cooler spreads it.',
        focus: ['cpu'],
      },
      {
        text: 'Peel any protective film off the cooler’s base, lower it straight down, and tighten the screws a few turns at a time, diagonally, until snug.',
        installs: 'cooler',
        focus: ['cooler'],
        screws: { site: 'cooler', action: 'in' },
      },
      {
        text: ({ build }) => `Plug the ${build.cooler?.type === 'AIO' ? 'pump and fan cables' : 'fan cable'} into the CPU_FAN header.`,
        focus: ({ header }) => ['cooler', header('cpu-fan') ?? ''].filter(Boolean),
        highlight: ({ header }) => [header('cpu-fan') ?? ''].filter(Boolean),
      },
    ],
    gotchas: ({ build }) => [
      'Forgetting the film on the cooler’s base makes the CPU overheat within seconds.',
      build.cooler?.type === 'Air'
        ? 'Point the fan so it blows from the front of the case toward the rear exhaust.'
        : 'Mount the radiator so the pump isn’t the highest point in the loop, or air collects in it and it gets noisy.',
    ],
  },
  {
    id: 'mount',
    track: 'assemble',
    title: 'Mount the motherboard in the case',
    goal: ({ build }) => (build.case ? `Move the board into the ${build.case.brand} ${build.case.name}.` : 'Move the board into the case.'),
    needs: ['case'],
    stage: { visible: IN_CASE, inCase: true },
    steps: [
      { text: 'Lay the case on its side and take off the side panel(s). Unpack the screw bags that came with it.', focus: ['case'] },
      {
        text: ({ build }) =>
          `Check the brass standoffs line up with the ${build.board.formFactor} board’s mounting holes. Add or remove standoffs so there’s one under every hole and none anywhere else.`,
        focus: ['case'],
      },
      { text: 'If your board doesn’t have a built-in I/O shield, snap the loose one into the rear cut-out from inside the case.', focus: ['io'] },
      {
        text: 'Lower the board in at a slight angle so the ports slide into the rear cut-out, line the holes up with the standoffs, and screw it down. Snug, not tight.',
        focus: ['board'],
        screws: { site: 'board', action: 'in' },
      },
    ],
    gotchas: [
      'An extra standoff where the board has no hole can short it out.',
      'Loose I/O shields have springy tabs that can catch inside the USB and Ethernet ports. Check they sit on top.',
    ],
  },
  {
    id: 'psu',
    track: 'assemble',
    title: 'Install the power supply',
    goal: ({ build }) => (build.psu ? `Fit the ${build.psu.brand} ${build.psu.name} (${build.psu.wattage} W).` : 'Fit the power supply.'),
    needs: ['psu', 'case'],
    stage: { visible: WITH_PSU, inCase: true },
    steps: [
      // The PSU only appears when it's slid in (step 3); until then, frame the case where it goes.
      { text: 'Make sure the PSU’s switch is off and it isn’t plugged in.', focus: ['psu', 'case'] },
      {
        text: ({ build }) =>
          build.psu?.modular === 'None'
            ? 'Your PSU is non-modular: all its cables are attached. Route them toward the grommets as you slide it in.'
            : 'Your PSU is modular: plug in only the cables you need (24-pin, CPU 8-pin, GPU and SATA power) before sliding it in. It’s easier now.',
        focus: ['psu', 'case'],
      },
      {
        text: 'Slide it in with the fan facing down if the case has a filtered bottom vent (as here), and fix it with the four screws at the rear.',
        installs: 'psu',
        focus: ['psu'],
        screws: { site: 'psu', action: 'in' },
      },
    ],
    gotchas: ({ build }) => [
      ...(build.psu && build.gpu && build.psu.wattage < build.gpu.recommendedPsuW
        ? [`${build.psu.wattage} W is below the ${build.gpu.recommendedPsuW} W recommended for the ${build.gpu.name}. Consider a bigger PSU.`]
        : []),
      'Only use the cables that came with this PSU. Modular cables from other PSUs can have different pinouts and destroy parts.',
    ],
  },
  {
    id: 'gpu',
    track: 'assemble',
    title: 'Install the graphics card',
    goal: ({ build }) => (build.gpu ? `Fit the ${build.gpu.name} in the top PCIe x16 slot.` : 'Fit the graphics card in the top PCIe x16 slot.'),
    needs: ['gpu'],
    stage: { visible: WITH_GPU, inCase: true },
    steps: [
      {
        text: ({ build }) => `Remove ${build.gpu ? Math.ceil(build.gpu.slots) : 2} expansion-slot covers on the back of the case, level with the top x16 slot.`,
        focus: ['pcie-0'],
        wiring: 'pcie-0',
        screws: { site: 'slot-covers', action: 'out' },
      },
      { text: 'Push the latch at the end of the slot outward so it tips open.', focus: ['pcie-0'], pcieLatch: 'opening' },
      {
        text: 'Line the card up with the slot and the bracket with the rear openings, then press straight down until the latch clicks.',
        installs: 'gpu',
        pcieLatch: 'closing',
        focus: ['gpu'],
      },
      { text: 'Screw the card’s bracket to the case, using the screws you took out of the slot covers. Heavy cards benefit from the support bracket if one came in the box.', focus: ['gpu'], screws: { site: 'gpu-bracket', action: 'in' } },
    ],
    gotchas: ({ build }) => [
      'Plug your monitor into the graphics card later, not into the motherboard’s ports.',
      ...(build.gpu && build.case ? [`The ${build.gpu.name} is ${build.gpu.lengthMm} mm long; the case fits up to ${build.case.maxGpuLengthMm} mm.`] : []),
    ],
  },
  {
    id: 'drive',
    track: 'assemble',
    title: 'Install the SATA drive',
    goal: ({ build }) =>
      build.storage && build.storage.type !== 'NVMe'
        ? `Mount the ${build.storage.brand} ${build.storage.name} and connect its data cable.`
        : build.storage
          ? 'Your NVMe drive went in during “Install the M.2 SSD”, so there’s nothing to do here.'
          : 'Mount a SATA drive and connect its data cable.',
    needs: ['storage'],
    // Cables are in the stage so the SATA data cable can be plugged in; the rest come later.
    stage: { visible: [...WITH_DRIVE, 'cables'], inCase: true },
    steps: [
      {
        text: ({ build }) =>
          build.storage?.formFactor === '3.5in'
            ? 'Slide the 3.5" drive into the drive bay and fix it with the bay’s screws or tool-less trays.'
            : 'Screw the 2.5" drive to a 2.5" mount: on the PSU shroud here, often behind the tray too.',
        installs: 'drive',
        focus: ['storage'],
        screws: { site: 'drive', action: 'in' },
      },
      {
        text: 'Connect a SATA data cable from the motherboard’s SATA port to the drive (the narrow socket).',
        focus: ['sata', 'storage'],
        wiring: 'sata',
        plugs: ['sata-data'],
      },
    ],
    gotchas: ['SATA data and power plugs are L-shaped and only fit one way. Don’t force them.'],
  },
  {
    id: 'cables',
    track: 'assemble',
    title: 'Connect the power cables',
    goal: 'Power the board, CPU, graphics card and drives from the PSU.',
    needs: ['psu'],
    stage: { visible: FULL_BUILD, inCase: true },
    steps: [
      {
        text: 'Plug the 24-pin cable into the board’s main power connector until the side clip clicks.',
        plugs: ['atx24'],
        focus: ['atx24', 'cable-atx24'],
        wiring: 'atx24',
      },
      {
        text: ({ layout }) => `Plug the CPU 8-pin (EPS) cable${layout.eps.length > 1 ? 's' : ''} into the top-left corner of the board.`,
        focus: ({ layout }) => ['eps', ...layout.eps.map((_, i) => `cable-eps-${i}`)],
        wiring: 'eps',
        plugs: ['eps'],
      },
      {
        text: ({ build }) =>
          build.gpu?.powerConnectors.some((c) => !/^\d-pin$/.test(c))
            ? `Plug the ${build.gpu.powerConnectors.join(' + ')} cable into the graphics card. Push it in until there’s no gap at all, and don’t bend the cable sharply near the plug: a half-seated 12VHPWR / 12V-2x6 plug can overheat.`
            : `Plug ${build.gpu ? build.gpu.powerConnectors.join(' + ') : 'the PCIe power'} cable${build.gpu && build.gpu.powerConnectors.length > 1 ? 's' : ''} into the graphics card.`,
        focus: ({ build }) => (build.gpu ? ['gpu', ...build.gpu.powerConnectors.map((_, i) => `cable-gpu-${i}`)] : []),
        plugs: ['gpu'],
      },
      {
        text: 'Plug SATA power into the drive, if you have a SATA drive.',
        focus: ({ build }) => (build.storage && build.storage.type !== 'NVMe' ? ['storage', 'cable-sata-power'] : []),
        plugs: ['sata-power'],
      },
    ],
    gotchas: [
      'CPU 8-pin (EPS) and GPU 8-pin (PCIe) plugs look alike but are keyed differently. They’re labelled; never force one.',
      'For power-hungry cards use a separate cable per GPU socket, not one cable’s daisy-chained second plug.',
    ],
  },
  {
    id: 'headers',
    track: 'assemble',
    title: 'Front panel, USB and fan headers',
    goal: 'Connect the case’s buttons, LEDs, front USB, audio and fans to the board.',
    needs: ['case'],
    stage: { visible: FULL_BUILD, inCase: true },
    steps: [
      {
        text: 'Front-panel header: the power switch, reset switch and the power/drive LEDs. Follow the manual’s pin diagram. The switches work either way round, but the LEDs need + and − the right way.',
        focus: ({ header }) => [header('front-panel') ?? ''].filter(Boolean),
      },
      { text: 'Front USB: the internal USB 2.0 header (and USB 3 / USB-C headers if your case has those ports).', focus: ({ header }) => [header('usb2') ?? ''].filter(Boolean), wiring: 'chipset' },
      { text: 'Front audio: the HD_AUDIO header, usually at the bottom-left of the board.', focus: ({ header }) => [header('audio') ?? ''].filter(Boolean) },
      { text: 'Case fans: plug them into the SYS_FAN / CHA_FAN headers, or into the case’s fan hub.', focus: ({ header }) => [header('sys-fan') ?? ''].filter(Boolean) },
    ],
    gotchas: ['A PC that does nothing when you press the button often just has the power-switch wire on the wrong pins.'],
  },
];
