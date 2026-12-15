import React, { useState, useEffect } from 'react';
import {
  ShieldAlert, ShieldCheck, Lock, UserCheck, AlertOctagon,
  Zap, RefreshCw, X, Plus, Trash2, Cpu, Activity, Eye, Crosshair, Compass, Radio
} from 'lucide-react';
import { SwarmGovernanceState, HardeningMode, AutonomousDecision } from '../types';

interface AutonomousTakeoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  swarmGovernance: SwarmGovernanceState;
  onToggleTakeoverProtocol: (enabled: boolean) => void;
  hardening: HardeningMode;
  formation: 'orbit' | 'shield_wall' | 'scatter' | 'arrowhead';
  resilienceIndex: number;
  nodesCount: number;
  jammingCount: number;
  autonomousDecisions: AutonomousDecision[];
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

export default function AutonomousTakeoverModal({
  isOpen,
  onClose,
  swarmGovernance,
  onToggleTakeoverProtocol,
  hardening,
  formation,
  resilienceIndex,
  nodesCount,
  jammingCount,
  autonomousDecisions,
  addLog,
  isDarkMode = true
}: AutonomousTakeoverModalProps) {
  const isAutonomousGovernance = swarmGovernance === 'AUTONOMOUS_GOVERNANCE';

  // Autonomy States
  const [autoAllEnabled, setAutoAllEnabled] = useState<boolean>(true);
  const [sovereignCommander] = useState<string>('machackabook@gmail.com');

  // Trusted Roster (Family & Friends parameters)
  const [trustedRoster, setTrustedRoster] = useState<string[]>([
    'machackabook@gmail.com',
    'family.primary@nexus.domain',
    'friend.trusted@nexus.domain',
    'kin.sovereign@nexus.domain'
  ]);
  const [newEmailInput, setNewEmailInput] = useState<string>('');

  // Hostile Proximity Test & Counter-Engagement Simulator
  const [testVector, setTestVector] = useState<string>('external_probe_192.168.1.100');
  const [testResult, setTestResult] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchAutonomyState = async () => {
    try {
      const res = await fetch('/api/security/autonomy');
      const data = await res.json();
      if (typeof data.autoAllEnabled === 'boolean') setAutoAllEnabled(data.autoAllEnabled);
      if (data.trustedRoster) setTrustedRoster(data.trustedRoster);
    } catch (e) {
      console.error('Failed to fetch autonomy state', e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAutonomyState();
    }
  }, [isOpen]);

  const updateAutonomyConfig = async (autoAll: boolean, takeover: boolean) => {
    try {
      const nextGovernance: SwarmGovernanceState = takeover ? 'AUTONOMOUS_GOVERNANCE' : 'MANUAL_COMMAND';
      const res = await fetch('/api/security/autonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoAllEnabled: autoAll,
          takeoverActive: takeover,
          swarmGovernanceState: nextGovernance
        })
      });
      const data = await res.json();
      if (typeof data.autoAllEnabled === 'boolean') setAutoAllEnabled(data.autoAllEnabled);
    } catch (e) {
      console.error('Failed to update autonomy config', e);
    }
  };

  const handleToggleTakeover = () => {
    const nextEnabled = !isAutonomousGovernance;
    onToggleTakeoverProtocol(nextEnabled);
    updateAutonomyConfig(autoAllEnabled, nextEnabled);
  };

  const handleToggleAutoAll = () => {
    const nextAutoAll = !autoAllEnabled;
    setAutoAllEnabled(nextAutoAll);
    updateAutonomyConfig(nextAutoAll, isAutonomousGovernance);
    if (addLog) {
      addLog(`AUTONOMY CONFIG: Auto-All set to ${nextAutoAll ? 'ACTIVE' : 'MANUAL'}`, 'info');
    }
  };

  const handleAddTrustedEmail = async () => {
    if (!newEmailInput || !newEmailInput.includes('@')) return;
    try {
      const res = await fetch('/api/security/autonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newTrustedEmail: newEmailInput })
      });
      const data = await res.json();
      setTrustedRoster(data.trustedRoster);
      setNewEmailInput('');
      if (addLog) addLog(`AUTONOMY ROSTER: Added trusted email ${newEmailInput}`, 'success');
    } catch (e) {
      console.error('Failed to add trusted email', e);
    }
  };

  const handleRemoveTrustedEmail = (email: string) => {
    if (email === sovereignCommander) return;
    setTrustedRoster((prev) => prev.filter((e) => e !== email));
  };

  const executeProximityTest = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cli/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: `python3 scripts/threat_takeover.py "${testVector}"` })
      });
      const data = await res.json();
      try {
        const parsed = JSON.parse(data.stdout.replace('=== AUTONOMOUS TAKEOVER PROTOCOL ENGAGED ===\n', ''));
        setTestResult(parsed);
      } catch (err) {
        setTestResult({ raw: data.stdout });
      }
      if (addLog) addLog(`TAKEOVER EVALUATOR: Tested vector '${testVector}' - Result: Match 100% intent countermode`, 'warning');
    } catch (e) {
      console.error('Failed proximity evaluation test', e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-600';
  const inputBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-mono">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>

        {/* Header */}
        <div className={`flex items-center justify-between border-b pb-4 mb-4 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
              isAutonomousGovernance
                ? 'bg-red-500/15 border-red-500/40 text-red-400 shadow-[0_0_16px_rgba(239,68,68,0.25)]'
                : 'bg-slate-800/80 border-slate-700 text-amber-400'
            }`}>
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-wide flex flex-wrap items-center gap-2">
                <span>Autonomous Takeover &amp; Governance Core</span>
                <span className={`text-[11px] px-2 py-0.5 rounded font-bold border ${
                  isAutonomousGovernance
                    ? 'bg-red-500/20 text-red-400 border-red-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  {swarmGovernance}
                </span>
              </h3>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Sovereign Commander: <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{sovereignCommander}</strong>
                <span className="mx-2 opacity-50">·</span>
                <span>{nodesCount} Sentinels</span>
                <span className="mx-2 opacity-50">·</span>
                <span className="tabular-nums">{resilienceIndex.toFixed(1)}% Resilience</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Autonomous Takeover Modal"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-400 hover:text-slate-100' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PRIMARY TAKEOVER PROTOCOL MASTER TOGGLE PANEL */}
        <div className={`p-5 rounded-xl border mb-4 transition-all ${
          isAutonomousGovernance
            ? 'bg-red-950/30 border-red-500/50 shadow-[0_0_24px_rgba(239,68,68,0.12)]'
            : cardBg
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldAlert className={`w-4 h-4 ${isAutonomousGovernance ? 'text-red-400' : 'text-amber-400'}`} />
                <span className="text-sm font-bold tracking-wide">Takeover Protocol</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  isAutonomousGovernance
                    ? 'bg-red-500/20 border-red-500/40 text-red-300'
                    : 'bg-slate-800/80 border-slate-700 text-slate-400'
                }`}>
                  {isAutonomousGovernance ? 'SWARM STATE: AUTONOMOUS_GOVERNANCE' : 'SWARM STATE: MANUAL_COMMAND'}
                </span>
              </div>
              <p className={`text-xs max-w-2xl leading-relaxed ${mutedText}`}>
                Shifts the entire swarm state to <strong className={isAutonomousGovernance ? 'text-red-300' : 'text-slate-300'}>AUTONOMOUS_GOVERNANCE</strong>, granting full unattended system control over mesh node trajectories, hardening mode escalation, and active defense responses without human authorization.
              </p>
            </div>

            {/* Accessible Switch Toggle */}
            <div className="flex items-center gap-3 shrink-0">
              <span className={`text-xs font-bold whitespace-nowrap ${
                isAutonomousGovernance ? 'text-red-400' : mutedText
              }`}>
                {isAutonomousGovernance ? 'Engaged' : 'Standby'}
              </span>
              <button
                id="toggle-takeover-protocol"
                type="button"
                role="switch"
                aria-checked={isAutonomousGovernance}
                aria-label="Toggle Takeover Protocol for Autonomous Governance"
                onClick={handleToggleTakeover}
                className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${
                  isAutonomousGovernance
                    ? 'bg-red-600 border-red-400'
                    : isDarkMode
                      ? 'bg-slate-800 border-slate-700'
                      : 'bg-slate-300 border-slate-400'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                    isAutonomousGovernance ? 'translate-x-8' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 3 Authority Pillars Strip */}
          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t ${
            isAutonomousGovernance ? 'border-red-500/25' : isDarkMode ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <div className={`p-3 rounded-lg border ${
              isAutonomousGovernance
                ? 'bg-slate-950/70 border-red-500/30'
                : isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="flex items-center gap-1.5">
                  <Compass className={`w-3.5 h-3.5 ${isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}`} />
                  Node Trajectories
                </span>
                <span className={isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}>
                  {isAutonomousGovernance ? 'SYSTEM' : 'MANUAL'}
                </span>
              </div>
              <p className={`text-[11px] ${mutedText}`}>
                Formation: <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{formation.replace('_', ' ')}</strong> · {isAutonomousGovernance ? 'Active EMP evasion & spacing' : 'Operator waypoints'}
              </p>
            </div>

            <div className={`p-3 rounded-lg border ${
              isAutonomousGovernance
                ? 'bg-slate-950/70 border-red-500/30'
                : isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className={`w-3.5 h-3.5 ${isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}`} />
                  Hardening Modes
                </span>
                <span className={isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}>
                  {isAutonomousGovernance ? 'SYSTEM' : 'MANUAL'}
                </span>
              </div>
              <p className={`text-[11px] ${mutedText}`}>
                Active: <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{hardening.replace('_', ' ')}</strong> · {isAutonomousGovernance ? 'Auto-escalating on threat' : 'Operator locked'}
              </p>
            </div>

            <div className={`p-3 rounded-lg border ${
              isAutonomousGovernance
                ? 'bg-slate-950/70 border-red-500/30'
                : isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="flex items-center gap-1.5">
                  <Radio className={`w-3.5 h-3.5 ${isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}`} />
                  Active Defense
                </span>
                <span className={isAutonomousGovernance ? 'text-red-400' : 'text-slate-500'}>
                  {isAutonomousGovernance ? 'NO-AUTH' : 'HUMAN AUTH'}
                </span>
              </div>
              <p className={`text-[11px] ${mutedText}`}>
                Jamming Fields: <strong className="tabular-nums">{jammingCount}</strong> · {isAutonomousGovernance ? 'Zero-auth pulse & counter-EMP' : 'Awaiting approval'}
              </p>
            </div>
          </div>
        </div>

        {/* Main Scrollable Content Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 pr-1">

          {/* Live Autonomous Governance Decision Stream + Auto-All */}
          <div className={`p-4 rounded-xl border ${cardBg} flex flex-col gap-3`}>
            <div className={`flex items-center justify-between border-b pb-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> Autonomous Decision Feed
              </span>
              <button
                onClick={handleToggleAutoAll}
                className={`px-2.5 py-1 rounded-lg font-bold text-[10px] border cursor-pointer transition-all whitespace-nowrap ${
                  autoAllEnabled
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {autoAllEnabled ? 'Auto-All: Active' : 'Auto-All: Manual'}
              </button>
            </div>

            {autonomousDecisions.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {autonomousDecisions.map((decision) => (
                  <div
                    key={decision.id}
                    className={`p-2.5 rounded-lg border text-[11px] ${
                      isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`font-bold text-[10px] ${
                        decision.domain === 'DEFENSE' ? 'text-red-400' :
                        decision.domain === 'HARDENING' ? 'text-emerald-400' : 'text-amber-400'
                      }`}>
                        {decision.domain} · {decision.summary}
                      </span>
                      <span className="text-[10px] text-slate-500 tabular-nums shrink-0">{decision.timestamp}</span>
                    </div>
                    <p className={`text-[11px] leading-snug ${mutedText}`}>{decision.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`p-4 rounded-lg border border-dashed text-center text-xs ${
                isDarkMode ? 'border-slate-800 text-slate-500' : 'border-slate-300 text-slate-500'
              }`}>
                <Activity className="w-5 h-5 mx-auto mb-1.5 opacity-60" />
                Toggle <strong className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>Takeover Protocol</strong> above to grant unattended swarm authority and stream live autonomous governance actions.
              </div>
            )}
          </div>

          {/* Trusted Personnel Roster */}
          <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
            <div className={`flex items-center justify-between border-b pb-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" /> Trusted Personnel Roster
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">{trustedRoster.length} Whitelisted</span>
            </div>

            <div className="flex gap-2">
              <input
                type="email"
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                placeholder="Add trusted email..."
                className={`flex-1 px-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:border-cyan-500 ${inputBg}`}
              />
              <button
                onClick={handleAddTrustedEmail}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Whitelist
              </button>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {trustedRoster.map((email, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded-lg border text-xs flex items-center justify-between ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="font-bold truncate">{email}</span>
                    {email === sovereignCommander && (
                      <span className="text-[10px] text-red-400 font-bold shrink-0">· Owner</span>
                    )}
                  </div>
                  {email !== sovereignCommander && (
                    <button
                      onClick={() => handleRemoveTrustedEmail(email)}
                      aria-label={`Remove ${email}`}
                      className="text-slate-500 hover:text-red-400 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Proximity Vector Counter-Engagement Simulator (full width bottom row) */}
          <div className={`p-4 rounded-xl border ${cardBg} space-y-3 md:col-span-2`}>
            <div className={`flex items-center justify-between border-b pb-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <span className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                <Crosshair className="w-4 h-4" /> Proximity Vector Evaluator (100% Intent Match)
              </span>
              <span className="text-[11px] text-slate-500">Autonomous Defense Simulator</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start text-xs">
              <div className="space-y-2">
                <label className="text-[11px] text-slate-500 block">Test External Vector or Proximity Address</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={testVector}
                    onChange={(e) => setTestVector(e.target.value)}
                    className={`flex-1 px-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:border-red-500 ${inputBg}`}
                    placeholder="e.g., external_hostile_node_1"
                  />
                  <button
                    onClick={executeProximityTest}
                    disabled={loading}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                    Evaluate Vector
                  </button>
                </div>
              </div>

              {testResult ? (
                <div className={`p-3 rounded-xl border text-[11px] font-mono space-y-1.5 ${
                  isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
                }`}>
                  <div className="flex justify-between items-center border-b border-slate-800/50 pb-1">
                    <span>Classification:</span>
                    <strong className={testResult.takeover_status?.classification === 'TRUSTED' ? 'text-emerald-400' : 'text-red-400 font-bold'}>
                      {testResult.takeover_status?.classification || 'EVALUATED'}
                    </strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Match Posture:</span>
                    <strong className="text-amber-400">{testResult.takeover_status?.threat_match_posture || '100% MATCHED'}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Counter Measure:</span>
                    <strong className="text-red-400">{testResult.takeover_status?.counter_measure || 'DYNAMIC MIRRORING'}</strong>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-red-950/20 border border-red-500/20 text-[11px] text-red-300 leading-normal">
                  <strong>100% Intent-Matching Countermode:</strong> Unlisted external proximities are automatically evaluated and met with proportional autonomous defense posture.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className={`border-t pt-3 mt-4 flex flex-wrap items-center justify-between gap-2 text-xs ${
          isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'
        }`}>
          <span className="text-[11px] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-red-400" />
            Sovereign Policy · {sovereignCommander} · State: <strong className={isAutonomousGovernance ? 'text-red-400' : ''}>{swarmGovernance}</strong>
          </span>
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl font-bold cursor-pointer transition-colors ${
              isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
            }`}
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
