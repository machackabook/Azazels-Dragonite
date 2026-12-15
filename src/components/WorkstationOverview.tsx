import {
  AlertTriangle,
  ArrowUpRight,
  HardDrive,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  CloudDesktopInstance,
  DlpAndAccessPolicy,
  EnclaveDriveState,
  EndpointDevice,
  EndpointLogEntry,
  NavSection,
  RsaAuthPrompt,
} from '../types/enclave';

interface WorkstationOverviewProps {
  devices: EndpointDevice[];
  desktops: CloudDesktopInstance[];
  enclave: EnclaveDriveState;
  policy: DlpAndAccessPolicy;
  logs: EndpointLogEntry[];
  pendingPrompts: RsaAuthPrompt[];
  onNavigate: (section: NavSection) => void;
  onSelectDevice: (deviceId: string) => void;
  onCleanCache: (deviceId: string) => void;
  onCleanAllCaches: () => void;
  onResolvePrompt: (promptId: string, action: 'once' | 'always' | 'deny') => void;
  onToggleMount: () => void;
  onDeployDesktop: (desktopId: string) => void;
}

export function WorkstationOverview({
  devices,
  desktops,
  enclave,
  policy,
  logs,
  pendingPrompts,
  onNavigate,
  onSelectDevice,
  onCleanCache,
  onCleanAllCaches,
  onResolvePrompt,
  onToggleMount,
  onDeployDesktop,
}: WorkstationOverviewProps) {
  const authorizedCount = devices.filter((d) => d.authState === 'Authorized').length;
  const totalCacheMb = devices.reduce((acc, d) => acc + d.cacheSizeMb, 0);
  const runningDesktops = desktops.filter((d) => d.status === 'Running').length;
  const blockedEvents = logs.filter((l) => l.severity === 'Blocked').length;

  return (
    <div className="space-y-8">
      {/* Pending RSA Authorization Prompt Banner */}
      {pendingPrompts.length > 0 && (
        <section
          aria-label="Device Authorization Prompts"
          className="border border-[#D97706]/50 bg-[#D97706]/10 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-[#E6EAF2]">
                  Pending Endpoint RSA Authorization ({pendingPrompts.length})
                </h2>
                <p className="text-xs text-[#C7D0DF] mt-0.5">
                  CLI shell execution and enclave drive access remain locked until RSA key fingerprint approval.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cli')}
              className="px-3 py-1.5 text-xs font-medium text-[#E6EAF2] bg-[#161A22] hover:bg-[#232936] border border-[#232936] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Inspect in CLI Monitor
            </button>
          </div>

          <div className="divide-y divide-[#232936] border border-[#232936] bg-[#0F1218] rounded-lg">
            {pendingPrompts.map((prompt) => (
              <div
                key={prompt.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#E6EAF2]">
                    <span>{prompt.deviceName}</span>
                    <span className="text-[#5B6475]" aria-hidden="true">·</span>
                    <span className="text-xs text-[#8E98A8]">{prompt.transport}</span>
                    <span className="text-[#5B6475]" aria-hidden="true">·</span>
                    <span className="text-xs font-mono tabular-nums text-[#8E98A8]">
                      {prompt.sourceAddress}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#F59E0B] truncate">
                    {prompt.rsaFingerprint}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'once')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Allow Once
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'always')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Always Trust RSA Key
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'deny')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#FCA5A5] border border-[#DC2626]/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Deny &amp; Quarantine
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#8E98A8]">
            <span>Authorized Endpoints</span>
            <Usb className="w-4 h-4 text-[#8E98A8]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-[#E6EAF2]">
              {authorizedCount} / {devices.length}
            </span>
            <span className="text-xs text-[#4ADE80]">
              {pendingPrompts.length > 0 ? `${pendingPrompts.length} Pending RSA` : 'Gateway Ready'}
            </span>
          </div>
        </div>

        <div className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#8E98A8]">
            <span>Reclaimable Device Cache</span>
            <Sparkles className="w-4 h-4 text-[#8E98A8]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-[#E6EAF2]">
              {totalCacheMb.toLocaleString()} MB
            </span>
            <button
              type="button"
              onClick={onCleanAllCaches}
              className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap shrink-0"
            >
              Clean All Caches
            </button>
          </div>
        </div>

        <div className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#8E98A8]">
            <span>Cloud Desktop Instances</span>
            <Monitor className="w-4 h-4 text-[#8E98A8]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-[#E6EAF2]">
              {runningDesktops} / {desktops.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('desktop')}
              className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap shrink-0"
            >
              Open OCLP Studio
            </button>
          </div>
        </div>

        <div className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#8E98A8]">
            <span>Enclave Drive &amp; DLP Guard</span>
            <HardDrive className="w-4 h-4 text-[#8E98A8]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-[#E6EAF2]">
              {enclave.mounted ? enclave.localMountPoint : 'Unmounted'}
            </span>
            <span className="text-xs text-[#8E98A8]">
              {blockedEvents} DLP {blockedEvents === 1 ? 'Block' : 'Blocks'}
            </span>
          </div>
        </div>
      </section>

      {/* Main Two-Column Operational Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Connected Endpoints & Optimizer Quick Table */}
        <section className="xl:col-span-7 bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#232936] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#E6EAF2]">Connected ADB &amp; Relay Endpoints</h2>
              <p className="text-xs text-[#8E98A8] mt-0.5">
                USB, wireless TCP/IP, and cross-platform targets managed through the local gateway.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adb')}
              className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Full Device Manager</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232936] text-xs font-medium text-[#8E98A8]">
                  <th className="py-3 px-5">Endpoint</th>
                  <th className="py-3 px-4">Transport</th>
                  <th className="py-3 px-4">Authorization</th>
                  <th className="py-3 px-4 text-right">Cache</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232936] text-sm">
                {devices.map((dev) => (
                  <tr key={dev.id} className="hover:bg-[#161A22]/70 transition-colors">
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDevice(dev.id);
                          onNavigate('adb');
                        }}
                        className="text-left group"
                      >
                        <div className="font-medium text-[#E6EAF2] group-hover:text-[#60A5FA] transition-colors">
                          {dev.name}
                        </div>
                        <div className="text-xs text-[#8E98A8] flex items-center gap-1.5">
                          <span>{dev.platform}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{dev.serial}</span>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#C7D0DF]">
                      <div className="flex items-center gap-1.5">
                        {dev.transport === 'Wireless-ADB' ? (
                          <Wifi className="w-3.5 h-3.5 text-[#8E98A8]" />
                        ) : (
                          <Usb className="w-3.5 h-3.5 text-[#8E98A8]" />
                        )}
                        <span>{dev.transport}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {dev.authState === 'Authorized' && (
                        <span className="text-[#4ADE80] font-medium">Authorized</span>
                      )}
                      {dev.authState === 'Pending' && (
                        <span className="text-[#F59E0B] font-medium">Pending RSA</span>
                      )}
                      {dev.authState === 'Quarantined' && (
                        <span className="text-[#FCA5A5] font-medium">Quarantined</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#E6EAF2]">
                      {dev.cacheSizeMb} MB
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onCleanCache(dev.id)}
                        disabled={dev.authState !== 'Authorized'}
                        className="px-2.5 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] disabled:opacity-40 text-[#E6EAF2] border border-[#232936] rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        Clean Cache
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cloud Desktops + Virtual Enclave Quick Panel */}
        <section className="xl:col-span-5 space-y-6">
          <div className="bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#232936] flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#E6EAF2]">Instant Cloud Desktops</h2>
              <button
                type="button"
                onClick={() => onNavigate('desktop')}
                className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap shrink-0"
              >
                Configure Toolchains
              </button>
            </div>
            <div className="divide-y divide-[#232936]">
              {desktops.map((vm) => (
                <div key={vm.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#E6EAF2] truncate">{vm.name}</div>
                    <div className="text-xs text-[#8E98A8] flex items-center gap-1.5 mt-0.5">
                      <span>{vm.osTarget}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {vm.cpuCores} vCPU / {vm.ramGb} GB
                      </span>
                      <span aria-hidden="true">·</span>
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
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeployDesktop(vm.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      vm.status === 'Running'
                        ? 'bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936]'
                        : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
                    }`}
                  >
                    {vm.status === 'Running' ? 'Open Console' : 'Deploy Instant'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0F1218] border border-[#232936] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#E6EAF2]">Virtual Enclave Network Drive</h2>
                <p className="text-xs text-[#8E98A8] mt-0.5">
                  {enclave.mountProtocol} · {enclave.encryptionCipher} · {enclave.usedGb} / {enclave.quotaGb} GB
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleMount}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  enclave.mounted
                    ? 'bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936]'
                    : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
                }`}
              >
                {enclave.mounted ? 'Unmount Drive' : 'Mount Enclave Drive'}
              </button>
            </div>
            <div className="px-3 py-2 bg-[#161A22] border border-[#232936] rounded-lg font-mono text-xs text-[#C7D0DF] truncate">
              {enclave.mountUri}
            </div>
            <div className="flex items-center justify-between text-xs text-[#8E98A8] pt-1">
              <div className="flex items-center gap-2">
                {policy.allowFileDownload ? (
                  <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
                )}
                <span>
                  Egress Download: {policy.allowFileDownload ? 'Permitted' : 'Blocked by DLP'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="text-[#3B82F6] hover:text-[#60A5FA] font-medium whitespace-nowrap shrink-0"
              >
                DLP Settings
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Live Endpoint Audit Feed */}
      <section className="bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232936] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#8E98A8]" />
            <h2 className="text-base font-semibold text-[#E6EAF2]">Recent Endpoint &amp; CLI Telemetry</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cli')}
            className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap shrink-0"
          >
            Open Live CLI Stream
          </button>
        </div>
        <div className="divide-y divide-[#232936] font-mono text-xs">
          {logs.slice(0, 5).map((entry) => (
            <div key={entry.id} className="px-5 py-2.5 flex flex-wrap md:flex-nowrap items-center gap-3">
              <span className="text-[#8E98A8] tabular-nums shrink-0">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              <span className="text-[#60A5FA] w-16 shrink-0">{entry.channel}</span>
              <span
                className={`w-16 shrink-0 ${
                  entry.severity === 'Blocked'
                    ? 'text-[#FCA5A5]'
                    : entry.severity === 'Warn'
                      ? 'text-[#F59E0B]'
                      : 'text-[#4ADE80]'
                }`}
              >
                {entry.severity}
              </span>
              <span className="text-[#8E98A8] w-44 truncate shrink-0">{entry.endpointName}</span>
              <span className="text-[#E6EAF2] truncate">{entry.message}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
