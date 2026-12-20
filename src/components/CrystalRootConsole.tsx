import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Atom,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Diamond,
  Droplets,
  FileCode2,
  Fingerprint,
  GitBranch,
  KeyRound,
  Lock,
  Orbit,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
  Link2,
  Globe,
} from 'lucide-react';
import {
  CRYSTAL_BRANCH_ORDER,
  CrystalBranchName,
  CrystalInclusionProof,
  CrystalMerkleLeaf,
  CrystalRootSnapshot,
  CrystalTDocRecord,
  CrystalVerificationReport,
  verifyInclusionProofIndependently,
} from '../engine/crystalRoot';
import { AdamTier6GatePanel } from './AdamTier6GatePanel';
import { DualLoopTopologyVisualizer } from './DualLoopTopologyVisualizer';
import { CryptographicDaisyChainPanel } from './CryptographicDaisyChainPanel';

interface CrystalRootConsoleProps {
  onClose: () => void;
  onOpenWorldEngine?: () => void;
  onOpenVoidWorkspace: () => void;
  onOpenQuantumConsole: () => void;
  onOpenCrypticObservatory: () => void;
  onOpenDiidSentinel: () => void;
  onOpenTerrasphereAtlas?: () => void;
  addLog?: (entry: any) => void;
}

type CrystalTab = 'adam_tier6' | 'dual_loop' | 'daisy_chain' | 'genesis' | 'merkle' | 'watering' | 'verify' | 'roadmap';

interface BrowserProofCheck {
  leafId: string;
  proof: CrystalInclusionProof;
  serverVerified: boolean;
  browserVerified: boolean;
  recomputedLeafHash: string;
  recomputedBranchRoot: string;
  recomputedMerkleRoot: string;
  failureReason: string | null;
  tamperRejected: boolean | null;
  tamperFailureReason: string | null;
}

