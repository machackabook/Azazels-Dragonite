import React, { useState } from 'react';
import { 
  FileText, Sun, Zap, ShieldAlert, Award, AlertTriangle, Globe, 
  ExternalLink, Search, RefreshCw, X, CheckCircle2, Cpu, Activity, Download, Layers
} from 'lucide-react';
import { ArmyNode } from '../types';

interface IswaUnifiedDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  resilienceIndex: number;
  dataRate: number;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

interface EternaLink {
  title: string;
  url: string;
  category: 'Eterna Molecule' | 'Quantum String' | 'ISWA Observatory' | 'Aegis Swarm';
  desc: string;
}

const SHARED_RESOURCES: EternaLink[] = [
  {
    title: 'Eterna RNA Folding & Molecular Design Lab',
    url: 'https://eternagame.org',
    category: 'Eterna Molecule',
    desc: 'Citizen science laboratory for RNA structural design and quantum-accelerated thermodynamic folding models.'
  },
  {
    title: 'NASA ISWA (Integrated Space Weather Analysis) System',
    url: 'https://iswa.gsfc.nasa.gov',
    category: 'ISWA Observatory',
    desc: 'Real-time solar magnetosphere, coronal mass ejection (CME) shockwave, and ionospheric telemetry feeds.'
  },
  {
    title: 'Quantum String Theory & M-Theory Dualities Reference',
    url: 'https://arxiv.org/abs/hep-th/0309112',
    category: 'Quantum String',
    desc: 'Holomorphic anomaly equations and topological string theory models used for swarm signal modulation.'
  },
  {
    title: 'Aegis Swarm P2P Mesh Specification v4.2',
    url: 'https://github.com/google-ai-studio/aegis-swarm',
    category: 'Aegis Swarm',
    desc: 'Self-healing peer-to-peer telemetry protocol and EMP jamming mitigation blueprints.'
  }
];

