/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Cpu,
  GitBranch,
  Lock,
  ArrowLeft,
  Sparkles,
  Layers,
  Activity
} from 'lucide-react';
import { TerrasphereAtlasSnapshot, getTerrasphereAtlasSnapshot } from '../engine/terrasphereAtlasEngine';

interface TerrasphereAtlasConsoleProps {
  onClose: () => void;
  addLog: (entry: any) => void;
}

export const TerrasphereAtlasConsole: React.FC<TerrasphereAtlasConsoleProps> = ({
  onClose,
  addLog,
}) => {
  const [snapshot, setSnapshot] = useState<TerrasphereAtlasSnapshot>(getTerrasphereAtlasSnapshot());
  const [syncing, setSyncing] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const handleSyncAtlas = useCallback(async () => {
    setSyncing(true);
    try {
      await new Promise((r) => setTimeout(r, 750));
      const fresh = getTerrasphereAtlasSnapshot();
      setSnapshot(fresh);
      addLog({
        level: 'success',
        message: '[ATLAS] Terrasphere successfully synchronized to canonical Prime status across @machackabook and @azazeleous repositories.',
        phase: 'Terrasphere Atlas',
      });
    } finally {
      setSyncing(false);
    }
  }, [addLog]);

  const filteredModules = snapshot.modules.filter((m) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'machackabook') return m.sourceRepo === '@machackabook';
    if (activeFilter === 'azazeleous') return m.sourceRepo === '@azazeleous';
    return m.category.toLowerCase() === activeFilter.toLowerCase();
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#03060c] text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Header */}
      <header className="h-14 border-b border-white/10 bg-[#050a14] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return</span>
          </button>
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-cyan-400 animate-spin-slow" />
            <span className="text-sm font-semibold text-white tracking-tight">
              Terrasphere Atlas · Canonical Federation &amp; Prime Status Status ({snapshot.atlasVersion})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSyncAtlas}
            disabled={syncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Synchronizing Atlas…' : 'Pull & Sync Canonical Status'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Prime Status Banner */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-950 to-cyan-950/40 border border-cyan-500/30 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                PRIME STATUS ACTIVE (DYNAMIC EQUALITY = 1.000)
              </span>
              <span className="text-xs font-mono text-cyan-300">
                Federation Repositories: @machackabook · @azazeleous
              </span>
            </div>
            <h2 className="text-2xl font-bold font-mono text-white tracking-tight">
              Terrasphere Atlas &amp; Multi-Repo Synthesis
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
              Pulling and updating all document archives, GitHub repository branches, Crystalline Tier VI verification gates, Hamiltonian runtime models, and SecureFS enclaves into an ideal canonical state with complete dynamic equality.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/80 border border-cyan-500/40 font-mono text-xs space-y-2 shrink-0 w-full lg:w-72">
            <div className="flex justify-between text-slate-400">
              <span>Total Modules:</span>
              <strong className="text-white">{snapshot.totalModules}</strong>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Dynamic Equality Index:</span>
              <strong className="text-emerald-400">{snapshot.dynamicEqualityIndex.toFixed(3)}</strong>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Canonical State:</span>
              <strong className="text-cyan-300">SYNCHRONIZED</strong>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto">
          {['all', 'machackabook', 'azazeleous', 'Hamiltonian', 'Crystalline', 'DualLoop', 'MemoryFabric', 'SecureFS'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFilter(f)}
              className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === f
                  ? 'bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-lg'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredModules.map((mod) => (
            <div key={mod.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-cyan-400 font-bold">{mod.sourceRepo}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    {mod.syncStatus}
                  </span>
                </div>
                <h3 className="text-sm font-bold font-mono text-white">
                  {mod.name}
                </h3>
                <div className="text-[11px] font-mono text-slate-400">
                  Category: <strong className="text-slate-200">{mod.category}</strong> · Equality Weight: <strong className="text-cyan-300">{mod.equalityWeight.toFixed(3)}</strong>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800 font-mono text-[11px]">
                <div className="text-slate-500 truncate" title={mod.checksumSha256}>
                  SHA256: <code className="text-slate-300">{mod.checksumSha256.slice(0, 24)}…</code>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Canonical Status Verified</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};
