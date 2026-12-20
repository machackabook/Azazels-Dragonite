import React, { useState } from "react";
import { 
  Lock, 
  Unlock, 
  Fingerprint, 
  ShieldCheck, 
  HardDrive, 
  KeyRound, 
  Activity, 
  Terminal, 
  CheckCircle2, 
  AlertTriangle,
  RefreshCw
} from "lucide-react";
import { BiometricVaultManager, BiometricVaultSession } from "../services/biometricVaultService";

export const PandoraVaultPanel: React.FC = () => {
  const [session, setSession] = useState<BiometricVaultSession | null>(
    BiometricVaultManager.getSession()
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "crypto" | "stream">("overview");

  const handleBiometricMount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const activeSession = await BiometricVaultManager.authenticateAndMount();
      setSession(activeSession);
    } catch (err: any) {
      setErrorMsg(err?.message || "Biometric authentication failed or was cancelled.");
    } finally {
      setLoading(false);
    }
  };

  const handleUnmount = () => {
    BiometricVaultManager.unmount();
    setSession(null);
  };

  return (
    <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-6 shadow-2xl text-slate-100 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className={`p-3 rounded-lg ${session ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border border-amber-500/30"}`}>
            {session ? <Unlock className="w-6 h-6 animate-pulse" /> : <Lock className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-bold tracking-tight text-white">Pandora.sparsebundle</h2>
              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">APFS / AES-256-XTS</span>
            </div>
            <p className="text-sm text-slate-400">Sovereign Seal Cryptographic Vault & Biometric WebAuthn Mount Gateway</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <span className={`px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1.5 ${
            session ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
          }`}>
            <span className={`w-2 h-2 rounded-full ${session ? "bg-emerald-400 animate-ping" : "bg-rose-400"}`}></span>
            <span>{session ? "MOUNTED (SECURE ENCLAVE)" : "LOCKED (UNMOUNTED)"}</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 mt-4 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "overview" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          Volume Overview
        </button>
        <button
          onClick={() => setActiveTab("crypto")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "crypto" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          AES-256 & WebAuthn Token
        </button>
        <button
          onClick={() => setActiveTab("stream")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "stream" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          Mount Stream Log
        </button>
      </div>

      {/* Content Area */}
      <div className="mt-6">
        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-sm flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!session ? (
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-8 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 mx-auto bg-cyan-500/10 border border-cyan-500/30 rounded-2xl flex items-center justify-center text-cyan-400 shadow-inner">
                <Fingerprint className="w-8 h-8 animate-pulse" />
              </div>
              <h3 className="text-lg font-semibold text-white">Biometric WebAuthn Verification Required</h3>
              <p className="text-sm text-slate-400">
                Authenticate with Touch ID, Face ID, or a FIDO2 hardware security key to derive the AES-256-XTS master key and mount <code className="text-cyan-400">Pandora.sparsebundle</code> at <code className="text-cyan-400">/Volumes/Pandora_Secure</code>.
              </p>
              <div className="pt-2">
                <button
                  onClick={handleBiometricMount}
                  disabled={loading}
                  className="w-full py-3 px-6 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold rounded-xl shadow-lg shadow-cyan-500/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>Verifying Biometric Token & Mounting...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      <span>Authenticate Biometric & Mount Volume</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                FIDO2 / WebAuthn Level 3 High-Assurance Security Enclave protocol enabled.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {activeTab === "overview" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-sm mb-1">
                    <span>Virtual Capacity</span>
                    <HardDrive className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="text-2xl font-bold text-white">256.00 GB</div>
                  <div className="text-xs text-emerald-400 mt-1">Sparse Bundle APFS Container</div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-sm mb-1">
                    <span>Mount Point</span>
                    <Terminal className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="text-lg font-mono font-semibold text-cyan-300 truncate">{session.mountPath}</div>
                  <div className="text-xs text-slate-400 mt-1">Read / Write Permitted</div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-sm mb-1">
                    <span>Encryption Cipher</span>
                    <KeyRound className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="text-xl font-bold text-white">{session.cipher}</div>
                  <div className="text-xs text-emerald-400 mt-1">Hardware Enclave Verified</div>
                </div>
              </div>
            )}

            {activeTab === "crypto" && (
              <div className="bg-slate-950/60 border border-slate-800 p-5 rounded-xl space-y-4 font-mono text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800 text-slate-400">
                  <span>Cryptographic Parameter</span>
                  <span>Value / Hash Status</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-300">Key ID / Derivation Seed</span>
                  <span className="text-cyan-400 bg-slate-900 px-2 py-1 rounded">{session.keyId}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-300">WebAuthn Credential ID</span>
                  <span className="text-emerald-400 bg-slate-900 px-2 py-1 rounded truncate max-w-xs">{session.credentialId}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-300">Mount Timestamp</span>
                  <span className="text-slate-200">{session.mountedAt}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-300">Block Count</span>
                  <span className="text-slate-200">{session.totalBlocks.toLocaleString()} blocks (4KB sector)</span>
                </div>
              </div>
            )}

            {activeTab === "stream" && (
              <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>[2026-12-19T21:12:02Z] Sovereign Seal: WebAuthn challenge generated (32 bytes).</span>
                </div>
                <div className="text-cyan-300 flex items-center space-x-2">
                  <Activity className="w-4 h-4" />
                  <span>[2026-12-19T21:12:03Z] Platform Authenticator (TouchID/FaceID) assertion verified successfully.</span>
                </div>
                <div className="text-emerald-400 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>[2026-12-19T21:12:03Z] AES-256-XTS master key derived via HKDF-SHA256.</span>
                </div>
                <div className="text-emerald-400 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>[2026-12-19T21:12:03Z] Pandora.sparsebundle successfully attached and mounted at /Volumes/Pandora_Secure.</span>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-slate-800">
              <button
                onClick={handleUnmount}
                className="px-5 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-semibold rounded-xl text-sm transition-colors flex items-center space-x-2"
              >
                <Lock className="w-4 h-4" />
                <span>Unmount Volume & Lock Vault</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
