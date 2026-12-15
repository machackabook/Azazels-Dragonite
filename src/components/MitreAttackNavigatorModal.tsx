import React, { useState } from 'react';
import { 
  ShieldAlert, ShieldCheck, Bug, Crosshair, Lock, AlertTriangle, 
  Search, X, CheckCircle2, RefreshCw, Cpu, Activity, Eye, Terminal, FileCode, Sliders, Zap
} from 'lucide-react';
import { HardeningMode } from '../types';

interface MitreAttackNavigatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  hardening: HardeningMode;
  onSetHardening?: (mode: HardeningMode) => void;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

interface AttackTechnique {
  id: string;
  name: string;
  tactic: string;
  cveRef?: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  description: string;
  mitigation: string;
  recommendedHardening: HardeningMode;
  status: 'MITIGATED' | 'VULNERABLE' | 'MONITORED';
}

const MITRE_TACTICS = [
  'Initial Access',
  'Execution',
  'Persistence',
  'Defense Evasion',
  'Credential Access',
  'Command & Control',
  'Impact'
];

const INITIAL_TECHNIQUES: AttackTechnique[] = [
  {
    id: 'T1190',
    name: 'Exploit Public-Facing Application',
    tactic: 'Initial Access',
    cveRef: 'CVE-2024-21626 (runc Container Breakout)',
    severity: 'CRITICAL',
    description: 'Adversaries manipulate container file descriptors to escape isolate runtime sandbox and gain host node access.',
    mitigation: 'Deploy isolated memory enclaves and restrict file system mount capabilities via seccomp profiles.',
    recommendedHardening: 'cryptographic_healing',
    status: 'MITIGATED'
  },
  {
    id: 'T1059.004',
    name: 'Command & Scripting Interpreter: Unix Shell',
    tactic: 'Execution',
    cveRef: 'CVE-2024-3094 (xz Utils Backdoor)',
    severity: 'CRITICAL',
    description: 'Malicious payload injection inside build system toolchains executing unauthorized shell commands during compilation.',
    mitigation: 'Implement cryptographic binary signature attestation and strict SBOM dependency auditing.',
    recommendedHardening: 'cryptographic_healing',
    status: 'MITIGATED'
  },
  {
    id: 'T1053.003',
    name: 'Scheduled Task/Job: Cron',
    tactic: 'Persistence',
    cveRef: 'CVE-2023-4863 (Heap Buffer Overflow)',
    severity: 'HIGH',
    description: 'Persistence established via persistent background system processes executing unauthorized maintenance tasks.',
    mitigation: 'Enforce read-only root filesystems and automated process runtime integrity checks.',
    recommendedHardening: 'plasma_shield',
    status: 'MONITORED'
  },
  {
    id: 'T1562.001',
    name: 'Impair Defenses: Disable Security Tools',
    tactic: 'Defense Evasion',
    cveRef: 'CVE-2023-38831 (WinRAR / Firmware Memory Overwrite)',
    severity: 'HIGH',
    description: 'Attempting to blind node telemetry or suppress event logging by flooding the communication pipeline.',
    mitigation: 'Enable immutable append-only Firestore event logs and peer-node cross-verification heartbeat protocols.',
    recommendedHardening: 'frequency_hopping',
    status: 'MITIGATED'
  },
  {
    id: 'T1552.001',
    name: 'Unsecured Credentials: Files',
    tactic: 'Credential Access',
    cveRef: 'CVE-2024-27198 (JetBrains TeamCity Auth Bypass)',
    severity: 'CRITICAL',
    description: 'Scanning node memory or local configuration stores for exposed API tokens and private encryption keys.',
    mitigation: 'Store all credentials in encrypted server-side environment variables and Memory Engram enclave.',
    recommendedHardening: 'cryptographic_healing',
    status: 'MITIGATED'
  },
  {
    id: 'T1071.001',
    name: 'Application Layer Protocol: Web Protocols',
    tactic: 'Command & Control',
    cveRef: 'CVE-2023-44487 (HTTP/2 Rapid Reset DDoS)',
    severity: 'HIGH',
    description: 'Flooding telemetry REST endpoints with multiplexed stream reset requests to induce node memory exhaustion.',
    mitigation: 'Implement HTTP/2 request rate limiting, adaptive signal throttling, and Frequency Hopping Spread Spectrum.',
    recommendedHardening: 'frequency_hopping',
    status: 'MONITORED'
  },
  {
    id: 'T1498.001',
    name: 'Network Denial of Service: Direct Volumetric',
    tactic: 'Impact',
    cveRef: 'CVE-2024-1086 (Linux Kernel eBPF Privilege Escalation)',
    severity: 'CRITICAL',
    description: 'Broadband RF EMP Jamming interference saturating P2P mesh frequency channels to break node synchronization.',
    mitigation: 'Activate Frequency Hopping Spread Spectrum (FHSS) and Plasma Deflection Shields.',
    recommendedHardening: 'plasma_shield',
    status: 'VULNERABLE'
  }
];

