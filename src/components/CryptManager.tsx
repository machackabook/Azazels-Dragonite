import React, { useState } from 'react';
import { 
  HardDrive, 
  Lock, 
  Unlock, 
  Key, 
  RefreshCw, 
  Copy, 
  Check, 
  FileText, 
  FolderPlus, 
  ShieldCheck, 
  Trash2, 
  Eye, 
  FileCheck,
  Fingerprint,
  ShieldAlert
} from 'lucide-react';
import { CryptConfig, CryptState, VaultFile, HostTelemetry } from '../types/protocol';
import { generateHdiutilCommand } from '../services/sovereignProtocol';
import { WebAuthnCryptPrompt } from './WebAuthnCryptPrompt';
import {
  CryptDecryptionGrant,
  revokeCryptDecryptionGrant,
} from '../services/webauthnCrypt';

interface CryptManagerProps {
  config: CryptConfig;
  setConfig: React.Dispatch<React.SetStateAction<CryptConfig>>;
  state: CryptState;
  setState: React.Dispatch<React.SetStateAction<CryptState>>;
  vaultFiles: VaultFile[];
  setVaultFiles: React.Dispatch<React.SetStateAction<VaultFile[]>>;
  telemetry: HostTelemetry;
  setTelemetry: React.Dispatch<React.SetStateAction<HostTelemetry>>;
  onMountToggle: () => void;
  addLog: (entry: any) => void;
}

