import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  DlpAndAccessPolicy,
  EnclaveDriveState,
  EnclaveFile,
  MountProtocol,
} from '../types/enclave';

interface VirtualEnclaveDriveProps {
  enclave: EnclaveDriveState;
  policy: DlpAndAccessPolicy;
  onToggleMount: () => void;
  onChangeProtocol: (protocol: MountProtocol) => void;
  onToggleReadOnly: () => void;
  onUploadArtifact: (file: { name: string; folder: string; sizeBytes: number }) => Promise<void>;
  onDownloadArtifact: (file: EnclaveFile) => void;
  onDeleteArtifact: (fileId: string) => void;
  onCopyMountCommand: (command: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VirtualEnclaveDrive({
  enclave,
  policy,
  onToggleMount,
  onChangeProtocol,
  onToggleReadOnly,
  onUploadArtifact,
  onDownloadArtifact,
  onDeleteArtifact,
  onCopyMountCommand,
}: VirtualEnclaveDriveProps) {
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [uploadName, setUploadName] = useState('');
  const [uploadFolder, setUploadFolder] = useState('/apple/oclp');
  const [uploadSizeMb, setUploadSizeMb] = useState('12');

  const folders = ['All', ...Array.from(new Set(enclave.files.map((f) => f.folder)))];
  const visibleFiles =
    folderFilter === 'All'
      ? enclave.files
      : enclave.files.filter((f) => f.folder === folderFilter);

  const mountCommand =
    enclave.mountProtocol === 'WebDAV'
      ? `mount_webdav -i ${enclave.mountUri} /Volumes/${enclave.driveLabel}`
      : enclave.mountProtocol === 'SMB3'
        ? `net use ${enclave.localMountPoint} \\\\enclave.local\\${enclave.driveLabel} /persistent:no`
        : `sshfs enclave@enclave.local:/enclave /mnt/${enclave.driveLabel} -o Cipher=aes256-gcm`;

  const usagePct = Math.min(100, Math.round((enclave.usedGb / enclave.quotaGb) * 100));

  const handleManualUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadName.trim()) return;
    await onUploadArtifact({
      name: uploadName.trim(),
      folder: uploadFolder,
      sizeBytes: Math.max(1024, Math.round((Number(uploadSizeMb) || 1) * 1024 * 1024)),
    });
    setUploadName('');
  };

  const handleLocalFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadArtifact({
      name: file.name,
      folder: uploadFolder,
      sizeBytes: file.size,
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Mount Configuration & Network Drive Status */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-5 h-5 text-[#3B82F6]" />
                <h2 className="text-base font-semibold text-[#E6EAF2]">
                  {enclave.driveLabel} Network Mount
                </h2>
              </div>
              <p className="text-xs text-[#8E98A8]">
                Encrypted virtual enclave volume accessible from local host and deployed cloud desktops.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMount}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                enclave.mounted
                  ? 'bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936]'
                  : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
              }`}
            >
              {enclave.mounted ? 'Unmount Network Drive' : 'Mount Virtual Enclave'}
            </button>
          </div>

          {/* Protocol Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#8E98A8] mb-1.5">Mount Protocol</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#161A22] border border-[#232936] rounded-lg">
                {(['WebDAV', 'SMB3', 'SFTP'] as const).map((proto) => (
                  <button
                    key={proto}
                    type="button"
                    onClick={() => onChangeProtocol(proto)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      enclave.mountProtocol === proto
                        ? 'bg-[#232936] text-[#E6EAF2]'
                        : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                    }`}
                  >
                    {proto}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-[#161A22] border border-[#232936] rounded-lg flex flex-col justify-center">
              <span className="text-xs text-[#8E98A8]">Cipher &amp; Status</span>
              <span className="text-xs font-mono text-[#E6EAF2] mt-1">
                {enclave.encryptionCipher} · {enclave.mounted ? 'Mounted' : 'Detached'}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleReadOnly}
              className="p-3 bg-[#161A22] hover:bg-[#1D222D] border border-[#232936] rounded-lg text-left transition-colors flex flex-col justify-center"
            >
              <span className="text-xs text-[#8E98A8]">Write Access Mode</span>
              <span
                className={`text-xs font-medium mt-1 ${
                  enclave.readOnlyMode ? 'text-[#F59E0B]' : 'text-[#4ADE80]'
                }`}
              >
                {enclave.readOnlyMode ? 'Strict Read-Only' : 'Read / Write Enclave'}
              </span>
            </button>
          </div>

