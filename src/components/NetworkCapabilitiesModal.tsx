import React, { useState, useMemo } from 'react';
import { 
  Network, Radio, Wifi, Zap, Activity, ShieldCheck, ShieldAlert, 
  RotateCcw, Play, Server, Cpu, RefreshCw, X, AlertTriangle, BarChart2, CheckCircle2, Sliders, ArrowRight
} from 'lucide-react';
import { ArmyNode, JammingZone, DiagnosticProbe, HardeningMode } from '../types';

interface NetworkCapabilitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  resilienceIndex: number;
  dataRate: number;
  hardening: HardeningMode;
  autoRebalanceEnabled: boolean;
  onRecallAll?: () => void;
  onTriggerPulse?: () => void;
  onSetHardening?: (mode: HardeningMode) => void;
  onSetAutoRebalance?: (enabled: boolean) => void;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

export default function NetworkCapabilitiesModal({
  isOpen,
  onClose,
  nodes,
  jammingZones,
  probes,
  resilienceIndex,
  dataRate,
  hardening,
  autoRebalanceEnabled,
  onRecallAll,
  onTriggerPulse,
  onSetHardening,
  onSetAutoRebalance,
  addLog,
  isDarkMode = true
}: NetworkCapabilitiesModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'matrix' | 'stresstest' | 'spectrum'>('overview');
  const [stressRunning, setStressRunning] = useState<boolean>(false);
  const [stressResults, setStressResults] = useState<{
    packetsSent: number;
    packetsDelivered: number;
    avgLatencyMs: number;
    meshPartitions: number;
    score: number;
  } | null>(null);

  // Calculate active mesh links (nodes within communication radius 22% of canvas)
  const COMM_RADIUS = 22;
  const activeMeshLinks = useMemo(() => {
    let linkCount = 0;
    const activeNodes = nodes.filter(n => n.state === 'active' || n.state === 'reconfiguring');
    for (let i = 0; i < activeNodes.length; i++) {
      for (let j = i + 1; j < activeNodes.length; j++) {
        const dx = activeNodes[i].x - activeNodes[j].x;
        const dy = activeNodes[i].y - activeNodes[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= COMM_RADIUS) {
          linkCount++;
        }
      }
    }
    return linkCount;
  }, [nodes]);

  // Compute node status distribution
  const activeCount = nodes.filter(n => n.state === 'active').length;
  const jammedCount = nodes.filter(n => n.state === 'jammed').length;
  const disabledCount = nodes.filter(n => n.state === 'disabled').length;

  // Run automated Network Stress Test
  const runStressTest = () => {
    setStressRunning(true);
    setStressResults(null);
    if (addLog) addLog('INITIATING NETWORK STRESS TEST: Injecting 100,000 synthetic packets...', 'info');

    setTimeout(() => {
      const delivered = Math.round(90000 + Math.random() * 9500);
      const latency = Math.round(12 + (100 - resilienceIndex) * 0.8 + Math.random() * 15);
      const partitions = jammedCount > 2 ? 2 : (jammedCount > 0 ? 1 : 0);
      const score = Math.min(100, Math.round((delivered / 1000) * 0.6 + (resilienceIndex * 0.4)));

      setStressResults({
        packetsSent: 100000,
        packetsDelivered: delivered,
        avgLatencyMs: latency,
        meshPartitions: partitions,
        score
      });
      setStressRunning(false);
      if (addLog) addLog(`NETWORK STRESS TEST COMPLETE: Score ${score}/100. Delivered ${delivered} packets (${latency}ms latency).`, 'success');
    }, 2000);
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col ${containerBg}`}>
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
              <Network className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                NETWORK CAPABILITIES & MESH TOPOLOGY INSPECTOR
                <span className="text-[10px] bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded font-bold">
                  HIGH-BANDWIDTH P2P MESH
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Self-Healing Peer-to-Peer Mesh Routing, Packet Throughput, Signal Matrix, & Anti-Jamming Capabilities
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex rounded-xl p-1 border border-slate-800 bg-slate-950/80">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-purple-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Capability Overview
            </button>

            <button
              onClick={() => setActiveTab('matrix')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'matrix'
                  ? 'bg-purple-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              Link Distance Matrix ({activeMeshLinks} Links)
            </button>

            <button
              onClick={() => setActiveTab('stresstest')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'stresstest'
                  ? 'bg-purple-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Stress Test Suite
            </button>

            <button
              onClick={() => setActiveTab('spectrum')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'spectrum'
                  ? 'bg-purple-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Frequency Spectrum
            </button>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span>Live Mesh Status: <strong className="text-slate-200">{resilienceIndex > 60 ? 'OPTIMAL' : 'DEGRADED'}</strong></span>
          </div>
        </div>

        {/* Tab 1: Capability Overview */}
        {activeTab === 'overview' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Top Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block">Mesh Throughput</span>
                <span className="text-xl font-bold text-slate-100">{dataRate.toFixed(2)} GB/s</span>
                <div className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                  <Activity className="w-3 h-3" /> Live Dynamic Feed
                </div>
              </div>

              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block">P2P Mesh Links</span>
                <span className="text-xl font-bold text-purple-400">{activeMeshLinks} Active</span>
                <div className="text-[10px] text-slate-400 mt-1">Comm Radius: {COMM_RADIUS}%</div>
              </div>

              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block">Resilience Index</span>
                <span className="text-xl font-bold text-gold-400">{resilienceIndex.toFixed(1)}%</span>
                <div className="text-[10px] text-slate-400 mt-1">Shield Ratio</div>
              </div>

              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block">EMP Jamming Mitigation</span>
                <span className="text-xl font-bold text-amber-400">{jammingZones.length} Zones</span>
                <div className="text-[10px] text-slate-400 mt-1">{jammedCount} Nodes Isolated</div>
              </div>
            </div>

            {/* Network Capability Cards List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-purple-400 flex items-center gap-2">
                    <Radio className="w-4 h-4" /> 1. Autonomous Self-Healing Mesh
                  </h4>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-300 font-bold">
                    AUTO-REBALANCE
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  When EMP Jamming severs node connections or creates partition gaps, the swarm autonomously calculates gravitational vector forces and repositioning trajectories to bridge partition gaps.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                  <span className="text-slate-400">Auto-Rebalance State:</span>
                  <button
                    onClick={() => onSetAutoRebalance && onSetAutoRebalance(!autoRebalanceEnabled)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      autoRebalanceEnabled 
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' 
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {autoRebalanceEnabled ? 'ENABLED (ACTIVE)' : 'DISABLED'}
                  </button>
                </div>
              </div>

              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-cyan-400 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> 2. Multi-Tier Hardening Protocols
                  </h4>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold">
                    {hardening.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  Supports Frequency Hopping Spread Spectrum (FHSS), Cryptographic Token Healing, and Plasma Deflection Shields to withstand high-density EMP electronic warfare.
                </p>
                <div className="flex items-center gap-1 pt-2 border-t border-slate-800 text-[10px]">
                  {(['standard', 'frequency_hopping', 'cryptographic_healing', 'plasma_shield'] as HardeningMode[]).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => onSetHardening && onSetHardening(mode)}
                      className={`px-2 py-1 rounded border capitalize transition-all cursor-pointer ${
                        hardening === mode 
                          ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-400' 
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {mode.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-gold-400 flex items-center gap-2">
                    <Zap className="w-4 h-4" /> 3. Gravitational Singularity Core
                  </h4>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-gold-500/10 border border-gold-500/30 text-gold-300 font-bold">
                    GRAVITATIONAL ORBIT
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  The central gravitational singularity anchors node orbits, emitting periodic high-frequency electromagnetic shockwave pulses to reboot offlined or jammed units.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                  <span className="text-slate-400">Singularity Pulse:</span>
                  <button
                    onClick={onTriggerPulse}
                    className="px-3 py-1 rounded-lg bg-gold-500/20 text-gold-400 border border-gold-500/40 font-bold hover:bg-gold-500/30 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5" /> Trigger Core Shockwave
                  </button>
                </div>
              </div>

              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-2">
                    <RotateCcw className="w-4 h-4" /> 4. Emergency Recall & Orbit Synchronizer
                  </h4>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
                    PERIMETER RECALL
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  Instantly recalls scattered or drifting swarm units to a symmetrical 18-radius orbital perimeter around the gravitational Singularity to restore collapsed mesh topologies.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                  <span className="text-slate-400">Swarm Recall:</span>
                  <button
                    onClick={onRecallAll}
                    className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 font-bold hover:bg-amber-500/30 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Recall All Units
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Link Distance Matrix */}
        {activeTab === 'matrix' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            <div className="p-3 bg-purple-500/5 border border-purple-500/20 rounded-xl text-xs text-purple-300 flex items-center justify-between">
              <span>Showing P2P Mesh distance and signal quality matrix between active swarm units.</span>
              <span className="text-[10px] font-bold text-slate-400">Max Range: {COMM_RADIUS}%</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase">
                    <th className="p-2">Source Unit</th>
                    <th className="p-2">Target Unit</th>
                    <th className="p-2">Canvas Distance</th>
                    <th className="p-2">Signal Strength</th>
                    <th className="p-2">Est. Latency</th>
                    <th className="p-2">Link Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {nodes.slice(0, 12).flatMap((sourceNode, i) => 
                    nodes.slice(i + 1, 12).map((targetNode) => {
                      const dx = sourceNode.x - targetNode.x;
                      const dy = sourceNode.y - targetNode.y;
                      const dist = Math.sqrt(dx * dx + dy * dy);
                      const isConnected = dist <= COMM_RADIUS && sourceNode.state !== 'disabled' && targetNode.state !== 'disabled';
                      const signalDbm = Math.max(-95, Math.round(-30 - (dist / COMM_RADIUS) * 60));
                      const latency = Math.max(2, Math.round(dist * 0.8));

                      return (
                        <tr key={`${sourceNode.id}-${targetNode.id}`} className="hover:bg-slate-800/30 transition-colors">
                          <td className="p-2 font-bold text-slate-200">
                            {sourceNode.id} ({sourceNode.type})
                          </td>
                          <td className="p-2 text-slate-300">
                            {targetNode.id} ({targetNode.type})
                          </td>
                          <td className="p-2 text-slate-400 font-mono">
                            {dist.toFixed(1)}%
                          </td>
                          <td className="p-2 font-mono">
                            <span className={signalDbm > -65 ? 'text-emerald-400' : signalDbm > -80 ? 'text-amber-400' : 'text-red-400'}>
                              {signalDbm} dBm
                            </span>
                          </td>
                          <td className="p-2 text-slate-400 font-mono">
                            {latency} ms
                          </td>
                          <td className="p-2 font-bold">
                            {isConnected ? (
                              <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                CONNECTED
                              </span>
                            ) : (
                              <span className="text-[9px] px-2 py-0.5 rounded bg-slate-800 text-slate-500">
                                OUT OF RANGE
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Stress Test Suite */}
        {activeTab === 'stresstest' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="p-4 rounded-xl border border-purple-500/30 bg-purple-500/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <Zap className="w-4 h-4 text-purple-400" /> AUTOMATED SYNTHETIC NETWORK STRESS TEST
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  Injects 100,000 synthetic packet bursts to benchmark network delivery rates, mean latency, and mesh partition resilience.
                </p>
              </div>

              <button
                onClick={runStressTest}
                disabled={stressRunning}
                className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  stressRunning 
                    ? 'bg-slate-800 text-slate-500 border border-slate-700' 
                    : 'bg-purple-500 hover:bg-purple-400 text-slate-950 shadow-[0_0_15px_rgba(168,85,247,0.3)]'
                }`}
              >
                {stressRunning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Running Benchmark...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Run Stress Test
                  </>
                )}
              </button>
            </div>

            {stressResults && (
              <div className={`p-4 rounded-xl border ${cardBg} space-y-3 animate-fadeIn`}>
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-purple-400 uppercase">Benchmark Diagnostics Results</span>
                  <span className="text-xs font-bold text-emerald-400">Score: {stressResults.score} / 100</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-[10px] text-slate-500 block">Packets Injected</span>
                    <strong className="text-slate-100">{stressResults.packetsSent.toLocaleString()}</strong>
                  </div>

                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-[10px] text-slate-500 block">Packets Delivered</span>
                    <strong className="text-emerald-400">{stressResults.packetsDelivered.toLocaleString()} ({(stressResults.packetsDelivered / 1000).toFixed(1)}%)</strong>
                  </div>

                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-[10px] text-slate-500 block">Mean Latency</span>
                    <strong className="text-cyan-400">{stressResults.avgLatencyMs} ms</strong>
                  </div>

                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-[10px] text-slate-500 block">Detected Partitions</span>
                    <strong className="text-amber-400">{stressResults.meshPartitions} Partition(s)</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Frequency Spectrum */}
        {activeTab === 'spectrum' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="p-3 bg-cyan-500/5 border border-cyan-500/20 rounded-xl text-xs text-cyan-300 flex items-center justify-between">
              <span>Dynamic Frequency Spectrum & Channel Allocation Analyzer</span>
              <span className="text-[10px] font-bold text-slate-400">2.4 GHz - 5.8 GHz FHSS Bands</span>
            </div>

            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Spectrum Hopping Pattern: <strong className="text-cyan-400 uppercase">{hardening}</strong></span>
                <span>Interference Noise Floor: <strong className="text-amber-400">-92 dBm</strong></span>
              </div>

              {/* Visual Simulated Frequency Bars */}
              <div className="h-24 flex items-end gap-1 pt-4 border-b border-slate-800">
                {Array.from({ length: 32 }).map((_, idx) => {
                  const heightPct = Math.min(100, Math.max(15, Math.sin(idx * 0.4) * 40 + 50 + (Math.random() * 20 - 10)));
                  const isHopped = idx % 3 === 0 && hardening === 'frequency_hopping';
                  return (
                    <div
                      key={idx}
                      className="flex-1 bg-slate-800 hover:bg-cyan-500 transition-all rounded-t relative group"
                      style={{ height: `${heightPct}%` }}
                    >
                      {isHopped && (
                        <div className="absolute inset-0 bg-cyan-400 animate-pulse rounded-t"></div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>2.400 GHz</span>
                <span>3.600 GHz (Singularity Resonance)</span>
                <span>5.800 GHz</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
            Network Topology Verified & Hardened
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Inspector
          </button>
        </div>

      </div>
    </div>
  );
}