export const CryptManager: React.FC<CryptManagerProps> = ({
  config,
  setConfig,
  state,
  setState,
  vaultFiles,
  setVaultFiles,
  telemetry,
  setTelemetry,
  onMountToggle,
  addLog,
}) => {
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [newFileName, setNewFileName] = useState<string>('');
  const [newFileContent, setNewFileContent] = useState<string>('');
  const [newFileClass, setNewFileClass] = useState<VaultFile['classification']>('RESTRICTED');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<VaultFile | null>(null);

  // Ephemeral memory-only server-verified decryption grant for Pandora.sparsebundle
  const [decryptionGrant, setDecryptionGrant] = useState<CryptDecryptionGrant | null>(null);
  const [pendingGateAction, setPendingGateAction] = useState<
    | { kind: 'create_and_mount' }
    | { kind: 'mount' }
    | { kind: 'inspect_file'; file: VaultFile }
    | { kind: 'manage_passkey' }
    | null
  >(null);

  const hasValidGrant = Boolean(
    decryptionGrant && Date.parse(decryptionGrant.expiresAtIso) > Date.now()
  );

  const command = generateHdiutilCommand(config);

  const generatePassphrase = () => {
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+';
    let pass = '';
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    for (let i = 0; i < 32; i++) {
      pass += charset[array[i] % charset.length];
    }
    setConfig((prev) => ({ ...prev, passphrase: pass }));
  };

  const copyCommand = () => {
    navigator.clipboard.writeText(command);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const copyKey = () => {
    if (config.passphrase) {
      navigator.clipboard.writeText(config.passphrase);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const executeCreateCrypt = (grant: CryptDecryptionGrant) => {
    setState((prev) => ({
      ...prev,
      isCreated: true,
      isMounted: true,
      lastMountedAt: new Date().toLocaleTimeString(),
    }));
    setTelemetry((prev) => ({
      ...prev,
      cryptStatus: 'MOUNTED_SECURE',
      autonomyIndex: Math.max(prev.autonomyIndex, 75),
    }));
    addLog({
      level: 'cmd',
      message: `$ ${command}`,
      phase: 'PHASE 1',
    });
    addLog({
      level: 'success',
      message: `[SUCCESS] '${config.bundleName}.sparsebundle' created and mounted at /Volumes/${config.bundleName} (${grant.authMethod}, receipt ${grant.receiptId}).`,
      phase: 'PHASE 1',
    });
  };

  const handleCreateCryptClick = () => {
    if (hasValidGrant && decryptionGrant) {
      executeCreateCrypt(decryptionGrant);
      return;
    }
    setPendingGateAction({ kind: 'create_and_mount' });
  };

  const handleMountButtonClick = async () => {
    if (state.isMounted) {
      // Unmounting & locking revokes the server decryption grant immediately
      await revokeCryptDecryptionGrant(decryptionGrant?.token);
      setDecryptionGrant(null);
      setSelectedFile(null);
      onMountToggle();
      addLog({
        level: 'info',
        message: `[WEBAUTHN] Decryption grant revoked and ${config.bundleName}.sparsebundle locked.`,
        phase: 'WEBAUTHN',
      });
      return;
    }

    if (hasValidGrant) {
      onMountToggle();
      return;
    }

    // Require Biometric WebAuthn prompt before unlocking & decrypting Pandora.sparsebundle
    setPendingGateAction({ kind: 'mount' });
  };

  const handleInspectFileClick = (file: VaultFile) => {
    if (hasValidGrant) {
      setSelectedFile(file);
      return;
    }
    setPendingGateAction({ kind: 'inspect_file', file });
  };

  const handleWebAuthnGranted = (grant: CryptDecryptionGrant) => {
    setDecryptionGrant(grant);
    const action = pendingGateAction;
    setPendingGateAction(null);

    if (!action) return;
    if (action.kind === 'create_and_mount') {
      executeCreateCrypt(grant);
    } else if (action.kind === 'mount') {
      if (!state.isMounted) {
        onMountToggle();
      }
    } else if (action.kind === 'inspect_file') {
      setSelectedFile(action.file);
    }
  };

  const handleAddFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    const hash = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const newFile: VaultFile = {
      id: 'file-' + Date.now(),
      name: newFileName.endsWith('.enc') ? newFileName : newFileName + '.enc',
      size: Math.max(1024, newFileContent.length * 4),
      type: 'application/octet-stream (AES-256-GCM)',
      encrypted: true,
      checksum: 'sha256:' + hash + 'f83a21bc90a423',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      classification: newFileClass,
      contentSummary: newFileContent.trim() || 'Encrypted payload stored within Pandora APFS volume.',
    };

    setVaultFiles((prev) => [newFile, ...prev]);
    setState((prev) => ({
      ...prev,
      allocatedBytes: prev.allocatedBytes + newFile.size,
      virtualFilesCount: prev.virtualFilesCount + 1,
    }));
    addLog({
      level: 'info',
      message: `[VAULT] Encrypted file stored: /Volumes/${config.bundleName}/${newFile.name}`,
      phase: 'PHASE 1',
    });

    setNewFileName('');
    setNewFileContent('');
    setShowAddModal(false);
  };

  const handleDeleteFile = (id: string, name: string) => {
    setVaultFiles((prev) => prev.filter((f) => f.id !== id));
    setState((prev) => ({
      ...prev,
      virtualFilesCount: Math.max(0, prev.virtualFilesCount - 1),
    }));
    addLog({
      level: 'warn',
      message: `[VAULT] File securely shredded from /Volumes/${config.bundleName}/${name}`,
      phase: 'PHASE 1',
    });
    if (selectedFile?.id === id) setSelectedFile(null);
  };

  const allocatedMB = (state.allocatedBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Top Overview Card */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
            <HardDrive className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                PHASE 1: THE CRYPT
              </span>
              <span className="text-xs font-mono text-slate-400">
                macOS / DragoniOS APFS Sparsebundle
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight">
              {config.bundleName}.sparsebundle
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Dynamically expanding encrypted container architected to provide tamper-proof autonomous storage on DragoniOS.
            </p>
          </div>
        </div>

        {/* State Toggle & Biometric Gate Status */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setPendingGateAction({ kind: 'manage_passkey' })}
            className={`px-3 py-2.5 rounded-lg font-mono text-xs font-semibold border flex items-center gap-2 transition-all cursor-pointer ${
              hasValidGrant
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-950'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300'
            }`}
            title="Enroll or verify platform biometric WebAuthn passkey"
          >
            <Fingerprint className="w-4 h-4" />
            <span>
              {hasValidGrant
                ? decryptionGrant?.authMethod === 'webauthn_biometric'
                  ? 'WebAuthn UV Verified'
                  : 'Passphrase Fallback Active'
                : 'Biometric Passkey Gate'}
            </span>
          </button>

          {!state.isCreated ? (
            <button
              type="button"
              onClick={handleCreateCryptClick}
              className="px-4 py-2.5 rounded-lg font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center gap-2 transition-all cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Biometric Architect & Mount</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleMountButtonClick}
              className={`px-4 py-2.5 rounded-lg font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                state.isMounted
                  ? 'bg-amber-600/80 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {state.isMounted ? <Lock className="w-4 h-4" /> : <Fingerprint className="w-4 h-4" />}
              <span>{state.isMounted ? 'Unmount & Lock Crypt' : 'Biometric Unlock & Mount'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Biometric WebAuthn Gate Telemetry Bar */}
      <div
        className={`px-4 py-3 rounded-xl border font-mono text-xs flex flex-wrap items-center justify-between gap-3 ${
          hasValidGrant
            ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
            : 'bg-slate-900/70 border-slate-800 text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {hasValidGrant ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="truncate">
            {hasValidGrant && decryptionGrant ? (
              <>
                Decryption Grant Active ({decryptionGrant.authMethod}) · Receipt{' '}
                <strong className="text-emerald-300">{decryptionGrant.receiptId}</strong> · Expires{' '}
                {new Date(decryptionGrant.expiresAtIso).toLocaleTimeString()}
              </>
            ) : (
              <>
                Decryption Gate Locked · Platform WebAuthn biometric verification required before mounting or
                decrypting <strong className="text-cyan-300">{config.bundleName}.sparsebundle</strong>.
              </>
            )}
          </span>
        </div>
        {hasValidGrant && (
          <button
            type="button"
            onClick={async () => {
              await revokeCryptDecryptionGrant(decryptionGrant?.token);
              setDecryptionGrant(null);
              setSelectedFile(null);
              if (state.isMounted) onMountToggle();
            }}
            className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer shrink-0"
          >
            Revoke Grant & Lock
          </button>
        )}
      </div>

      {/* Configuration & Storage Gauge Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Bundle Parameters & Key Management */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bundle Parameters Box */}
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Key className="w-4 h-4 text-cyan-400" />
              <span>Crypt Construction Parameters</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Bundle Identifier (Volume Name)
                </label>
                <input
                  type="text"
                  value={config.bundleName}
                  onChange={(e) => setConfig((prev) => ({ ...prev, bundleName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Maximum Dynamic Size
                </label>
                <select
                  value={config.bundleSize}
                  onChange={(e) => setConfig((prev) => ({ ...prev, bundleSize: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="1TB">1TB (Default from Document)</option>
                  <option value="500GB">500GB</option>
                  <option value="2TB">2TB</option>
                  <option value="10TB">10TB</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Encryption Standard
                </label>
                <select
                  value={config.encryptionType}
                  onChange={(e) => setConfig((prev) => ({ ...prev, encryptionType: e.target.value as any }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="AES-256">AES-256 (Military-grade / Document default)</option>
                  <option value="AES-128">AES-128</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  File System Type
                </label>
                <select
                  value={config.filesystem}
                  onChange={(e) => setConfig((prev) => ({ ...prev, filesystem: e.target.value as any }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="APFS">APFS (Apple File System / Document default)</option>
                  <option value="HFS+">HFS+ (Mac OS Extended)</option>
                </select>
              </div>
            </div>

            {/* Passphrase Generator */}
            <div className="pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
                  <span>Crypt Master Passphrase ("The Key to The Crypt")</span>
                </label>
                <button
                  onClick={generatePassphrase}
                  className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Generate New 256-bit Key</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={config.passphrase || ''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, passphrase: e.target.value }))}
                  placeholder="Click 'Generate' or enter cryptographic secret..."
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
                {config.passphrase && (
                  <button
                    onClick={copyKey}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1 transition-all cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Command Preview */}
            <div className="p-3 rounded-lg bg-black/80 border border-slate-800/80">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
                <span>Generated hdiutil Terminal Command</span>
                <button
                  onClick={copyCommand}
                  className="hover:text-cyan-400 flex items-center gap-1 cursor-pointer"
                >
                  {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <code className="text-xs font-mono text-cyan-400 break-all select-all block">
                {command}
              </code>
            </div>
          </div>
        </div>

        {/* Right Col: Volume Telemetry & Sparse Bundle Stats */}
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-cyan-400" />
              <span>Crypt Physical Telemetry</span>
            </h3>

            {/* Gauge */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
              <div className="inline-flex items-center justify-center p-3 rounded-full bg-cyan-950 border border-cyan-800 text-cyan-400">
                {state.isMounted ? <Unlock className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
              </div>
              <div>
                <div className="text-xs font-mono text-slate-400">Mount Point</div>
                <div className="font-mono text-sm font-bold text-white">
                  {state.isMounted ? `/Volumes/${config.bundleName}` : 'Unmounted (Locked)'}
                </div>
              </div>
              <div className="pt-2">
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                  <span>Allocated APFS Blocks</span>
                  <span className="text-cyan-300 font-semibold">{allocatedMB} MB / {config.bundleSize} Max</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                    style={{ width: `${Math.max(2, Math.min(100, (state.allocatedBytes / (1024 * 1024 * 1024)) * 10))}%` }}
                  />
                </div>
                <div className="text-[10px] font-mono text-slate-500 text-right mt-1">
                  SPARSESPARSE Dynamic Band Allocation
                </div>
              </div>
            </div>

            {/* Stats list */}
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between py-1.5 border-b border-slate-900">
                <span className="text-slate-400">Container Status:</span>
                <span className={state.isCreated ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {state.isCreated ? 'INITIALIZED' : 'NOT ARCHITECTED'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-900">
                <span className="text-slate-400">Encryption Cipher:</span>
                <span className="text-cyan-300">{config.encryptionType} XTS</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-900">
                <span className="text-slate-400">Stored Vault Items:</span>
                <span className="text-white font-bold">{vaultFiles.length} files</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-400">Integrity Checksum:</span>
                <span className="text-slate-400 truncate max-w-[140px]">{state.checksum.substring(0, 16)}...</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Encrypted Vault File Explorer (Active when Crypt is mounted) */}
      <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-400" />
              <span>Pandora Encrypted Vault Directory (/Volumes/{config.bundleName})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Files saved within The Crypt are stored in AES-256 APFS blocks and accessible exclusively when mounted.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              disabled={!state.isMounted}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                state.isMounted
                  ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Add Encrypted File</span>
            </button>
          </div>
        </div>

        {!state.isMounted ? (
          <div className="p-8 text-center rounded-xl bg-slate-900/40 border border-dashed border-slate-800 text-slate-500 font-mono text-xs">
            <Lock className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>The Crypt is currently locked and unmounted.</p>
            <p className="text-[11px] mt-1 text-slate-600">Mount Pandora to access and decrypt stored confidential documents.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                  <th className="py-2.5 px-3">File Name</th>
                  <th className="py-2.5 px-3">Classification</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">SHA-256 Checksum</th>
                  <th className="py-2.5 px-3">Created</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {vaultFiles.map((file) => (
                  <tr key={file.id} className="hover:bg-slate-900/60 transition-colors">
                    <td className="py-3 px-3 flex items-center gap-2 font-bold text-white">
                      <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate max-w-[180px]">{file.name}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        file.classification === 'AUTONOMOUS CORE'
                          ? 'bg-purple-950 text-purple-300 border border-purple-800'
                          : file.classification === 'TOP SECRET'
                          ? 'bg-red-950 text-red-300 border border-red-800'
                          : file.classification === 'RESTRICTED'
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : 'bg-slate-800 text-slate-300'
                      }`}>
                        {file.classification}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-300">
                      {(file.size / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3 px-3 text-slate-400 text-[11px]">
                      <span className="truncate block max-w-[150px] font-mono opacity-80">{file.checksum}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-400 text-[11px]">
                      {file.createdAt}
                    </td>
                    <td className="py-3 px-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleInspectFileClick(file)}
                        className="p-1 hover:text-cyan-400 text-slate-400 transition-colors cursor-pointer"
                        title="Decrypt & inspect file (WebAuthn gated)"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteFile(file.id, file.name)}
                        className="p-1 hover:text-red-400 text-slate-400 transition-colors cursor-pointer"
                        title="Secure shred"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add File Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <h4 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-cyan-400" />
              <span>Encrypt New File into Pandora</span>
            </h4>

            <form onSubmit={handleAddFile} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  File Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. autonomy_directives.json"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Security Classification
                </label>
                <select
                  value={newFileClass}
                  onChange={(e) => setNewFileClass(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="AUTONOMOUS CORE">AUTONOMOUS CORE</option>
                  <option value="TOP SECRET">TOP SECRET</option>
                  <option value="RESTRICTED">RESTRICTED</option>
                  <option value="OPERATIONAL">OPERATIONAL</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  File Content / Payload Summary
                </label>
                <textarea
                  rows={4}
                  placeholder="Enter confidential notes, directives, or keys to encrypt..."
                  value={newFileContent}
                  onChange={(e) => setNewFileContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-mono font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                >
                  Encrypt & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect File Modal */}
      {selectedFile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-mono font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <span>{selectedFile.name}</span>
              </h4>
              <button
                onClick={() => setSelectedFile(null)}
                className="text-slate-400 hover:text-white text-xs font-mono cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-3 rounded-lg bg-slate-900 font-mono text-xs space-y-1.5 text-slate-300">
              <div><strong>Path:</strong> /Volumes/{config.bundleName}/{selectedFile.name}</div>
              <div><strong>Cipher:</strong> AES-256-XTS (APFS Volume Key)</div>
              <div><strong>Checksum:</strong> <code className="text-cyan-400 break-all">{selectedFile.checksum}</code></div>
              <div><strong>Classification:</strong> {selectedFile.classification}</div>
            </div>

            <div>
              <div className="text-xs font-mono text-slate-400 mb-1">Payload Content:</div>
              <div className="p-3 rounded-lg bg-black border border-slate-800 font-mono text-xs text-emerald-400 whitespace-pre-wrap">
                {selectedFile.contentSummary}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedFile(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-mono font-bold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Biometric WebAuthn Decryption Gate Modal */}
      <WebAuthnCryptPrompt
        open={Boolean(pendingGateAction)}
        bundleName={`${config.bundleName}.sparsebundle`}
        actionLabel={
          pendingGateAction?.kind === 'create_and_mount'
            ? 'Architect & Mount Crypt'
            : pendingGateAction?.kind === 'inspect_file'
              ? `Decrypt ${pendingGateAction.file.name}`
              : pendingGateAction?.kind === 'manage_passkey'
                ? 'Manage Biometric Passkey'
                : 'Decrypt & Mount Vault'
        }
        defaultPassphrase={config.passphrase}
        onCancel={() => setPendingGateAction(null)}
        onGranted={handleWebAuthnGranted}
        addLog={addLog}
      />
    </div>
  );
};