const BRANCH_META: Record<CrystalBranchName, { label: string; scope: string; accent: string }> = {
  source: {
    label: 'Source Branch',
    scope: 'Code · contracts · server & UI modules',
    accent: 'text-sky-300',
  },
  algorithm: {
    label: 'Algorithm Branch',
    scope: 'Math · quantum · lattice · codecs',
    accent: 'text-violet-300',
  },
  tdoc: {
    label: 'TDoc Branch',
    scope: 'Manifests · proofs · receipts · provenance',
    accent: 'text-emerald-300',
  },
  runtime: {
    label: 'Runtime Branch',
    scope: 'Dependencies · compiler · shell baselines',
    accent: 'text-amber-300',
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CrystalRootConsole: React.FC<CrystalRootConsoleProps> = ({
  onClose,
  onOpenWorldEngine,
  onOpenVoidWorkspace,
  onOpenQuantumConsole,
  onOpenCrypticObservatory,
  onOpenDiidSentinel,
  onOpenTerrasphereAtlas,
  addLog,
}) => {
  const [activeTab, setActiveTab] = useState<CrystalTab>('adam_tier6');
  const [snapshot, setSnapshot] = useState<CrystalRootSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPublicPem, setShowPublicPem] = useState<boolean>(false);

  // Merkle Explorer state
  const [selectedBranch, setSelectedBranch] = useState<CrystalBranchName>('source');
  const [leafQuery, setLeafQuery] = useState<string>('');
  const [proofLoading, setProofLoading] = useState<boolean>(false);
  const [proofCheck, setProofCheck] = useState<BrowserProofCheck | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  // Watering & TDoc state
  const [waterProjectId, setWaterProjectId] = useState<string>('GAIA.NEXUS.CRYPTIC.CORE');
  const [waterSummary, setWaterSummary] = useState<string>('Periodic canonical workspace checkpoint');
  const [wateringBusy, setWateringBusy] = useState<boolean>(false);
  const [lastWaterBanner, setLastWaterBanner] = useState<{
    verdict: 'ACCEPTED' | 'QUARANTINED';
    message: string;
    ticket: string;
  } | null>(null);
  const [selectedTDocId, setSelectedTDocId] = useState<string | null>(null);

  // Independent Verification Suite state
  const [verifying, setVerifying] = useState<boolean>(false);
  const [verificationReport, setVerificationReport] = useState<CrystalVerificationReport | null>(null);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/crystal/root', { headers: { Accept: 'application/json' } });
      if (!res.ok) {
        throw new Error(`Failed to fetch AE.CRYSTAL.ROOT (HTTP ${res.status})`);
      }
      const data = (await res.json()) as CrystalRootSnapshot;
      setSnapshot(data);
      setSelectedTDocId((prev) => prev ?? data.tdocLedger[0]?.tdoc_id ?? null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load Crystalline Root.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleCopy = useCallback((id: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    });
  }, []);

  // Request Merkle inclusion proof from server AND verify independently in browser Web Crypto
  const handleInspectLeafProof = useCallback(async (leaf: CrystalMerkleLeaf) => {
    setProofLoading(true);
    setProofError(null);
    try {
      const res = await fetch(`/api/crystal/proof?leafId=${encodeURIComponent(leaf.leafId)}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Proof lookup failed (HTTP ${res.status})`);
      }
      const data = (await res.json()) as {
        proof: CrystalInclusionProof;
        serverVerified: boolean;
        merkleRoot: string;
      };

      const browserEval = await verifyInclusionProofIndependently(data.proof, data.merkleRoot);
      setProofCheck({
        leafId: leaf.leafId,
        proof: data.proof,
        serverVerified: data.serverVerified,
        browserVerified: browserEval.valid,
        recomputedLeafHash: browserEval.recomputedLeafHash,
        recomputedBranchRoot: browserEval.recomputedBranchRoot,
        recomputedMerkleRoot: browserEval.recomputedMerkleRoot,
        failureReason: browserEval.failureReason,
        tamperRejected: null,
        tamperFailureReason: null,
      });
    } catch (err: unknown) {
      setProofError(err instanceof Error ? err.message : 'Inclusion proof error.');
    } finally {
      setProofLoading(false);
    }
  }, []);

  // Mutate 1 byte of the currently inspected leaf locally to prove independent tamper rejection
  const handleRunBrowserTamperTest = useCallback(async () => {
    if (!proofCheck) return;
    const tamperedLeaf: CrystalMerkleLeaf = {
      ...proofCheck.proof.leaf,
      sizeBytes: proofCheck.proof.leaf.sizeBytes + 1,
    };
    const tamperedEval = await verifyInclusionProofIndependently(
      proofCheck.proof,
      proofCheck.proof.merkleRoot,
      tamperedLeaf
    );
    setProofCheck((prev) =>
      prev
        ? {
            ...prev,
            tamperRejected: !tamperedEval.valid,
            tamperFailureReason: tamperedEval.failureReason,
          }
        : null
    );
  }, [proofCheck]);

  // Execute Watering Mechanism (Accepted or Quarantined)
  const handleWaterCheckpoint = useCallback(
    async (simulateIntegrityFault: boolean) => {
      setWateringBusy(true);
      setLastWaterBanner(null);
      try {
        const res = await fetch('/api/crystal/checkpoint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: waterProjectId,
            summary: waterSummary,
            simulateIntegrityFault,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          verdict?: 'ACCEPTED' | 'QUARANTINED';
          checkpoint?: { checkpointId: string; executionTicket: string; version: number };
          tdoc?: CrystalTDocRecord;
          acceptedRootBefore?: string;
          acceptedRootAfter?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.verdict || !data.checkpoint || !data.tdoc) {
          throw new Error(data.error || `Watering request failed (HTTP ${res.status})`);
        }
        setLastWaterBanner({
          verdict: data.verdict,
          ticket: data.checkpoint.executionTicket,
          message:
            data.verdict === 'ACCEPTED'
              ? `Signed checkpoint ${data.checkpoint.checkpointId} (v${data.checkpoint.version}) sealed. Prior root preserved in parent lineage.`
              : `Proposal quarantined under ${data.checkpoint.executionTicket}. Accepted root remained unchanged (${data.acceptedRootAfter?.slice(0, 14)}).`,
        });
        setSelectedTDocId(data.tdoc.tdoc_id);
        await loadSnapshot();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Watering proposal failed.');
      } finally {
        setWateringBusy(false);
      }
    },
    [waterProjectId, waterSummary, loadSnapshot]
  );

  // Run 8-check server-side independent verification suite
  const handleRunVerificationSuite = useCallback(async () => {
    setVerifying(true);
    try {
      const res = await fetch('/api/crystal/verify', { method: 'POST' });
      if (!res.ok) {
        throw new Error(`Verification suite failed (HTTP ${res.status})`);
      }
      const report = (await res.json()) as CrystalVerificationReport;
      setVerificationReport(report);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification error.');
    } finally {
      setVerifying(false);
    }
  }, []);

  const filteredBranchLeaves = useMemo(() => {
    if (!snapshot) return [];
    const q = leafQuery.trim().toLowerCase();
    return snapshot.leaves.filter(
      (leaf) =>
        leaf.branch === selectedBranch &&
        (!q || leaf.path.toLowerCase().includes(q) || leaf.contentSha256.toLowerCase().includes(q))
    );
  }, [snapshot, selectedBranch, leafQuery]);

  const selectedTDoc = useMemo(() => {
    if (!snapshot) return null;
    return snapshot.tdocLedger.find((t) => t.tdoc_id === selectedTDocId) ?? snapshot.tdocLedger[0] ?? null;
  }, [snapshot, selectedTDocId]);

  const passedTiersCount = useMemo(
    () => (snapshot ? snapshot.tiers.filter((t) => t.status === 'PASSED').length : 0),
    [snapshot]
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#03060c] text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Top Workspace Header */}
      <header className="h-14 border-b border-white/10 bg-[#050a14] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs text-slate-200 shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Globe</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight text-white truncate">
                AE.CRYSTAL.ROOT · Merkle Seed &amp; Provenance Foundation
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
                {snapshot
                  ? `v1.0 · Ed25519 · Checkpoint v${snapshot.latestAcceptedCheckpoint.version} · ${snapshot.leaves.length} leaves · Tiers 0–${passedTiersCount - 1} passed`
                  : 'Loading canonical genesis manifest…'}
              </div>
            </div>
          </div>
        </div>

        {/* Cross-Workspace Switcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={loadSnapshot}
            disabled={loading}
            className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-slate-300 hover:text-white transition-colors"
            title="Refresh AE.CRYSTAL.ROOT state"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {onOpenWorldEngine && (
            <button
              type="button"
              onClick={onOpenWorldEngine}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-slate-300/35 text-xs text-slate-100"
            >
              <Diamond className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden sm:inline">World Engine</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenVoidWorkspace}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-sky-700/50 text-xs text-sky-300"
          >
            <Orbit className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Æ VOID</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuantumConsole}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-indigo-700/50 text-xs text-indigo-300"
          >
            <Atom className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quantum</span>
          </button>
          <button
            type="button"
            onClick={onOpenCrypticObservatory}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-cyan-700/50 text-xs text-cyan-300"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cryptic</span>
          </button>
          <button
            type="button"
            onClick={onOpenDiidSentinel}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-emerald-700/50 text-xs text-emerald-300"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sovereign Seal</span>
          </button>
          {onOpenTerrasphereAtlas && (
            <button
              type="button"
              onClick={onOpenTerrasphereAtlas}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500 text-xs text-cyan-300 font-bold shadow-[0_0_10px_rgba(6,182,212,0.3)]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Terrasphere Atlas</span>
            </button>
          )}
        </div>
      </header>

      {/* Secondary Navigation Tabs */}
      <nav className="border-b border-white/10 bg-[#040811] px-4 flex items-center gap-1 overflow-x-auto shrink-0">
        {(
          [
            { id: 'adam_tier6', label: 'Tier VI: ADAM Gate', icon: ShieldAlert },
            { id: 'dual_loop', label: 'Dual-Loop Topology', icon: Orbit },
            { id: 'daisy_chain', label: 'Daisy-Chain Ledger', icon: Link2 },
            { id: 'genesis', label: 'Genesis & Tiers (0–VI)', icon: Lock },
            { id: 'merkle', label: '4-Branch Merkle & Proofs', icon: GitBranch },
            { id: 'watering', label: 'Watering & TDoc Orchestra', icon: Droplets },
            { id: 'verify', label: 'Verification Suite (9)', icon: ShieldCheck },
            { id: 'roadmap', label: 'v1.0–v2.1 Sequence', icon: FileCode2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2.5 text-xs border-b-2 whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-sky-400 text-white font-medium'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          {error && (
            <div className="border border-rose-500/40 bg-rose-950/30 rounded p-3 text-xs text-rose-200 flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="text-rose-300 hover:text-white">
                Dismiss
              </button>
            </div>
          )}

          {loading && !snapshot ? (
            <div className="py-16 text-center font-mono text-xs text-slate-400">
              Sealing and verifying AE.CRYSTAL.ROOT canonical Merkle tree…
            </div>
          ) : snapshot ? (
            <>
              {/* ============================================================
                  TAB 0: CRYSTALLINE TIER VI — ADAM VERIFICATION GATE
                 ============================================================ */}
              {activeTab === 'adam_tier6' && (
                <AdamTier6GatePanel snapshot={snapshot} onRefreshSnapshot={loadSnapshot} addLog={addLog ?? ((l) => console.log(l))} />
              )}

              {activeTab === 'dual_loop' && (
                <DualLoopTopologyVisualizer snapshot={snapshot} onRefreshSnapshot={loadSnapshot} addLog={addLog ?? ((l) => console.log(l))} />
              )}

              {activeTab === 'daisy_chain' && (
                <CryptographicDaisyChainPanel snapshot={snapshot} onRefreshSnapshot={loadSnapshot} addLog={addLog ?? ((l) => console.log(l))} />
              )}

              {/* ============================================================
                  TAB 1: GENESIS MANIFEST & PROGRESSIVE TIERS (0 -> VI)
                 ============================================================ */}
              {activeTab === 'genesis' && (
                <div className="space-y-6">
                  {/* Foundational Invariant + Governing Doctrine Banner */}
                  <section className="border border-sky-500/25 bg-[#07101f] rounded-lg p-4 md:p-5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      <div className="lg:col-span-7 space-y-2">
                        <div className="text-[10px] font-mono uppercase tracking-widest text-sky-400">
                          Foundational Invariant · {snapshot.genesis.rootId} ({snapshot.genesis.schema})
                        </div>
                        <h2 className="text-lg font-semibold text-white tracking-tight">
                          {snapshot.genesis.invariant}
                        </h2>
                        <p className="font-mono text-xs text-slate-300">
                          {snapshot.genesis.trustFormula}
                        </p>
                      </div>
                      <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-5 space-y-1.5 text-xs">
                        <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                          Governing Doctrine
                        </div>
                        <div className="text-slate-300">
                          <span className="text-white font-medium">Boundary:</span> {snapshot.genesis.doctrine.boundary}
                        </div>
                        <div className="text-slate-300">
                          <span className="text-white font-medium">Capacity:</span> {snapshot.genesis.doctrine.capacity}
                        </div>
                        <div className="text-slate-300">
                          <span className="text-white font-medium">Correctness:</span> {snapshot.genesis.doctrine.correctness}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Immutable Genesis Seed & Active Root Identity */}
                  <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        <span>Genesis Digest (Immutable)</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('genesis', snapshot.genesis.genesisDigestSha256)}
                          className="text-sky-400 hover:text-sky-300 flex items-center gap-1"
                        >
                          {copiedId === 'genesis' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="font-mono text-xs text-sky-300 break-all tabular-nums">
                        {snapshot.genesis.genesisDigestSha256}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Sealed {new Date(snapshot.genesis.createdAtIso).toLocaleString()} · Policy v{snapshot.genesis.policyVersion}
                      </div>
                    </div>

                    <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        <span>Accepted Merkle Root (v{snapshot.latestAcceptedCheckpoint.version})</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('root', snapshot.latestAcceptedCheckpoint.merkleRoot)}
                          className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                        >
                          {copiedId === 'root' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="font-mono text-xs text-emerald-300 break-all tabular-nums">
                        {snapshot.latestAcceptedCheckpoint.merkleRoot}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {snapshot.latestAcceptedCheckpoint.checkpointId} · {snapshot.latestAcceptedCheckpoint.leafCount} canonical leaves
                      </div>
                    </div>

                    <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                          <span>Ed25519 Public Key</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPublicPem((prev) => !prev)}
                          className="text-sky-400 hover:text-sky-300 text-[11px]"
                        >
                          {showPublicPem ? 'Hide PEM' : 'Show PEM'}
                        </button>
                      </div>
                      <div className="font-mono text-xs text-amber-200 break-all tabular-nums">
                        {snapshot.genesis.publicKeyFingerprintSha256}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        The seed is public. The Ed25519 private signing key stays confined to server custody.
                      </div>
                    </div>
                  </section>

                  {showPublicPem && (
                    <section className="border border-white/10 bg-black/50 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                          Published Ed25519 SPKI Public Key PEM (Independent Verifiers)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('pem', snapshot.genesis.publicKeyPem)}
                          className="text-xs font-mono text-sky-400 hover:text-sky-300 flex items-center gap-1"
                        >
                          {copiedId === 'pem' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === 'pem' ? 'Copied' : 'Copy PEM'}</span>
                        </button>
                      </div>
                      <pre className="font-mono text-[11px] text-slate-300 overflow-x-auto whitespace-pre-wrap">
                        {snapshot.genesis.publicKeyPem}
                      </pre>
                    </section>
                  )}

                  {/* Progressive Crystalline Tier Ladder (0 -> V) */}
                  <section className="space-y-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Progressive Crystalline Hardening Tiers (Zero → VI)
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Each tier inherits and requires cryptographic verification of every tier below it.
                        </p>
                      </div>
                      <div className="font-mono text-xs text-slate-400 tabular-nums">
                        {passedTiersCount} / {snapshot.tiers.length} verified
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {snapshot.tiers.map((tier) => {
                        const isPassed = tier.status === 'PASSED';
                        const isBlocked = tier.status === 'BLOCKED';
                        return (
                          <div
                            key={tier.tier}
                            className={`border rounded-lg p-4 flex flex-col justify-between gap-3 ${
                              isPassed
                                ? 'border-emerald-500/30 bg-[#061314]'
                                : isBlocked
                                ? 'border-rose-500/35 bg-[#16080d]'
                                : 'border-white/10 bg-[#060c17]'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                                  {tier.code}
                                </span>
                                <span
                                  className={`font-mono text-[11px] font-semibold ${
                                    isPassed
                                      ? 'text-emerald-300'
                                      : isBlocked
                                      ? 'text-rose-300'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {tier.status}
                                </span>
                              </div>
                              <div className="text-sm font-semibold text-white">{tier.title}</div>
                              <div className="text-[11px] text-slate-400 leading-relaxed">{tier.scope}</div>
                            </div>

                            <div className="space-y-1.5 pt-2 border-t border-white/10">
                              {tier.checks.map((chk) => (
                                <div key={chk.label} className="flex items-start gap-2 text-[11px]">
                                  {chk.passed ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                  ) : (
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-slate-200">{chk.label}</div>
                                    <div className="font-mono text-[10px] text-slate-400 truncate">
                                      {chk.detail}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="text-[11px] text-slate-400 pt-2 border-t border-white/5 leading-snug">
                              {tier.evidenceSummary}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {/* ============================================================
                  TAB 2: 4-BRANCH MERKLE TREE & INDEPENDENT INCLUSION PROOFS
                 ============================================================ */}
              {activeTab === 'merkle' && (
                <div className="space-y-5">
                  {/* 4 Branch Selector Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {CRYSTAL_BRANCH_ORDER.map((branch) => {
                      const active = selectedBranch === branch;
                      const root = snapshot.latestAcceptedCheckpoint.branchRoots[branch];
                      const count = snapshot.latestAcceptedCheckpoint.branchCounts[branch];
                      const meta = BRANCH_META[branch];
                      return (
                        <button
                          key={branch}
                          type="button"
                          onClick={() => {
                            setSelectedBranch(branch);
                            setProofCheck(null);
                          }}
                          className={`text-left border rounded-lg p-3.5 transition-colors ${
                            active
                              ? 'border-sky-400/70 bg-[#081529]'
                              : 'border-white/10 bg-[#060c17] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-semibold ${meta.accent}`}>{meta.label}</span>
                            <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                              {count} leaves
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1">{meta.scope}</div>
                          <div className="font-mono text-[10px] text-slate-400 mt-2 truncate tabular-nums">
                            root {root.slice(0, 20)}…
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Leaf Table + Browser Web Crypto Proof Verifier */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-7 border border-white/10 bg-[#060c17] rounded-lg overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-3">
                        <div className="text-xs font-semibold text-white">
                          {BRANCH_META[selectedBranch].label} Leaves ({filteredBranchLeaves.length})
                        </div>
                        <div className="flex items-center gap-2 bg-zinc-950 border border-white/10 rounded px-2 py-1 w-56">
                          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <input
                            type="text"
                            value={leafQuery}
                            onChange={(e) => setLeafQuery(e.target.value)}
                            placeholder="Filter path or sha256…"
                            className="bg-transparent text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      <div className="max-h-[460px] overflow-y-auto divide-y divide-white/5">
                        {filteredBranchLeaves.map((leaf) => {
                          const isSelected = proofCheck?.leafId === leaf.leafId;
                          return (
                            <button
                              key={leaf.leafId}
                              type="button"
                              onClick={() => void handleInspectLeafProof(leaf)}
                              className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                                isSelected ? 'bg-sky-950/40' : 'hover:bg-white/[0.03]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-xs text-slate-100 truncate">{leaf.path}</div>
                                <div className="font-mono text-[10px] text-slate-400 tabular-nums mt-0.5">
                                  sha256:{leaf.contentSha256.slice(0, 24)}… · {formatBytes(leaf.sizeBytes)}
                                </div>
                              </div>
                              <span className="font-mono text-[11px] text-sky-400 shrink-0">
                                Prove →
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Independent Browser Inclusion Proof Verifier Panel */}
                    <div className="lg:col-span-5 border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-white">
                          Independent Merkle Inclusion Proof (Web Crypto)
                        </h3>
                        {proofLoading && (
                          <span className="font-mono text-[11px] text-sky-300">Verifying…</span>
                        )}
                      </div>

                      {proofError && (
                        <div className="text-xs font-mono text-rose-300">{proofError}</div>
                      )}

                      {!proofCheck ? (
                        <p className="text-xs text-slate-400 leading-relaxed py-6">
                          Select any leaf on the left to request its domain-separated sibling path from the server and independently recompute{' '}
                          <span className="font-mono text-slate-200">L_i → BranchRoot → MerkleRoot</span>{' '}
                          locally inside your browser using Web Crypto SHA-256.
                        </p>
                      ) : (
                        <div className="space-y-3 text-xs">
                          <div className="p-3 rounded border border-emerald-500/30 bg-emerald-950/20 space-y-1">
                            <div className="flex items-center justify-between font-mono text-[11px]">
                              <span className="text-emerald-300 font-semibold">
                                {proofCheck.browserVerified
                                  ? 'BROWSER WEB CRYPTO VERIFIED'
                                  : 'VERIFICATION FAILED'}
                              </span>
                              <span className="text-slate-400">
                                Server: {proofCheck.serverVerified ? 'OK' : 'FAIL'}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-200 break-all">
                              {proofCheck.proof.leaf.path}
                            </div>
                          </div>

                          <div className="space-y-1.5 font-mono text-[11px] tabular-nums">
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">Recomputed Leaf Hash (L_i)</div>
                              <div className="text-sky-300 break-all">{proofCheck.recomputedLeafHash}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">
                                Recomputed Branch Root ({proofCheck.proof.branch} · {proofCheck.proof.branchProof.length} hops)
                              </div>
                              <div className="text-violet-300 break-all">{proofCheck.recomputedBranchRoot}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">
                                Recomputed Merkle Root ({proofCheck.proof.topLevelProof.length} top hops)
                              </div>
                              <div className="text-emerald-300 break-all">{proofCheck.recomputedMerkleRoot}</div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-white/10 space-y-2">
                            <button
                              type="button"
                              onClick={() => void handleRunBrowserTamperTest()}
                              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-medium transition-colors"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Test 1-Byte Tamper Rejection in Browser</span>
                            </button>

                            {proofCheck.tamperRejected !== null && (
                              <div
                                className={`p-2.5 rounded border font-mono text-[11px] ${
                                  proofCheck.tamperRejected
                                    ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                                    : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                                }`}
                              >
                                {proofCheck.tamperRejected
                                  ? `Tampered leaf cleanly rejected: ${proofCheck.tamperFailureReason}`
                                  : 'Unexpected: tampered leaf was not rejected!'}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  TAB 3: WATERING MECHANISM & TDOC ORCHESTRA
                 ============================================================ */}
              {activeTab === 'watering' && (
                <div className="space-y-5">
                  {/* Interactive Watering Proposal Control */}
                  <section className="border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          The Watering Mechanism · Growth vs. Mutation
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Verified proposals receive an execution ticket, seal a new Ed25519-signed Merkle root, and preserve the parent root. Failed proposals are quarantined permanently in TDoc history without mutating accepted roots.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-4 space-y-1">
                        <label htmlFor="crystal-project" className="text-[11px] font-mono text-slate-400">
                          Project ID
                        </label>
                        <input
                          id="crystal-project"
                          type="text"
                          value={waterProjectId}
                          onChange={(e) => setWaterProjectId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-zinc-950 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-sky-500/60"
                        />
                      </div>
                      <div className="md:col-span-4 space-y-1">
                        <label htmlFor="crystal-summary" className="text-[11px] font-mono text-slate-400">
                          Change Summary
                        </label>
                        <input
                          id="crystal-summary"
                          type="text"
                          value={waterSummary}
                          onChange={(e) => setWaterSummary(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-zinc-950 border border-white/10 text-xs text-white focus:outline-none focus:border-sky-500/60"
                        />
                      </div>
                      <div className="md:col-span-4 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={wateringBusy}
                          onClick={() => void handleWaterCheckpoint(false)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-sky-600/90 hover:bg-sky-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          <Droplets className="w-3.5 h-3.5" />
                          <span>Water &amp; Sign</span>
                        </button>
                        <button
                          type="button"
                          disabled={wateringBusy}
                          onClick={() => void handleWaterCheckpoint(true)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Test Quarantine</span>
                        </button>
                      </div>
                    </div>

                    {lastWaterBanner && (
                      <div
                        className={`p-3 rounded border font-mono text-xs ${
                          lastWaterBanner.verdict === 'ACCEPTED'
                            ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
                            : 'border-amber-500/40 bg-amber-950/25 text-amber-200'
                        }`}
                      >
                        <span className="font-semibold">{lastWaterBanner.verdict}</span> ·{' '}
                        {lastWaterBanner.ticket} — {lastWaterBanner.message}
                      </div>
                    )}
                  </section>

                  {/* Historical Checkpoints & 10-Field TDoc Inspector */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-5 border border-white/10 bg-[#060c17] rounded-lg overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-white/10 text-xs font-semibold text-white">
                        TDoc Execution &amp; Quarantine History ({snapshot.tdocLedger.length})
                      </div>
                      <div className="max-h-[420px] overflow-y-auto divide-y divide-white/5">
                        {snapshot.tdocLedger.map((tdoc) => {
                          const isSelected = selectedTDoc?.tdoc_id === tdoc.tdoc_id;
                          const isQuarantined = tdoc.verification_receipt.verdict === 'QUARANTINED';
                          return (
                            <button
                              key={tdoc.tdoc_id}
                              type="button"
                              onClick={() => setSelectedTDocId(tdoc.tdoc_id)}
                              className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                                isSelected ? 'bg-sky-950/35' : 'hover:bg-white/[0.03]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                                <span className="text-slate-100 truncate">{tdoc.tdoc_id}</span>
                                <span className={isQuarantined ? 'text-amber-300' : 'text-emerald-300'}>
                                  {tdoc.verification_receipt.verdict}
                                </span>
                              </div>
                              <div className="font-mono text-[10px] text-slate-400 mt-0.5 tabular-nums truncate">
                                {tdoc.execution_ticket} · {tdoc.project_id}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-7 border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-3">
                      <div className="text-xs font-semibold text-white">
                        10-Field Canonical TDoc Record
                      </div>
                      {selectedTDoc ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px] tabular-nums">
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5">
                            <div className="text-[10px] text-slate-500">tdoc_id</div>
                            <div className="text-sky-300 break-all">{selectedTDoc.tdoc_id}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5">
                            <div className="text-[10px] text-slate-500">parent_tdoc</div>
                            <div className="text-slate-300 break-all">{selectedTDoc.parent_tdoc || 'GENESIS_ROOT'}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5">
                            <div className="text-[10px] text-slate-500">project_id</div>
                            <div className="text-white">{selectedTDoc.project_id}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5">
                            <div className="text-[10px] text-slate-500">execution_ticket</div>
                            <div className="text-amber-200">{selectedTDoc.execution_ticket}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">source_merkle_root</div>
                            <div className="text-slate-200 break-all">{selectedTDoc.source_merkle_root}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">algorithm_manifest ({selectedTDoc.algorithm_manifest.algorithms.length} modules)</div>
                            <div className="text-violet-300 break-all">{selectedTDoc.algorithm_manifest.digestSha256}</div>
                            <div className="text-[10px] text-slate-400 mt-1">
                              {selectedTDoc.algorithm_manifest.algorithms.join(', ')}
                            </div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">environment_manifest</div>
                            <div className="text-slate-300">
                              {selectedTDoc.environment_manifest.runtime} · {selectedTDoc.environment_manifest.platform} · {selectedTDoc.environment_manifest.nodeVersion} · {selectedTDoc.environment_manifest.shellProfile}
                            </div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">verification_receipt</div>
                            <div className={selectedTDoc.verification_receipt.verdict === 'ACCEPTED' ? 'text-emerald-300' : 'text-amber-300'}>
                              {selectedTDoc.verification_receipt.verdict} ({selectedTDoc.verification_receipt.checksPassed}/{selectedTDoc.verification_receipt.checksTotal}) — {selectedTDoc.verification_receipt.reason}
                            </div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">result_merkle_root (Accepted Root)</div>
                            <div className="text-emerald-300 break-all">{selectedTDoc.result_merkle_root}</div>
                          </div>
                          <div className="p-2.5 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                            <div className="text-[10px] text-slate-500">signature (Ed25519)</div>
                            <div className="text-slate-400 break-all">{selectedTDoc.signature}</div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  TAB 4: INDEPENDENT VERIFICATION SUITE
                 ============================================================ */}
              {activeTab === 'verify' && (
                <div className="space-y-4">
                  <section className="border border-white/10 bg-[#060c17] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Independent Cryptographic Verification Suite
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Executes 9 live tests: canonical serialization, Ed25519 genesis signature, 4-branch Merkle determinism, inclusion proofs, 1-byte tamper rejection, parent-root lineage chain, quarantine isolation, tier inheritance, and Tier VI ADAM dual-key forgery rejection.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => void handleRunVerificationSuite()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{verifying ? 'Running Suite…' : 'Run 9-Check Suite'}</span>
                    </button>
                  </section>

                  {verificationReport && (
                    <section className="space-y-3">
                      <div
                        className={`p-3.5 rounded-lg border font-mono text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                          verificationReport.overallPassed
                            ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
                            : 'border-rose-500/40 bg-rose-950/25 text-rose-200'
                        }`}
                      >
                        <span className="font-semibold">
                          {verificationReport.overallPassed ? 'ALL CHECKS PASSED' : 'VERIFICATION FAILED'} ·{' '}
                          {verificationReport.passedCount}/{verificationReport.totalCount} · {verificationReport.totalDurationMs} ms
                        </span>
                        <span className="text-[11px] text-slate-400">
                          receipt {verificationReport.receiptSha256.slice(0, 18)}…
                        </span>
                      </div>

                      <div className="border border-white/10 bg-[#060c17] rounded-lg divide-y divide-white/5">
                        {verificationReport.checks.map((chk) => (
                          <div key={chk.id} className="px-4 py-3 flex items-start justify-between gap-4">
                            <div className="flex items-start gap-2.5 min-w-0">
                              {chk.passed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-white">
                                  <span className="font-mono text-slate-400 mr-2">{chk.id}</span>
                                  {chk.name}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono mt-0.5 break-all">
                                  {chk.detail}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                              {chk.durationMs} ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* ============================================================
                  TAB 5: HONEST IMPLEMENTATION SEQUENCE (v1.0 -> v2.0)
                 ============================================================ */}
              {activeTab === 'roadmap' && (
                <div className="space-y-4">
                  <div className="border border-white/10 bg-[#060c17] rounded-lg overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        AE.CRYSTAL.MERKLE.SEED Implementation Sequence
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        Unbuilt stages stay explicitly labeled NOT_YET_IMPLEMENTED
                      </span>
                    </div>
                    <div className="divide-y divide-white/5">
                      {snapshot.roadmap.map((row) => (
                        <div
                          key={row.version}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-baseline gap-3 min-w-0">
                            <span className="font-mono text-slate-400 w-9 shrink-0">v{row.version}</span>
                            <span className="font-mono font-semibold text-white shrink-0">
                              {row.deliverable}
                            </span>
                            <span className="text-slate-400 truncate">{row.completionCondition}</span>
                          </div>
                          <span
                            className={`font-mono text-[11px] shrink-0 ${
                              row.status === 'IMPLEMENTED_VERIFIED'
                                ? 'text-emerald-300'
                                : row.status === 'PARTIAL_FOUNDATION'
                                ? 'text-sky-300'
                                : 'text-slate-500'
                            }`}
                          >
                            {row.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
};
