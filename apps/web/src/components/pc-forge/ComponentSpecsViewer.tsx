// RIGVERSE — Component Specs Viewer
// Renders the ComponentSpecs discriminated union as a readable spec sheet.
// Category determines which spec shape is valid; type guards narrow the type.

'use client';

import type { ComponentSpecs } from '@/models/product';
import type { AccessoryCategory } from '@shared/types';
import type {
  MonitorSpecs,
  KeyboardSpecs,
  MouseSpecs,
  SpeakerSpecs,
  ChairSpecs,
  DeskSpecs,
} from '@/models/product';
import {
  isCPUSpecs,
  isGPUSpecs,
  isMotherboardSpecs,
  isRAMSpecs,
  isStorageSpecs,
  isCaseSpecs,
  isPSUSpecs,
  isCoolingSpecs,
  isAccessorySpecs,
  isMonitorSpecs,
  isKeyboardSpecs,
  isMouseSpecs,
  isSpeakerSpecs,
  isChairSpecs,
  isDeskSpecs,
} from '@/models/product';

type SpecRow = { label: string; value: string | number };

function specRows(...rows: (SpecRow | false | 0 | null | undefined | '')[]) {
  return rows.filter((r): r is SpecRow => Boolean(r));
}

function CPUSpecsView(s: Extract<ComponentSpecs, { kind: 'CPU' }>) {
  return specRows(
    { label: 'Socket', value: s.socket },
    { label: 'TDP', value: `${s.tdp} W` },
    { label: 'Cores / Threads', value: `${s.coreCount} / ${s.threadCount}` },
    { label: 'Base Clock', value: `${s.baseClock} GHz` },
    s.boostClock && { label: 'Boost Clock', value: `${s.boostClock} GHz` },
    { label: 'iGPU', value: s.igpu ? 'Yes' : 'No' },
    { label: 'Generation', value: s.generation },
    { label: 'PCIe Gen', value: `PCIe ${s.pciExpressGen}` },
    s.dmiLanes && { label: 'DMI Lanes', value: s.dmiLanes },
  );
}

function GPUSpecsView(s: Extract<ComponentSpecs, { kind: 'GPU' }>) {
  return specRows(
    { label: 'Length', value: `${s.length} mm` },
    { label: 'Width', value: `${s.width} mm` },
    { label: 'Thickness', value: `${s.thicknessSlots} slots` },
    { label: 'TDP', value: `${s.tdp} W` },
    { label: 'Power Connectors', value: s.powerConnectors.join(', ') },
    { label: 'PCIe Interface', value: s.pcieInterface },
    { label: 'VRAM', value: `${s.vram} GB ${s.vramType}` },
    { label: 'Memory Bus', value: `${s.memoryBus}-bit` },
    { label: 'Memory Bandwidth', value: `${s.memoryBandwidth} GB/s` },
    { label: 'DisplayPorts', value: s.displayPorts },
    { label: 'HDMI Ports', value: s.hdmiPorts },
    { label: 'Recommended PSU', value: `${s.recommendedPsu} W` },
  );
}

function M2SlotView(slot: { key: string; length: number; gen: number; sharedWith?: string }) {
  return (
    <div key={slot.length} className="text-xs text-rigverse-muted mb-1">
      <span className="font-semibold">M.2 {slot.length}</span>{' '}
      <span className="text-white">— Key {slot.key}, Gen {slot.gen}</span>
      {slot.sharedWith && <span className="text-rigverse-muted"> (shared with {slot.sharedWith})</span>}
    </div>
  );
}

function PCIeSlotView(slot: { gen: number; lanes: number; mechanical: string }) {
  return (
    <div key={slot.mechanical} className="text-xs text-rigverse-muted mb-1">
      <span className="font-semibold">{slot.mechanical}</span>{' '}
      <span className="text-white">— PCIe {slot.gen} x{slot.lanes}</span>
    </div>
  );
}

