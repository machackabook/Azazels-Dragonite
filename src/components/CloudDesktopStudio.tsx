import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Laptop,
  Layers,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Terminal,
  Wrench,
} from 'lucide-react';
import type {
  CloudDesktopInstance,
  DesktopOsTarget,
  DlpAndAccessPolicy,
  OclpConfig,
} from '../types/enclave';

interface CloudDesktopStudioProps {
  desktops: CloudDesktopInstance[];
  policy: DlpAndAccessPolicy;
  enclaveMounted: boolean;
  onDeployDesktop: (desktopId: string) => void;
  onStopDesktop: (desktopId: string) => void;
  onCreateDesktop: (input: {
    name: string;
    osTarget: DesktopOsTarget;
    cpuCores: number;
    ramGb: number;
  }) => void;
  onUpdateOclp: (desktopId: string, patch: Partial<OclpConfig>) => void;
  onToggleKext: (desktopId: string, kextId: string) => void;
  onUpdatePackage: (desktopId: string, packageId: string) => void;
  onApplyRootPatch: (desktopId: string) => void;
  onExportEfiToEnclave: (desktopId: string) => void;
}

const SMBIOS_OPTIONS = [
  'MacBookPro16,1',
  'MacPro7,1',
  'iMac20,2',
  'iMacPro1,1',
  'MacBookAir9,1',
];

const MACOS_TARGETS = [
  'macOS Sequoia 15.2 (24C101)',
  'macOS Sequoia 15.3 Beta',
  'macOS Sonoma 14.7.2 (23H311)',
];

