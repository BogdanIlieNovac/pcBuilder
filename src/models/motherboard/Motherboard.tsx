import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import type { Cpu as CpuPart, Gpu as GpuPart, Motherboard as MotherboardPart, Ram, Storage } from '../../data/catalog';
import { motherboardLayout } from './layout';
import { Pcb } from './parts/Pcb';
import { CpuSocket } from './parts/CpuSocket';
import { DimmSlot, M2Heatsink, PcieSlot } from './parts/Slots';
import { Capacitor, ChipsetHeatsink, Choke, VrmHeatsink } from './parts/Cooling';
import { IoShroud } from './parts/IoShroud';
import { Battery, PinHeader, PowerConnector, SataPort } from './parts/Connectors';
import { SmdScatter } from './parts/SmdScatter';
import { describeParts } from './describe';
import { Hoverable } from '../../scene/hover';
import { boardWiring } from './wiring';
import { FocusedWiring } from './WiringOverlay';
import { Cpu, cpuSeatZ } from '../cpu/Cpu';
import { describeCpu } from '../cpu/describe';
import { RAM_SEAT_Z, RamModule, ramSlots } from '../ram/RamModule';
import { describeRamStick } from '../ram/describe';
import { BRACKET_TO_FINGERS, Gpu } from '../gpu/Gpu';
import { describeGpu } from '../gpu/describe';
import { NvmeDrive } from '../storage/Storage';
import { describeStorage } from '../build/describe';
import { InstallAnim } from '../../scene/InstallAnim';
import { HiddenDuringHeatsinkAction } from '../build/HeatsinkAction';

export const MM = 0.001;

/**
 * Procedural motherboard built from catalog data. Modelled in millimetres and
 * scaled to metres; the board faces +Z with its rear I/O edge on -X.
 * Anchors: `anchor:cpu`, `anchor:dimm-n`, `anchor:pcie-n`, `anchor:m2-n`.
 * `cpu`, `ram` and `gpu` are installed in the socket, DIMM slots and first PCIe slot; callers check compatibility.
 */