          {/* Mount URI & OS Command */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8E98A8]">
              <span>OS Network Drive Mount Command</span>
              <button
                type="button"
                onClick={() => onCopyMountCommand(mountCommand)}
                className="text-[#3B82F6] hover:text-[#60A5FA] flex items-center gap-1 font-medium"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Mount Command</span>
              </button>
            </div>
            <div className="px-3.5 py-2.5 bg-[#090B0F] border border-[#232936] rounded-lg font-mono text-xs text-[#C7D0DF] overflow-x-auto whitespace-nowrap">
              {mountCommand}
            </div>
          </div>
        </div>

        {/* Enclave Quota & Stage Artifact Form */}
        <div className="xl:col-span-5 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#E6EAF2]">Enclave Storage Quota</span>
              <span className="font-mono tabular-nums text-[#8E98A8]">
                {enclave.usedGb.toFixed(1)} GB / {enclave.quotaGb} GB ({usagePct}%)
              </span>
            </div>
            <div className="h-2 bg-[#161A22] rounded-full overflow-hidden border border-[#232936]">
              <div
                className="h-full bg-[#3B82F6] transition-all"
                style={{ width: `${usagePct}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleManualUpload} className="space-y-3 pt-2 border-t border-[#232936]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#E6EAF2]">
                Stage Build Artifact into Enclave
              </h3>
              <label className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] cursor-pointer">
                <span>Browse Local File</span>
                <input type="file" onChange={handleLocalFilePick} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="e.g. EFI-patch.zip or key.pem"
                className="sm:col-span-2 px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
              />
              <input
                type="number"
                min={1}
                value={uploadSizeMb}
                onChange={(e) => setUploadSizeMb(e.target.value)}
                placeholder="MB"
                className="px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <select
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                className="px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="/apple/oclp">/apple/oclp</option>
                <option value="/android/images">/android/images</option>
                <option value="/windows/drivers">/windows/drivers</option>
                <option value="/security">/security</option>
              </select>
              <button
                type="submit"
                disabled={!enclave.mounted || enclave.readOnlyMode}
                className="px-3.5 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-white rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Validate &amp; Stage</span>
              </button>
            </div>

            <div className="text-xs text-[#8E98A8] flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
              <span>
                Blocked extensions: {policy.blockedExtensions.join(', ')} · Max {policy.maxUploadMb} MB
              </span>
            </div>
          </form>
        </div>
      </section>

      {/* Enclave File Table */}
      <section className="bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232936] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-4 h-4 text-[#8E98A8]" />
            <h3 className="text-sm font-semibold text-[#E6EAF2]">
              Enclave Vault Explorer ({visibleFiles.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#161A22] border border-[#232936] rounded-lg">
            {folders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setFolderFilter(folder)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  folderFilter === folder
                    ? 'bg-[#232936] text-[#E6EAF2]'
                    : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                {folder}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232936] text-xs font-medium text-[#8E98A8]">
                <th className="py-3 px-5">Artifact Name</th>
                <th className="py-3 px-4">Directory</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4 text-right">Size</th>
                <th className="py-3 px-5 text-right">DLP Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232936] text-sm">
              {visibleFiles.map((file) => (
                <tr key={file.id} className="hover:bg-[#161A22]/60 transition-colors">
                  <td className="py-3 px-5">
                    <div className="font-mono text-xs text-[#E6EAF2] flex items-center gap-2">
                      {file.lockedByDlp && <Lock className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />}
                      <span>{file.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#8E98A8]">{file.folder}</td>
                  <td className="py-3 px-4 text-xs">
                    <span
                      className={
                        file.classification === 'Confidential'
                          ? 'text-[#FCA5A5]'
                          : file.classification === 'Restricted'
                            ? 'text-[#F59E0B]'
                            : 'text-[#C7D0DF]'
                      }
                    >
                      {file.classification}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#E6EAF2]">
                    {formatBytes(file.sizeBytes)}
                  </td>
                  <td className="py-3 px-5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDownloadArtifact(file)}
                        className="px-2.5 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {policy.allowFileDownload && !file.lockedByDlp ? (
                          <Download className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#F59E0B]" />
                        )}
                        <span>Export</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteArtifact(file.id)}
                        disabled={enclave.readOnlyMode}
                        className="p-1.5 text-[#8E98A8] hover:text-[#FCA5A5] disabled:opacity-40 rounded-md transition-colors"
                        title="Remove artifact"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
