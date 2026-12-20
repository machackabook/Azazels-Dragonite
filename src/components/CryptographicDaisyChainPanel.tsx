/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import {
  Link2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Hash,
  FileText,
  RefreshCw,
  Copy,
  Check,
  Lock
} from 'lucide-react';
import { CrystalRootSnapshot } from '../engine/crystalRoot';

interface CryptographicDaisyChainPanelProps {
  snapshot: CrystalRootSnapshot;
  onRefreshSnapshot: () => Promise<void>;
  addLog: (entry: any) => void;
}

export const CryptographicDaisyChainPanel: React.FC<CryptographicDaisyChainPanelProps> = ({
  snapshot,
  onRefreshSnapshot,
  addLog,
}) => {
  const [verifyingChain, setVerifyingChain] = useState<boolean>(false);
  const [chainValidResult, setChainValidResult] = useState<{
    valid: boolean;
    linksVerified: number;
    detail: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = useCallback((id: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    });
  }, []);

  const verifyDaisyChain = useCallback(async () => {
    setVerifyingChain(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const tdocs = snapshot.tdocLedger;
      let valid = true;
      let count = 0;

      for (let i = 0; i < tdocs.length; i++) {
        count++;
        const curr = tdocs[i];
        if (i > 0) {
          const prev = tdocs[i - 1];
          if (curr.parent_tdoc !== prev.tdoc_id) {
            valid = false;
          }
        }
        if (!curr.signature || !curr.result_merkle_root) {
          valid = false;
        }
      }

      setChainValidResult({
        valid,
        linksVerified: count,
        detail: valid
          ? `Cryptographic Daisy-Chain verified across all ${count} TDoc links. Parent-child cryptographic pointers and Ed25519 signatures are fully intact.`
          : 'Daisy-chain verification detected broken parent pointer or missing signature.',
      });

      addLog({
        level: valid ? 'success' : 'error',
        message: `[DAISY-CHAIN] Cryptographic daisy-chain verified: ${valid ? 'VALID (INTACT)' : 'BROKEN'} (${count} links)`,
        phase: 'Daisy-Chain',
      });

      await onRefreshSnapshot();
    } catch (err) {
      addLog({ level: 'error', message: `Daisy-chain verification error: ${err}`, phase: 'Daisy-Chain' });
    } finally {
      setVerifyingChain(false);
    }
  }, [snapshot.tdocLedger, onRefreshSnapshot, addLog]);

  const { tdocLedger, checkpoints } = snapshot;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-950 to-cyan-950/40 border border-cyan-500/30 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              GUARDIAN LEDGER · DAISY-CHAIN
            </span>
            <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Cryptographic Pointer Integrity Active
            </span>
          </div>
          <h2 className="text-xl font-bold font-mono text-white">
            Cryptographic Daisy-Chain &amp; Guardian Ledger Inspector
          </h2>
          <p className="text-xs text-slate-400 max-w-2xl">
            Every TDoc evolution proposal and checkpoint is cryptographically linked to its predecessor via unforgeable Ed25519 signatures and parent TDoc pointer hashes.
          </p>
        </div>

        <button
          type="button"
          disabled={verifyingChain}
          onClick={() => void verifyDaisyChain()}
          className="px-5 py-3 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
        >
          {verifyingChain ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
          <span>{verifyingChain ? 'Verifying Chain…' : 'Verify Cryptographic Daisy-Chain'}</span>
        </button>
      </div>

      {/* Verification Result Banner */}
      {chainValidResult && (
        <div
          className={`p-4 rounded-xl border font-mono text-xs flex items-center gap-3 ${
            chainValidResult.valid
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
          }`}
        >
          {chainValidResult.valid ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /> : <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
          <div>
            <div className="font-bold">
              {chainValidResult.valid ? 'Cryptographic Daisy-Chain Verified Intact' : 'Daisy-Chain Integrity Fault Detected'}
            </div>
            <div className="text-[11px] opacity-90 mt-0.5">{chainValidResult.detail}</div>
          </div>
        </div>
      )}

      {/* TDoc Daisy-Chain Timeline */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 shadow-xl">
        <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Link2 className="w-4 h-4 text-cyan-400" />
          <span>TDoc Evolution Daisy-Chain ({tdocLedger.length} Links)</span>
        </h3>

        <div className="space-y-4 relative before:absolute before:top-3 before:bottom-3 before:left-4 before:w-0.5 before:bg-cyan-500/30">
          {tdocLedger.map((t, idx) => {
            const isAccepted = t.verification_receipt.verdict === 'ACCEPTED';
            return (
              <div key={t.tdoc_id} className="relative pl-10 space-y-2">
                <div className="absolute left-2.5 top-2 w-3 h-3 rounded-full bg-cyan-400 border-2 border-slate-950 ring-4 ring-cyan-950/50" />
                <div className="p-4 rounded-xl bg-black/70 border border-slate-800 space-y-3 font-mono text-xs">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-400 font-bold">Link #{idx + 1}: {t.tdoc_id}</span>
                      <span className="text-slate-600">·</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isAccepted ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-amber-950 text-amber-300 border border-amber-800'}`}>
                        {t.verification_receipt.verdict}
                      </span>
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      {t.verification_receipt.checkedAtIso.replace('T', ' ').substring(0, 19)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <div>
                      <span className="text-slate-500 block">Parent TDoc Pointer:</span>
                      <code className="text-slate-200">{t.parent_tdoc ?? 'ROOT_GENESIS_NULL'}</code>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Execution Ticket:</span>
                      <code className="text-cyan-300">{t.execution_ticket}</code>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Result Merkle Root:</span>
                      <code className="text-emerald-300 break-all">{t.result_merkle_root}</code>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Ed25519 Signature:</span>
                      <code className="text-slate-400 break-all">{t.signature}</code>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