function MotherboardSpecsView(props: { specs: Extract<ComponentSpecs, { kind: 'MOTHERBOARD' }> }) {
  const s = props.specs;
  return (
    <>
      {specRows(
        { label: 'Socket', value: s.socket },
        { label: 'Form Factor', value: s.formFactor },
        { label: 'Chipset', value: s.chipset },
        { label: 'RAM Slots', value: s.ramSlots },
        { label: 'Supported RAM', value: s.supportedRamGen.join(', ') },
        { label: 'Max RAM Speed', value: `${s.maxRamSpeed} MT/s` },
        { label: 'Max RAM Capacity', value: `${s.maxRamCapacity} GB` },
        { label: 'SATA Ports', value: s.sataPorts },
        { label: 'BIOS Flashback', value: s.biosFlashback ? 'Yes' : 'No' },
        { label: 'Wi-Fi', value: s.wifi ? 'Yes' : 'No' },
        s.bluetooth && { label: 'Bluetooth', value: s.bluetooth },
        { label: 'VRMs', value: s.vrms },
        { label: 'Audio Codec', value: s.audioCodec },
      )}
      {s.m2Slots?.length && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">M.2 Slots</h4>
          <div className="space-y-1">{s.m2Slots.map(M2SlotView)}</div>
        </>
      )}
      {s.pcieSlots?.length && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">PCIe Slots</h4>
          <div className="space-y-1">{s.pcieSlots.map(PCIeSlotView)}</div>
        </>
      )}
      {Object.entries(s.rearUSB).length > 0 && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">Rear USB</h4>
          <div className="grid grid-cols-2 gap-2 text-xs text-rigverse-muted">
            {Object.entries(s.rearUSB).map(([type, count]) => (
              <div key={type} className="flex justify-between">
                <span>{type}</span>
                <span className="text-white">{count}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function RAMSpecsView(s: Extract<ComponentSpecs, { kind: 'RAM' }>) {
  return specRows(
    { label: 'Gen', value: s.gen },
    { label: 'Configuration', value: `${s.sticks}× ${s.capacityPerStick} GB (${s.kitConfiguration})` },
    { label: 'Speed', value: `${s.speed} MT/s` },
    { label: 'Latency', value: s.latency },
    { label: 'Voltage', value: `${s.voltage} V` },
    { label: 'Heatsink', value: s.hasHeatsink ? 'Yes' : 'No' },
    { label: 'RGB', value: s.hasRGB ? 'Yes' : 'No' },
    { label: 'Height', value: `${s.height} mm` },
    { label: 'XMP Profiles', value: s.xmpProfiles },
    s.exeVersion && { label: 'EXE Version', value: s.exeVersion },
  );
}

function StorageSpecsView(s: Extract<ComponentSpecs, { kind: 'STORAGE' }>) {
  return specRows(
    { label: 'Type', value: s.type },
    { label: 'Capacity', value: `${s.capacity} GB` },
    { label: 'Interface', value: s.interface },
    s.length && { label: 'Length', value: `${s.length}` },
    { label: 'Form Factor', value: s.formFactor },
    { label: 'Read Speed', value: `${s.readSpeed.toLocaleString()} MB/s` },
    { label: 'Write Speed', value: `${s.writeSpeed.toLocaleString()} MB/s` },
    { label: 'TBW', value: `${s.tbw} TB` },
    { label: 'MTBF', value: `${s.mtbf.toLocaleString()} hours` },
    s.controller && { label: 'Controller', value: s.controller },
    { label: 'NAND Type', value: s.nandType },
    { label: 'DRAM Cache', value: s.dramCache ? 'Yes' : 'No' },
    { label: 'Heatsink Included', value: s.heatsinkIncluded ? 'Yes' : 'No' },
  );
}

function CaseSpecsView(props: { specs: Extract<ComponentSpecs, { kind: 'CASE' }> }) {
  const s = props.specs;
  return (
    <>
      {specRows(
        { label: 'Form Factors', value: s.formFactors.join(', ') },
        { label: 'Max GPU Length', value: `${s.maxGpuLength} mm` },
        { label: 'Max CPU Cooler Height', value: `${s.maxCpuCoolerHeight} mm` },
        { label: 'Max PSU Length', value: `${s.maxPsuLength} mm` },
        { label: 'Max RAM Height', value: `${s.maxRamHeight} mm` },
        { label: 'Dimensions', value: `${s.dimensions.width} × ${s.dimensions.depth} × ${s.dimensions.height} mm` },
        { label: 'Volume', value: `${s.volume} L` },
        { label: 'Motherboard Tray', value: s.motherboardTray },
        { label: 'Side Panel', value: s.sidePanel },
        { label: 'GPU Vertical Mount', value: s.gpuVerticalMount ? 'Yes' : 'No' },
        { label: 'Included Fans', value: s.includedFans },
        { label: 'Weight', value: `${s.weight} kg` },
      )}
      {s.radiatorSupport?.length && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">Radiator Support</h4>
          <div className="space-y-1">
            {s.radiatorSupport.map((r) => (
              <div key={`${r.size}-${r.position}`} className="text-xs text-rigverse-muted mb-1">
                <span className="font-semibold">{r.size}</span>{' '}
                <span className="text-white">at {r.position}, max {r.maxThickness}mm thick</span>
              </div>
            ))}
          </div>
        </>
      )}
      {s.fanMounts?.length && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">Fan Mounts</h4>
          <div className="space-y-1">
            {s.fanMounts.map((f) => (
              <div key={`${f.size}-${f.position}`} className="text-xs text-rigverse-muted mb-1">
                <span className="font-semibold">{f.size}mm × {f.count}</span>{' '}
                <span className="text-white">at {f.position}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {s.frontPanelUSB && Object.entries(s.frontPanelUSB).length > 0 && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">Front Panel USB</h4>
          <div className="grid grid-cols-2 gap-2 text-xs text-rigverse-muted">
            {Object.entries(s.frontPanelUSB).map(([type, count]) => (
              <div key={type} className="flex justify-between">
                <span>{type}</span>
                <span className="text-white">{count}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {s.dustFilters?.length && (
        <div className="mt-2">
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mb-1">Dust Filters</h4>
          <span className="text-xs text-rigverse-muted">{s.dustFilters.join(', ')}</span>
        </div>
      )}
    </>
  );
}

function PSUSpecsView(props: { specs: Extract<ComponentSpecs, { kind: 'PSU' }> }) {
  const s = props.specs;
  return (
    <>
      {specRows(
        { label: 'Wattage', value: `${s.wattage} W` },
        { label: 'Efficiency', value: s.efficiency },
        { label: 'Modular', value: s.modular },
        { label: 'Length', value: `${s.length} mm` },
        { label: 'Fan Size', value: `${s.fanSize} mm` },
        { label: 'Fan Type', value: s.fanType },
        { label: 'Zero RPM Mode', value: s.zeroRpmMode ? 'Yes' : 'No' },
        { label: 'ATX Version', value: s.atxVersion },
        { label: 'PCIe 5 Native', value: s.pcie5Native ? 'Yes' : 'No' },
        { label: 'Warranty', value: `${s.warrantyYears} years` },
        { label: 'Weight', value: `${s.weight} kg` },
      )}
      {s.connectors?.length && (
        <>
          <h4 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mt-4 mb-2">Connectors</h4>
          <div className="grid grid-cols-2 gap-2 text-xs text-rigverse-muted">
            {s.connectors.map((c) => (
              <div key={c.type} className="flex justify-between">
                <span>{c.type}</span>
                <span className="text-white">{c.count}×</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function CoolingSpecsView(s: Extract<ComponentSpecs, { kind: 'COOLING' }>) {
  return specRows(
    { label: 'Type', value: s.type },
    { label: 'TDP Capacity', value: `${s.tdpCapacity} W` },
    s.height && { label: 'Height', value: `${s.height} mm` },
    s.radiator && (
      { label: 'Radiator', value: `${s.radiator.size} × ${s.radiator.thickness}mm, ${s.radiator.fans} fans` }
    ),
    s.fanSize && { label: 'Fan Size', value: `${s.fanSize} mm` },
    s.fanCount && { label: 'Fan Count', value: s.fanCount },
    s.fanType && { label: 'Fan Type', value: s.fanType },
    s.maxFanSpeed && { label: 'Max Fan Speed', value: `${s.maxFanSpeed} RPM` },
    s.noiseLevel && { label: 'Noise Level', value: `${s.noiseLevel} dBA` },
    { label: 'Socket Support', value: s.socketSupport.join(', ') },
    s.offsetMounting !== undefined && { label: 'Offset Mounting', value: s.offsetMounting ? 'Yes' : 'No' },
    s.ramClearance && { label: 'RAM Clearance', value: `${s.ramClearance} mm` },
    s.weight && { label: 'Weight', value: `${s.weight} kg` },
  );
}

function AccessorySpecsView(s: Extract<ComponentSpecs, { kind: 'ACCESSORY' }>) {
  // AccessorySpecs is an index signature; subtype-specific views are preferred
  // via the `type` field. This is a fallback for unknown accessory types.
  return Object.entries(s)
    .filter(([k]) => k !== 'type' && k !== 'kind')
    .map(([key, value]) => ({
      label: key.replace(/([A-Z])/g, ' $1').trim(),
      value: String(value),
    }));
}

function MonitorSpecsView(s: MonitorSpecs) {
  return specRows(
    { label: 'Size', value: `${s.size}"` },
    { label: 'Resolution', value: s.resolution },
    { label: 'Refresh Rate', value: `${s.refreshRate} Hz` },
    { label: 'Panel', value: s.panel },
    { label: 'HDR', value: s.hdr },
    { label: 'Adaptive Sync', value: s.adaptiveSync },
    { label: 'Response Time', value: `${s.responseTime} ms` },
    { label: 'Ports', value: s.ports.join(', ') },
    { label: 'VESA Mount', value: s.vesaMount ? 'Yes' : 'No' },
    { label: 'Aspect Ratio', value: s.aspectRatio },
    s.curvature && { label: 'Curvature', value: `${s.curvature}R` },
    { label: 'Color Gamut', value: s.colorGamut },
    { label: 'Brightness', value: `${s.brightness} nits` },
  );
}

function KeyboardSpecsView(s: KeyboardSpecs) {
  return specRows(
    { label: 'Switch Type', value: s.switchType },
    s.switchName && { label: 'Switch Name', value: s.switchName },
    { label: 'Layout', value: s.layout },
    { label: 'Backlight', value: s.backlight },
    { label: 'Connectivity', value: s.connectivity.join(', ') },
    { label: 'Hot Swappable', value: s.hotSwappable ? 'Yes' : 'No' },
    { label: 'Polling Rate', value: `${s.pollingRate} Hz` },
    s.batteryLife && { label: 'Battery Life', value: `${s.batteryLife} hours` },
    { label: 'Keycap Material', value: s.keycapMaterial },
    { label: 'Keycap Profile', value: s.keycapProfile },
  );
}

function MouseSpecsView(s: MouseSpecs) {
  return specRows(
    { label: 'Sensor', value: s.sensor },
    { label: 'DPI', value: s.dpi },
    { label: 'Polling Rate', value: `${s.pollingRate} Hz` },
    { label: 'Weight', value: `${s.weight} g` },
    { label: 'Grip', value: s.grip },
    { label: 'Connectivity', value: s.connectivity.join(', ') },
    { label: 'Buttons', value: s.buttons },
    s.batteryLife && { label: 'Battery Life', value: `${s.batteryLife} hours` },
    { label: 'Sensor Type', value: s.sensorType },
    { label: 'Max Acceleration', value: `${s.maxAcceleration} G` },
    { label: 'Max Speed', value: `${s.maxSpeed} IPS` },
    { label: 'Feet', value: s.ftypes.join(', ') },
  );
}

function SpeakerSpecsView(s: SpeakerSpecs) {
  return specRows(
    { label: 'Configuration', value: s.configuration },
    { label: 'Output Power', value: `${s.outputPower} W` },
    { label: 'Frequency Response', value: s.frequencyResponse },
    { label: 'Connectivity', value: s.connectivity.join(', ') },
    { label: 'Subwoofer Included', value: s.subwooferIncluded ? 'Yes' : 'No' },
    { label: 'DAC', value: s.dac ? 'Yes' : 'No' },
    { label: 'RGB Lighting', value: s.rgbLighting ? 'Yes' : 'No' },
  );
}

function ChairSpecsView(s: ChairSpecs) {
  return specRows(
    { label: 'Chair Type', value: s.chairType },
    { label: 'Gas Lift', value: s.gasLift ? 'Yes' : 'No' },
    { label: 'Recline Angle', value: `${s.reclineAngle}°` },
    { label: 'Armrests', value: s.armrests },
    { label: 'Material', value: s.material },
    { label: 'Lumbar Support', value: s.lumbarSupport ? 'Yes' : 'No' },
    { label: 'Headrest', value: s.headrest ? 'Yes' : 'No' },
    { label: 'Max Weight', value: `${s.maxWeight} kg` },
    { label: 'Tilt Lock', value: s.tiltLock ? 'Yes' : 'No' },
    { label: 'Warranty', value: `${s.warrantyYears} years` },
  );
}

function DeskSpecsView(s: DeskSpecs) {
  return specRows(
    { label: 'Material', value: s.material },
    { label: 'Dimensions', value: `${s.dimensions.width} × ${s.dimensions.depth} × ${s.dimensions.height} mm` },
    { label: 'Cable Management', value: s.cableManagement ? 'Yes' : 'No' },
    { label: 'Motorized', value: s.motorized ? 'Yes' : 'No' },
    s.heightRange && { label: 'Height Range', value: `${s.heightRange.min}–${s.heightRange.max} cm` },
    { label: 'Max Weight', value: `${s.maxWeight} kg` },
    { label: 'Drawers', value: s.drawers },
    { label: 'Monitor Mount', value: s.monitorMountHoles ? 'Yes' : 'No' },
    { label: 'RGB Lighting', value: s.rgbLighting ? 'Yes' : 'No' },
    { label: 'Shape', value: s.shape },
  );
}

export function ComponentSpecsViewer({ specs }: { specs: ComponentSpecs | null | undefined }) {
  if (!specs) {
    return (
      <div className="text-center py-8 text-rigverse-muted">
        <span className="text-2xl">📋</span>
        <p className="mt-2 text-sm">No specifications available.</p>
      </div>
    );
  }

  let rows: SpecRow[] = [];
  let extra: JSX.Element | null = null;

  if (isCPUSpecs(specs)) rows = CPUSpecsView(specs);
  else if (isGPUSpecs(specs)) rows = GPUSpecsView(specs);
  else if (isMotherboardSpecs(specs)) {
    rows = [];
    extra = <MotherboardSpecsView specs={specs} />;
  } else if (isRAMSpecs(specs)) rows = RAMSpecsView(specs);
  else if (isStorageSpecs(specs)) rows = StorageSpecsView(specs);
  else if (isCaseSpecs(specs)) {
    rows = [];
    extra = <CaseSpecsView specs={specs} />;
  } else if (isPSUSpecs(specs)) {
    rows = [];
    extra = <PSUSpecsView specs={specs} />;
  } else if (isCoolingSpecs(specs)) rows = CoolingSpecsView(specs);
else if (isAccessorySpecs(specs)) {
    if (isMonitorSpecs(specs)) rows = MonitorSpecsView(specs);
    else if (isKeyboardSpecs(specs)) rows = KeyboardSpecsView(specs);
    else if (isMouseSpecs(specs)) rows = MouseSpecsView(specs);
    else if (isSpeakerSpecs(specs)) rows = SpeakerSpecsView(specs);
    else if (isChairSpecs(specs)) rows = ChairSpecsView(specs);
    else if (isDeskSpecs(specs)) rows = DeskSpecsView(specs);
    else rows = AccessorySpecsView(specs);
  }

  return (
    <div className="space-y-4">
      {rows.length > 0 && (
        <div className="glass-panel p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rows.map(({ label, value }, i) => (
              <div key={i} className="flex justify-between text-sm border-b border-white/[0.04] pb-1 last:border-0 last:pb-0">
                <span className="text-rigverse-muted">{label}</span>
                <span className="text-white font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {extra && <div className="glass-panel p-4">{extra}</div>}
    </div>
  );
}
