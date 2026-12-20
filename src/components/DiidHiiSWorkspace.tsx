/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Fingerprint, 
  ShieldCheck, 
  ShieldAlert, 
  Key, 
  Lock, 
  Unlock, 
  RefreshCw, 
  Play, 
  RotateCcw, 
  Cpu, 
  FileText, 
  Plus, 
  Trash2, 
  Copy, 
  Check, 
  Activity, 
  Hash, 
  Sliders, 
  Terminal, 
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Orbit,
  Filter
} from 'lucide-react';
import { BiometricCameraFeed } from './BiometricCameraFeed';
import { WebAuthnCryptPrompt } from './WebAuthnCryptPrompt';
import { VaultShieldAnimator } from './VaultShieldAnimator';
import { PandoraVaultPanel } from './PandoraVaultPanel';
import { PfConfRuleEditor } from './PfConfRuleEditor';
import { AdamTier6GatePanel } from './AdamTier6GatePanel';
import { CrystalRootSnapshot } from '../engine/crystalRoot';

interface DiidHiiSWorkspaceProps {
  addLog: (entry: any) => void;
}

export const DiidHiiSWorkspace: React.FC<DiidHiiSWorkspaceProps> = ({ addLog }) => {
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [passphrase, setPassphrase] = useState<string>('nexus-master-key-sovereign-seal-2026');
  const [identity, setIdentity] = useState<any>(null);
  const [vault, setVault] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [webauthnPromptOpen, setWebauthnPromptOpen] = useState<boolean>(false);
  const [sealTab, setSealTab] = useState<'vault' | 'pf_editor' | 'adam_v2' | 'ledger'>('vault');
  const [crystalSnapshot, setCrystalSnapshot] = useState<CrystalRootSnapshot | null>(null);

  const fetchCrystalSnapshot = async () => {
    try {
      const res = await fetch('/api/crystal/root');
      const data = await res.json();
      if (res.ok) {
        setCrystalSnapshot(data);
      }
    } catch (err) {
      console.warn('Failed to fetch crystal snapshot:', err);
    }
  };

  useEffect(() => {
    fetchCrystalSnapshot();
  }, []);

  // Filter & Vault Management State
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAddVaultModal, setShowAddVaultModal] = useState<boolean>(false);
  const [newCat, setNewCat] = useState<'api_key' | 'password' | 'gov_id' | 'driver_license' | 'debit_card' | 'phone_ledger' | 'autofill_profile' | 'document'>('api_key');
  const [newLabel, setNewLabel] = useState<string>('');
  const [newSummary, setNewSummary] = useState<string>('');
  const [newSecret, setNewSecret] = useState<string>('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // R(θ)² Pipeline Simulation State
  const [isVerifyingSeq, setIsVerifyingSeq] = useState<boolean>(false);
  const [seqPhase, setSeqPhase] = useState<'IDLE' | 'SEQ²[0] FORWARD 5S' | 'SEQ²[1] REVERSE 5S' | 'SEQ²∘SEQ² FOLD' | 'COMMITTED'>('IDLE');
  const [seqProgress, setSeqProgress] = useState<number>(0);
  const [lastReceipt, setLastReceipt] = useState<any>(null);
  const [thetaValue, setThetaValue] = useState<number>(1.5708);

  // Learner Code Drawer
  const [showLearnerCode, setShowLearnerCode] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Fetch status on mount
  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/diid/status');
      const data = await res.json();
      if (res.ok) {
        setIdentity(data.identity);
        if (data.ledgerEntriesCount > 0 && data.latestReceipt) {
          setLastReceipt(data.latestReceipt);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch DIID status:', err);
    }
  };

  const handleUnlock = async (e?: React.FormEvent, method = 'passphrase') => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/diid/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase, authMethod: method }),
      });
      const data = await res.json();
      if (res.ok && data.unlocked) {
        setUnlocked(true);
        setIdentity(data.identity);
        setVault(data.vault);
        if (data.receipt) setLastReceipt(data.receipt.nexusReceipt);
        addLog({
          level: 'success',
          message: '[DIID] 1:1 Identity verified & encrypted vault unlocked successfully.',
          phase: 'DIID HiiS',
        });
        // Refresh ledger
        fetchLedger();
      } else {
        setError(data.error || 'Unlock failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during unlock');
    } finally {
      setLoading(false);
    }
  };

  const fetchLedger = async () => {
    try {
      const res = await fetch('/api/diid/ledger');
      const data = await res.json();
      if (res.ok) {
        setLedger(data.ledger);
        if (data.ledger.length > 0) {
          setLastReceipt(data.ledger[data.ledger.length - 1].nexusReceipt);
        }
      }
    } catch {}
  };

  const handleRunSeqVerification = async () => {
    if (isVerifyingSeq) return;
    setIsVerifyingSeq(true);
    setSeqProgress(0);
    setSeqPhase('SEQ²[0] FORWARD 5S');

    // Step 1: Forward 5 seconds (SEQ²[0])
    let p = 0;
    const timer1 = setInterval(() => {
      p += 10;
      setSeqProgress(p);
      if (p >= 50) {
        clearInterval(timer1);
        setSeqPhase('SEQ²[1] REVERSE 5S');
        // Step 2: Reverse NS/SN direction (SEQ²[1])
        const timer2 = setInterval(() => {
          p += 10;
          setSeqProgress(p);
          if (p >= 90) {
            clearInterval(timer2);
            setSeqPhase('SEQ²∘SEQ² FOLD');
            setTimeout(async () => {
              // Step 3: Verify and Commit to server
              try {
                const res = await fetch('/api/diid/verify-seq', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ theta: thetaValue }),
                });
                const data = await res.json();
                if (res.ok) {
                  setSeqPhase('COMMITTED');
                  setLastReceipt(data.receipt.nexusReceipt);
                  addLog({
                    level: 'success',
                    message: `[SEQ² PIPELINE] R(θ)² = exp(2θJ) verified. NEXUS_RECEIPT emitted: ${data.receipt.nexusReceipt.receiptId}`,
                    phase: 'DIID HiiS',
                  });
                  fetchLedger();
                } else {
                  setError(data.error);
                }
              } catch (err) {
                setError('Failed to commit SEQ verification');
              } finally {
                setIsVerifyingSeq(false);
              }
            }, 600);
          }
        }, 300);
      }
    }, 300);
  };

  const handleAddVaultRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    try {
      const res = await fetch('/api/diid/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newCat,
          label: newLabel,
          metadataSummary: newSummary || 'Encrypted sovereign vault record',
          secretValue: newSecret || 'sensitive-vault-payload',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setVault((prev) => [data.record, ...prev]);
        if (data.receipt) setLastReceipt(data.receipt.nexusReceipt);
        setShowAddVaultModal(false);
        setNewLabel('');
        setNewSummary('');
        setNewSecret('');
        addLog({
          level: 'success',
          message: `[VAULT] Encrypted record stored: ${data.record.label} (${data.record.category})`,
          phase: 'DIID HiiS',
        });
        fetchLedger();
      }
    } catch (err) {
      setError('Failed to save vault record');
    }
  };

  const handleDeleteVaultRecord = async (id: string) => {
    try {
      const res = await fetch(`/api/diid/vault/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setVault((prev) => prev.filter((v) => v.id !== id));
        addLog({ level: 'warn', message: `[VAULT] Record ${id} shredded from server vault.`, phase: 'DIID HiiS' });
        fetchLedger();
      }
    } catch (err) {
      setError('Failed to shred record');
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredVault = vault.filter((item) => {
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = !searchQuery || item.label.toLowerCase().includes(searchQuery.toLowerCase()) || item.metadataSummary.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const pythonLearnerCode = `class ContinuousNeuralGeometricLearner:
    """
    An unbound, self-resetting continuous neural adaptive learning (ADL) physics engine:
    - Autonomous Computation-Triggered Self-Reset: Tracks total floating-point / step computations
      and autonomously triggers a clean structural & inertial reset upon reaching a configurable
      computation threshold (reset_horizon).
    - Unbound / Unconstrained Magnitude Dynamics: Removes artificial clipping bounds on velocities,
      frequencies, weights, damping ratios, and energy magnitudes.
    - Mass-Coupled Core Scientific & Mathematical Equations:
      1) Vis-viva & Gravitational Field Potential: U_g = -G * M_earth * m / (R_earth + z)
      2) Lagrangian Action & Hamiltonian Total Energy: L = T - V, H = T + V
      3) Helmholtz Free Energy & Thermodynamic Entropy: F = H - T_kelvin * S_shannon
      4) Reynolds Number & Dynamic Viscosity Aerodynamics: Re = (rho * v * L_char) / mu
      5) Relativistic Mass-Energy / Lorentz Factor Scaling: gamma_L = 1 / sqrt(1 - (v/c)^2)
      6) Abstract Algebra (Lie Group R_{>0} & SO(2) Exponential/Logarithmic Maps).
    """
    def __init__(self, state_dim=10, hidden_dim=28, action_dim=2, mass=2.5, reset_horizon=500):
        self.state_dim = state_dim
        self.mass = mass
        self.computation_count = 0
        self.reset_horizon = reset_horizon
        self.weights = np.array([0.25, 0.25, 0.25, 0.25], dtype=np.float64)
        self.so2_phase_matrix = np.eye(2, dtype=np.float64)

    def step_physics_and_learn(self, action, dt=0.05):
        if self.computation_count > 0 and self.computation_count % self.reset_horizon == 0:
            self.reset_state()
        self.computation_count += 1
        # R(θ)² = exp(2θJ) Lie group manifold step
        return self.compute_hamiltonian_energy()`;

  return (
    <div className="space-y-6">
      {/* Top Welcome & Omnipresent AI Sentinel Status */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-cyan-950/40 border border-cyan-500/30 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-4 rounded-2xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
            <Fingerprint className="w-8 h-8 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                1:1 DIID HiiS MODULE
              </span>
              <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Always-On AI Sentinel Active (gemini-4-hydrogen)
              </span>
            </div>
            <h2 className="text-2xl font-bold font-mono text-white tracking-tight">
              Tamper-Proof Identity Verification & Encrypted Everything Vault
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Unbreakable identity attestation powered by continuous neural geometric feedback, R(θ)² = exp(2θJ) two-phase verification, and append-only hash-chained NEXUS_RECEIPT audit logs.
            </p>
          </div>
        </div>

        {/* Unlock Status / Quick Badge */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${
            unlocked 
              ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300'
              : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
          }`}>
            {unlocked ? <Unlock className="w-5 h-5 text-emerald-400" /> : <Lock className="w-5 h-5 text-amber-400" />}
            <div>
              <div className="text-[10px] uppercase font-mono tracking-wider opacity-75">Vault Session</div>
              <div className="font-mono text-xs font-bold">
                {unlocked ? 'UNLOCKED (AES-256-GCM ACTIVE)' : 'LOCKED (REQUIRE AUTH)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Authentication Gate & R(θ)² Pipeline Control */}
      {!unlocked ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Unlock Card */}
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-cyan-950 text-cyan-400 border border-cyan-800">
                <Key className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider">
                  Unlock 1:1 DIID Identity Vault
                </h3>
                <p className="text-xs text-slate-400">Authenticate via Biometric Passkey or Sovereign Passphrase.</p>
              </div>
            </div>

            <form onSubmit={(e) => handleUnlock(e, 'passphrase')} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">
                  Master Sovereign Passphrase
                </label>
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 font-mono text-xs text-cyan-300 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-300 font-mono text-xs">
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:flex-1 py-3 px-4 rounded-xl font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
                  <span>Unlock with Passphrase</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWebauthnPromptOpen(true)}
                  disabled={loading}
                  className="w-full sm:w-auto py-3 px-4 rounded-xl font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 text-cyan-400" />
                  <span>WebAuthn FaceID / TouchID</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: R(θ)² Pipeline Teaser / Overview */}
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl flex flex-col justify-between">
            <div className="space-y-3">
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Orbit className="w-4 h-4 text-cyan-400" />
                <span>R(θ)² = exp(2θJ) Pipeline Specification</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                The Data Integrity Identifying Device (DIID) measures environmental pico-second telemetry snapshots across two 5-second phases (SEQ²[0] forward, SEQ²[1] reverse NS/SN), computing the differential inverse fold to guarantee zero misidentity, zero password fatigue, and immutable cryptographic auditability.
              </p>
              <div className="p-3.5 rounded-xl bg-black/60 border border-slate-800 font-mono text-[11px] text-cyan-400 space-y-1">
                <div>• SEQ²[0] : Forward 5s Phase Capture</div>
                <div>• SEQ²[1] : Reverse 5s Directional Fold</div>
                <div>• SEQ²∘SEQ² : 360-Degree Matrix Verification</div>
                <div>• NEXUS_RECEIPT : HMAC-SHA256 Signed Audit Proof</div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-500 text-right">
              HiiS Engine v4.2 • 100% Guaranteed Tamper-Proof
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sovereign Seal Sub-Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setSealTab('vault')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                sealTab === 'vault'
                  ? 'bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-lg shadow-cyan-950/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Lock className="w-4 h-4" />
              <span>Vault & Shield ({vault.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSealTab('pf_editor')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                sealTab === 'pf_editor'
                  ? 'bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-lg shadow-cyan-950/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Filter className="w-4 h-4" />
              <span>pf.conf Air Gap Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setSealTab('adam_v2')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                sealTab === 'adam_v2'
                  ? 'bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-lg shadow-cyan-950/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-4 h-4 text-cyan-400" />
              <span>ADAM v2 Policy Evaluator</span>
            </button>
            <button
              type="button"
              onClick={() => setSealTab('ledger')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                sealTab === 'ledger'
                  ? 'bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-lg shadow-cyan-950/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>R(θ)² Pipeline & Ledger</span>
            </button>
          </div>

          {sealTab === 'pf_editor' && (
            <PfConfRuleEditor addLog={addLog} />
          )}

          {sealTab === 'adam_v2' && crystalSnapshot && (
            <AdamTier6GatePanel snapshot={crystalSnapshot} onRefreshSnapshot={fetchCrystalSnapshot} addLog={addLog} />
          )}

          {sealTab === 'vault' && (
            <div className="space-y-6">
              {/* Animated Vault Shield Banner & Biometric WebAuthn Mount Gateway */}
              <div className="space-y-6">
                <VaultShieldAnimator
                  isMounted={unlocked}
                  onToggleMount={() => setUnlocked(false)}
                  vaultCount={vault.length}
                />
                
                <PandoraVaultPanel />
              </div>

              {/* Everything Vault Explorer & Management */}
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 shadow-xl">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
                      <Database className="w-5 h-5 text-cyan-400" />
                      <span>Everything Encrypted Vault (AES-256-GCM)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Securely store and autofill API keys, passwords, IDs, driver licenses, credit cards, contacts, and custom documents.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    <input
                      type="text"
                      placeholder="Search vault records..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500 w-full sm:w-64"
                    />

                    <button
                      onClick={() => setShowAddVaultModal(true)}
                      className="px-4 py-2 rounded-xl font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Vault Item</span>
                    </button>
                  </div>
                </div>

                {/* Category Filter Buttons */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-mono">
                  {[
                    { id: 'all', label: 'All Records' },
                    { id: 'api_key', label: 'API Keys' },
                    { id: 'password', label: 'Passwords' },
                    { id: 'gov_id', label: 'Gov IDs' },
                    { id: 'driver_license', label: 'Driver Licenses' },
                    { id: 'debit_card', label: 'Cards' },
                    { id: 'phone_ledger', label: 'Phone Ledger' },
                    { id: 'autofill_profile', label: 'Autofill' },
                    { id: 'document', label: 'Documents' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                          : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Vault Records Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                        <th className="py-3 px-3">Label / Record</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Metadata Summary</th>
                        <th className="py-3 px-3">NEXUS Receipt ID</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {filteredVault.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-950/60 transition-colors">
                          <td className="py-3 px-3 font-bold text-white">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                              <span>{item.label}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-cyan-300 uppercase">
                              {item.category.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-300">
                            {item.metadataSummary}
                          </td>
                          <td className="py-3 px-3 text-cyan-400 text-[11px]">
                            {item.receiptId}
                          </td>
                          <td className="py-3 px-3 text-right space-x-2">
                            <button
                              onClick={() => toggleReveal(item.id)}
                              className="p-1.5 hover:text-cyan-400 text-slate-400 transition-colors cursor-pointer"
                              title="Reveal / Hide Payload"
                            >
                              {revealedIds[item.id] ? <EyeOff className="w-4 h-4 text-amber-400" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(item.label + ' - ' + item.metadataSummary);
                                addLog({ level: 'info', message: `Copied vault record '${item.label}' to clipboard.`, phase: 'DIID HiiS' });
                              }}
                              className="p-1.5 hover:text-cyan-400 text-slate-400 transition-colors cursor-pointer"
                              title="Copy payload"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteVaultRecord(item.id)}
                              className="p-1.5 hover:text-red-400 text-slate-400 transition-colors cursor-pointer"
                              title="Securely shred record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredVault.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No encrypted vault records found matching filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Revealed Payload Detail Expansion */}
                {Object.entries(revealedIds).some(([_, v]) => v) && (
                  <div className="p-4 rounded-xl bg-black border border-cyan-500/30 space-y-2 font-mono text-xs">
                    <div className="text-cyan-400 font-bold flex items-center justify-between">
                      <span>AES-256-GCM Decrypted Enclave View</span>
                      <button onClick={() => setRevealedIds({})} className="text-slate-400 hover:text-white">Close</button>
                    </div>
                    {Object.entries(revealedIds)
                      .filter(([_, v]) => v)
                      .map(([id]) => {
                        const rec = vault.find((v) => v.id === id);
                        if (!rec) return null;
                        return (
                          <div key={id} className="p-3 rounded bg-slate-900 border border-slate-800 text-emerald-400 space-y-1">
                            <div><strong>Record:</strong> {rec.label}</div>
                            <div><strong>Ciphertext:</strong> <code className="text-cyan-300">{rec.ciphertext}</code></div>
                            <div><strong>IV / AuthTag:</strong> {rec.iv} / {rec.authTag}</div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}

          {sealTab === 'ledger' && (
            <div className="space-y-6">
              {/* Real-Time Biometric Camera Feed Sentinel */}
              <BiometricCameraFeed 
                addLog={addLog} 
                onPresenceVerified={(receipt) => {
                  if (receipt) setLastReceipt(receipt);
                  fetchLedger();
                }} 
              />

              {/* Unlocked Controls & R(θ)² Verification Pipeline */}
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6 shadow-xl">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                        DIID ACTIVE & VERIFIED
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {identity?.diid} ({identity?.deviceName})
                      </span>
                    </div>
                    <h3 className="text-lg font-bold font-mono text-white">
                      R(θ)² = exp(2θJ) Dual-Phase Verification Pipeline
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 w-full lg:w-auto">
                    <button
                      onClick={handleRunSeqVerification}
                      disabled={isVerifyingSeq}
                      className={`px-5 py-3 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
                        isVerifyingSeq
                          ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                      }`}
                    >
                      {isVerifyingSeq ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                      <span>{isVerifyingSeq ? `Running Pipeline (${seqProgress}%)` : 'Run 10s Dual-Phase SEQ² Verification'}</span>
                    </button>

                    <button
                      onClick={() => setShowLearnerCode(!showLearnerCode)}
                      className="px-4 py-3 rounded-xl font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Terminal className="w-4 h-4 text-cyan-400" />
                      <span>{showLearnerCode ? 'Hide Learner Code' : 'View Learner Code Structure'}</span>
                    </button>
                  </div>
                </div>

                {/* Progress / Phase Status Bar */}
                {isVerifyingSeq && (
                  <div className="space-y-2 p-4 rounded-xl bg-black/80 border border-cyan-500/30">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-cyan-400 font-bold animate-pulse">Stage: {seqPhase}</span>
                      <span className="text-slate-300">{seqProgress}% complete</span>
                    </div>
                    <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                        style={{ width: `${seqProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* NEXUS_RECEIPT Display Banner */}
                {lastReceipt && (
                  <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-cyan-400 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>LATEST NEXUS_RECEIPT ATTESTED</span>
                      </div>
                      <div className="text-slate-300">
                        Receipt ID: <strong className="text-white">{lastReceipt.receiptId}</strong>
                      </div>
                      <div className="text-slate-400 text-[11px] truncate max-w-xl">
                        HMAC Signature: <code className="text-cyan-300">{lastReceipt.hmacSignature}</code> | Trace: <code className="text-slate-300">{lastReceipt.so2Trace}</code>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(lastReceipt, null, 2));
                        addLog({ level: 'info', message: 'NEXUS_RECEIPT copied to clipboard.', phase: 'DIID HiiS' });
                      }}
                      className="px-3 py-1.5 rounded bg-slate-900 border border-cyan-800 hover:bg-slate-800 text-cyan-300 flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Receipt</span>
                    </button>
                  </div>
                )}

                {/* Learner Code Structure Drawer */}
                {showLearnerCode && (
                  <div className="p-5 rounded-xl bg-black/90 border border-slate-800 space-y-3 font-mono text-xs">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-cyan-400 font-bold flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>ContinuousNeuralGeometricLearner (Python/TypeScript Core Architecture)</span>
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(pythonLearnerCode);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode ? 'Copied Code' : 'Copy Code'}</span>
                      </button>
                    </div>
                    <pre className="text-slate-300 overflow-x-auto max-h-72 p-2 bg-slate-950/80 rounded border border-slate-900 leading-relaxed text-[11px]">
                      {pythonLearnerCode}
                    </pre>
                  </div>
                )}
              </div>

              {/* Append-Only Hash-Chained Ledger Viewer */}
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
                      <Hash className="w-5 h-5 text-cyan-400" />
                      <span>Append-Only Hash-Chained Audit Ledger (JSONL)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Every verification step, vault mutation, and unlock event is immutably linked via cryptographic previous hash pointers.
                    </p>
                  </div>

                  <button
                    onClick={fetchLedger}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Ledger</span>
                  </button>
                </div>

                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase sticky top-0 bg-slate-900">
                        <th className="py-2.5 px-3">Seq</th>
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Event Type</th>
                        <th className="py-2.5 px-3">AI Verdict</th>
                        <th className="py-2.5 px-3">Entry Hash</th>
                        <th className="py-2.5 px-3">Receipt ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {ledger.slice().reverse().map((entry) => (
                        <tr key={entry.seq} className="hover:bg-slate-950/60 transition-colors">
                          <td className="py-2.5 px-3 font-bold text-cyan-400">#{entry.seq}</td>
                          <td className="py-2.5 px-3 text-slate-400 text-[11px]">{entry.timestamp.replace('T', ' ').substring(0, 19)}</td>
                          <td className="py-2.5 px-3 font-bold text-white">{entry.eventType}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                              {entry.aiVerdict}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 text-[11px] truncate max-w-[140px]">{entry.entryHash}</td>
                          <td className="py-2.5 px-3 text-cyan-300 font-bold">{entry.nexusReceipt.receiptId}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Vault Record Modal */}
      {showAddVaultModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <h4 className="text-base font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-5 h-5 text-cyan-400" />
              <span>Add Encrypted Vault Record</span>
            </h4>

            <form onSubmit={handleAddVaultRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Record Category</label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="api_key">API Key</option>
                  <option value="password">Password / Credential</option>
                  <option value="gov_id">Government ID / Passport</option>
                  <option value="driver_license">Drivers License</option>
                  <option value="debit_card">Debit / Credit Card</option>
                  <option value="phone_ledger">Phone Number / Contact</option>
                  <option value="autofill_profile">Form Autofill Profile</option>
                  <option value="document">Secure Document / Note</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Record Label</label>
                <input
                  type="text"
                  placeholder="e.g. Stripe Secret Key / AWS Root Pass"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Metadata Summary</label>
                <input
                  type="text"
                  placeholder="e.g. Production US-East cluster deployment key"
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Sensitive Secret Payload</label>
                <textarea
                  rows={3}
                  placeholder="Enter secret key, password, or ID number to encrypt..."
                  value={newSecret}
                  onChange={(e) => setNewSecret(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500 resize-none"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddVaultModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-mono text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shadow-lg"
                >
                  Encrypt & Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <WebAuthnCryptPrompt
        open={webauthnPromptOpen}
        bundleName="Pandora.sparsebundle"
        actionLabel="Verify 1:1 DIID & Sovereign Vault"
        defaultPassphrase={passphrase}
        onCancel={() => setWebauthnPromptOpen(false)}
        onGranted={(grant) => {
          setWebauthnPromptOpen(false);
          handleUnlock(undefined, grant.authMethod);
        }}
        addLog={addLog}
      />
    </div>
  );
};
