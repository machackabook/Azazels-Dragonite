import React from 'react';
import { ShieldCheck, ShieldAlert, Lock, Unlock, Zap, Orbit, RefreshCw } from 'lucide-react';

interface VaultShieldAnimatorProps {
  isMounted: boolean;
  onToggleMount: () => void;
  vaultCount: number;
}

export const VaultShieldAnimator: React.FC<VaultShieldAnimatorProps> = ({
  isMounted,
  onToggleMount,
  vaultCount,
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-cyan-500/30 p-6 shadow-2xl">
      {/* Background Animated Energy Grid & Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.1),transparent_70%)] pointer-events-none" />
      
      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Animated Vault Shield Visual Node */}
        <div className="relative flex items-center justify-center w-36 h-36 shrink-0">
          {/* Outer Pulsing Ring */}
          <div className={`absolute inset-0 rounded-full border-2 border-dashed transition-all duration-1000 animate-spin-slow ${
            isMounted ? 'border-emerald-400/60 shadow-[0_0_30px_rgba(52,211,153,0.3)]' : 'border-amber-400/60 shadow-[0_0_30px_rgba(251,191,36,0.3)]'
          }`} style={{ animationDuration: '20s' }} />

          {/* Inner Rotating Orbit Ring */}
          <div className={`absolute inset-2 rounded-full border transition-all duration-1000 ${
            isMounted ? 'border-cyan-400/50' : 'border-rose-400/50'
          }`} style={{ animation: 'spin 12s linear infinite reverse' }} />

          {/* Center Shield Core */}
          <div className={`relative z-10 w-24 h-24 rounded-2xl flex flex-col items-center justify-center transition-all duration-500 shadow-2xl ${
            isMounted 
              ? 'bg-gradient-to-br from-emerald-950 to-emerald-900 border-2 border-emerald-400 text-emerald-300 shadow-emerald-500/40' 
              : 'bg-gradient-to-br from-amber-950 to-amber-900 border-2 border-amber-400 text-amber-300 shadow-amber-500/40'
          }`}>
            {isMounted ? (
              <ShieldCheck className="w-10 h-10 animate-pulse" />
            ) : (
              <ShieldAlert className="w-10 h-10 animate-bounce" />
            )}
            <span className="text-[10px] font-mono font-bold mt-1 tracking-wider">
              {isMounted ? 'SHIELD ACTIVE' : 'LOCKED'}
            </span>
          </div>

          {/* Floating Sparkle Nodes */}
          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
          <div className="absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
        </div>

        {/* Details & Controls */}
        <div className="flex-1 space-y-3 text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
              isMounted ? 'bg-emerald-950 text-emerald-300 border border-emerald-700' : 'bg-amber-950 text-amber-300 border border-amber-700'
            }`}>
              {isMounted ? 'Pandora.sparsebundle Mounted' : 'Pandora.sparsebundle Sealed'}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              AES-256-GCM + scrypt
            </span>
          </div>

          <h3 className="text-xl font-bold font-mono text-white tracking-tight">
            Sovereign Vault Cryptographic Shield
          </h3>
          <p className="text-xs text-slate-400 max-w-xl">
            Zero-knowledge encrypted local vault protecting {vaultCount} sovereign credentials, session keys, and identity assets under continuous R(θ)² geometric verification.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
            <button
              type="button"
              onClick={onToggleMount}
              className={`px-4 py-2 rounded-lg font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
                isMounted
                  ? 'bg-amber-700 hover:bg-amber-600 text-white shadow-amber-900/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30'
              }`}
            >
              {isMounted ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              <span>{isMounted ? 'Seal Pandora Vault' : 'Unlock Pandora Vault'}</span>
            </button>

            <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>Zero Egress · Air-Gap Enforced</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
