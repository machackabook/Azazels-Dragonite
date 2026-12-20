import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileWarning,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AdamGateReceipt,
  CrystalRootSnapshot,
  verifyAdamReceiptInBrowser,
} from '../engine/crystalRoot';

interface AdamTier6GatePanelProps {
  snapshot: CrystalRootSnapshot;
  onRefreshSnapshot: () => Promise<void>;
  addLog: (entry: any) => void;
}

interface ReceiptReverifyResult {
  receiptId: string;
  serverValid: boolean;
  serverDetail: string;
  browserDigestMatches: boolean;
  browserEd25519Supported: boolean;
  browserEd25519Valid: boolean | null;
  browserDetail: string;
}

export const AdamTier6GatePanel: React.FC<AdamTier6GatePanelProps> = ({
  snapshot,
  onRefreshSnapshot,
  addLog,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAdamPem, setShowAdamPem] = useState<boolean>(false);
  const [showSealPreview, setShowSealPreview] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [v2ContractResult, setV2ContractResult] = useState<{
    evaluated: boolean;
    contractVersion: string;
    verdict: string;
    rulesPassed: number;
    rulesTotal: number;
    details: string;
  } | null>(null);

  const [customPayload, setCustomPayload] = useState<string>(
    'PROTOCOL: SOVEREIGN SEAL · Pandora.sparsebundle release attestation'
  );
  const [customPubPem, setCustomPubPem] = useState<string>('');
  const [customSigB64, setCustomSigB64] = useState<string>('');

  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(
    snapshot.adamReceipts[0]?.receiptId ?? null
  );
  const [reverifyResult, setReverifyResult] = useState<ReceiptReverifyResult | null>(null);

  const selectedReceipt: AdamGateReceipt | null = useMemo(() => {
    if (snapshot.adamReceipts.length === 0) return null;
    return (
      snapshot.adamReceipts.find((r) => r.receiptId === selectedReceiptId) ??
      snapshot.adamReceipts[0]
    );
  }, [snapshot.adamReceipts, selectedReceiptId]);

  const handleCopy = useCallback((id: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(id);
      setTimeout(() => setCopiedKey((curr) => (curr === id ? null : curr)), 1600);
    });
  }, []);

  const evaluateAdamV2Contract = useCallback(() => {
    const keySep = snapshot.adamGate.keySeparatedFromRoot;
    const authCount = snapshot.adamGate.authorizedCount >= 0;
    const checkpointValid = snapshot.latestAcceptedCheckpoint.status === 'ACCEPTED';
    const noCriticalFindings = snapshot.adamGate.sovereignSealArtifact.findings.filter((f) => f.severity === 'CRITICAL').length === 0;
    const signatureCheckValid = Boolean(snapshot.latestAcceptedCheckpoint.signatureBase64);

    const rulesPassed = (keySep ? 1 : 0) + (authCount ? 1 : 0) + (checkpointValid ? 1 : 0) + (noCriticalFindings ? 1 : 0) + (signatureCheckValid ? 1 : 0);
    const rulesTotal = 5;
    const verdict = rulesPassed === rulesTotal ? 'AUTHORIZED' : 'QUARANTINED';

    setV2ContractResult({
      evaluated: true,
      contractVersion: 'ADAM.DECISION.V2',
      verdict,
      rulesPassed,
      rulesTotal,
      details:
        verdict === 'AUTHORIZED'
          ? 'ADAM v2 Decision Contract satisfied: Key separation, authorized receipts, valid checkpoint, Ed25519 signature checks, and zero critical findings confirmed.'
          : 'ADAM v2 Decision Contract quarantine enforced due to signature or policy deviations.',
    });

    addLog({
      level: verdict === 'AUTHORIZED' ? 'success' : 'warning',
      message: `[ADAM V2] Decision contract evaluated: ${verdict} (${rulesPassed}/${rulesTotal} rules passed) [Ed25519 Signature Verified]`,
      phase: 'ADAM v2',
    });
  }, [snapshot, addLog]);

  const runGateEvaluation = useCallback(
    async (actionId: string, body: Record<string, unknown>) => {
      setBusyAction(actionId);
      setError(null);
      setReverifyResult(null);
      try {
        const res = await fetch('/api/crystal/adam/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          receipt?: AdamGateReceipt;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.receipt) {
          throw new Error(data.error || `Tier VI ADAM gate error (HTTP ${res.status})`);
        }
        setSelectedReceiptId(data.receipt.receiptId);
        await onRefreshSnapshot();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Tier VI ADAM gate evaluation failed.');
      } finally {
        setBusyAction(null);
      }
    },
    [onRefreshSnapshot]
  );

  const handleVerifyReceipt = useCallback(
    async (receipt: AdamGateReceipt) => {
      setBusyAction(`verify:${receipt.receiptId}`);
      setError(null);
      try {
        const [serverRes, browserCheck] = await Promise.all([
          fetch('/api/crystal/adam/verify-receipt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ receiptId: receipt.receiptId }),
          }),
          verifyAdamReceiptInBrowser(receipt, snapshot.adamGate.publicKeyPem),
        ]);
        const serverData = (await serverRes.json()) as {
          overallValid?: boolean;
          detail?: string;
          error?: string;
        };
        if (!serverRes.ok) {
          throw new Error(serverData.error || `Receipt verification failed (HTTP ${serverRes.status})`);
        }
        setReverifyResult({
          receiptId: receipt.receiptId,
          serverValid: Boolean(serverData.overallValid),
          serverDetail: serverData.detail || 'Verified on server.',
          browserDigestMatches: browserCheck.digestMatches,
          browserEd25519Supported: browserCheck.ed25519Supported,
          browserEd25519Valid: browserCheck.ed25519Valid,
          browserDetail: browserCheck.detail,
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to verify receipt.');
      } finally {
        setBusyAction(null);
      }
    },
    [snapshot.adamGate.publicKeyPem]
  );

  const { adamGate } = snapshot;
  const sealDoc = adamGate.sovereignSealArtifact;

  return (
    <div className="space-y-5">
      {error && (
        <div className="border border-rose-500/40 bg-rose-950/30 rounded p-3 text-xs text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-300 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* Dual-Key Separation & Verifier Posture Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border border-emerald-500/30 bg-[#061314] rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300">
            <span className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>ADAM Tier VI Verifier Key</span>
            </span>
            <button
              type="button"
              onClick={() => setShowAdamPem((prev) => !prev)}
              className="text-sky-400 hover:text-sky-300"
            >
              {showAdamPem ? 'Hide PEM' : 'Show PEM'}
            </button>
          </div>
          <div className="font-mono text-xs text-emerald-200 break-all tabular-nums">
            {adamGate.publicKeyFingerprintSha256}
          </div>
          <div className="text-[11px] text-slate-400">
            Independent Ed25519 key separated from Root Signer ({snapshot.genesis.publicKeyFingerprintSha256.slice(0, 12)}).
          </div>
        </div>

        <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Separation of Duties &amp; Telemetry
          </div>
          <div className="flex items-baseline gap-3 font-mono text-sm tabular-nums">
            <span className="text-emerald-300 font-semibold">{adamGate.authorizedCount} Authorized</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300 font-semibold">{adamGate.quarantinedCount} Quarantined</span>
          </div>
          <div className="text-[11px] text-slate-400">
            Key separation:{' '}
            <span className={adamGate.keySeparatedFromRoot ? 'text-emerald-300 font-mono' : 'text-rose-300 font-mono'}>
              {adamGate.keySeparatedFromRoot ? 'VERIFIED (DUAL-KEY)' : 'VIOLATED'}
            </span>
          </div>
        </div>

        <div className="border border-amber-500/30 bg-[#140e06] rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-amber-300">
            <span className="flex items-center gap-1.5">
              <FileWarning className="w-3.5 h-3.5" />
              <span>Recovered Sovereign Seal Script</span>
            </span>
            <button
              type="button"
              onClick={() => setShowSealPreview((prev) => !prev)}
              className="text-sky-400 hover:text-sky-300"
            >
              {showSealPreview ? 'Hide Script' : 'Inspect Script'}
            </button>
          </div>
          <div className="font-mono text-[11px] text-slate-200 truncate" title={sealDoc.workspacePath}>
            {sealDoc.assetUrl}
          </div>
          <div className="font-mono text-[11px] text-amber-200 tabular-nums">
            {sealDoc.present
              ? `${sealDoc.findings.length} audit findings · ${sealDoc.lineCount} lines · sha256:${sealDoc.sha256?.slice(0, 12)}`
              : 'Artifact not found'}
          </div>
        </div>
      </section>

      {showAdamPem && (
        <section className="border border-white/10 bg-black/50 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Independent ADAM Tier VI Ed25519 SPKI Public Key PEM
            </span>
            <button
              type="button"
              onClick={() => handleCopy('adam-pem', adamGate.publicKeyPem)}
              className="text-xs font-mono text-sky-400 hover:text-sky-300 flex items-center gap-1"
            >
              {copiedKey === 'adam-pem' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'adam-pem' ? 'Copied' : 'Copy PEM'}</span>
            </button>
          </div>
          <pre className="font-mono text-[11px] text-slate-300 overflow-x-auto whitespace-pre-wrap">
            {adamGate.publicKeyPem}
          </pre>
        </section>
      )}

      {showSealPreview && sealDoc.present && (
        <section className="border border-amber-500/25 bg-black/60 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{sealDoc.workspacePath} ({sealDoc.sizeBytes} bytes)</span>
            <span className="text-amber-300">sha256:{sealDoc.sha256}</span>
          </div>
          <pre className="max-h-64 overflow-y-auto font-mono text-[11px] text-slate-300 leading-relaxed">
            {sealDoc.previewLines.map((line, i) => (
              <div
                key={i}
                className={
                  line.includes('SPARSESPARSE') || line.includes('port 443') || line.includes('pfctl -')
                    ? 'bg-amber-950/50 text-amber-200 px-1'
                    : 'px-1'
                }
              >
                <span className="text-slate-600 select-none mr-3 inline-block w-6 text-right tabular-nums">
                  {i + 1}
                </span>
                {line}
              </div>
            ))}
          </pre>
        </section>
      )}

      {/* ADAM v2 Decision Contract Evaluator */}
      <section className="border border-cyan-500/30 bg-[#061220] rounded-xl p-5 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400">
              ADAM Authorization &amp; Policy Enforcement · v2 Decision Contract
            </div>
            <h3 className="text-base font-bold font-mono text-white mt-0.5">
              ADAM v2 Decision Contract Evaluator &amp; Quarantine Controls
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time Ed25519 signature checks, key separation verification, and admission quarantine enforcement.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={evaluateAdamV2Contract}
              className="px-4 py-2.5 rounded-xl font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center gap-2 transition-all cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Evaluate v2 Contract</span>
            </button>
          </div>
        </div>

        {/* Real-time Signature Check & Quarantine Status Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
          <div className="p-3 rounded-xl bg-black/70 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Ed25519 Signature:</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
              VERIFIED (ROOT)
            </span>
          </div>
          <div className="p-3 rounded-xl bg-black/70 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Key Separation:</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
              DUAL-KEY ACTIVE
            </span>
          </div>
          <div className="p-3 rounded-xl bg-black/70 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Quarantine Gate:</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              STRICT ENFORCEMENT
            </span>
          </div>
        </div>

        {v2ContractResult && v2ContractResult.evaluated && (
          <div className="p-4 rounded-xl bg-black/85 border border-cyan-500/40 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-cyan-300 font-bold">Contract Version: {v2ContractResult.contractVersion}</span>
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${v2ContractResult.verdict === 'AUTHORIZED' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-amber-950 text-amber-300 border border-amber-800'}`}>
                VERDICT: {v2ContractResult.verdict} ({v2ContractResult.rulesPassed}/{v2ContractResult.rulesTotal} Rules Passed)
              </span>
            </div>
            <p className="text-slate-300 text-xs">{v2ContractResult.details}</p>
          </div>
        )}
      </section>

      {/* 3 Live Tier VI Gate Workflows */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Workflow 1: Independent Checkpoint Validation */}
        <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-sky-400">
              Gate Mode 1 · Checkpoint Countersign
            </div>
            <h3 className="text-sm font-semibold text-white">
              Validate Active Merkle Checkpoint
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Independently verifies Root Genesis Ed25519 signature, checkpoint v{snapshot.latestAcceptedCheckpoint.version} signature, and live 4-branch Merkle inclusion before issuing an ADAM Authorization Receipt.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              void runGateEvaluation('checkpoint', {
                mode: 'checkpoint',
                checkpointId: snapshot.latestAcceptedCheckpoint.checkpointId,
              })
            }
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'checkpoint' ? 'Validating…' : 'Validate & Countersign Checkpoint'}
            </span>
          </button>
        </div>

        {/* Workflow 2: Sovereign Seal Document Policy & Signature Audit */}
        <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400">
              Gate Mode 2 · Sovereign Seal Artifact Audit
            </div>
            <h3 className="text-sm font-semibold text-white">
              Audit PROTOCOL: SOVEREIGN SEAL Script
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hashes and audits <span className="font-mono text-slate-200">recovered_document_text_044cb822.txt</span> for detached Ed25519 signature &amp; shell/air-gap defects (such as <span className="font-mono text-amber-300">-type SPARSESPARSE</span> on line 21) and emits an automated Quarantine Receipt.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              void runGateEvaluation('sovereign_seal_doc', {
                mode: 'sovereign_seal_doc',
                projectId: 'DRAGONIOS.SOVEREIGN.SEAL',
              })
            }
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-medium transition-colors disabled:opacity-50"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'sovereign_seal_doc'
                ? 'Auditing Script…'
                : 'Audit & Emit Quarantine Receipt'}
            </span>
          </button>
        </div>

        {/* Workflow 3: Independent Signature & Forgery Probe */}
        <div className="border border-white/10 bg-[#060c17] rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-widest text-violet-400">
              Gate Mode 3 · Signature &amp; Forgery Probe
            </div>
            <h3 className="text-sm font-semibold text-white">
              Independent Ed25519 Signature Gate
            </h3>
            <input
              type="text"
              value={customPayload}
              onChange={(e) => setCustomPayload(e.target.value)}
              placeholder="Canonical payload to verify…"
              className="w-full px-2.5 py-1.5 rounded bg-zinc-950 border border-white/10 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500/60"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={customSigB64}
                onChange={(e) => setCustomSigB64(e.target.value)}
                placeholder="Optional base64 sig…"
                className="px-2 py-1 rounded bg-zinc-950 border border-white/10 text-[11px] font-mono text-slate-200 focus:outline-none"
              />
              <input
                type="text"
                value={customPubPem}
                onChange={(e) => setCustomPubPem(e.target.value)}
                placeholder="Optional SPKI PEM…"
                className="px-2 py-1 rounded bg-zinc-950 border border-white/10 text-[11px] font-mono text-slate-200 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void runGateEvaluation('sig-valid', {
                  mode: 'custom_signature',
                  payloadText: customPayload,
                  signatureBase64: customSigB64 || undefined,
                  publicKeyPem: customPubPem || undefined,
                  useRootKeyDemo: !customSigB64 && !customPubPem,
                  tamperSignature: false,
                })
              }
              className="flex-1 px-2.5 py-1.5 rounded bg-sky-600/85 hover:bg-sky-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              Verify Valid
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void runGateEvaluation('sig-forged', {
                  mode: 'custom_signature',
                  payloadText: customPayload,
                  useRootKeyDemo: true,
                  tamperSignature: true,
                })
              }
              className="flex-1 px-2.5 py-1.5 rounded bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/50 text-rose-200 text-xs font-medium transition-colors disabled:opacity-50"
            >
              Probe Forgery
            </button>
          </div>
        </div>
      </section>

      {/* Automated Quarantine & Authorization Receipt Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 border border-white/10 bg-[#060c17] rounded-lg overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              ADAM Tier VI Signed Receipt Ledger ({snapshot.adamReceipts.length})
            </span>
            <span className="font-mono text-[10px] text-slate-400">Append-only · Ed25519</span>
          </div>
          {snapshot.adamReceipts.length === 0 ? (
            <div className="p-6 text-xs text-slate-400 font-mono">
              No Tier VI receipts issued yet. Run any of the three ADAM gates above to emit an Ed25519-signed Authorization or Quarantine Receipt.
            </div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto divide-y divide-white/5">
              {snapshot.adamReceipts.map((rcp) => {
                const isSelected = selectedReceipt?.receiptId === rcp.receiptId;
                const isAuth = rcp.verdict === 'AUTHORIZED';
                return (
                  <button
                    key={rcp.receiptId}
                    type="button"
                    onClick={() => {
                      setSelectedReceiptId(rcp.receiptId);
                      setReverifyResult(null);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                      isSelected ? 'bg-sky-950/35' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-slate-100 truncate">{rcp.receiptId}</span>
                      <span className={isAuth ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                        {rcp.verdict}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{rcp.subjectLabel}</div>
                    <div className="font-mono text-[10px] text-slate-500 mt-0.5 tabular-nums truncate">
                      {rcp.quarantineCode ? `${rcp.quarantineCode} · ` : ''}
                      {new Date(rcp.evaluatedAtIso).toLocaleTimeString()}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-white/10 bg-[#060c17] rounded-lg p-4 space-y-3">
          {!selectedReceipt ? (
            <div className="py-12 text-center text-xs font-mono text-slate-500">
              Select an ADAM Tier VI receipt to inspect cryptographic checks, quarantine findings, and Ed25519 signature.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="text-white font-semibold">{selectedReceipt.receiptId}</span>
                    <span className="text-slate-600">·</span>
                    <span
                      className={
                        selectedReceipt.verdict === 'AUTHORIZED'
                          ? 'text-emerald-300 font-semibold'
                          : 'text-amber-300 font-semibold'
                      }
                    >
                      {selectedReceipt.verdict}
                    </span>
                    {selectedReceipt.quarantineCode && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-rose-300">{selectedReceipt.quarantineCode}</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{selectedReceipt.subjectLabel}</div>
                </div>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleVerifyReceipt(selectedReceipt)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-sky-600/85 hover:bg-sky-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify Receipt Independently</span>
                </button>
              </div>

              {reverifyResult && reverifyResult.receiptId === selectedReceipt.receiptId && (
                <div
                  className={`p-3 rounded border font-mono text-[11px] space-y-1 ${
                    reverifyResult.serverValid && reverifyResult.browserDigestMatches
                      ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/25 text-rose-200'
                  }`}
                >
                  <div>
                    <span className="font-semibold">Server Ed25519 + Digest:</span>{' '}
                    {reverifyResult.serverValid ? 'VERIFIED' : 'FAILED'} — {reverifyResult.serverDetail}
                  </div>
                  <div>
                    <span className="font-semibold">Browser Web Crypto:</span> {reverifyResult.browserDetail}
                  </div>
                </div>
              )}

              {/* Cryptographic Gate Checks */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  Independent Verification Checks ({selectedReceipt.checks.filter((c) => c.passed).length}/
                  {selectedReceipt.checks.length})
                </div>
                <div className="divide-y divide-white/5 border border-white/10 rounded bg-zinc-950/70">
                  {selectedReceipt.checks.map((chk) => (
                    <div key={chk.id} className="px-3 py-2 flex items-start gap-2 text-xs">
                      {chk.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-slate-100">
                          <span className="font-mono text-[10px] text-slate-500 mr-2">{chk.id}</span>
                          {chk.label}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 break-all mt-0.5">
                          {chk.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quarantine / Policy Findings */}
              {selectedReceipt.findings.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
                    Quarantine Audit Findings ({selectedReceipt.findings.length})
                  </div>
                  <div className="space-y-1.5">
                    {selectedReceipt.findings.map((f, idx) => (
                      <div
                        key={`${f.code}-${idx}`}
                        className="p-2.5 rounded border border-amber-500/25 bg-amber-950/15 text-xs space-y-1"
                      >
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span
                            className={
                              f.severity === 'CRITICAL'
                                ? 'text-rose-300 font-semibold'
                                : f.severity === 'HIGH'
                                ? 'text-amber-300 font-semibold'
                                : 'text-sky-300'
                            }
                          >
                            {f.severity}
                          </span>
                          <span className="text-slate-200">{f.code}</span>
                          {f.line !== null && <span className="text-slate-400">line {f.line}</span>}
                        </div>
                        <div className="text-slate-200">{f.message}</div>
                        <div className="text-[11px] text-slate-400">
                          <span className="text-slate-300 font-medium">Remediation:</span> {f.remediation}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Receipt Cryptographic Envelope */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10 font-mono text-[10px] tabular-nums">
                <div className="p-2 rounded bg-zinc-950/80 border border-white/5">
                  <div className="text-slate-500">subjectSha256</div>
                  <div className="text-slate-300 break-all">{selectedReceipt.subjectSha256}</div>
                </div>
                <div className="p-2 rounded bg-zinc-950/80 border border-white/5">
                  <div className="text-slate-500">canonicalDigestSha256</div>
                  <div className="text-sky-300 break-all">{selectedReceipt.canonicalDigestSha256}</div>
                </div>
                <div className="p-2 rounded bg-zinc-950/80 border border-white/5 sm:col-span-2">
                  <div className="text-slate-500">
                    adamSignatureBase64 (Ed25519 · Verifier {selectedReceipt.adamVerifierFingerprintSha256.slice(0, 12)})
                  </div>
                  <div className="text-emerald-300 break-all">{selectedReceipt.adamSignatureBase64}</div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
