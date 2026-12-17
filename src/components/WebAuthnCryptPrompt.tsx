import React, { useEffect, useState } from 'react';
import {
  Fingerprint,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Lock,
  CheckCircle2,
  X,
  Plus,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import {
  BiometricSupportInfo,
  CryptDecryptionGrant,
  WebAuthnStatusResponse,
  authenticateBiometricForCrypt,
  detectBiometricWebAuthnSupport,
  enrollBiometricPasskey,
  fetchCryptWebAuthnStatus,
  verifyCryptPassphraseFallback,
} from '../services/webauthnCrypt';

interface WebAuthnCryptPromptProps {
  open: boolean;
  bundleName: string;
  actionLabel: string;
  defaultPassphrase?: string;
  onCancel: () => void;
  onGranted: (grant: CryptDecryptionGrant) => void;
  addLog?: (entry: { level: string; message: string; phase?: string }) => void;
}

type PromptPhase =
  | 'idle'
  | 'enrolling'
  | 'challenging'
  | 'verifying'
  | 'granted';

export const WebAuthnCryptPrompt: React.FC<WebAuthnCryptPromptProps> = ({
  open,
  bundleName,
  actionLabel,
  defaultPassphrase,
  onCancel,
  onGranted,
  addLog,
}) => {
  const [support, setSupport] = useState<BiometricSupportInfo | null>(null);
  const [status, setStatus] = useState<WebAuthnStatusResponse | null>(null);
  const [phase, setPhase] = useState<PromptPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [deviceLabel, setDeviceLabel] = useState<string>('Sovereign Architect Touch ID / Face ID');
  const [showEnrollPanel, setShowEnrollPanel] = useState<boolean>(false);
  const [showFallbackPanel, setShowFallbackPanel] = useState<boolean>(false);
  const [fallbackPassphrase, setFallbackPassphrase] = useState<string>(defaultPassphrase || '');

  const normalizedBundle = bundleName.endsWith('.sparsebundle')
    ? bundleName
    : `${bundleName}.sparsebundle`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setInfoNotice(null);
    setPhase('idle');
    setFallbackPassphrase(defaultPassphrase || '');

    (async () => {
      const [sup, st] = await Promise.all([
        detectBiometricWebAuthnSupport(),
        fetchCryptWebAuthnStatus().catch(() => null),
      ]);
      if (cancelled) return;
      setSupport(sup);
      setStatus(st);
      if (st && st.enrolledCount === 0) {
        setShowEnrollPanel(true);
      } else {
        setShowEnrollPanel(false);
      }
      if (!sup.webauthnSupported || !sup.platformAuthenticatorAvailable) {
        setShowFallbackPanel(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, defaultPassphrase]);

  if (!open) return null;

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setPhase('enrolling');

    try {
      const result = await enrollBiometricPasskey(
        normalizedBundle,
        deviceLabel.trim() || 'Sovereign Seal Biometric Passkey'
      );
      addLog?.({
        level: 'success',
        phase: 'WEBAUTHN',
        message: `[WEBAUTHN] Enrolled platform biometric key "${result.credential.label}" (${result.credential.credentialId.slice(0, 12)}…) for ${normalizedBundle}.`,
      });
      const updated = await fetchCryptWebAuthnStatus();
      setStatus(updated);
      setShowEnrollPanel(false);
      setInfoNotice(
        `Passkey "${result.credential.label}" enrolled and sealed (${result.receipt?.receiptId || 'verified'}). Now click "Verify with Biometrics" to decrypt ${normalizedBundle}.`
      );
      setPhase('idle');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Biometric enrollment failed.';
      setError(msg);
      setShowFallbackPanel(true);
      addLog?.({
        level: 'warn',
        phase: 'WEBAUTHN',
        message: `[WEBAUTHN] Biometric enrollment declined or blocked: ${msg}`,
      });
      setPhase('idle');
    }
  };

  const handleBiometricVerify = async () => {
    setError(null);
    setInfoNotice(null);
    setPhase('challenging');

    try {
      const grant = await authenticateBiometricForCrypt(normalizedBundle);
      setPhase('granted');
      addLog?.({
        level: 'success',
        phase: 'WEBAUTHN',
        message: `[WEBAUTHN] Cryptographic SPKI signature verified (UV=true). Decryption grant issued for ${normalizedBundle} (Receipt ${grant.receiptId}).`,
      });
      onGranted(grant);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Biometric verification failed.';
      setError(msg);
      setShowFallbackPanel(true);
      addLog?.({
        level: 'error',
        phase: 'WEBAUTHN',
        message: `[WEBAUTHN] Decryption access denied for ${normalizedBundle}: ${msg}`,
      });
      setPhase('idle');
    }
  };

  const handlePassphraseFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setPhase('verifying');

    try {
      const grant = await verifyCryptPassphraseFallback(normalizedBundle, fallbackPassphrase);
      setPhase('granted');
      addLog?.({
        level: 'warn',
        phase: 'CRYPT FALLBACK',
        message: `[CRYPT] Non-biometric scrypt passphrase fallback verified for ${normalizedBundle} (Receipt ${grant.receiptId}).`,
      });
      onGranted(grant);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Passphrase verification failed.';
      setError(msg);
      addLog?.({
        level: 'error',
        phase: 'CRYPT FALLBACK',
        message: `[CRYPT] Fallback passphrase rejected: ${msg}`,
      });
      setPhase('idle');
    }
  };

  const isBusy = phase === 'enrolling' || phase === 'challenging' || phase === 'verifying';
  const hasEnrolledPasskeys = (status?.enrolledCount ?? 0) > 0;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="webauthn-crypt-prompt-title"
    >
      <div className="w-full max-w-xl rounded-xl bg-slate-950 border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-400 shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                Sovereign Seal · Biometric WebAuthn Gate
              </div>
              <h3
                id="webauthn-crypt-prompt-title"
                className="text-sm font-semibold text-white truncate"
              >
                {actionLabel} — {normalizedBundle}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Cancel biometric prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Hardware & Origin Truth Status */}
          <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Relying Party (RP ID):</span>
              <span className="text-cyan-300">{status?.rpId || window.location.hostname}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Platform Authenticator:</span>
              <span
                className={
                  support?.platformAuthenticatorAvailable ? 'text-emerald-400' : 'text-amber-300'
                }
              >
                {support === null
                  ? 'Probing…'
                  : support.platformAuthenticatorAvailable
                    ? 'AVAILABLE (UV=required)'
                    : 'UNAVAILABLE ON HOST'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Enrolled Sovereign Passkeys:</span>
              <span className="text-white tabular-nums">{status?.enrolledCount ?? 0}</span>
            </div>
            {support?.diagnostic && (
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/80 leading-relaxed font-sans">
                {support.diagnostic}
              </p>
            )}
          </div>

          {/* Feedback Banners */}
          {infoNotice && (
            <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoNotice}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Biometric Verification Section */}
          {hasEnrolledPasskeys && (
            <div className="p-4 rounded-lg bg-slate-900/50 border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                  Hardware Biometric Decryption Proof
                </span>
                <button
                  type="button"
                  onClick={() => setShowEnrollPanel((v) => !v)}
                  className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{showEnrollPanel ? 'Hide Enrollment' : 'Add Another Passkey'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {status?.credentials.slice(0, 3).map((cred) => (
                  <div
                    key={cred.credentialId}
                    className="px-3 py-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between text-[11px] font-mono"
                  >
                    <span className="text-slate-200 truncate">{cred.label}</span>
                    <span className="text-slate-500 shrink-0 ml-2 tabular-nums">
                      ID:{cred.credentialId.slice(0, 10)}… · uses:{cred.signCount}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleBiometricVerify}
                disabled={isBusy || !support?.webauthnSupported}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs font-mono flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {phase === 'challenging' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Awaiting OS Biometric Prompt & Signature Verification…</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-4 h-4" />
                    <span>Verify with Biometrics (Touch ID / Face ID / Windows Hello)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Biometric Passkey Enrollment Form */}
          {(showEnrollPanel || !hasEnrolledPasskeys) && (
            <form
              onSubmit={handleEnroll}
              className="p-4 rounded-lg bg-slate-900/50 border border-cyan-500/30 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {hasEnrolledPasskeys
                    ? 'Enroll Additional Biometric Passkey'
                    : 'Step 1 · Enroll Platform Biometric Passkey'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Binds a hardware-backed FIDO2 ES256/RS256 keypair inside your device Secure Enclave / TPM to gate
                decryption access to <code className="text-cyan-300">{normalizedBundle}</code>.
              </p>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">
                  Passkey Label
                </label>
                <input
                  type="text"
                  value={deviceLabel}
                  onChange={(e) => setDeviceLabel(e.target.value)}
                  placeholder="e.g. MacBook Pro Touch ID"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isBusy || !support?.webauthnSupported}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-semibold text-xs font-mono flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {phase === 'enrolling' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Invoking Native WebAuthn Enrollment…</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-4 h-4" />
                    <span>Enroll Biometric Passkey via WebAuthn</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Explicit, Honestly Labeled Server Passphrase Fallback */}
          <div className="border border-slate-800 rounded-lg bg-slate-900/30 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFallbackPanel((v) => !v)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
            >
              <span className="flex items-center gap-2">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Authorized Fallback: Server scrypt Passphrase (Non-Biometric)</span>
              </span>
              <span>{showFallbackPanel ? 'Hide' : 'Show'}</span>
            </button>

            {showFallbackPanel && (
              <form
                onSubmit={handlePassphraseFallback}
                className="px-4 pb-4 pt-2 border-t border-slate-800 space-y-3"
              >
                <div className="flex items-start gap-2 text-[11px] text-amber-200/90 bg-amber-950/30 border border-amber-500/30 rounded p-2.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Use only when hardware biometrics are unavailable or blocked by an embedded iframe policy. Grants
                    issued here are explicitly logged as <code>passphrase_fallback</code> (never mislabeled as biometric).
                    {status?.passphraseClaimed
                      ? ' Enter your previously claimed Crypt master passphrase.'
                      : ' First-time fallback setup: enter a 12+ character master passphrase to hash and bind via server scrypt.'}
                  </span>
                </div>
                <input
                  type="password"
                  value={fallbackPassphrase}
                  onChange={(e) => setFallbackPassphrase(e.target.value)}
                  placeholder="Enter 12+ character Crypt Master Passphrase…"
                  minLength={12}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={isBusy || fallbackPassphrase.trim().length < 12}
                  className="w-full py-2 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-slate-950 font-bold text-xs font-mono flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {phase === 'verifying' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying scrypt Digest on Server…</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Verify Passphrase Fallback & Decrypt</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>Grant TTL: 15 min · Memory-only Bearer token</span>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="text-slate-400 hover:text-white"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