export default function MitreAttackNavigatorModal({
  isOpen,
  onClose,
  hardening,
  onSetHardening,
  addLog,
  isDarkMode = true
}: MitreAttackNavigatorModalProps) {
  const [selectedTactic, setSelectedTactic] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [techniques, setTechniques] = useState<AttackTechnique[]>(INITIAL_TECHNIQUES);
  const [activeTechnique, setActiveTechnique] = useState<AttackTechnique | null>(INITIAL_TECHNIQUES[0]);

  if (!isOpen) return null;

  const filteredTechniques = techniques.filter((item) => {
    const matchesTactic = selectedTactic === 'All' || item.tactic === selectedTactic;
    const matchesSearch = 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.cveRef && item.cveRef.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesTactic && matchesSearch;
  });

  const applyDefensiveMitigation = (tech: AttackTechnique) => {
    if (onSetHardening) {
      onSetHardening(tech.recommendedHardening);
    }
    setTechniques((prev) =>
      prev.map((t) => (t.id === tech.id ? { ...t, status: 'MITIGATED' } : t))
    );
    if (activeTechnique?.id === tech.id) {
      setActiveTechnique({ ...tech, status: 'MITIGATED' });
    }
    if (addLog) {
      addLog(
        `DEFENSIVE REMEDIATION DEPLOYED: Applied ${tech.recommendedHardening.toUpperCase()} for ${tech.id} (${tech.name})`,
        'success'
      );
    }
  };

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-6xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.2)]">
              <Crosshair className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                MITRE ATT&CK® DEFENSE MATRIX & CVE NAVIGATOR
                <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded font-bold">
                  THREAT MODELING
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Swarm Threat Vector Analysis, CVE Intelligence Cross-Referencing & Automated Defensive Remediation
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

        {/* Tactic Filters & Search */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            <button
              onClick={() => setSelectedTactic('All')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all shrink-0 cursor-pointer ${
                selectedTactic === 'All'
                  ? 'bg-red-500 text-slate-950 border-red-400 shadow'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              All Tactics ({techniques.length})
            </button>
            {MITRE_TACTICS.map((tactic) => (
              <button
                key={tactic}
                onClick={() => setSelectedTactic(tactic)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all shrink-0 cursor-pointer ${
                  selectedTactic === tactic
                    ? 'bg-red-500 text-slate-950 border-red-400 shadow'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tactic}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search CVE, Technique, ID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {/* Main Matrix & Detail View */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 overflow-hidden">
          
          {/* Left Column: Technique Cards List */}
          <div className="lg:col-span-2 overflow-y-auto pr-1 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredTechniques.map((tech) => (
                <div
                  key={tech.id}
                  onClick={() => setActiveTechnique(tech)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    activeTechnique?.id === tech.id
                      ? 'border-red-500 bg-red-500/10 shadow-[0_0_15px_rgba(239,68,68,0.15)]'
                      : `${cardBg} hover:border-slate-700`
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-red-400 font-mono">{tech.id}</span>
                    <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${
                      tech.status === 'MITIGATED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : tech.status === 'VULNERABLE'
                        ? 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}>
                      {tech.status}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-100 truncate mb-1">{tech.name}</h4>
                  
                  <div className="text-[10px] text-slate-400 truncate mb-2">
                    Tactic: <strong className="text-slate-300">{tech.tactic}</strong>
                  </div>

                  {tech.cveRef && (
                    <div className="p-1.5 bg-slate-950 border border-slate-800/80 rounded text-[10px] text-slate-400 font-mono truncate">
                      {tech.cveRef}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Selected Technique Detail & Mitigation Actions */}
          <div className={`p-4 rounded-xl border ${cardBg} overflow-y-auto flex flex-col justify-between`}>
            {activeTechnique ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-xs font-bold text-red-400 font-mono">{activeTechnique.id}</span>
                    <h3 className="text-sm font-bold text-slate-100 mt-0.5">{activeTechnique.name}</h3>
                    <span className="text-[10px] text-slate-400 uppercase">Tactic: {activeTechnique.tactic}</span>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${
                    activeTechnique.severity === 'CRITICAL'
                      ? 'bg-red-500/20 text-red-400 border-red-500/40'
                      : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  }`}>
                    {activeTechnique.severity} SEVERITY
                  </span>
                </div>

                {activeTechnique.cveRef && (
                  <div className="p-2.5 bg-red-500/5 border border-red-500/20 rounded-lg">
                    <span className="text-[10px] text-red-400 font-bold block mb-1">CVE REFERENCE:</span>
                    <span className="text-xs font-bold text-slate-200">{activeTechnique.cveRef}</span>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                    <Bug className="w-3.5 h-3.5 text-amber-400" /> THREAT VECTOR ANALYSIS
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    {activeTechnique.description}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-emerald-400 mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> DEFENSIVE REMEDIATION
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    {activeTechnique.mitigation}
                  </p>
                </div>

                <div className="pt-2">
                  <h4 className="text-xs font-bold text-slate-400 mb-2">RECOMMENDED HARDENING:</h4>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-bold text-cyan-400 uppercase">{activeTechnique.recommendedHardening.replace('_', ' ')}</span>
                    <span className="text-[10px] text-slate-500">Active Mode: {hardening}</span>
                  </div>
                </div>

                <button
                  onClick={() => applyDefensiveMitigation(activeTechnique)}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                >
                  <ShieldCheck className="w-4 h-4" /> Apply Defensive Countermeasure
                </button>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                Select an ATT&CK technique or CVE entry to view threat analysis and deploy mitigations.
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1 text-slate-400">
            <Lock className="w-3.5 h-3.5 text-red-400" />
            MITRE ATT&CK v14.1 Enterprise & ICS Matrix Mapped
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Matrix
          </button>
        </div>

      </div>
    </div>
  );
}
