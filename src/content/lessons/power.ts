import type { LessonEntry } from '../lesson';
import { FULL_BUILD } from './assemble';

export const powerLessons: LessonEntry[] = [
  {
    id: 'first-boot',
    track: 'power',
    title: 'First boot and BIOS',
    goal: 'Switch on, get into the BIOS, and check everything is detected and cool.',
    needs: ['psu'],
    stage: { visible: FULL_BUILD, inCase: true },
    steps: [
      {
        text: 'Before power: check the 24-pin and CPU 8-pin are fully in, the RAM latches are closed, and the CPU fan is on CPU_FAN.',
        focus: ['atx24', 'eps', 'cpu'],
      },
      {
        text: ({ build }) =>
          build.gpu
            ? `Plug the monitor into the ${build.gpu.name}, not the motherboard.`
            : build.cpu?.integratedGraphics
              ? `No graphics card: plug the monitor into the motherboard’s video output (the ${build.cpu.integratedGraphics} does the graphics).`
              : 'This CPU has no integrated graphics, so you need a graphics card to see anything.',
        focus: ({ build }) => (build.gpu ? ['gpu'] : ['io']),
      },
      { text: 'Flip the PSU switch on and press the case’s power button.', focus: ['psu'] },
      {
        text: 'The first boot can sit on a black screen for a few minutes while the board trains the memory. Leave it; don’t switch off.',
      },
      {
        text: 'Press Delete (or F2) repeatedly to enter the BIOS. Check the CPU and the full amount of memory are listed, and the CPU temperature is sensible (roughly 30–50 °C at idle).',
      },
      {
        text: ({ build }) =>
          build.ram
            ? `Turn on ${build.board.socket.startsWith('LGA') ? 'XMP' : 'EXPO'} (the memory profile). Without it your ${build.ram.speedMTs} MT/s kit runs at a slower default speed.`
            : 'Turn on the memory profile (EXPO on AMD, XMP on Intel) so the RAM runs at its rated speed.',
        focus: ({ ramSlotIds }) => ramSlotIds.map((_, i) => `ram-${i}`),
      },
    ],
    gotchas: [
      'No picture? Reseat the RAM first, then check the board’s debug LEDs (CPU / DRAM / VGA / BOOT) to see where it stops.',
      'If it switches off after a few seconds, check the CPU cooler is seated and the CPU 8-pin is connected.',
    ],
  },
  {
    id: 'os',
    track: 'power',
    title: 'Install the operating system',
    goal: 'Put Windows or Linux on your drive and install the drivers.',
    needs: ['storage'],
    stage: { visible: FULL_BUILD, inCase: true },
    steps: [
      { text: 'On another computer, make a bootable USB stick: Microsoft’s Media Creation Tool for Windows, or a Linux ISO written with a tool like Balena Etcher.' },
      { text: 'Plug the stick in, start the PC, and press the boot-menu key (often F8, F11 or F12) to boot from it.' },
      {
        text: ({ build }) => (build.storage ? `Install to the ${build.storage.brand} ${build.storage.name}.` : 'Install to your SSD.'),
        focus: ['storage'],
      },
      { text: 'Install the chipset driver from the motherboard maker’s site and the graphics driver from NVIDIA, AMD or Intel.' },
    ],
    gotchas: ['Unplug other drives during install so the installer can’t pick the wrong one.'],
  },
];
