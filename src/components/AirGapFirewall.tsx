import React, { useEffect, useState } from 'react';
import { 
  ShieldAlert, 
  ShieldCheck, 
  Power, 
  Plus, 
  Check, 
  Copy, 
  Activity, 
  Terminal, 
  Filter,
  Lock,
  Download,
  KeyRound,
  Link2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { FirewallRule, SimulatedPacket, HostTelemetry } from '../types/protocol';
import { EXTRACTED_PF_CONF, generatePfctlLoadCommand } from '../services/sovereignProtocol';

interface ZeroTrustPolicy {
  airGapActive: boolean;
  zeroTrustActive: boolean;
  ignoreEtcHosts: boolean;
  blockMdnsBonjour: boolean;
  blockAppleFlowDiverts: boolean;
  allowOllamaLoopback: boolean;
  allowGeminiEgress: boolean;
  requireTumblerForRemote: boolean;
  rulesetPath?: string;
  loopbackAllowlist?: string[];
}

interface TumblerState {
  step: number;
  cycleSec: number;
  remainingSec: number;
  rings: string[];
  combinedToken: string;
}

interface MintedLinkRecord {
  sessionId: string;
  scope: 'read' | 'operator' | 'admin';
  tumblerCode: string;
  signature: string;
  expiresAt: number;
  handshakeStage: string;
}

interface AirGapFirewallProps {
  rules: FirewallRule[];
  setRules: React.Dispatch<React.SetStateAction<FirewallRule[]>>;
  packetStream: SimulatedPacket[];
  telemetry: HostTelemetry;
  setTelemetry: React.Dispatch<React.SetStateAction<HostTelemetry>>;
  onToggleFirewall: () => void;
  addLog: (entry: any) => void;
}

export const AirGapFirewall: React.FC<AirGapFirewallProps> = ({
  rules,
  setRules,
  packetStream,
  telemetry,
  setTelemetry,
  onToggleFirewall,
  addLog,
}) => {
  const [copiedPf, setCopiedPf] = useState<boolean>(false);
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newRuleRaw, setNewRuleRaw] = useState<string>('');
  const [newRuleComment, setNewRuleComment] = useState<string>('');
  const [newRuleAction, setNewRuleAction] = useState<'block' | 'pass'>('pass');
  const [filterType, setFilterType] = useState<'all' | 'block' | 'pass'>('all');

  // Zero Host Config Trust & Dynamic Tumbler State
  const [policy, setPolicy] = useState<ZeroTrustPolicy>({
    airGapActive: true,
    zeroTrustActive: true,
    ignoreEtcHosts: true,
    blockMdnsBonjour: true,
    blockAppleFlowDiverts: true,
    allowOllamaLoopback: true,
    allowGeminiEgress: true,
    requireTumblerForRemote: true,
    rulesetPath: '/private/etc/pf.conf.nexus',
    loopbackAllowlist: ['127.0.0.1:11434', '127.0.0.1:3000', '127.0.0.1:8080'],
  });
  const [tumbler, setTumbler] = useState<TumblerState | null>(null);
  const [linkScope, setLinkScope] = useState<'read' | 'operator' | 'admin'>('operator');
  const [mintedLink, setMintedLink] = useState<MintedLinkRecord | null>(null);
  const [mintedUrl, setMintedUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [handshakeInputSession, setHandshakeInputSession] = useState<string>('');
  const [handshakeChallenge, setHandshakeChallenge] = useState<string>('');
  const [handshakeProofInput, setHandshakeProofInput] = useState<string>('');
  const [handshakeResult, setHandshakeResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pfViewerMode, setPfViewerMode] = useState<'nexus' | 'zerotrust'>('zerotrust');
  const [zeroTrustPfText, setZeroTrustPfText] = useState<string>('');

  const isEnforcing = telemetry.firewallState === 'ENFORCING';
  const pfctlCmd = generatePfctlLoadCommand(policy.rulesetPath || '/private/etc/pf.conf.nexus');

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const [agRes, pfRes] = await Promise.all([
          fetch('/api/airgap/status'),
          fetch('/api/backend-bridge?file=firewall/pf.conf.zerotrust'),
        ]);
        if (agRes.ok) {
          const d = await agRes.json();
          setPolicy({
            airGapActive: Boolean(d.airGapActive),
            zeroTrustActive: Boolean(d.zeroTrustActive),
            ignoreEtcHosts: Boolean(d.ignoreEtcHosts),
            blockMdnsBonjour: Boolean(d.blockMdnsBonjour),
            blockAppleFlowDiverts: Boolean(d.blockAppleFlowDiverts ?? true),
            allowOllamaLoopback: Boolean(d.allowOllamaLoopback),
            allowGeminiEgress: Boolean(d.allowGeminiEgress),
            requireTumblerForRemote: Boolean(d.requireTumblerForRemote),
            rulesetPath: typeof d.rulesetPath === 'string' ? d.rulesetPath : '/private/etc/pf.conf.nexus',
            loopbackAllowlist: Array.isArray(d.loopbackAllowlist)
              ? d.loopbackAllowlist
              : ['127.0.0.1:11434', '127.0.0.1:3000', '127.0.0.1:8080'],
          });
          if (d.tumbler) setTumbler(d.tumbler);
        }
        if (pfRes.ok) {
          const pfData = await pfRes.json();
          if (pfData.fileResult?.content) {
            setZeroTrustPfText(pfData.fileResult.content);
          }
        }
      } catch {
        // offline fallback
      }
    };
    fetchInitial();

    const params = new URLSearchParams(window.location.search);
    const rs = params.get('remote_session');
    const tb = params.get('tumbler');
    if (rs) setHandshakeInputSession(rs);
    if (tb) setHandshakeProofInput(tb);

    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/tumbler/state');
        if (res.ok) {
          const data = await res.json();
          setTumbler(data);
        }
      } catch {
        // ignore poll failure
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const togglePolicyFlag = async (key: keyof ZeroTrustPolicy) => {
    const updated = { ...policy, [key]: !policy[key] };
    setPolicy(updated);
    try {
      const res = await fetch('/api/airgap/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: updated[key] }),
      });
      if (res.ok) {
        addLog({
          level: updated[key] ? 'success' : 'warn',
          message: `[ZERO-TRUST] Updated Air Gap policy ${key} = ${String(updated[key])}`,
          phase: 'PHASE 2',
        });
      }
    } catch {
      // ignore
    }
  };

  const handleMintRemoteLink = async () => {
    setHandshakeResult(null);
    setHandshakeChallenge('');
    try {
      const res = await fetch('/api/tumbler/mint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: linkScope }),
      });
      if (res.ok) {
        const data = await res.json();
        setMintedLink(data.link);
        setMintedUrl(data.linkUrl);
        setHandshakeInputSession(data.link.sessionId);
        setHandshakeProofInput(data.tumbler?.combinedToken || data.link.tumblerCode);
        addLog({
          level: 'info',
          message: `[TUMBLER] Minted remote access link (${data.link.sessionId}, scope=${data.link.scope})`,
          phase: 'PHASE 2',
        });
      }
    } catch {
      setHandshakeResult({ ok: false, text: 'Failed to mint remote link from backend.' });
    }
  };

  const handleIssueChallenge = async () => {
    if (!handshakeInputSession.trim()) return;
    setHandshakeResult(null);
    try {
      const res = await fetch('/api/tumbler/handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: handshakeInputSession.trim(),
          phase: 'SYN_CHALLENGE',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setHandshakeChallenge(data.challengeNonce);
        setHandshakeResult({
          ok: true,
          text: `SYN_ACK_CHALLENGE issued (Nonce: ${data.challengeNonce}, Step: ${data.expectedTumblerStep})`,
        });
      } else {
        setHandshakeResult({ ok: false, text: data.error || 'Challenge failed' });
      }
    } catch {
      setHandshakeResult({ ok: false, text: 'Handshake backend unreachable' });
    }
  };

  const handleVerifyTumblerProof = async () => {
    if (!handshakeInputSession.trim()) return;
    try {
      const proof = handshakeProofInput.trim() || tumbler?.combinedToken || '';
      const res = await fetch('/api/tumbler/handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: handshakeInputSession.trim(),
          phase: 'CYCLE_PROOF',
          tumblerProof: proof,
        }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setHandshakeResult({
          ok: true,
          text: `SESSION_GRANTED (${data.sessionId}, scope=${data.scope}) attested at ${data.attestedAt}`,
        });
        addLog({
          level: 'success',
          message: `[TUMBLER HANDSHAKE] Verified dynamic ring proof for ${data.sessionId} (${data.scope})`,
          phase: 'PHASE 2',
        });
      } else {
        setHandshakeResult({ ok: false, text: data.error || 'Tumbler verification rejected' });
      }
    } catch {
      setHandshakeResult({ ok: false, text: 'Verification request failed' });
    }
  };

  const copyPfConf = () => {
    navigator.clipboard.writeText(EXTRACTED_PF_CONF);
    setCopiedPf(true);
    setTimeout(() => setCopiedPf(false), 2000);
  };

  const copyPfctlCmd = () => {
    navigator.clipboard.writeText(pfctlCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const downloadPfConf = () => {
    const blob = new Blob([EXTRACTED_PF_CONF], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pf.conf.nexus';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
    );
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleRaw.trim()) return;

    const newRule: FirewallRule = {
      id: 'rule-custom-' + Date.now(),
      raw: newRuleRaw.trim(),
      action: newRuleAction,
      target: 'custom',
      comment: newRuleComment.trim() || 'Custom operator rule',
      isActive: true,
      isCustom: true,
    };

    setRules((prev) => [...prev, newRule]);
    addLog({
      level: 'info',
      message: `[FIREWALL] Added rule to /private/etc/pf.conf.nexus: ${newRule.raw}`,
      phase: 'PHASE 2',
    });

    setNewRuleRaw('');
    setNewRuleComment('');
    setShowAddModal(false);
  };

  const filteredPackets = packetStream.filter((pkt) => {
    if (filterType === 'all') return true;
    return pkt.verdict === filterType;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className={`p-3.5 rounded-xl border ${
            isEnforcing 
              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-400'
              : 'bg-amber-950/80 border-amber-500/40 text-amber-400'
          }`}>
            {isEnforcing ? <ShieldCheck className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                PHASE 2: THE AIR GAP
              </span>
              <span className="text-xs font-mono text-slate-400">
                BSD Packet Filter (/private/etc/pf.conf.nexus)
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight flex items-center gap-2">
              Sovereign Seal Packet Filter (PF)
              <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                isEnforcing 
                  ? 'bg-emerald-900/80 text-emerald-300 border border-emerald-600' 
                  : 'bg-red-950 text-red-400 border border-red-800'
              }`}>
                {isEnforcing ? 'ENFORCING AIR GAP' : 'DISABLED'}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Deny-by-default kernel firewall severs external flow diverts and com.apple telemetry, leaving only verified DNS resolvers and secure Git synchronization open.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <button
            onClick={() => {
              onToggleFirewall();
              togglePolicyFlag('airGapActive');
            }}
            className={`px-4 py-2.5 rounded-lg font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
              isEnforcing
                ? 'bg-amber-700 hover:bg-amber-600 text-white shadow-amber-900/30'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{isEnforcing ? 'Disable Air Gap (pfctl -d)' : 'Engage Air Gap (pfctl -e)'}</span>
          </button>
        </div>
      </div>

      {/* Zero Host Config Trust & Remote Access Dynamic Tumbler Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Zero Host Config Trust Policy Matrix */}
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                <span>Zero Host Config Trust Enforcement</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Rejects implicit host trust, disables <code className="text-cyan-300">/etc/hosts</code> overrides, blocks mDNS/Bonjour discovery, and scopes loopback ports.
              </p>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                policy.zeroTrustActive
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                  : 'bg-amber-950 text-amber-300 border border-amber-700'
              }`}
            >
              {policy.zeroTrustActive ? 'ZERO TRUST ACTIVE' : 'RELAXED'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                ['zeroTrustActive', 'Zero Host Config Trust', 'Deny unverified host identities'],
                ['ignoreEtcHosts', 'Ignore /etc/hosts', 'Pin resolvers to 1.1.1.1 / 8.8.8.8'],
                ['blockMdnsBonjour', 'Block mDNS / Bonjour', 'Drop UDP 5353, 5355 & 224.0.0.0/4'],
                ['blockAppleFlowDiverts', 'Block Apple Flow Diverts', 'Sever background telemetry sockets'],
                ['allowOllamaLoopback', 'Ollama 127.0.0.1:11434 Gate', 'Scoped loopback AI daemon'],
                ['allowGeminiEgress', 'GeminiCLI Port 443 Egress', 'Attested outbound HTTPS bridge'],
                ['requireTumblerForRemote', 'Require Tumbler Remote Auth', 'Enforce cycling handshake'],
              ] as Array<[keyof ZeroTrustPolicy, string, string]>
            ).map(([key, title, desc]) => (
              <button
                key={key}
                type="button"
                onClick={() => togglePolicyFlag(key)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  policy[key]
                    ? 'bg-emerald-950/20 border-emerald-700/60 text-white'
                    : 'bg-slate-900/50 border-slate-800 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{title}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      policy[key] ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {policy[key] ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400 mt-1">{desc}</p>
              </button>
            ))}
          </div>

          {policy.loopbackAllowlist && policy.loopbackAllowlist.length > 0 && (
            <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400">Loopback Allowlist:</span>
              {policy.loopbackAllowlist.map((ep) => (
                <span key={ep} className="px-2 py-0.5 rounded bg-black border border-cyan-900 text-cyan-300">
                  {ep}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Remote Access Control & Dynamic Tumbler Cycling Handshake */}
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-cyan-400" />
                <span>Remote App Link & Dynamic Tumbler Handshake</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                4-ring HMAC-SHA256 tumbler rotates every {tumbler?.cycleSec ?? 15}s to attest remote link sessions.
              </p>
            </div>
            {tumbler && (
              <span className="px-2 py-1 rounded bg-cyan-950 border border-cyan-800 font-mono text-[11px] text-cyan-300 flex items-center gap-1">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{tumbler.remainingSec}s</span>
              </span>
            )}
          </div>

          {/* Live 4-Ring Rotating Tumbler Display */}
          <div className="grid grid-cols-4 gap-2">
            {(tumbler?.rings ?? ['----', '----', '----', '----']).map((ring, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-black border border-cyan-900/70 text-center font-mono"
              >
                <div className="text-[10px] text-slate-500">RING {idx + 1}</div>
                <div className="text-sm font-bold text-cyan-300 tracking-widest mt-0.5">{ring}</div>
              </div>
            ))}
          </div>

          {/* Mint Scoped Remote App Link */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={linkScope}
              onChange={(e) => setLinkScope(e.target.value as 'read' | 'operator' | 'admin')}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white"
            >
              <option value="read">Scope: Read-Only</option>
              <option value="operator">Scope: Operator</option>
              <option value="admin">Scope: Admin Sovereign</option>
            </select>
            <button
              type="button"
              onClick={handleMintRemoteLink}
              className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Mint Remote App Link</span>
            </button>
          </div>

          {mintedLink && (
            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  Session: <strong className="text-cyan-300">{mintedLink.sessionId}</strong> ({mintedLink.scope})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(mintedUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
              <div className="p-2 rounded bg-black text-[11px] text-emerald-300 break-all border border-slate-800">
                {mintedUrl}
              </div>
            </div>
          )}

          {/* Interactive 3-Step Cycling Handshake Verifier */}
          <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800 space-y-2 font-mono text-xs">
            <div className="text-[11px] text-slate-300 font-bold uppercase">
              3-Step Tumbler Handshake Verification
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={handshakeInputSession}
                onChange={(e) => setHandshakeInputSession(e.target.value)}
                placeholder="Session ID (azl-...)"
                className="px-2.5 py-1.5 rounded bg-black border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                value={handshakeProofInput}
                onChange={(e) => setHandshakeProofInput(e.target.value)}
                placeholder="Tumbler Token (XXXX-XXXX-XXXX-XXXX)"
                className="px-2.5 py-1.5 rounded bg-black border border-slate-700 text-xs text-cyan-300"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleIssueChallenge}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
              >
                1. SYN Challenge
              </button>
              <button
                type="button"
                onClick={handleVerifyTumblerProof}
                className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                2. Submit Cycle Proof
              </button>
              {handshakeChallenge && (
                <span className="text-[11px] text-amber-300">Nonce: {handshakeChallenge}</span>
              )}
            </div>
            {handshakeResult && (
              <div
                className={`p-2 rounded border text-[11px] flex items-center gap-2 ${
                  handshakeResult.ok
                    ? 'bg-emerald-950/40 border-emerald-700 text-emerald-300'
                    : 'bg-red-950/40 border-red-800 text-red-300'
                }`}
              >
                {handshakeResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{handshakeResult.text}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Animated Traffic Radar / Packet Filter Monitor */}
      <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Real-Time Packet Filter Radar & Telemetry Interceptor</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live inspection of outbound & inbound flows across DragoniOS network interfaces.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs font-mono">
              <button
                onClick={() => setFilterType('all')}
                className={`px-2.5 py-1 rounded cursor-pointer ${filterType === 'all' ? 'bg-cyan-900 text-cyan-200' : 'text-slate-400'}`}
              >
                All
              </button>
              <button
                onClick={() => setFilterType('block')}
                className={`px-2.5 py-1 rounded cursor-pointer ${filterType === 'block' ? 'bg-red-950 text-red-300' : 'text-slate-400'}`}
              >
                Blocked ({packetStream.filter(p => p.verdict === 'block').length})
              </button>
              <button
                onClick={() => setFilterType('pass')}
                className={`px-2.5 py-1 rounded cursor-pointer ${filterType === 'pass' ? 'bg-emerald-950 text-emerald-300' : 'text-slate-400'}`}
              >
                Passed ({packetStream.filter(p => p.verdict === 'pass').length})
              </button>
            </div>
          </div>
        </div>

        {/* Live Packet Table */}
        <div className="rounded-lg border border-slate-800/80 overflow-hidden bg-black/60">
          <div className="max-h-60 overflow-y-auto font-mono text-xs scrollbar-thin scrollbar-thumb-slate-800">
            <table className="w-full text-left">
              <thead className="bg-slate-900/90 text-slate-400 text-[11px] uppercase sticky top-0 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Verdict</th>
                  <th className="py-2 px-3">Protocol</th>
                  <th className="py-2 px-3">Destination</th>
                  <th className="py-2 px-3">Service / Vector</th>
                  <th className="py-2 px-3">Enforced Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {filteredPackets.map((pkt) => (
                  <tr 
                    key={pkt.id} 
                    className={`hover:bg-slate-900/40 transition-colors ${
                      pkt.verdict === 'block' ? 'bg-red-950/10' : 'bg-emerald-950/10'
                    }`}
                  >
                    <td className="py-2 px-3 text-slate-500 text-[11px]">
                      {pkt.timestamp}
                    </td>
                    <td className="py-2 px-3">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        pkt.verdict === 'block'
                          ? 'bg-red-950 text-red-400 border border-red-800/80 animate-pulse'
                          : 'bg-emerald-950 text-emerald-400 border border-emerald-800/80'
                      }`}>
                        {pkt.verdict === 'block' ? 'BLOCKED' : 'PASS'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300 font-semibold">
                      {pkt.protocol}
                    </td>
                    <td className="py-2 px-3 text-cyan-300 truncate max-w-[160px]">
                      {pkt.destination}
                    </td>
                    <td className="py-2 px-3 text-slate-300 truncate max-w-[220px]">
                      {pkt.serviceDescription}
                    </td>
                    <td className="py-2 px-3 text-slate-400 text-[11px] truncate max-w-[200px]">
                      <code>{pkt.matchedRule}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ruleset Configuration & Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Active Ruleset Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Filter className="w-4 h-4 text-cyan-400" />
                <span>Active Packet Filter Ruleset</span>
              </h3>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-2.5 py-1 text-xs font-mono rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Rule</span>
              </button>
            </div>

            <div className="space-y-2">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className={`p-3 rounded-lg border transition-all flex items-start justify-between gap-3 ${
                    rule.isActive
                      ? rule.action === 'block'
                        ? 'bg-red-950/20 border-red-900/60'
                        : 'bg-emerald-950/20 border-emerald-900/60'
                      : 'bg-slate-900/30 border-slate-800 opacity-50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        rule.action === 'block'
                          ? 'bg-red-900 text-red-200'
                          : 'bg-emerald-900 text-emerald-200'
                      }`}>
                        {rule.action.toUpperCase()}
                      </span>
                      <code className="text-xs font-mono font-bold text-white">
                        {rule.raw}
                      </code>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400">
                      {rule.comment}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleRule(rule.id)}
                      className={`px-2 py-1 text-[10px] font-mono rounded cursor-pointer ${
                        rule.isActive
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-cyan-950 text-cyan-400 hover:bg-cyan-900'
                      }`}
                    >
                      {rule.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Col: Raw pf.conf.nexus & Zero-Trust Ruleset File Viewer */}
        <div className="space-y-4">
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span>{pfViewerMode === 'zerotrust' ? 'pf.conf.zerotrust' : 'pf.conf.nexus'}</span>
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPfViewerMode('zerotrust')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                    pfViewerMode === 'zerotrust' ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  Zero-Trust
                </button>
                <button
                  type="button"
                  onClick={() => setPfViewerMode('nexus')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                    pfViewerMode === 'nexus' ? 'bg-cyan-900 text-cyan-200' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  Nexus
                </button>
                <button
                  onClick={copyPfConf}
                  className="p-1 hover:text-cyan-400 text-slate-400 cursor-pointer"
                  title="Copy pf.conf content"
                >
                  {copiedPf ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={downloadPfConf}
                  className="p-1 hover:text-cyan-400 text-slate-400 cursor-pointer"
                  title="Download pf.conf.nexus"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-black font-mono text-xs text-cyan-300 border border-slate-800 overflow-x-auto whitespace-pre leading-relaxed select-all">
              {pfViewerMode === 'zerotrust' && zeroTrustPfText ? zeroTrustPfText : EXTRACTED_PF_CONF}
            </div>

            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>Kernel Invocation Command:</span>
                <button
                  onClick={copyPfctlCmd}
                  className="hover:text-cyan-400 flex items-center gap-1 cursor-pointer"
                >
                  {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </button>
              </div>
              <code className="text-emerald-400 block break-all">
                {pfctlCmd}
              </code>
            </div>
          </div>
        </div>
      </div>

      {/* Add Custom Rule Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <h4 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              <span>Add Custom Packet Filter Rule</span>
            </h4>

            <form onSubmit={handleAddRule} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Action
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 font-mono text-xs text-white cursor-pointer">
                    <input
                      type="radio"
                      name="action"
                      checked={newRuleAction === 'pass'}
                      onChange={() => setNewRuleAction('pass')}
                    />
                    <span>Pass (Allow)</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-mono text-xs text-white cursor-pointer">
                    <input
                      type="radio"
                      name="action"
                      checked={newRuleAction === 'block'}
                      onChange={() => setNewRuleAction('block')}
                    />
                    <span>Block (Deny)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  PF Rule Syntax (e.g., "pass out proto tcp to 10.0.0.1 port 22")
                </label>
                <input
                  type="text"
                  placeholder="pass out proto tcp to 10.0.0.1 port 22"
                  value={newRuleRaw}
                  onChange={(e) => setNewRuleRaw(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Comment / Purpose
                </label>
                <input
                  type="text"
                  placeholder="Allow secure SSH to internal bastion host"
                  value={newRuleComment}
                  onChange={(e) => setNewRuleComment(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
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
                  Append Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