export function Motherboard({
  part,
  cpu,
  ram,
  gpu,
  nvme,
  children,
  ...props
}: {
  part: MotherboardPart;
  cpu?: CpuPart;
  ram?: Ram;
  gpu?: GpuPart;
  /** NVMe SSD for the first M.2 slot; that slot's heatsink is left off so the drive shows. */
  nvme?: Storage;
  /** Extra parts modelled in the board's millimetre frame (case, PSU, cooler...). */
  children?: ReactNode;
} & Omit<ThreeElements['group'], 'children'>) {
  const layout = useMemo(() => motherboardLayout(part), [part]);
  const info = useMemo(() => describeParts(part, layout), [part, layout]);
  const wiring = useMemo(() => boardWiring(part, layout), [part, layout]);
  const group = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  });

  const armoredDimms = part.tierRank >= 3;
  const stickSlots = ram ? ramSlots(layout.dimms.length, ram.modules) : [];

  return (
    <group ref={group} {...props}>
      <group scale={MM}>
        <Hoverable info={info.board}>
          <Pcb layout={layout} seed={part.id} />
          <SmdScatter layout={layout} seed={part.id} />
        </Hoverable>
        <Hoverable info={info.io}>
          <IoShroud center={layout.io.center} size={layout.io.size} wifi={part.wifi} label={part.name} />
        </Hoverable>
        <Hoverable info={info.socket}>
          <CpuSocket center={layout.socket.center} kind={layout.socket.kind} size={layout.socket.size} occupied={!!cpu} />
        </Hoverable>
        <Hoverable info={info.vrm}>
          {layout.vrm.map((v, i) => (
            <VrmHeatsink key={i} center={v.center} size={v.size} />
          ))}
        </Hoverable>
        <Hoverable info={info.chokes}>
          {layout.chokes.map((c, i) => (
            <Choke key={i} center={c} />
          ))}
        </Hoverable>
        <Hoverable info={info.caps}>
          {layout.caps.map((c, i) => (
            <Capacitor key={i} center={c} />
          ))}
        </Hoverable>
        <Hoverable info={info.eps}>
          {layout.eps.map((c, i) => (
            <PowerConnector key={i} center={c} cols={4} rows={2} />
          ))}
        </Hoverable>
        <Hoverable info={info.atx24}>
          <PowerConnector center={layout.atx24} cols={2} rows={12} />
        </Hoverable>
        {layout.dimms.map((d, i) => (
          <Hoverable key={i} info={info.dimm(i)}>
            <DimmSlot center={d.center} length={d.length} armored={armoredDimms} index={i} />
          </Hoverable>
        ))}
        {layout.pcie.map((p, i) => (
          <Hoverable key={i} info={info.pcie(i, p.kind)}>
            <PcieSlot center={p.center} length={p.length} kind={p.kind} index={i} />
          </Hoverable>
        ))}
        {layout.m2.map((m, i) =>
          i === 0 && nvme ? (
            <InstallAnim key={i} part="storage">
              <Hoverable info={describeStorage(nvme)}>
                <group position={[m.center[0], m.center[1], 0]}>
                  <NvmeDrive drive={nvme} />
                </group>
              </Hoverable>
            </InstallAnim>
          ) : (
            <HiddenDuringHeatsinkAction key={i} active={i === 0}>
              <Hoverable info={info.m2(i, m.back)}>
                <M2Heatsink center={m.center} back={m.back} />
              </Hoverable>
            </HiddenDuringHeatsinkAction>
          ),
        )}
        {layout.chipset && (
          <Hoverable info={info.chipset}>
            <ChipsetHeatsink center={layout.chipset.center} size={layout.chipset.size} />
          </Hoverable>
        )}
        <Hoverable info={info.sata}>
          {layout.sata.map((s, i) => (
            <SataPort key={i} center={s} />
          ))}
        </Hoverable>
        {layout.battery && (
          <Hoverable info={info.battery}>
            <Battery center={layout.battery} />
          </Hoverable>
        )}
        {layout.headers.map((h, i) => (
          <Hoverable key={i} info={info.header(i, h.kind)}>
            <PinHeader header={h} />
          </Hoverable>
        ))}

        {cpu && (
          <InstallAnim part="cpu" distance={60}>
            <Hoverable info={describeCpu(cpu)}>
              <group position={[layout.socket.center[0], layout.socket.center[1], cpuSeatZ(cpu.socket)]}>
                <Cpu cpu={cpu} />
              </group>
            </Hoverable>
          </InstallAnim>
        )}
        {ram &&
          stickSlots.map((slot, i) => (
            <InstallAnim key={slot} part="ram">
              <Hoverable info={describeRamStick(ram, i, slot)}>
                <group position={[layout.dimms[slot].center[0], layout.dimms[slot].center[1], RAM_SEAT_Z]}>
                  <RamModule kit={ram} />
                </group>
              </Hoverable>
            </InstallAnim>
          ))}

        {gpu && layout.pcie[0] && (
          <InstallAnim part="gpu">
            <Hoverable info={describeGpu(gpu)}>
              {/* Fingers sit in the slot; the card stands up from the board with its fans facing the lower slots. */}
              <group position={[layout.pcie[0].center[0] - layout.pcie[0].length / 2 - BRACKET_TO_FINGERS, layout.pcie[0].center[1], 3]}>
                <Gpu gpu={gpu} />
              </group>
            </Hoverable>
          </InstallAnim>
        )}
        {children}
        <FocusedWiring wiring={wiring} />

        <object3D name="anchor:cpu" position={[layout.socket.center[0], layout.socket.center[1], 6]} />
        {layout.dimms.map((d, i) => (
          <object3D key={i} name={`anchor:dimm-${i}`} position={[d.center[0], d.center[1], 8]} />
        ))}
        {layout.pcie.map((p, i) => (
          <object3D key={i} name={`anchor:pcie-${i}`} position={[p.center[0], p.center[1], 11]} />
        ))}
        {layout.m2.map((m, i) => (
          <object3D key={i} name={`anchor:m2-${i}`} position={[m.center[0], m.center[1], m.back ? -1.6 : 0]} />
        ))}
      </group>
    </group>
  );
}