export default function IswaUnifiedDossierModal({
  isOpen,
  onClose,
  nodes,
  resilienceIndex,
  dataRate,
  addLog,
  isDarkMode = true
}: IswaUnifiedDossierModalProps) {
  const [activeTab, setActiveTab] = useState<'dossier' | 'iswa_weather' | 'handling_scores' | 'resources'>('dossier');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // ISWA Telemetry Simulation States
  const [solarFlareFlux, setSolarFlareFlux] = useState<string>('M2.4 (Moderate)');
  const [kpIndex, setKpIndex] = useState<number>(3.8);
  const [solarWindKmSec, setSolarWindKmSec] = useState<number>(485);

  // Calculate handling scores and non-functioning penalties
  const nodeHandlingMetrics = nodes.map((node) => {
    // Base score from battery, shield, state
    let baseScore = Math.round((node.battery * 0.4) + ((node.shield / node.maxShield) * 60));
    let penalty = 0;

    if (node.state === 'jammed') {
      penalty = 35;
      baseScore = Math.max(0, baseScore - penalty);
    } else if (node.state === 'disabled') {
      penalty = 60;
      baseScore = Math.max(0, baseScore - penalty);
    } else if (node.state === 'reconfiguring') {
      penalty = 10;
      baseScore = Math.max(0, baseScore - penalty);
    }

    return {
      node,
      handlingScore: baseScore,
      penalty,
      statusCategory: node.state === 'active' ? 'HIGH_PERFORMER' : node.state === 'reconfiguring' ? 'REBALANCING' : 'PENALIZED_NONFUNCTIONING'
    };
  });

  const delegateIssues = () => {
    const penalizedCount = nodeHandlingMetrics.filter(m => m.penalty > 0).length;
    const topPerformers = nodeHandlingMetrics.filter(m => m.handlingScore > 70);

    if (addLog) {
      addLog(
        `ISWA DELEGATION EXECUTED: Reassigned telemetry streams from ${penalizedCount} penalized non-functioning nodes to ${topPerformers.length} high-handling-score units`,
        'success'
      );
    }
  };

  const refreshSpaceWeather = () => {
    const flares = ['C1.2 (Minor)', 'M2.4 (Moderate)', 'X1.1 (Major Solar Flare)', 'M5.8 (Strong)'];
    const randomFlare = flares[Math.floor(Math.random() * flares.length)];
    const newKp = parseFloat((2 + Math.random() * 5).toFixed(1));
    const newWind = Math.round(380 + Math.random() * 250);

    setSolarFlareFlux(randomFlare);
    setKpIndex(newKp);
    setSolarWindKmSec(newWind);

    if (addLog) {
      addLog(`ISWA OBSERVATORY SYNC: Solar Flare ${randomFlare}, Kp Index ${newKp}, Solar Wind ${newWind} km/s`, 'info');
    }
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-6xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              <Sun className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                ISWA UNIFIED DOSSIER HUB & ETERNA VAULT
                <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded font-bold">
                  GOVERMENT TELEMETRY
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Unified Playbook, Eterna Research Notes, ISWA Space Weather Telemetry & Node Handling Score Delegation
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
              onClick={() => setActiveTab('dossier')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'dossier'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Unified Dossier
            </button>

            <button
              onClick={() => setActiveTab('iswa_weather')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'iswa_weather'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              ISWA Weather Telemetry
            </button>

            <button
              onClick={() => setActiveTab('handling_scores')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'handling_scores'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Handling Scores & Penalties
            </button>

            <button
              onClick={() => setActiveTab('resources')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'resources'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Eterna & Shared Links
            </button>
          </div>

          <button
            onClick={refreshSpaceWeather}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync ISWA Telemetry
          </button>
        </div>

        {/* Tab 1: Master Unified Dossier */}
        {activeTab === 'dossier' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className={`p-5 rounded-xl border ${cardBg} space-y-4 text-xs leading-relaxed`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider">
                    COMPREHENSIVE UNIFIED DOSSIER & PLAYBOOK
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    Consolidated from Eterna RNA research, Quantum String Theory models, ISWA Space Weather, & Aegis Swarm Telemetry
                  </span>
                </div>
                <span className="text-[10px] px-2.5 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold">
                  CLASSIFIED // ISWA GOVERNED
                </span>
              </div>

              <div className="space-y-3 text-slate-300">
                <p>
                  <strong>1. Executive Summary & Governance:</strong> This document unifies all operational knowledge bases, molecular thermodynamic folding structures from the Eterna research vault, quantum string topological dualities, and real-time space weather telemetry governed by the Integrated Space Weather Analysis (ISWA) system.
                </p>

                <p>
                  <strong>2. Quantum String Theory & Swarm Signal Modulation:</strong> Swarm node carrier frequencies utilize topological M-theory Calabi-Yau manifold dualities to bypass conventional RF EMP Jamming. Signal phase angles are dynamically tuned against background ionospheric noise floors detected by ISWA solar flare sensors.
                </p>

                <p>
                  <strong>3. Eterna Molecular Thermodynamic Folding:</strong> P2P mesh packet routing algorithms adapt thermodynamic RNA base-pairing energy minimization models (G-C vs A-U pair bounds) to optimize packet hop efficiency across active swarm nodes.
                </p>

                <p>
                  <strong>4. Handling Score Delegation & Non-Functioning Penalties:</strong> Operational tasks are dynamically assigned based on continuous Handling Scores (0–100). Nodes dwelling in non-functioning states (jammed or disabled) accumulate demerits and are automatically isolated until electromagnetic shockwave pulses or OS flashing restores baseline resilience.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[10px] text-slate-500 font-mono">Document Version: 2026.8.5.ISWA-UNIFIED</span>
                <button
                  onClick={() => {
                    if (addLog) addLog('DOSSIER DOWNLOAD: Master ISWA Unified Playbook exported to encrypted storage.', 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-amber-400 transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> Export Consolidated Playbook
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: ISWA Space Weather Telemetry */}
        {activeTab === 'iswa_weather' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block mb-1">Solar Flare X-Ray Flux</span>
                <span className="text-xl font-bold text-amber-400">{solarFlareFlux}</span>
                <div className="text-[10px] text-slate-400 mt-2">GOES Solar X-Ray Sensor</div>
              </div>

              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block mb-1">Geomagnetic Kp Index</span>
                <span className={`text-xl font-bold ${kpIndex > 5 ? 'text-red-400' : 'text-emerald-400'}`}>
                  Kp {kpIndex} {kpIndex > 5 ? '(Geomagnetic Storm)' : '(Quiet Magnetosphere)'}
                </span>
                <div className="text-[10px] text-slate-400 mt-2">NOAA Space Weather Scale</div>
              </div>

              <div className={`p-4 rounded-xl border ${cardBg}`}>
                <span className="text-[10px] text-slate-500 uppercase block mb-1">Solar Wind Velocity</span>
                <span className="text-xl font-bold text-cyan-400">{solarWindKmSec} km/s</span>
                <div className="text-[10px] text-slate-400 mt-2">DSCOVR Satellite Telemetry</div>
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-amber-400 uppercase">ISWA Space Weather Impact on Swarm Mesh</span>
                <span className="text-xs text-slate-400">Ionospheric Absorption Index: <strong>14.2%</strong></span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Elevated solar flare activity induces D-region ionospheric radio blackouts, requiring the Aegis Swarm to switch from standard 2.4GHz RF channels to Frequency Hopping Spread Spectrum (FHSS) or Plasma Deflection Shields.
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: Handling Scores & Penalties */}
        {activeTab === 'handling_scores' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="flex items-center justify-between p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs">
              <span className="text-amber-300 font-bold">
                Nodes in non-functioning states incur automatic penalty deductions. Issues are delegated to top performers.
              </span>
              <button
                onClick={delegateIssues}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer transition-all shrink-0"
              >
                Delegate Issues To High-Score Nodes
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase">
                    <th className="p-2">Node ID</th>
                    <th className="p-2">Type</th>
                    <th className="p-2">Current State</th>
                    <th className="p-2">Battery / Shield</th>
                    <th className="p-2">Penalty Deductions</th>
                    <th className="p-2">Handling Score</th>
                    <th className="p-2">Delegation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {nodeHandlingMetrics.map(({ node, handlingScore, penalty, statusCategory }) => (
                    <tr key={node.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-2 font-bold text-slate-100">{node.id} ({node.name})</td>
                      <td className="p-2 text-slate-400 uppercase">{node.type}</td>
                      <td className="p-2 font-bold">
                        <span className={`text-[9px] px-2 py-0.5 rounded uppercase border ${
                          node.state === 'active' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                          node.state === 'jammed' ? 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse' :
                          'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          {node.state}
                        </span>
                      </td>
                      <td className="p-2 font-mono text-slate-300">
                        {node.battery}% / {node.shield} pts
                      </td>
                      <td className="p-2 font-mono">
                        {penalty > 0 ? (
                          <span className="text-red-400 font-bold">-{penalty} DEMERITS</span>
                        ) : (
                          <span className="text-slate-500">NO PENALTY</span>
                        )}
                      </td>
                      <td className="p-2 font-mono font-bold">
                        <span className={handlingScore > 70 ? 'text-emerald-400' : handlingScore > 40 ? 'text-amber-400' : 'text-red-400'}>
                          {handlingScore} / 100
                        </span>
                      </td>
                      <td className="p-2">
                        {statusCategory === 'HIGH_PERFORMER' ? (
                          <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold">
                            ASSIGNED DELEGATE
                          </span>
                        ) : (
                          <span className="text-[9px] px-2 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/30 font-bold">
                            PENALIZED / ISOLATED
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Eterna & Shared Links */}
        {activeTab === 'resources' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHARED_RESOURCES.map((res, i) => (
                <div key={i} className={`p-4 rounded-xl border ${cardBg} hover:border-amber-500/40 transition-all flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold">
                        {res.category}
                      </span>
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-amber-400 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                    <h4 className="text-xs font-bold text-slate-100 mb-1">{res.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed mb-3">{res.desc}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-500 font-mono">
                    URL: {res.url}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1">
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            ISWA Telemetry Hub & Eterna Research Integration Active
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Hub
          </button>
        </div>

      </div>
    </div>
  );
}
