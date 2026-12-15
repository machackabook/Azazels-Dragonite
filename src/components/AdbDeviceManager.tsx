import { useState, type FormEvent } from 'react';
import {
  Cpu,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  DevicePlatform,
  DlpAndAccessPolicy,
  EndpointDevice,
  OptimizationProfile,
} from '../types/enclave';

interface AdbDeviceManagerProps {
  devices: EndpointDevice[];
  selectedDeviceId: string;
  policy: DlpAndAccessPolicy;
  onSelectDevice: (id: string) => void;
  onPairWebUsb: () => void;
  onRegisterRelayDevice: (input: {
    name: string;
    model: string;
    platform: DevicePlatform;
    serial: string;
    ipAddress: string;
    port: number;
    transport: 'WebUSB' | 'Wireless-ADB' | 'Gateway-Relay';
  }) => void;
  onUpdateDevice: (deviceId: string, patch: Partial<EndpointDevice>) => void;
  onCleanCache: (deviceId: string) => void;
  onOptimizeDevice: (deviceId: string) => void;
  onToggleWirelessBridge: (deviceId: string) => void;
  onRemoveDevice: (deviceId: string) => void;
}

export function AdbDeviceManager({
  devices,
  selectedDeviceId,
  policy,
  onSelectDevice,
  onPairWebUsb,
  onRegisterRelayDevice,
  onUpdateDevice,
  onCleanCache,
  onOptimizeDevice,
  onToggleWirelessBridge,
  onRemoveDevice,
}: AdbDeviceManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'All' | DevicePlatform>('All');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newPlatform, setNewPlatform] = useState<DevicePlatform>('Android');
  const [newTransport, setNewTransport] = useState<'Wireless-ADB' | 'Gateway-Relay' | 'WebUSB'>(
    'Wireless-ADB'
  );
  const [newIp, setNewIp] = useState('192.168.10.104');
  const [newPort, setNewPort] = useState('5555');
  const [newSerial, setNewSerial] = useState('');

  const filteredDevices = devices.filter((dev) => {
    const matchesPlatform = platformFilter === 'All' || dev.platform === platformFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      dev.name.toLowerCase().includes(q) ||
      dev.serial.toLowerCase().includes(q) ||
      dev.ipAddress.toLowerCase().includes(q) ||
      dev.model.toLowerCase().includes(q);
    return matchesPlatform && matchesSearch;
  });

  const selectedDevice =
    devices.find((d) => d.id === selectedDeviceId) ?? filteredDevices[0] ?? devices[0] ?? null;

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onRegisterRelayDevice({
      name: newName.trim(),
      model: newModel.trim() || `${newPlatform} Endpoint`,
      platform: newPlatform,
      serial: newSerial.trim() || `GW-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
      ipAddress: newIp.trim() || '10.42.0.99',
      port: Number(newPort) || 5555,
      transport: newTransport,
    });
    setNewName('');
    setNewModel('');
    setNewSerial('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8E98A8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by serial, IP, or model..."
              className="pl-9 pr-3 py-2 w-64 text-xs bg-[#0F1218] border border-[#232936] rounded-lg text-[#E6EAF2] placeholder:text-[#5B6475] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0F1218] border border-[#232936] rounded-lg">
            {(['All', 'Android', 'Apple', 'Windows'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPlatformFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  platformFilter === tab
                    ? 'bg-[#232936] text-[#E6EAF2]'
                    : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="px-3.5 py-2 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Wireless / Gateway Pair</span>
          </button>
          <button
            type="button"
            onClick={onPairWebUsb}
            className="px-4 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Usb className="w-3.5 h-3.5" />
            <span>Plug In USB Device</span>
          </button>
        </div>
      </div>

      {/* Inline Wireless / Gateway Pairing Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="p-5 bg-[#0F1218] border border-[#232936] rounded-xl space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#E6EAF2]">
                Pair Wireless ADB or Local Gateway Target
              </h3>
              <p className="text-xs text-[#8E98A8] mt-0.5">
                Connects via ADB TCP/IP (:5555) or local gateway relay tunnel. RSA authorization applies when enabled.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#8E98A8] hover:text-[#E6EAF2]"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Device Label (e.g. Pixel 8 Dev)"
              className="lg:col-span-2 px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as DevicePlatform)}
              className="px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            >
              <option value="Android">Android</option>
              <option value="Apple">Apple (OCLP/iOS)</option>
              <option value="Windows">Windows</option>
            </select>
            <select
              value={newTransport}
              onChange={(e) =>
                setNewTransport(e.target.value as 'Wireless-ADB' | 'Gateway-Relay' | 'WebUSB')
              }
              className="px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            >
              <option value="Wireless-ADB">Wireless ADB (TCP/IP)</option>
              <option value="Gateway-Relay">Local Gateway Relay</option>
              <option value="WebUSB">USB Relay</option>
            </select>
            <input
              type="text"
              value={newIp}
              onChange={(e) => setNewIp(e.target.value)}
              placeholder="IP Address"
              className="px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
            <input
              type="number"
              value={newPort}
              onChange={(e) => setNewPort(e.target.value)}
              placeholder="Port"
              className="px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
            <input
              type="text"
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              placeholder="Hardware Model (optional)"
              className="lg:col-span-2 px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
            <input
              type="text"
              value={newSerial}
              onChange={(e) => setNewSerial(e.target.value)}
              placeholder="Serial / Hardware ID (optional)"
              className="lg:col-span-2 px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
            />
            <div className="lg:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Connect &amp; Verify Endpoint
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Device Grid + Configuration Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Device Inventory Table */}
        <div className="xl:col-span-7 bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#232936] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#E6EAF2]">
              Endpoint Inventory ({filteredDevices.length})
            </h2>
            <span className="text-xs text-[#8E98A8]">
              USB Passthrough: {policy.usbPassthrough ? 'Enabled' : 'Locked'}
            </span>
          </div>

          {filteredDevices.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#8E98A8]">No endpoints match the current filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPlatformFilter('All');
                }}
                className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#232936] text-xs font-medium text-[#8E98A8]">
                    <th className="py-3 px-5">Device</th>
                    <th className="py-3 px-4">Endpoint</th>
                    <th className="py-3 px-4">State</th>
                    <th className="py-3 px-4 text-right">Cache</th>
                    <th className="py-3 px-5 text-right">Auto-Clean</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232936] text-sm">
                  {filteredDevices.map((dev) => {
                    const isSelected = selectedDevice?.id === dev.id;
                    return (
                      <tr
                        key={dev.id}
                        onClick={() => onSelectDevice(dev.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#161A22]' : 'hover:bg-[#161A22]/60'
                        }`}
                      >
                        <td className="py-3 px-5">
                          <div className="font-medium text-[#E6EAF2]">{dev.name}</div>
                          <div className="text-xs text-[#8E98A8] flex items-center gap-1.5">
                            <span>{dev.platform}</span>
                            <span aria-hidden="true">·</span>
                            <span>{dev.transport}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#C7D0DF]">
                          {dev.ipAddress}:{dev.port}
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
                        <td className="py-3 px-5 text-right text-xs text-[#8E98A8]">
                          {dev.autoCleanEnabled ? `Every ${dev.cleanIntervalMin}m` : 'Manual'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Device Configurator & Optimization Panel */}
        <div className="xl:col-span-5 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-6">
          {selectedDevice ? (
            <>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#232936]">
                <div>
                  <div className="text-xs text-[#8E98A8] flex items-center gap-1.5">
                    <span>{selectedDevice.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{selectedDevice.serial}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#E6EAF2] mt-1">
                    {selectedDevice.name}
                  </h3>
                  <p className="text-xs text-[#8E98A8] mt-0.5">{selectedDevice.osVersion}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveDevice(selectedDevice.id)}
                  title="Disconnect endpoint"
                  className="p-2 text-[#8E98A8] hover:text-[#FCA5A5] hover:bg-[#161A22] rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Telemetry Bars */}
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg space-y-1">
                  <div className="text-[#8E98A8]">Storage Used</div>
                  <div className="text-base font-mono tabular-nums font-semibold text-[#E6EAF2]">
                    {selectedDevice.storageUsedPct}%
                  </div>
                </div>
                <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg space-y-1">
                  <div className="text-[#8E98A8]">RAM Load</div>
                  <div className="text-base font-mono tabular-nums font-semibold text-[#E6EAF2]">
                    {selectedDevice.ramUsagePct}%
                  </div>
                </div>
                <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg space-y-1">
                  <div className="text-[#8E98A8]">Cache Footprint</div>
                  <div className="text-base font-mono tabular-nums font-semibold text-[#E6EAF2]">
                    {selectedDevice.cacheSizeMb} MB
                  </div>
                </div>
              </div>

              {/* RSA & Bridge Toggles */}
              <div className="space-y-3">
                <div className="text-xs font-medium text-[#8E98A8]">
                  RSA Fingerprint &amp; Debug Bridges
                </div>
                <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#C7D0DF] truncate">
                      {selectedDevice.rsaFingerprint}
                    </div>
                    <div className="text-xs text-[#8E98A8] mt-0.5">
                      Trust Scope: {selectedDevice.trustScope} · State: {selectedDevice.authState}
                    </div>
                  </div>
                  {selectedDevice.authState === 'Authorized' ? (
                    <ShieldCheck className="w-4 h-4 text-[#4ADE80] shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDevice(selectedDevice.id, {
                        usbDebuggingEnabled: !selectedDevice.usbDebuggingEnabled,
                      })
                    }
                    className="p-3 bg-[#161A22] hover:bg-[#1D222D] border border-[#232936] rounded-lg text-left transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#E6EAF2]">
                      <span>USB Debugging</span>
                      <span
                        className={
                          selectedDevice.usbDebuggingEnabled ? 'text-[#4ADE80]' : 'text-[#8E98A8]'
                        }
                      >
                        {selectedDevice.usbDebuggingEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div className="text-xs text-[#8E98A8] mt-1">WebUSB ADB interface</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWirelessBridge(selectedDevice.id)}
                    className="p-3 bg-[#161A22] hover:bg-[#1D222D] border border-[#232936] rounded-lg text-left transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#E6EAF2]">
                      <span className="flex items-center gap-1.5">
                        <Wifi className="w-3.5 h-3.5" />
                        Wireless ADB
                      </span>
                      <span
                        className={
                          selectedDevice.wirelessAdbActive ? 'text-[#4ADE80]' : 'text-[#8E98A8]'
                        }
                      >
                        {selectedDevice.wirelessAdbActive ? `:${selectedDevice.port}` : 'Off'}
                      </span>
                    </div>
                    <div className="text-xs text-[#8E98A8] mt-1">adb tcpip {selectedDevice.port}</div>
                  </button>
                </div>
              </div>

              {/* Automated Cache & Runtime Optimizer */}
              <div className="space-y-3 pt-2 border-t border-[#232936]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8E98A8]">
                    Automated Cache &amp; Performance Tuning
                  </span>
                  <label className="flex items-center gap-2 text-xs text-[#E6EAF2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedDevice.autoCleanEnabled}
                      onChange={(e) =>
                        onUpdateDevice(selectedDevice.id, { autoCleanEnabled: e.target.checked })
                      }
                      className="rounded border-[#232936] bg-[#161A22] text-[#3B82F6]"
                    />
                    <span>Auto-Clean Schedule</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#8E98A8] mb-1">Clean Interval</label>
                    <select
                      value={selectedDevice.cleanIntervalMin}
                      onChange={(e) =>
                        onUpdateDevice(selectedDevice.id, {
                          cleanIntervalMin: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
                    >
                      <option value={15}>Every 15 minutes</option>
                      <option value={30}>Every 30 minutes</option>
                      <option value={60}>Every 60 minutes</option>
                      <option value={120}>Every 2 hours</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#8E98A8] mb-1">Optimization Profile</label>
                    <select
                      value={selectedDevice.optimizationProfile}
                      onChange={(e) =>
                        onUpdateDevice(selectedDevice.id, {
                          optimizationProfile: e.target.value as OptimizationProfile,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
                    >
                      <option value="Balanced">Balanced</option>
                      <option value="Performance">Performance (ART Speed)</option>
                      <option value="Low-Power">Low-Power Thermal</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onCleanCache(selectedDevice.id)}
                    disabled={selectedDevice.authState !== 'Authorized'}
                    className="px-3.5 py-2.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] disabled:opacity-40 text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Clean Cache Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOptimizeDevice(selectedDevice.id)}
                    disabled={selectedDevice.authState !== 'Authorized'}
                    className="px-3.5 py-2.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-white rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Optimize Device</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-[#8E98A8]">
              Select an endpoint device to inspect configuration and optimization controls.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
