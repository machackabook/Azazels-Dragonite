import { useState, type FormEvent } from 'react';
import { Lock, Plus, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { DlpAndAccessPolicy, OperatorRole } from '../types/enclave';

interface PolicyDlpMatrixProps {
  policy: DlpAndAccessPolicy;
  onUpdatePolicy: (patch: Partial<DlpAndAccessPolicy>) => void;
  onApplyPreset: (preset: 'strict' | 'lab') => void;
}

const ROLE_SUMMARIES: Record<OperatorRole, string> = {
  SuperAdmin: 'Full gateway, OCLP EFI patching, enclave mount, and DLP policy governance.',
  DeviceEngineer: 'ADB USB/wireless debugging, cache optimization, and cloud desktop builds.',
  Auditor: 'Read-only endpoint monitoring, remote log inspection, and compliance review.',
};

export function PolicyDlpMatrix({
  policy,
  onUpdatePolicy,
  onApplyPreset,
}: PolicyDlpMatrixProps) {
  const [newExt, setNewExt] = useState('');

  const handleAddExtension = (e: FormEvent) => {
    e.preventDefault();
    const raw = newExt.trim().toLowerCase();
    if (!raw) return;
    const formatted = raw.startsWith('.') ? raw : `.${raw}`;
    if (!policy.blockedExtensions.includes(formatted)) {
      onUpdatePolicy({ blockedExtensions: [...policy.blockedExtensions, formatted] });
    }
    setNewExt('');
  };

  const handleRemoveExtension = (ext: string) => {
    onUpdatePolicy({
      blockedExtensions: policy.blockedExtensions.filter((item) => item !== ext),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Presets */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0F1218] border border-[#232936] rounded-xl p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#3B82F6] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-[#E6EAF2]">
              Access Permissions &amp; Data Loss Prevention (DLP)
            </h2>
            <p className="text-xs text-[#8E98A8] mt-0.5">
              Changes immediately govern WebUSB passthrough, CLI verbs, desktop updates, and Virtual Enclave Drive exports.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onApplyPreset('lab')}
            className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors whitespace-nowrap"
          >
            Standard Dev Lab
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('strict')}
            className="px-3 py-1.5 text-xs font-medium bg-[#DC2626]/20 hover:bg-[#DC2626]/30 text-[#FCA5A5] border border-[#DC2626]/40 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Zero-Egress Lockdown</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Access Permissions Matrix */}
        <section className="xl:col-span-7 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EAF2]">
              Role &amp; Transport Access Controls
            </h3>
            <p className="text-xs text-[#8E98A8] mt-0.5">
              Verify active operator RBAC scope and hardware interface permissions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(['SuperAdmin', 'DeviceEngineer', 'Auditor'] as const).map((role) => {
              const selected = policy.activeRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onUpdatePolicy({ activeRole: role })}
                  className={`p-3.5 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'bg-[#161A22] border-[#3B82F6] text-[#E6EAF2]'
                      : 'bg-[#090B0F] border-[#232936] text-[#8E98A8] hover:text-[#E6EAF2]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#E6EAF2]">{role}</div>
                  <div className="text-[11px] text-[#8E98A8] mt-1 leading-relaxed">
                    {ROLE_SUMMARIES[role]}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[#232936] border border-[#232936] rounded-lg">
            {(
              [
                {
                  key: 'usbPassthrough',
                  label: 'USB Hardware Passthrough (WebUSB / Relay)',
                  desc: 'Allow physical USB device attachment to gateway and cloud desktops.',
                },
                {
                  key: 'wirelessAdbAllowed',
                  label: 'Wireless ADB Debugging (:5555)',
                  desc: 'Permit TCP/IP wireless debugging handshakes across subnets.',
                },
                {
                  key: 'clipboardSync',
                  label: 'Cloud Desktop Clipboard Sync',
                  desc: 'Synchronize host clipboard with virtual macOS/Android/Windows desktops.',
                },
                {
                  key: 'allowFileDownload',
                  label: 'Enclave Drive External File Export',
                  desc: 'Allow downloading files from the mounted Virtual Enclave to host disk.',
                },
                {
                  key: 'allowDesktopUpdates',
                  label: 'Allow OCLP & SDK Package Updates',
                  desc: 'Permit downloading OpenCore, kexts, NDK, and WDK updates inside desktops.',
                },
                {
                  key: 'enforceWatermark',
                  label: 'Enforce Cloud Desktop Session Watermark',
                  desc: 'Overlay operator ID and session timestamp on active desktop frames.',
                },
                {
                  key: 'requireRsaPrompt',
                  label: 'Mandatory RSA Authorization Prompt',
                  desc: 'Require explicit operator fingerprint approval on every new endpoint.',
                },
                {
                  key: 'quarantineOnViolation',
                  label: 'Auto-Quarantine on DLP Violation',
                  desc: 'Immediately isolate endpoints attempting blocked file exports or CLI verbs.',
                },
              ] as const
            ).map((item) => {
              const enabled = policy[item.key];
              return (
                <label
                  key={item.key}
                  className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer hover:bg-[#161A22]/60"
                >
                  <div>
                    <div className="text-xs font-medium text-[#E6EAF2]">{item.label}</div>
                    <div className="text-xs text-[#8E98A8] mt-0.5">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => onUpdatePolicy({ [item.key]: e.target.checked })}
                    className="rounded border-[#232936] bg-[#161A22] text-[#3B82F6] h-4 w-4 shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </section>

        {/* Strict DLP Extension & Quota Policies */}
        <section className="xl:col-span-5 bg-[#0F1218] border border-[#232936] rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-[#E6EAF2]">
                DLP Content Inspection &amp; Limits
              </h3>
              <p className="text-xs text-[#8E98A8] mt-0.5">
                Enforced on every Virtual Enclave stage operation and endpoint log export.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#8E98A8]">
              Blocked File Extensions
            </label>
            <div className="flex flex-wrap gap-2">
              {policy.blockedExtensions.map((ext) => (
                <div
                  key={ext}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#161A22] border border-[#232936] rounded-md text-xs font-mono text-[#FCA5A5]"
                >
                  <span>{ext}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExtension(ext)}
                    className="text-[#8E98A8] hover:text-[#E6EAF2]"
                    title={`Remove ${ext}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddExtension} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newExt}
                onChange={(e) => setNewExt(e.target.value)}
                placeholder=".dmg, .iso, .p8"
                className="flex-1 px-3 py-2 text-xs font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
              />
              <button
                type="submit"
                className="px-3 py-2 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Block Ext</span>
              </button>
            </form>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#232936]">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#8E98A8]">Max Enclave Artifact Upload</span>
                <span className="font-mono tabular-nums text-[#E6EAF2]">
                  {policy.maxUploadMb} MB
                </span>
              </div>
              <input
                type="range"
                min={16}
                max={2048}
                step={16}
                value={policy.maxUploadMb}
                onChange={(e) => onUpdatePolicy({ maxUploadMb: Number(e.target.value) })}
                className="w-full accent-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8E98A8] mb-1.5">
                Remote Endpoint Audit Retention
              </label>
              <select
                value={policy.auditRetentionDays}
                onChange={(e) => onUpdatePolicy({ auditRetentionDays: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
              >
                <option value={30}>30 Days</option>
                <option value={90}>90 Days (Standard Compliance)</option>
                <option value={180}>180 Days</option>
                <option value={365}>365 Days (Immutable Archive)</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