export function CloudDesktopStudio({
  desktops,
  policy,
  enclaveMounted,
  onDeployDesktop,
  onStopDesktop,
  onCreateDesktop,
  onUpdateOclp,
  onToggleKext,
  onUpdatePackage,
  onApplyRootPatch,
  onExportEfiToEnclave,
}: CloudDesktopStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(desktops[0]?.id ?? '');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState<DesktopOsTarget>('macOS-OCLP');
  const [newSpec, setNewSpec] = useState<'8/32' | '12/32' | '16/64'>('12/32');

  const activeDesktop = desktops.find((d) => d.id === selectedId) ?? desktops[0] ?? null;

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const [cpuStr, ramStr] = newSpec.split('/');
    onCreateDesktop({
      name: newName.trim(),
      osTarget: newTarget,
      cpuCores: Number(cpuStr) || 8,
      ramGb: Number(ramStr) || 32,
    });
    setNewName('');
    setShowNewForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Instance Selector Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {desktops.map((vm) => {
            const active = activeDesktop?.id === vm.id;
            return (
              <button
                key={vm.id}
                type="button"
                onClick={() => setSelectedId(vm.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                  active
                    ? 'bg-[#161A22] border-[#3B82F6] text-[#E6EAF2]'
                    : 'bg-[#0F1218] border-[#232936] text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>{vm.name}</span>
                <span
                  className={
                    vm.status === 'Running'
                      ? 'text-[#4ADE80]'
                      : vm.status === 'Provisioning' || vm.status === 'Updating'
                        ? 'text-[#F59E0B]'
                        : 'text-[#8E98A8]'
                  }
                >
                  {vm.status}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="px-3.5 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Cloud Desktop</span>
        </button>
      </div>

      {/* New Desktop Provisioner */}
      {showNewForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-xs text-[#8E98A8] mb-1">Desktop Instance Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Hackintosh Sequoia Build Node"
              className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-[#8E98A8] mb-1">Target Platform</label>
            <select
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value as DesktopOsTarget)}
              className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            >
              <option value="macOS-OCLP">Apple / macOS (OCLP &amp; Hackintosh)</option>
              <option value="Android-AOSP">Android AOSP &amp; NDK</option>
              <option value="Windows-WDK">Windows 11 WDK &amp; WinPE</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#8E98A8] mb-1">Compute Tier</label>
            <select
              value={newSpec}
              onChange={(e) => setNewSpec(e.target.value as '8/32' | '12/32' | '16/64')}
              className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            >
              <option value="8/32">8 vCPU · 32 GB</option>
              <option value="12/32">12 vCPU · 32 GB</option>
              <option value="16/64">16 vCPU · 64 GB</option>
            </select>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              className="w-full px-3 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors whitespace-nowrap"
            >
              Create &amp; Boot
            </button>
          </div>
        </form>
      )}

      {activeDesktop && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column: Cloud Desktop Viewport + Installed Toolchain */}
          <div className="xl:col-span-7 space-y-6">
            {/* Desktop Instance Control & Viewport */}
            <section className="bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#232936] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#E6EAF2]">{activeDesktop.name}</h2>
                  <div className="text-xs text-[#8E98A8] flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span>{activeDesktop.osTarget}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeDesktop.cpuCores} vCPU / {activeDesktop.ramGb} GB RAM / {activeDesktop.diskGb} GB NVMe
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeDesktop.region}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeDesktop.status === 'Running' ? (
                    <button
                      type="button"
                      onClick={() => onStopDesktop(activeDesktop.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>Halt Instance</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onDeployDesktop(activeDesktop.id)}
                      disabled={activeDesktop.status === 'Provisioning'}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 text-white rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {activeDesktop.status === 'Provisioning'
                          ? 'Provisioning...'
                          : 'Deploy Instant'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Virtual Desktop Screen Frame */}
              <div className="p-5 bg-[#090B0F] border-b border-[#232936]">
                <div className="border border-[#232936] bg-[#11151E] rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-[#161A22] border-b border-[#232936] flex items-center justify-between text-xs text-[#8E98A8]">
                    <span className="font-mono truncate">{activeDesktop.desktopUrl}</span>
                    <span className="whitespace-nowrap shrink-0">
                      {policy.enforceWatermark ? 'DLP Watermark Enforced' : 'Standard Session'}
                    </span>
                  </div>

                  {activeDesktop.status === 'Running' ? (
                    <div className="p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#4ADE80] font-medium flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Desktop Environment Active
                        </span>
                        <span className="font-mono text-[#8E98A8]">
                          Enclave Mount: {enclaveMounted ? 'Mounted (/Volumes/Enclave)' : 'Detached'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 bg-[#0F1218] border border-[#232936] rounded-lg space-y-1.5">
                          <div className="text-xs font-medium text-[#E6EAF2] flex items-center gap-2">
                            <Terminal className="w-3.5 h-3.5 text-[#3B82F6]" />
                            Active Toolchain Session
                          </div>
                          <div className="text-xs text-[#8E98A8] leading-relaxed">
                            {activeDesktop.activeAppPreview}
                          </div>
                        </div>

                        <div className="p-3.5 bg-[#0F1218] border border-[#232936] rounded-lg space-y-1.5">
                          <div className="text-xs font-medium text-[#E6EAF2] flex items-center gap-2">
                            <HardDrive className="w-3.5 h-3.5 text-[#3B82F6]" />
                            USB &amp; Clipboard Bridge
                          </div>
                          <div className="text-xs text-[#8E98A8] leading-relaxed">
                            USB Relay: {policy.usbPassthrough ? 'Attached' : 'Blocked by DLP'} · Clipboard:{' '}
                            {policy.clipboardSync ? 'Bidirectional' : 'Isolated'}
                          </div>
                        </div>
                      </div>

                      {activeDesktop.oclpConfig && (
                        <div className="p-3.5 bg-[#090B0F] border border-[#232936] rounded-lg font-mono text-xs text-[#C7D0DF] space-y-1">
                          <div>
                            $ oclp-cli status --smbios {activeDesktop.oclpConfig.smbiosModel}
                          </div>
                          <div className="text-[#8E98A8]">
                            Target: {activeDesktop.oclpConfig.targetMacOs} · Root Patches:{' '}
                            {activeDesktop.oclpConfig.rootPatchesApplied ? 'Applied' : 'Pending'}
                          </div>
                          <div className="text-[#8E98A8]">
                            Enabled Kexts:{' '}
                            {activeDesktop.oclpConfig.kexts
                              .filter((k) => k.enabled)
                              .map((k) => `${k.name} (${k.version})`)
                              .join(', ')}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-14 px-6 text-center space-y-3">
                      <p className="text-sm font-medium text-[#E6EAF2]">
                        {activeDesktop.status === 'Provisioning'
                          ? 'Allocating isolated enclave container and mounting toolchain...'
                          : 'Cloud desktop instance is halted.'}
                      </p>
                      <p className="text-xs text-[#8E98A8] max-w-md mx-auto">
                        Deploy instantly to attach your virtual enclave drive, apply OCLP or SDK updates, and stream remote build output.
                      </p>
                      {activeDesktop.status === 'Stopped' && (
                        <button
                          type="button"
                          onClick={() => onDeployDesktop(activeDesktop.id)}
                          className="px-4 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors"
                        >
                          Deploy Cloud Desktop
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Downloadable & Updatable Toolchain Packages */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#E6EAF2]">
                    Toolchain Downloads &amp; Updates
                  </h3>
                  <span className="text-xs text-[#8E98A8]">
                    DLP Updates: {policy.allowDesktopUpdates ? 'Permitted' : 'Frozen by Policy'}
                  </span>
                </div>
                <div className="divide-y divide-[#232936] border border-[#232936] rounded-lg">
                  {activeDesktop.packages.map((pkg) => {
                    const needsUpdate = pkg.version !== pkg.latestVersion;
                    return (
                      <div
                        key={pkg.id}
                        className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <div className="font-medium text-[#E6EAF2]">{pkg.name}</div>
                          <div className="text-[#8E98A8] flex items-center gap-1.5 mt-0.5">
                            <span>{pkg.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">v{pkg.version}</span>
                            {needsUpdate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#F59E0B] font-mono tabular-nums">
                                  Latest v{pkg.latestVersion}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{pkg.sizeMb} MB</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpdatePackage(activeDesktop.id, pkg.id)}
                          disabled={!needsUpdate}
                          className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                            needsUpdate
                              ? 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
                              : 'bg-[#161A22] text-[#8E98A8] border border-[#232936] opacity-60'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{needsUpdate ? `Update to ${pkg.latestVersion}` : 'Up to Date'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: OpenCore Legacy Patcher (OCLP) & Hackintosh EFI Configurator */}
          <div className="xl:col-span-5 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#232936]">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#E6EAF2]">
                  <Wrench className="w-4 h-4 text-[#3B82F6]" />
                  <span>OpenCore Legacy Patcher &amp; Hackintosh Studio</span>
                </div>
                <p className="text-xs text-[#8E98A8] mt-1">
                  Configure SMBIOS, kernel extensions, root volume patches, and export EFI bundles to the enclave drive.
                </p>
              </div>
            </div>

            {activeDesktop.oclpConfig ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#8E98A8] mb-1">SMBIOS Target Model</label>
                    <select
                      value={activeDesktop.oclpConfig.smbiosModel}
                      onChange={(e) =>
                        onUpdateOclp(activeDesktop.id, { smbiosModel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
                    >
                      {SMBIOS_OPTIONS.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#8E98A8] mb-1">macOS Build Target</label>
                    <select
                      value={activeDesktop.oclpConfig.targetMacOs}
                      onChange={(e) =>
                        onUpdateOclp(activeDesktop.id, { targetMacOs: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
                    >
                      {MACOS_TARGETS.map((os) => (
                        <option key={os} value={os}>
                          {os}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Security / Boot NVRAM Flags */}
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-[#8E98A8]">
                    EFI Boot &amp; Root Patch Flags
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex items-center justify-between cursor-pointer">
                      <span className="text-[#E6EAF2]">SIP Disabled (0x803)</span>
                      <input
                        type="checkbox"
                        checked={activeDesktop.oclpConfig.sipDisabled}
                        onChange={(e) =>
                          onUpdateOclp(activeDesktop.id, { sipDisabled: e.target.checked })
                        }
                        className="rounded border-[#232936] bg-[#0F1218] text-[#3B82F6]"
                      />
                    </label>
                    <label className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex items-center justify-between cursor-pointer">
                      <span className="text-[#E6EAF2]">AMFI Beta Allow</span>
                      <input
                        type="checkbox"
                        checked={activeDesktop.oclpConfig.amfiAllowBeta}
                        onChange={(e) =>
                          onUpdateOclp(activeDesktop.id, { amfiAllowBeta: e.target.checked })
                        }
                        className="rounded border-[#232936] bg-[#0F1218] text-[#3B82F6]"
                      />
                    </label>
                    <label className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex items-center justify-between cursor-pointer">
                      <span className="text-[#E6EAF2]">Legacy Wi-Fi Patch</span>
                      <input
                        type="checkbox"
                        checked={activeDesktop.oclpConfig.wifiPatchEnabled}
                        onChange={(e) =>
                          onUpdateOclp(activeDesktop.id, { wifiPatchEnabled: e.target.checked })
                        }
                        className="rounded border-[#232936] bg-[#0F1218] text-[#3B82F6]"
                      />
                    </label>
                    <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex items-center justify-between">
                      <span className="text-[#E6EAF2]">SecureBootModel</span>
                      <select
                        value={activeDesktop.oclpConfig.secureBootModel}
                        onChange={(e) =>
                          onUpdateOclp(activeDesktop.id, {
                            secureBootModel: e.target.value as OclpConfig['secureBootModel'],
                          })
                        }
                        className="bg-[#0F1218] border border-[#232936] rounded px-1.5 py-0.5 text-xs font-mono text-[#E6EAF2]"
                      >
                        <option value="Disabled">Disabled</option>
                        <option value="Default">Default</option>
                        <option value="j137">j137</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Kernel Extensions (Kexts) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#8E98A8]">Kernel Extensions (Kexts)</span>
                    <span className="font-mono text-[#8E98A8]">
                      OCLP v{activeDesktop.oclpConfig.oclpVersion}
                    </span>
                  </div>
                  <div className="divide-y divide-[#232936] border border-[#232936] rounded-lg">
                    {activeDesktop.oclpConfig.kexts.map((kext) => (
                      <label
                        key={kext.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#161A22]/60"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[#E6EAF2] flex items-center gap-2">
                            <span>{kext.name}</span>
                            <span className="text-[#8E98A8]">v{kext.version}</span>
                          </div>
                          <div className="text-xs text-[#8E98A8] truncate">{kext.purpose}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={kext.enabled}
                          onChange={() => onToggleKext(activeDesktop.id, kext.id)}
                          className="rounded border-[#232936] bg-[#161A22] text-[#3B82F6] shrink-0"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Patch & EFI Export Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onApplyRootPatch(activeDesktop.id)}
                    className="px-3.5 py-2.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Apply Root &amp; EFI Patch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportEfiToEnclave(activeDesktop.id)}
                    className="px-3.5 py-2.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Save EFI to Enclave</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center space-y-3">
                <ShieldCheck className="w-6 h-6 text-[#8E98A8] mx-auto" />
                <p className="text-sm text-[#E6EAF2]">
                  {activeDesktop.osTarget} Toolchain Active
                </p>
                <p className="text-xs text-[#8E98A8]">
                  OCLP &amp; Hackintosh EFI patching applies to Apple / macOS instances. Select the macOS Sequoia OCLP instance above to configure SMBIOS and kext patches, or update SDK/WDK packages on the left.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
