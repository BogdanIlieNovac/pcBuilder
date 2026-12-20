import type { Motherboard } from '../../data/catalog';
import type { PartInfo } from '../../scene/hover';
import type { HeaderKind, MotherboardLayout, PcieKind } from './layout';


const SOCKETS: Record<string, string> = {
  AM5: 'LGA 1718: pins are in the socket. For AMD Ryzen 7000, 8000 and 9000 CPUs',
  AM4: 'PGA 1331: pins are on the CPU. For AMD Ryzen 1000 to 5000 CPUs',
  LGA1700: 'Pins are in the socket. For Intel Core 12th, 13th and 14th gen CPUs',
  LGA1851: 'Pins are in the socket. For Intel Core Ultra 200S CPUs',
};

const HEADERS: Record<HeaderKind, [string, string]> = {
  'front-panel': ['Front-panel header', "Power button, reset button and the case's power/drive LEDs"],
  usb2: ['USB 2.0 header', "For the case's front USB 2.0 ports or internal devices"],
  audio: ['Front audio header', "For the case's headphone and microphone jacks"],
  'sys-fan': ['System fan header', '4-pin PWM header for a case fan'],
  'cpu-fan': ['CPU fan header', 'Connect the CPU cooler fan or pump here'],
};

const PCIE: Record<PcieKind, string> = {
  'x16-armored': 'PCIe x16 slot (steel-reinforced)',
  x16: 'PCIe x16-size slot',
  x1: 'PCIe x1 slot',
};

/** Builds tooltip text for every part from the board's catalog data and its generated layout. */
export function describeParts(mb: Motherboard, layout: MotherboardLayout) {
  const tier = `${mb.tier[0].toUpperCase()}${mb.tier.slice(1)} tier`;
  const dimmCount = layout.dimms.length;
  const pairHint = dimmCount === 4 ? 'With two sticks, use the 2nd and 4th slots for dual channel' : null;

  return {
    board: {
      id: 'board',
      title: `${mb.brand} ${mb.name}`,
      lines: [
        `${mb.formFactor} motherboard, ${layout.width} × ${layout.height} mm`,
        `${mb.chipset} chipset · ${mb.socket} socket`,
        `${tier} · released ${mb.releaseYear}`,
      ],
    },
    socket: {
      id: 'socket',
      title: `CPU socket: ${mb.socket}`,
      lines: [SOCKETS[mb.socket] ?? 'Holds the processor', `Pairs with the ${mb.chipset} chipset`],
    },
    dimm: (i: number): PartInfo => ({
      id: `dimm-${i}`,
      title: `Memory slot ${i + 1} of ${dimmCount}`,
      lines: [
        `${mb.memoryType} only`,
        `Up to ${mb.maxMemoryGB} GB total across ${dimmCount} slots`,
        ...(pairHint ? [pairHint] : []),
      ],
    }),
    pcie: (i: number, kind: PcieKind): PartInfo => ({
      id: `pcie-${i}`,
      title: PCIE[kind],
      lines:
        i === 0
          ? ['Primary slot for the graphics card', ...(kind === 'x16-armored' ? ['Steel shield helps support heavy GPUs'] : [])]
          : kind === 'x1'
            ? ['For small expansion cards: network, sound, capture']
            : ['Full-length slot for a second card or an add-in card'],
    }),
    m2: (i: number, back: boolean): PartInfo => ({
      id: `m2-${i}`,
      title: `M.2 slot ${i + 1} of ${mb.m2Slots}`,
      lines: ['For M.2 2280 NVMe SSDs', back ? 'On the back of the board' : 'Under a heatsink with a thermal pad'],
    }),
    vrm: {
      id: 'vrm',
      title: 'VRM heatsinks',
      lines: ['Cool the voltage regulators that power the CPU'],
    },
    chokes: {
      id: 'chokes',
      title: 'Power chokes',
      lines: ['Inductors in the CPU power stages that smooth the current'],
    },
    caps: {
      id: 'caps',
      title: 'Solid capacitors',
      lines: ['Filter ripple in the CPU power supply'],
    },
    eps: {
      id: 'eps',
      title: `${layout.eps.length > 1 ? `${layout.eps.length}× ` : ''}8-pin EPS CPU power`,
      lines: ["Connect the power supply's CPU cable(s) here"],
    },
    atx24: {
      id: 'atx24',
      title: '24-pin ATX power',
      lines: ['Main power from the power supply'],
    },
    chipset: {
      id: 'chipset',
      title: `${mb.chipset} chipset heatsink`,
      lines: ['The chipset adds USB, SATA and extra PCIe/M.2 lanes'],
    },
    sata: {
      id: 'sata',
      title: `SATA ports (${mb.sataPorts})`,
      lines: ['For 2.5" SSDs, hard drives and optical drives'],
    },
    io: {
      id: 'io',
      title: 'Rear I/O',
      lines: [
        'USB, Ethernet and audio ports on the back of the case',
        mb.wifi ? 'Built-in Wi-Fi: screw the antennas onto the gold connectors' : 'No built-in Wi-Fi',
      ],
    },
    battery: {
      id: 'battery',
      title: 'CMOS battery (CR2032)',
      lines: ['Keeps BIOS settings and the clock while the PC is unplugged'],
    },
    header: (i: number, kind: HeaderKind): PartInfo => ({ id: `header-${i}`, title: HEADERS[kind][0], lines: [HEADERS[kind][1]] }),
  };
}
