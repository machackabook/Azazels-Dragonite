import React from 'react';
import { 
  ShieldAlert, 
  ShieldCheck, 
  HardDrive, 
  Radio, 
  Terminal, 
  FileCode, 
  Zap, 
  Lock, 
  Unlock, 
  Cpu, 
  Server,
  Orbit,
  GitBranch,
  Hash,
  Shield,
  Layers,
  Bluetooth,
  Fingerprint
} from 'lucide-react';
import { HostTelemetry } from '../types/protocol';

export type ActiveTab =
  | 'diid'
  | 'runner'
  | 'crypt'
  | 'firewall'
  | 'mitre'
  | 'gaia'
  | 'tasks'
  | 'coaxial'
  | 'merkle'
  | 'stratum'
  | 'terminal'
  | 'recreator';

interface HeaderProps {
  telemetry: HostTelemetry;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onTurboExecute: () => void;
  onEmergencyReset: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  telemetry,
  activeTab,
  setActiveTab,
  onTurboExecute,
  onEmergencyReset,
}) => {
  const isIsolated = telemetry.isolationStatus === 'SOVEREIGN_ISOLATED';
  const isCryptMounted = telemetry.cryptStatus === 'MOUNTED_SECURE';

  return (
    <header className="border-b border-cyan-950/60 bg-slate-950/90 backdrop-blur sticky top-0 z-50">
      {/* Top Bar: System ID & Critical Telemetry */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-lg bg-cyan-950/80 border border-cyan-500/40 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.25)]">
            <Fingerprint className={`w-5 h-5 ${isIsolated ? 'text-emerald-400 animate-pulse' : 'text-cyan-400'}`} />
            <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ${isIsolated ? 'bg-emerald-400 ring-2 ring-emerald-950' : 'bg-amber-400 ring-2 ring-amber-950'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-500">
                Nexus 1:1 DIID HiiS Sentinel
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-cyan-800 bg-cyan-950/50 text-cyan-300">
                R(θ)² = exp(2θJ)
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
              DIID INTEGRITY & VAULT DECK
              <span className="text-xs font-normal text-slate-400 hidden sm:inline">
                [{telemetry.osName}]
              </span>
            </h1>
          </div>
        </div>

        {/* Telemetry Status Gauges */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          {/* Autonomy Meter */}
          <div className="px-3 py-1.5 rounded bg-slate-900 border border-slate-800 flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Coherence</div>
              <div className="flex items-center gap-2">
                <div className="w-16 sm:w-20 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-500"
                    style={{ width: `${telemetry.autonomyIndex}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-bold text-cyan-300">
                  {telemetry.autonomyIndex}%
                </span>
              </div>
            </div>
          </div>

          {/* Air Gap Isolation Badge */}
          <div className={`px-3 py-1.5 rounded border flex items-center gap-2 ${
            isIsolated 
              ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
              : 'bg-amber-950/30 border-amber-500/40 text-amber-300'
          }`}>
            {isIsolated ? <ShieldCheck className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4 text-amber-400" />}
            <div>
              <div className="text-[10px] uppercase font-mono tracking-wider opacity-75">Air Gap Status</div>
              <div className="font-mono text-xs font-bold">
                {isIsolated ? 'ENFORCED (PF ACTIVE)' : 'VULNERABLE (PASS ALL)'}
              </div>
            </div>
          </div>

          {/* Crypt Status Badge */}
          <div className={`px-3 py-1.5 rounded border flex items-center gap-2 ${
            isCryptMounted
              ? 'bg-cyan-950/40 border-cyan-500/50 text-cyan-300'
              : telemetry.cryptStatus === 'LOCKED'
              ? 'bg-amber-950/30 border-amber-500/40 text-amber-300'
              : 'bg-slate-900 border-slate-800 text-slate-400'
          }`}>
            {isCryptMounted ? <Unlock className="w-4 h-4 text-cyan-400" /> : <Lock className="w-4 h-4 text-slate-400" />}
            <div>
              <div className="text-[10px] uppercase font-mono tracking-wider opacity-75">The Crypt</div>
              <div className="font-mono text-xs font-bold">
                {isCryptMounted ? 'MOUNTED (/Volumes/Pandora)' : telemetry.cryptStatus === 'LOCKED' ? 'ENCRYPTED (LOCKED)' : 'UNINITIALIZED'}
              </div>
            </div>
          </div>

          {/* Quick Action Button */}
          {!isIsolated || !isCryptMounted ? (
            <button
              onClick={onTurboExecute}
              className="px-3 py-1.5 text-xs font-mono font-bold rounded bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center gap-1.5 transition-all cursor-pointer"
              title="Fast Execute: Build Crypt & Engage Air Gap"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>TURBO ENGAGE</span>
            </button>
          ) : (
            <button
              onClick={onEmergencyReset}
              className="px-2.5 py-1.5 text-xs font-mono rounded bg-red-950/50 border border-red-800/60 hover:bg-red-900/50 text-red-300 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Emergency Failsafe: Reset firewall and dismount volume"
            >
              <Server className="w-3.5 h-3.5" />
              <span>FAILSAFE RESET</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-slate-900 scrollbar-none py-1">
        <button
          onClick={() => setActiveTab('diid')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'diid'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Fingerprint className="w-3.5 h-3.5 text-cyan-400" />
          <span>1:1 DIID HiiS Workspace</span>
        </button>

        <button
          onClick={() => setActiveTab('runner')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'runner'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-cyan-400" />
          <span>Protocol Orchestrator</span>
        </button>

        <button
          onClick={() => setActiveTab('crypt')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'crypt'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
          <span>The Crypt (Pandora)</span>
        </button>

        <button
          onClick={() => setActiveTab('firewall')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'firewall'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>Air Gap & Zero-Trust</span>
        </button>

        <button
          onClick={() => setActiveTab('mitre')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'mitre'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-cyan-400" />
          <span>MITRE & Kali Polyglot</span>
        </button>

        <button
          onClick={() => setActiveTab('gaia')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'gaia'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <span>Azazel & Gaia Tripane</span>
        </button>

        <button
          onClick={() => setActiveTab('tasks')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'tasks'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Bluetooth className="w-3.5 h-3.5 text-cyan-400" />
          <span>Device & BLE GATT Tasks</span>
        </button>

        <button
          onClick={() => setActiveTab('coaxial')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'coaxial'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Orbit className="w-3.5 h-3.5 text-cyan-400" />
          <span>Coaxial S¹ Holonomy</span>
        </button>

        <button
          onClick={() => setActiveTab('merkle')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'merkle'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
          <span>Merkle / BLAKE2b Engine</span>
        </button>

        <button
          onClick={() => setActiveTab('stratum')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'stratum'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Hash className="w-3.5 h-3.5 text-cyan-400" />
          <span>Stratum V1 Verifier</span>
        </button>

        <button
          onClick={() => setActiveTab('terminal')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'terminal'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Terminal className="w-3.5 h-3.5 text-cyan-400" />
          <span>DragoniOS Terminal</span>
        </button>

        <button
          onClick={() => setActiveTab('recreator')}
          className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'recreator'
              ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <FileCode className="w-3.5 h-3.5 text-cyan-400" />
          <span>Document Recreator & Archive</span>
        </button>
      </div>
    </header>
  );
};
