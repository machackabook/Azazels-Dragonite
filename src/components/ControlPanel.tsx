import React, { useState } from 'react';
import { HardeningMode, ArmyNode, OSImage, SingularityState, DiagnosticProbe, JammingZone, SwarmGovernanceState } from '../types';
import { OS_METADATA, NODE_METADATA } from '../utils/simulation';
import { 
  Zap, Shield, Compass, Cpu, Radio, AlertOctagon, 
  RefreshCw, PlusCircle, Trash2, ShieldAlert, Terminal,
  Settings, Activity, CheckCircle, Smartphone, Cloud,
  RotateCcw, BookOpen, Lock
} from 'lucide-react';
import CloudSyncTerminal from './CloudSyncTerminal';

interface ControlPanelProps {
  hardening: HardeningMode;
  setHardening: (mode: HardeningMode) => void;
  formation: 'orbit' | 'shield_wall' | 'scatter' | 'arrowhead';
  setFormation: (form: 'orbit' | 'shield_wall' | 'scatter' | 'arrowhead') => void;
  singularityMass: number;
  setSingularityMass: (mass: number) => void;
  singularityResonance: number;
  setSingularityResonance: (res: number) => void;
  onTriggerPulse: () => void;
  onDeployNode: (type: 'sentinel' | 'relay' | 'scout' | 'heavy') => void;
  onClearJamming: () => void;
  onResetSimulation: () => void;
  onInjectJamming: () => void;
  onRecallAll?: () => void;
  onOpenLedgerModal?: () => void;
  isPulseDisabled: boolean;
  nodesCount: number;
  jammingCount: number;
  selectedNodeId: string | null;
  nodes: ArmyNode[];
  onFlashOS: (nodeId: string, osId: OSImage) => void;
  singularity: SingularityState;
  setSingularity: React.Dispatch<React.SetStateAction<SingularityState>>;
  autoRebalanceEnabled: boolean;
  onToggleAutoRebalance: () => void;
  probes?: DiagnosticProbe[];
  probeDeploymentMode?: boolean;
  setProbeDeploymentMode?: (mode: boolean) => void;
  onRemoveProbe?: (id: string) => void;
  jammingZones: JammingZone[];
  onLoadSimulationState: (state: {
    nodes: ArmyNode[];
    jammingZones: JammingZone[];
    probes: DiagnosticProbe[];
  }) => void;
  addLog: (msg: string, type?: 'info' | 'alert' | 'success' | 'warning') => void;
  onOpenSlidesModal?: () => void;
  swarmGovernance?: SwarmGovernanceState;
  onOpenTakeoverModal?: () => void;
  isDarkMode?: boolean;
}

const PRESETS = [
  { name: 'Singularity Orbit', form: 'orbit', hard: 'standard', desc: 'Nodes orbit the event horizon to monitor gravitational fluctuations.' },
  { name: 'Perimeter Shield', form: 'shield_wall', hard: 'plasma_shield', desc: 'Secure protective circle with active plasma shielding against outer jamming.' },
  { name: 'Vanguard Spear', form: 'arrowhead', hard: 'cryptographic_healing', desc: 'Arrowhead breakthrough formation with high-frequency healing links.' },
  { name: 'Scattered Patrol', form: 'scatter', hard: 'frequency_hopping', desc: 'Random search-and-recon patrols with robust frequency hopping.' },
] as const;

