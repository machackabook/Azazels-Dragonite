import React, { useEffect, useState } from 'react';
import {
  Wifi,
  Cast,
  Bluetooth,
  Activity,
  Play,
  Pause,
  RotateCcw,
  Square,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Code2,
  Download,
  RefreshCw,
} from 'lucide-react';

interface DeviceTaskItem {
  pid: number;
  name: string;
  status: 'RUNNING' | 'PAUSED' | 'STOPPED';
  cpuPercent: number;
  memoryMb: number;
  port: number;
}

interface NetworkDeviceItem {
  id: string;
  name: string;
  category: 'wireless_debug' | 'streaming' | 'ble_gatt';
  address: string;
  protocol: string;
  zeroTrustVerified: boolean;
  connectionState: 'CONNECTED' | 'PAIRING' | 'ISOLATED' | 'DISCONNECTED';
  signalStrength: number;
  tasks: DeviceTaskItem[];
}

interface GattCharacteristicRecord {
  shortUuid: string;
  service: string;
  uuid: string;
  properties: string[];
  value: string;
  lastUpdated: string;
}

export const NetworkTaskManager: React.FC = () => {
  const [devices, setDevices] = useState<NetworkDeviceItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'wireless_debug' | 'streaming' | 'ble_gatt'>('all');
  const [loadingDevices, setLoadingDevices] = useState<boolean>(false);

  // Add device form
  const [newName, setNewName] = useState<string>('');
  const [newAddress, setNewAddress] = useState<string>('');
  const [newCategory, setNewCategory] = useState<'wireless_debug' | 'streaming' | 'ble_gatt'>('wireless_debug');
  const [newProtocol, setNewProtocol] = useState<string>('ADB-TLS / Wireless Debug');

  // BLE GATT Server & PHP Search Params Bridge
  const [gattServices, setGattServices] = useState<GattCharacteristicRecord[]>([]);
  const [selectedGattUuid, setSelectedGattUuid] = useState<string>('0xAA01');
  const [gattWriteValue, setGattWriteValue] = useState<string>('AIRGAP=ENFORCING;ZERO_TRUST=1;TUMBLER=ACTIVE');
  const [bleScanResult, setBleScanResult] = useState<string>('');

  // Localhost / PHP Backend URL Search Params Tester
  const [paramFile, setParamFile] = useState<string>('Azazel/profile.json');
  const [paramQuery, setParamQuery] = useState<string>('tumbler');
  const [paramGattUuid, setParamGattUuid] = useState<string>('0xAA01');
  const [bridgeJson, setBridgeJson] = useState<string>('');
  const [phpScriptSource, setPhpScriptSource] = useState<string>('');
  const [showPhpSource, setShowPhpSource] = useState<boolean>(false);
  const [profileTaskPolicy, setProfileTaskPolicy] = useState<{
    adbTcpPort: number;
    mdnsDiscovery: boolean;
    zeroTrustOnly: boolean;
    streamingProtocols: string[];
    maxBitrateMbps: number;
    bleServiceUuid: string;
    bleControlUuid: string;
  } | null>(null);

  const loadDevices = async () => {
    setLoadingDevices(true);
    try {
      const res = await fetch('/api/devices');
      if (res.ok) {
        const data = await res.json();
        setDevices(Array.isArray(data.devices) ? data.devices : []);
      }
    } catch {
      // handled cleanly
    } finally {
      setLoadingDevices(false);
    }
  };

  const runBridgeQuery = async (fileVal = paramFile, qVal = paramQuery, uuidVal = paramGattUuid) => {
    const qs = new URLSearchParams();
    if (fileVal.trim()) qs.set('file', fileVal.trim());
    if (qVal.trim()) qs.set('q', qVal.trim());
    if (uuidVal.trim()) qs.set('gatt_uuid', uuidVal.trim());
    qs.set('action', 'inspect');

    try {
      const res = await fetch(`/api/backend-bridge?${qs.toString()}`);
      const data = await res.json();
      setBridgeJson(JSON.stringify(data, null, 2));
      if (Array.isArray(data.gattServices)) {
        setGattServices(data.gattServices);
      }
    } catch (err: unknown) {
      setBridgeJson(JSON.stringify({ error: err instanceof Error ? err.message : 'Query failed' }, null, 2));
    }
  };

  const loadPhpSource = async () => {
    try {
      const res = await fetch('/api/backend-bridge?file=php/ble_gatt_bridge.php');
      if (res.ok) {
        const data = await res.json();
        if (data.fileResult?.content) {
          setPhpScriptSource(data.fileResult.content);
        }
      }
    } catch {
      // ignore
    }
  };

  const loadProfileTaskPolicy = async () => {
    try {
      const res = await fetch('/api/azazel/profile');
      if (!res.ok) return;
      const data = await res.json();
      const ntm = data.profile?.networkTaskManager;
      if (!ntm) return;
      setProfileTaskPolicy({
        adbTcpPort: Number(ntm.wirelessDebugging?.adbTcpPort ?? 5555),
        mdnsDiscovery: Boolean(ntm.wirelessDebugging?.mdnsDiscovery ?? false),
        zeroTrustOnly: Boolean(ntm.wirelessDebugging?.zeroTrustOnly ?? true),
        streamingProtocols: Array.isArray(ntm.streamingDevices?.protocols)
          ? ntm.streamingDevices.protocols
          : ['RTSP', 'DLNA', 'AirPlay-Isolated'],
        maxBitrateMbps: Number(ntm.streamingDevices?.maxBitrateMbps ?? 25),
        bleServiceUuid: String(ntm.bleGattServer?.serviceUuid ?? '0000aa01-0000-1000-8000-00805f9b34fb'),
        bleControlUuid: String(ntm.bleGattServer?.controlCharacteristic ?? '0000aa02-0000-1000-8000-00805f9b34fb'),
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadDevices();
    loadProfileTaskPolicy();
    runBridgeQuery('Azazel/profile.json', 'tumbler', '0xAA01');
    loadPhpSource();
  }, []);

  const handleTaskAction = async (deviceId: string, pid: number, action: 'start' | 'pause' | 'restart' | 'kill') => {
    try {
      const res = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pid, action }),
      });
      if (res.ok) {
        const data = await res.json();
        setDevices((prev) => prev.map((d) => (d.id === deviceId ? data.device : d)));
      }
    } catch {
      // ignore
    }
  };

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newAddress.trim()) return;
    try {
      const res = await fetch('/api/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          address: newAddress.trim(),
          category: newCategory,
          protocol: newProtocol.trim() || 'Custom',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDevices((prev) => [data.device, ...prev]);
        setNewName('');
        setNewAddress('');
      }
    } catch {
      // ignore
    }
  };

  const handleWriteGatt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/ble/gatt/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shortUuid: selectedGattUuid,
          value: gattWriteValue,
        }),
      });
      if (res.ok) {
        await runBridgeQuery();
      }
    } catch {
      // ignore
    }
  };

  const handleWebBluetoothScan = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: { acceptAllDevices?: boolean; optionalServices?: string[] }) => Promise<{ id: string; name?: string }>;
      };
    };
    if (!nav.bluetooth) {
      setBleScanResult('Web Bluetooth API unavailable in this browser/iframe context; local Azazel BLE GATT Server (0xAA01/0xAA02) remains active.');
      return;
    }
    try {
      const dev = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['generic_access', 'device_information'],
      });
      setBleScanResult(`Paired hardware BLE GATT target: ${dev.name || 'Unnamed Device'} (${dev.id})`);
    } catch (err: unknown) {
      setBleScanResult(err instanceof Error ? err.message : 'Web Bluetooth scan cancelled.');
    }
  };

  const downloadPhpBridge = () => {
    if (!phpScriptSource) return;
    const blob = new Blob([phpScriptSource], { type: 'application/x-httpd-php' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ble_gatt_bridge.php';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredDevices = devices.filter((d) => categoryFilter === 'all' || d.category === categoryFilter);
  const builtQueryPath = `/api/backend-bridge?file=${encodeURIComponent(paramFile)}&q=${encodeURIComponent(paramQuery)}&gatt_uuid=${encodeURIComponent(paramGattUuid)}&action=inspect`;
  const phpLocalUrl = `http://127.0.0.1:8088/?file=${encodeURIComponent(paramFile)}&q=${encodeURIComponent(paramQuery)}&gatt_uuid=${encodeURIComponent(paramGattUuid)}`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                WIRELESS DEBUG • STREAMING • BLE GATT
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                PHP + LOCALHOST FILE URL SEARCH PARAMS
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight">
              Aggregated Network Device Task Manager & BLE GATT Bridge
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Unified task control across ADB-TLS wireless debugging hosts, isolated RTSP/DLNA streaming sinks, and Low-Energy BLE GATT services backed by the sandboxed PHP/localhost URL search bridge.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            loadDevices();
            loadProfileTaskPolicy();
          }}
          className="px-3.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingDevices ? 'animate-spin' : ''}`} />
          <span>Refresh Device Table</span>
        </button>
      </div>

      {/* Live Azazel Profile NetworkTaskManager Policy Strip */}
      {profileTaskPolicy && (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-900/50 grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Wireless Debugging Policy</div>
            <div className="text-cyan-300 mt-0.5">
              ADB TCP :{profileTaskPolicy.adbTcpPort} • mDNS {profileTaskPolicy.mdnsDiscovery ? 'ON' : 'OFF'} •{' '}
              {profileTaskPolicy.zeroTrustOnly ? 'Zero-Trust Only' : 'Standard'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Streaming Device Cap</div>
            <div className="text-emerald-300 mt-0.5">
              {profileTaskPolicy.streamingProtocols.join(', ')} • Max {profileTaskPolicy.maxBitrateMbps} Mbps
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">BLE GATT Service / Control</div>
            <div className="text-amber-300 truncate mt-0.5" title={profileTaskPolicy.bleServiceUuid}>
              {profileTaskPolicy.bleServiceUuid}
            </div>
          </div>
        </div>
      )}

      {/* Category Filter + Register Device Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Aggregated Device Task List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All Devices', Activity],
                ['wireless_debug', 'Wireless Debugging (ADB-TLS)', Wifi],
                ['streaming', 'Streaming Devices (RTSP/DLNA)', Cast],
                ['ble_gatt', 'Low-Energy BLE GATT', Bluetooth],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs flex items-center gap-1.5 border cursor-pointer ${
                  categoryFilter === key
                    ? 'bg-cyan-950 text-cyan-200 border-cyan-600'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredDevices.map((dev) => (
              <div key={dev.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">{dev.name}</span>
                      {dev.zeroTrustVerified && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px] font-mono flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          ZERO-TRUST
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">
                      {dev.protocol} • <span className="text-cyan-300">{dev.address}</span> • Signal {dev.signalStrength}%
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      dev.connectionState === 'CONNECTED'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        : 'bg-amber-950 text-amber-300 border border-amber-700'
                    }`}
                  >
                    {dev.connectionState}
                  </span>
                </div>

                {/* Device Task Table */}
                <div className="rounded-lg border border-slate-800/80 overflow-hidden bg-black/50">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="bg-slate-900/80 text-slate-400 text-[10px] uppercase">
                      <tr>
                        <th className="py-2 px-3">PID</th>
                        <th className="py-2 px-3">Task / Daemon</th>
                        <th className="py-2 px-3">Port</th>
                        <th className="py-2 px-3">CPU / RAM</th>
                        <th className="py-2 px-3">State</th>
                        <th className="py-2 px-3 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {dev.tasks.map((t) => (
                        <tr key={t.pid} className="hover:bg-slate-900/40">
                          <td className="py-2 px-3 text-slate-400">{t.pid}</td>
                          <td className="py-2 px-3 text-cyan-200">{t.name}</td>
                          <td className="py-2 px-3 text-slate-400">{t.port || 'GATT'}</td>
                          <td className="py-2 px-3 text-slate-300">
                            {t.cpuPercent}% • {t.memoryMb}MB
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                t.status === 'RUNNING'
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : t.status === 'PAUSED'
                                  ? 'bg-amber-950 text-amber-300'
                                  : 'bg-red-950 text-red-300'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleTaskAction(dev.id, t.pid, 'start')}
                                className="p-1 rounded bg-slate-900 hover:bg-emerald-900/60 text-emerald-400 cursor-pointer"
                                title="Start / Resume"
                              >
                                <Play className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTaskAction(dev.id, t.pid, 'pause')}
                                className="p-1 rounded bg-slate-900 hover:bg-amber-900/60 text-amber-400 cursor-pointer"
                                title="Pause"
                              >
                                <Pause className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTaskAction(dev.id, t.pid, 'restart')}
                                className="p-1 rounded bg-slate-900 hover:bg-cyan-900/60 text-cyan-400 cursor-pointer"
                                title="Restart"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTaskAction(dev.id, t.pid, 'kill')}
                                className="p-1 rounded bg-slate-900 hover:bg-red-900/60 text-red-400 cursor-pointer"
                                title="Stop"
                              >
                                <Square className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          {/* Register Wireless Debug / Streaming / BLE Device */}
          <form onSubmit={handleRegisterDevice} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              <span>Attach Wireless Debug / Streaming / BLE GATT Node</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Device Name (e.g. Pixel-9-ADB)"
                className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                required
              />
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="IP:Port or BLE UUID (192.168.10.55:5555)"
                className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-cyan-300"
                required
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as 'wireless_debug' | 'streaming' | 'ble_gatt')}
                className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
              >
                <option value="wireless_debug">Wireless Debugging (ADB-TLS)</option>
                <option value="streaming">Streaming Device (RTSP/DLNA)</option>
                <option value="ble_gatt">Low-Energy BLE GATT</option>
              </select>
              <input
                type="text"
                value={newProtocol}
                onChange={(e) => setNewProtocol(e.target.value)}
                placeholder="Protocol label"
                className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-200"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold cursor-pointer"
            >
              Register Zero-Trust Device
            </button>
          </form>
        </div>

        {/* Right 5 Cols: Low-Energy BLE GATT Server + PHP Localhost URL Search Params Bridge */}
        <div className="lg:col-span-5 space-y-5">
          {/* BLE GATT Server Panel */}
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Bluetooth className="w-4 h-4 text-cyan-400" />
                <span>Low-Energy BLE GATT Server</span>
              </h3>
              <button
                type="button"
                onClick={handleWebBluetoothScan}
                className="px-2.5 py-1 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-700 text-[11px] font-mono text-cyan-200 cursor-pointer"
              >
                Web Bluetooth Scan
              </button>
            </div>

            {bleScanResult && (
              <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-amber-200">
                {bleScanResult}
              </div>
            )}

            <div className="space-y-2">
              {gattServices.map((g) => (
                <div key={g.uuid} className="p-3 rounded-lg bg-black/60 border border-slate-800 font-mono text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-cyan-300 font-bold">
                      {g.shortUuid} • {g.service}
                    </span>
                    <span className="text-[10px] text-slate-400">{g.properties.join(' / ')}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{g.uuid}</div>
                  <div className="text-emerald-300 break-all">VALUE: {g.value}</div>
                </div>
              ))}
            </div>

            <form onSubmit={handleWriteGatt} className="space-y-2 pt-2 border-t border-slate-800 font-mono text-xs">
              <div className="text-[11px] text-slate-400 uppercase font-bold">Write GATT Characteristic</div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedGattUuid}
                  onChange={(e) => setSelectedGattUuid(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-300"
                >
                  <option value="0xAA01">0xAA01</option>
                  <option value="0xAA02">0xAA02</option>
                  <option value="0x1800">0x1800</option>
                  <option value="0x180A">0x180A</option>
                </select>
                <input
                  type="text"
                  value={gattWriteValue}
                  onChange={(e) => setGattWriteValue(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  Write
                </button>
              </div>
            </form>
          </div>

          {/* PHP & Localhost Backend File URL Search Params Bridge */}
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" />
                <span>PHP & Localhost File Search Params</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowPhpSource((v) => !v)}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  <Code2 className="w-3 h-3" />
                  <span>{showPhpSource ? 'Hide PHP' : 'View PHP'}</span>
                </button>
                <button
                  type="button"
                  onClick={downloadPhpBridge}
                  className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                  title="Download ble_gatt_bridge.php"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">?file=</label>
                <input
                  type="text"
                  value={paramFile}
                  onChange={(e) => setParamFile(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">&q=</label>
                <input
                  type="text"
                  value={paramQuery}
                  onChange={(e) => setParamQuery(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">&gatt_uuid=</label>
                <input
                  type="text"
                  value={paramGattUuid}
                  onChange={(e) => setParamGattUuid(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300"
                />
              </div>
            </div>

            <div className="p-2.5 rounded bg-black border border-slate-800 font-mono text-[11px] space-y-1">
              <div className="text-slate-400">
                Express Mirror: <span className="text-cyan-300 break-all">{builtQueryPath}</span>
              </div>
              <div className="text-slate-400">
                PHP Standalone: <span className="text-emerald-300 break-all">{phpLocalUrl}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => runBridgeQuery()}
              className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Query Localhost Backend Bridge</span>
            </button>

            {showPhpSource && phpScriptSource ? (
              <pre className="p-3 rounded-lg bg-black border border-slate-800 font-mono text-[11px] text-amber-200 max-h-64 overflow-auto whitespace-pre">
                {phpScriptSource}
              </pre>
            ) : (
              <pre className="p-3 rounded-lg bg-black border border-slate-800 font-mono text-[11px] text-cyan-200 max-h-64 overflow-auto whitespace-pre-wrap break-words">
                {bridgeJson || 'Run query to inspect confined gaia-env files & BLE GATT JSON payload.'}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