export default function ControlPanel({
  hardening,
  setHardening,
  formation,
  setFormation,
  singularityMass,
  setSingularityMass,
  singularityResonance,
  setSingularityResonance,
  onTriggerPulse,
  onDeployNode,
  onClearJamming,
  onResetSimulation,
  onInjectJamming,
  isPulseDisabled,
  nodesCount,
  jammingCount,
  selectedNodeId,
  nodes,
  onFlashOS,
  singularity,
  setSingularity,
  autoRebalanceEnabled,
  onToggleAutoRebalance,
  probes = [],
  probeDeploymentMode = false,
  setProbeDeploymentMode,
  onRemoveProbe,
  jammingZones,
  onLoadSimulationState,
  addLog,
  onOpenSlidesModal,
  onRecallAll,
  onOpenLedgerModal,
  swarmGovernance = 'MANUAL_COMMAND',
  onOpenTakeoverModal,
  isDarkMode = true,
}: ControlPanelProps) {
  const isAutonomousGovernance = swarmGovernance === 'AUTONOMOUS_GOVERNANCE';
  // OS Imaging Selection state
  const [selectedOS, setSelectedOS] = useState<OSImage>('aegis');
  const [activeTab, setActiveTab] = useState<'controls' | 'cloud'>('controls');

  // Find selected node details
  const selectedNode = selectedNodeId ? nodes.find(n => n.id === selectedNodeId) : null;

  // Toggle Auto Hook Mode
  const handleToggleAutoHook = () => {
    setSingularity(prev => ({
      ...prev,
      autoHookEnabled: !prev.autoHookEnabled
    }));
  };

  // Modify Auto Hook Parameters
  const handleSetAutoPulseThreshold = (val: number) => {
    setSingularity(prev => ({
      ...prev,
      autoHookParameters: {
        ...prev.autoHookParameters,
        autoPulseThreshold: val
      }
    }));
  };

  return (
    <div id="control-panel-root" className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5 h-full text-slate-100 shadow-xl overflow-y-auto">
      
      {/* Console Header */}
      <div id="console-header" className="flex justify-between items-center border-b border-slate-800 pb-3 shrink-0">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-gold-400 animate-pulse" />
          <h2 className="font-sans font-bold text-sm uppercase tracking-wider text-slate-200">
            Tactical Core Controller
          </h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {onOpenLedgerModal && (
            <button
              id="btn-open-ledger-header"
              onClick={onOpenLedgerModal}
              className="p-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded text-cyan-400 transition-all text-xs flex items-center gap-1 cursor-pointer font-mono font-bold"
              title="Open The Ledger (Scope of Work & Extracted AI Data)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Ledger
            </button>
          )}
          {onRecallAll && (
            <button
              id="btn-recall-all-header"
              onClick={onRecallAll}
              className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded text-amber-400 transition-all text-xs flex items-center gap-1 cursor-pointer font-mono font-bold"
              title="Recall All Nodes to Singularity Perimeter (Clear Cluttered Grid)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Recall All
            </button>
          )}
          {onOpenSlidesModal && (
            <button
              id="btn-slides-briefing"
              onClick={onOpenSlidesModal}
              className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded text-amber-400 transition-all text-xs flex items-center gap-1 cursor-pointer font-mono font-bold"
              title="Generate Google Slides Briefing"
            >
              <Cloud className="w-3.5 h-3.5" />
              Slides
            </button>
          )}
          <button
            id="btn-inject-jamming"
            onClick={onInjectJamming}
            className="p-1.5 bg-red-950/40 hover:bg-red-900/40 border border-red-800/40 hover:border-red-600/60 rounded text-red-400 transition-all text-xs flex items-center gap-1 cursor-pointer font-mono"
            title="Inject EMP Interference Zone"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            +EMP
          </button>
          <button
            id="btn-reset-simulation"
            onClick={onResetSimulation}
            className="p-1.5 bg-slate-800/50 hover:bg-slate-700/60 border border-slate-700 rounded text-slate-300 hover:text-slate-100 transition-all cursor-pointer"
            title="Reset Simulation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Autonomous Governance Override Banner */}
      {isAutonomousGovernance && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-red-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              AUTONOMOUS_GOVERNANCE
            </div>
            <p className="text-[10px] font-mono text-red-200/80 leading-snug mt-0.5">
              System holds full authority over trajectories, hardening &amp; active defense.
            </p>
          </div>
          {onOpenTakeoverModal && (
            <button
              onClick={onOpenTakeoverModal}
              className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-mono font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage
            </button>
          )}
        </div>
      )}

      {/* Tab Switcher */}
      <div className="grid grid-cols-2 gap-1 bg-slate-950/60 p-1 border border-slate-850 rounded-lg shrink-0">
        <button
          onClick={() => setActiveTab('controls')}
          className={`py-1.5 rounded font-mono text-[10px] uppercase font-bold transition-all cursor-pointer text-center ${
            activeTab === 'controls'
              ? 'bg-slate-800 text-gold-400 border border-slate-700/55'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Tactical Controls
        </button>
        <button
          onClick={() => setActiveTab('cloud')}
          className={`py-1.5 rounded font-mono text-[10px] uppercase font-bold transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 ${
            activeTab === 'cloud'
              ? 'bg-slate-800 text-cyan-400 border border-slate-700/55'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cloud className="w-3 h-3" />
          Quantum Cloud Sync
        </button>
      </div>

      {activeTab === 'cloud' ? (
        <CloudSyncTerminal
          nodes={nodes}
          jammingZones={jammingZones}
          probes={probes}
          onLoadSimulationState={onLoadSimulationState}
          addLog={addLog}
        />
      ) : (
        <>
          {/* 1. Tactical OS Imaging Deck */}
      <div id="os-imaging-deck-container" className="space-y-2.5">
        <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
          <Smartphone className="w-3.5 h-3.5 text-gold-400" />
          Tactical OS Imaging Deck
        </label>

        {selectedNode ? (
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 space-y-3 relative">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gold-400 font-mono">{selectedNode.name}</span>
                <span className="text-[9px] text-slate-500 font-mono uppercase">{NODE_METADATA[selectedNode.type].label}</span>
              </div>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                selectedNode.osFlashing ? 'bg-cyan-500/10 text-cyan-400 animate-pulse border border-cyan-500/20' :
                selectedNode.osImage ? 'bg-gold-500/10 text-gold-400 border border-gold-500/20' : 'bg-slate-800 text-slate-400'
              }`}>
                {selectedNode.osFlashing ? 'FLASHING' : selectedNode.osImage ? OS_METADATA[selectedNode.osImage].name : 'BASE FW v1.0'}
              </span>
            </div>

            {selectedNode.osFlashing ? (
              <div className="space-y-2 py-1">
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-cyan-400 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    IMAGING SYSTEM Image...
                  </span>
                  <span className="font-bold text-cyan-400">{Math.round(selectedNode.osFlashProgress || 0)}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div 
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-100"
                    style={{ width: `${selectedNode.osFlashProgress}%` }}
                  ></div>
                </div>
                <p className="text-[9px] text-slate-500 font-mono leading-tight">
                  Deploying RTOS secure microkernel. Calibrating system parameters...
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Image List */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(OS_METADATA) as OSImage[]).map(osId => {
                    const os = OS_METADATA[osId];
                    const isCurrent = selectedNode.osImage === osId;
                    const isChosen = selectedOS === osId;
                    return (
                      <button
                        key={osId}
                        onClick={() => setSelectedOS(osId)}
                        className={`p-2 rounded text-left border transition-all flex flex-col justify-between h-[68px] cursor-pointer ${
                          isChosen
                            ? 'border-gold-500 bg-gold-500/5 text-gold-400'
                            : isCurrent
                              ? 'border-slate-800 bg-slate-950 text-slate-300'
                              : 'border-slate-800/40 bg-slate-900/20 text-slate-400 hover:border-slate-800'
                        }`}
                      >
                        <div className="flex justify-between items-center w-full">
                          <span className="font-bold text-[10px] font-mono truncate">{os.name}</span>
                          {isCurrent && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Active on device"></span>
                          )}
                        </div>
                        <span className="text-[8px] text-slate-500 font-mono leading-tight line-clamp-2 mt-0.5">
                          {os.desc.split('.')[1] || os.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => onFlashOS(selectedNode.id, selectedOS)}
                  className="w-full py-2 bg-gradient-to-r from-gold-500 to-amber-600 hover:from-gold-400 hover:to-amber-500 text-gold-950 font-bold text-[10px] font-mono tracking-wider uppercase rounded transition-all flex items-center justify-center gap-1.5 border border-gold-600 shadow-[0_0_12px_rgba(229,164,53,0.15)] cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  FLASH KERNEL IMAGE
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="border border-dashed border-slate-800 rounded-lg p-4 text-center bg-slate-950/20">
            <span className="text-[10px] font-mono text-slate-500 block uppercase tracking-widest mb-1">
              No Drone Selected
            </span>
            <p className="text-[10px] text-slate-600 font-mono leading-normal max-w-xs mx-auto">
              Select any active Sentry/Relay drone on the grid canvas map to flash customized operating system kernels.
            </p>
          </div>
        )}
      </div>

      {/* 2. Network Hardening Mode Selectors */}
      <div id="hardening-selector-container" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-gold-400" />
            Mesh Hardening Safeguard
          </label>
          {isAutonomousGovernance && (
            <span className="text-[10px] font-mono text-red-400 font-bold">Auto-Governed</span>
          )}
        </div>
        
        <div className={`grid grid-cols-2 gap-2 ${isAutonomousGovernance ? 'opacity-70' : ''}`}>
          {/* Standard */}
          <button
            id="btn-hardening-standard"
            disabled={isAutonomousGovernance}
            onClick={() => setHardening('standard')}
            className={`p-2 rounded-lg border text-left transition-all ${isAutonomousGovernance ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              hardening === 'standard'
                ? 'bg-gold-500/10 border-gold-400 text-gold-400 shadow-[0_0_12px_rgba(229,164,53,0.15)]'
                : 'bg-slate-950/40 border-slate-800/60 text-slate-400 hover:border-slate-700 hover:text-slate-300'
            }`}
          >
            <div className="font-bold text-[10px] flex items-center gap-1">
              <Compass className="w-3 h-3" />
              Standard Link
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5 leading-tight font-mono">Unfiltered standard direct communication protocols.</p>
          </button>

          {/* Frequency Hopping */}
          <button
            id="btn-hardening-frequency"
            disabled={isAutonomousGovernance}
            onClick={() => setHardening('frequency_hopping')}
            className={`p-2 rounded-lg border text-left transition-all ${isAutonomousGovernance ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              hardening === 'frequency_hopping'
                ? 'bg-amber-500/10 border-amber-400 text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.15)]'
                : 'bg-slate-950/40 border-slate-800/60 text-slate-400 hover:border-slate-700 hover:text-slate-300'
            }`}
          >
            <div className="font-bold text-[10px] flex items-center gap-1">
              <Radio className="w-3 h-3 animate-pulse" />
              RF Hop Guard
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5 leading-tight font-mono">Increases mesh links range & bypasses basic blockades.</p>
          </button>

          {/* Cryptographic Healing */}
          <button
            id="btn-hardening-crypto"
            disabled={isAutonomousGovernance}
            onClick={() => setHardening('cryptographic_healing')}
            className={`p-2 rounded-lg border text-left transition-all ${isAutonomousGovernance ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              hardening === 'cryptographic_healing'
                ? 'bg-emerald-500/10 border-emerald-400 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.15)]'
                : 'bg-slate-950/40 border-slate-800/60 text-slate-400 hover:border-slate-700 hover:text-slate-300'
            }`}
          >
            <div className="font-bold text-[10px] flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" style={{ animationDuration: '6s' }} />
              Crypto Healing
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5 leading-tight font-mono">Self-healing reroutes and boosts shield recovery (+60%).</p>
          </button>

          {/* Plasma Shield */}
          <button
            id="btn-hardening-plasma"
            disabled={isAutonomousGovernance}
            onClick={() => setHardening('plasma_shield')}
            className={`p-2 rounded-lg border text-left transition-all ${isAutonomousGovernance ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              hardening === 'plasma_shield'
                ? 'bg-blue-500/10 border-blue-400 text-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.15)]'
                : 'bg-slate-950/40 border-slate-800/60 text-slate-400 hover:border-slate-700 hover:text-slate-300'
            }`}
          >
            <div className="font-bold text-[10px] flex items-center gap-1">
              <Shield className="w-3 h-3" />
              Plasma Shield
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5 leading-tight font-mono">Enables heavy nodes to neutralize jamming blocks entirely.</p>
          </button>
        </div>
      </div>

      {/* 3. Formations & Tactical Presets */}
      <div id="formation-presets-container" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
            <Compass className="w-3.5 h-3.5 text-gold-400" />
            Army Swarm Formations
          </label>
          {isAutonomousGovernance && (
            <span className="text-[10px] font-mono text-red-400 font-bold">Auto-Steered</span>
          )}
        </div>
        
        <div className={`grid grid-cols-2 gap-1.5 ${isAutonomousGovernance ? 'opacity-70' : ''}`}>
          {(['orbit', 'shield_wall', 'arrowhead', 'scatter'] as const).map(form => (
            <button
              key={form}
              id={`btn-formation-${form}`}
              disabled={isAutonomousGovernance}
              onClick={() => setFormation(form)}
              className={`py-1.5 px-3 text-[11px] font-bold rounded border transition-all text-center capitalize ${isAutonomousGovernance ? 'cursor-not-allowed' : 'cursor-pointer'} ${
                formation === form
                  ? 'bg-slate-800 border-gold-500 text-gold-400'
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
              }`}
            >
              {form.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Recall All Button */}
        {onRecallAll && (
          <button
            id="btn-recall-all-formations"
            onClick={onRecallAll}
            className="w-full py-2 px-3 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-500/50 rounded-lg text-amber-400 transition-all text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm mt-1"
            title="Resets positions of all nodes to perimeter of singularity to clear cluttered grid"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            RECALL ALL NODES TO PERIMETER
          </button>
        )}

        {/* Auto-Rebalance Toggle */}
        <div className="flex justify-between items-center bg-slate-950/40 border border-slate-800/80 rounded-lg p-2.5 mt-2">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
              <Activity className={`w-3.5 h-3.5 ${autoRebalanceEnabled ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
              Auto-Rebalance
            </span>
            <span className="text-[8px] text-slate-500 font-mono leading-tight mt-0.5">
              Autonomously bridges under-connected clusters
            </span>
          </div>
          <button
            id="toggle-auto-rebalance"
            onClick={onToggleAutoRebalance}
            className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold border transition-all cursor-pointer ${
              autoRebalanceEnabled
                ? 'bg-emerald-500/10 border-emerald-400 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            {autoRebalanceEnabled ? 'ACTIVE' : 'OFFLINE'}
          </button>
        </div>

        {/* Tactical Preset Loaders */}
        <div id="tactical-presets" className="bg-slate-950/40 border border-slate-800/80 rounded-lg p-2 space-y-1.5">
          <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest block">
            Load Preset Operations
          </span>
          <div className="space-y-1">
            {PRESETS.map((p, idx) => (
              <button
                key={idx}
                id={`btn-preset-${idx}`}
                onClick={() => {
                  setFormation(p.form);
                  setHardening(p.hard);
                }}
                className="w-full text-left p-1 hover:bg-slate-800/40 rounded border border-transparent hover:border-slate-800 flex flex-col justify-center transition-all cursor-pointer group"
              >
                <span className="text-[11px] font-bold text-slate-300 group-hover:text-gold-400 transition-colors">
                  {p.name}
                </span>
                <span className="text-[8px] text-slate-500 font-mono leading-tight mt-0.5">
                  {p.desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Central Singularity Manipulator with Auto-Hook */}
      <div id="singularity-manipulator" className="space-y-3">
        <div className="flex justify-between items-center">
          <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-gold-400" />
            Singularity Energy Core
          </label>
          <button 
            onClick={handleToggleAutoHook}
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border transition-all cursor-pointer ${
              singularity.autoHookEnabled 
                ? 'bg-amber-500/10 border-amber-400 text-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.2)]'
                : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            {singularity.autoHookEnabled ? 'AUTO-HOOK ON' : 'AUTO-HOOK OFF'}
          </button>
        </div>

        <div className="space-y-3 bg-slate-950/40 border border-slate-800/60 rounded-lg p-3">
          
          {/* Gravitational pull / mass */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-500">GRAVITY FORCE:</span>
              <span className={`font-bold ${singularity.autoHookEnabled ? 'text-amber-400 animate-pulse' : 'text-gold-400'}`}>
                {singularityMass.toFixed(1)} G {singularity.autoHookEnabled && '(Auto)'}
              </span>
            </div>
            <input
              id="slider-singularity-mass"
              type="range"
              min="1"
              max="10"
              step="0.5"
              disabled={singularity.autoHookEnabled}
              value={singularityMass}
              onChange={(e) => setSingularityMass(parseFloat(e.target.value))}
              className={`w-full h-1 rounded-lg cursor-pointer accent-gold-500 ${
                singularity.autoHookEnabled ? 'opacity-30 cursor-not-allowed bg-slate-800' : 'bg-slate-800'
              }`}
            />
            {singularity.autoHookEnabled && (
              <span className="text-[8px] text-slate-500 font-mono block">
                → Gravity hooked dynamically to Swarm Dispersion.
              </span>
            )}
          </div>

          {/* Resonance frequency */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-500">RESONANCE FREQ:</span>
              <span className={`font-bold ${singularity.autoHookEnabled ? 'text-amber-400 animate-pulse' : 'text-gold-400'}`}>
                {singularityResonance.toFixed(1)} GHz {singularity.autoHookEnabled && '(Auto)'}
              </span>
            </div>
            <input
              id="slider-singularity-resonance"
              type="range"
              min="1"
              max="10"
              step="0.5"
              disabled={singularity.autoHookEnabled}
              value={singularityResonance}
              onChange={(e) => setSingularityResonance(parseFloat(e.target.value))}
              className={`w-full h-1 rounded-lg cursor-pointer accent-gold-500 ${
                singularity.autoHookEnabled ? 'opacity-30 cursor-not-allowed bg-slate-800' : 'bg-slate-800'
              }`}
            />
            {singularity.autoHookEnabled && (
              <span className="text-[8px] text-slate-500 font-mono block">
                → Resonance hooked dynamically to Jamming Threat.
              </span>
            )}
          </div>

          {/* Singularity Auto-Pulse Parameters */}
          {singularity.autoHookEnabled && (
            <div className="border-t border-slate-900 pt-2.5 space-y-1.5">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-slate-500 uppercase">AUTO-PULSE TRIGGER:</span>
                <span className="text-amber-400 font-bold">
                  {singularity.autoHookParameters.autoPulseThreshold > 0 
                    ? `< ${singularity.autoHookParameters.autoPulseThreshold}% Integrity` 
                    : 'OFF'}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="80"
                step="5"
                value={singularity.autoHookParameters.autoPulseThreshold}
                onChange={(e) => handleSetAutoPulseThreshold(parseInt(e.target.value))}
                className="w-full h-1 bg-slate-800 accent-amber-400 rounded-lg cursor-pointer"
              />
              <p className="text-[8px] text-slate-500 font-mono leading-tight">
                Automatically fire Shockwave EMP when Mesh Resilience integrity falls below selected threshold.
              </p>
            </div>
          )}

          {/* Singular Burst EMP Trigger */}
          <button
            id="btn-trigger-pulse"
            onClick={onTriggerPulse}
            disabled={isPulseDisabled}
            className={`w-full py-1.5 px-3 rounded text-[10px] font-bold font-mono transition-all uppercase flex justify-center items-center gap-1.5 cursor-pointer ${
              isPulseDisabled
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/40'
                : 'bg-gold-500 hover:bg-gold-400 text-gold-950 hover:shadow-[0_0_15px_rgba(229,164,53,0.3)] font-bold border border-gold-600'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isPulseDisabled ? '' : 'animate-bounce'}`} />
            TRIGGER SINGULAR PULSE
          </button>
        </div>
      </div>

      {/* 4.5. Diagnostic Probes Station */}
      <div id="diagnostic-probes-station" className="space-y-3">
        <div className="flex justify-between items-center">
          <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
            <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            Diagnostic Probes Station
          </label>
          {probes.length > 0 && (
            <span className="text-[9px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">
              {probes.length} ACTIVE
            </span>
          )}
        </div>

        <div className="space-y-3 bg-slate-950/40 border border-slate-800/60 rounded-lg p-3">
          {/* Toggle Probe deployment button */}
          <button
            id="btn-toggle-probe-mode"
            onClick={() => setProbeDeploymentMode && setProbeDeploymentMode(!probeDeploymentMode)}
            className={`w-full py-2 px-3 rounded text-[10px] font-bold font-mono transition-all uppercase flex justify-center items-center gap-1.5 cursor-pointer border ${
              probeDeploymentMode
                ? 'bg-cyan-500/15 border-cyan-400 text-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.25)]'
                : 'bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-slate-100 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${probeDeploymentMode ? 'animate-ping' : ''}`} />
            {probeDeploymentMode ? 'DEPLOY MODE: CLICK GRID CANVAS' : 'DEPLOY DIAGNOSTIC PROBE'}
          </button>

          {probeDeploymentMode && (
            <p className="text-[8px] text-cyan-400 font-mono leading-tight bg-cyan-950/20 p-2 rounded border border-cyan-800/20">
              * TACTICAL INTERFACE: Hover and click anywhere on the tactical grid canvas to anchor a Diagnostic Probe.
            </p>
          )}

          {/* List of active probes */}
          {probes.length > 0 ? (
            <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
              {probes.map(probe => (
                <div key={probe.id} className="bg-slate-950/80 border border-slate-900 rounded p-2.5 relative group hover:border-cyan-800/40 transition-all">
                  
                  {/* Remove button */}
                  <button
                    onClick={() => onRemoveProbe && onRemoveProbe(probe.id)}
                    className="absolute top-2 right-2 text-slate-500 hover:text-red-400 transition-colors p-0.5 cursor-pointer"
                    title="Remove Probe"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>

                  <div className="flex flex-col">
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-cyan-400"></div>
                      <span className="text-[10px] font-bold font-mono text-cyan-400">{probe.name}</span>
                      <span className="text-[8px] font-mono text-slate-500"> [X:{Math.round(probe.x)}, Y:{Math.round(probe.y)}]</span>
                    </div>

                    {/* Surrounding Node speeds */}
                    {probe.pings.length > 0 ? (
                      <div className="mt-1.5 border-t border-slate-900 pt-1.5 space-y-1">
                        <span className="text-[8px] font-mono text-slate-500 uppercase tracking-wider block">Latent Node Connection Speeds:</span>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 max-h-[60px] overflow-y-auto">
                          {probe.pings.map(ping => {
                            const node = nodes.find(n => n.id === ping.nodeId);
                            if (!node) return null;

                            const speedColorClass = 
                              ping.quality === 'fast' ? 'text-emerald-400' :
                              ping.quality === 'medium' ? 'text-amber-400' : 'text-red-400';

                            const speedLabel = 
                              ping.quality === 'fast' ? 'FAST' :
                              ping.quality === 'medium' ? 'MEDIUM' : 'JAMMED';

                            return (
                              <div key={ping.nodeId} className="flex justify-between items-center text-[9px] font-mono border-b border-slate-900/30 pb-0.5">
                                <span className="text-slate-400 truncate max-w-[55px]" title={node.name}>{node.name}</span>
                                <span className={`font-bold ${speedColorClass}`}>
                                  {ping.latency}ms <span className="text-[7px] opacity-75">({speedLabel})</span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[8.5px] text-slate-500 font-mono mt-1 leading-tight">
                        No active drones detected in range ({probe.range}%).
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-slate-800/80 rounded-lg p-3 text-center bg-slate-950/10">
              <span className="text-[9px] font-mono text-slate-500 block uppercase tracking-wide">
                No Probes Deployed
              </span>
              <p className="text-[8.5px] text-slate-600 font-mono leading-tight mt-1">
                De-authorize passive relays to save bandwidth, or drop diagnostic probes above to measure communication latencies.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 5. Swarm Node Deployment Station */}
      <div id="deployment-station" className="space-y-2.5 mt-auto shrink-0">
        <label className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
          <PlusCircle className="w-3.5 h-3.5 text-gold-400" />
          Tactical Swarm Deployment
        </label>
        
        <div className="grid grid-cols-2 gap-1.5">
          <button
            id="btn-deploy-sentinel"
            onClick={() => onDeployNode('sentinel')}
            className="py-1.5 px-2 bg-slate-950/40 hover:bg-slate-800/60 border border-slate-800 hover:border-slate-700 rounded text-[10px] font-bold text-slate-300 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Deploy Sentinel
          </button>
          <button
            id="btn-deploy-relay"
            onClick={() => onDeployNode('relay')}
            className="py-1.5 px-2 bg-slate-950/40 hover:bg-slate-800/60 border border-slate-800 hover:border-slate-700 rounded text-[10px] font-bold text-slate-300 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Deploy Relay
          </button>
          <button
            id="btn-deploy-scout"
            onClick={() => onDeployNode('scout')}
            className="py-1.5 px-2 bg-slate-950/40 hover:bg-slate-800/60 border border-slate-800 hover:border-slate-700 rounded text-[10px] font-bold text-slate-300 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Deploy Scout
          </button>
          <button
            id="btn-deploy-heavy"
            onClick={() => onDeployNode('heavy')}
            className="py-1.5 px-2 bg-slate-950/40 hover:bg-slate-800/60 border border-slate-800 hover:border-slate-700 rounded text-[10px] font-bold text-slate-300 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Deploy Heavy
          </button>
        </div>

        {/* Clear Jamming Button */}
        {jammingCount > 0 && (
          <button
            id="btn-clear-jamming"
            onClick={onClearJamming}
            className="w-full mt-1.5 py-1.5 bg-red-950/50 hover:bg-red-900/60 border border-red-900 text-red-400 text-xs rounded transition-all cursor-pointer flex justify-center items-center gap-1 font-mono uppercase font-bold text-[10px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Jamming Zones ({jammingCount})
          </button>
        )}
      </div>

        </>
      )}

    </div>
  );
}
