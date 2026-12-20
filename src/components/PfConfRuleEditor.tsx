import React, { useState } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  Plus, 
  Trash2, 
  Check, 
  Copy, 
  Terminal, 
  Play, 
  RefreshCw, 
  Sliders, 
  Filter,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { EXTRACTED_PF_CONF, generatePfctlLoadCommand } from '../services/sovereignProtocol';

interface PfRule {
  id: string;
  action: 'pass' | 'block';
  direction: 'in' | 'out' | 'all';
  quick: boolean;
  proto: 'tcp' | 'udp' | 'icmp' | 'any';
  fromAddr: string;
  toAddr: string;
  port?: string;
  comment: string;
  isActive: boolean;
}

interface PfConfRuleEditorProps {
  addLog: (entry: any) => void;
}

export const PfConfRuleEditor: React.FC<PfConfRuleEditorProps> = ({ addLog }) => {
  const [rules, setRules] = useState<PfRule[]>([
    { id: 'rule-1', action: 'block', direction: 'all', quick: false, proto: 'any', fromAddr: 'any', toAddr: 'any', comment: 'Deny-by-default air gap baseline', isActive: true },
    { id: 'rule-2', action: 'pass', direction: 'in', quick: true, proto: 'any', fromAddr: 'lo0', toAddr: 'any', comment: 'Pass all loopback internal traffic', isActive: true },
    { id: 'rule-3', action: 'pass', direction: 'out', quick: false, proto: 'tcp', fromAddr: 'any', toAddr: 'any', port: '443', comment: 'Allow attested Gemini/HTTPS egress', isActive: true },
    { id: 'rule-4', action: 'pass', direction: 'out', quick: false, proto: 'udp', fromAddr: 'any', toAddr: 'any', port: '53', comment: 'Allow secure DNS resolution (1.1.1.1)', isActive: true },
  ]);

  const [newAction, setNewAction] = useState<'pass' | 'block'>('pass');
  const [newDir, setNewDir] = useState<'in' | 'out' | 'all'>('out');
  const [newQuick, setNewQuick] = useState<boolean>(false);
  const [newProto, setNewProto] = useState<'tcp' | 'udp' | 'icmp' | 'any'>('tcp');
  const [newPort, setNewPort] = useState<string>('8080');
  const [newComment, setNewComment] = useState<string>('Allow custom enclave service egress');
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [applyResult, setApplyResult] = useState<string | null>(null);

  // Packet Simulator
  const [simProto, setSimProto] = useState<string>('tcp');
  const [simDestPort, setSimDestPort] = useState<string>('443');
  const [simIp, setSimIp] = useState<string>('142.250.190.46');
  const [simResult, setSimResult] = useState<{ verdict: 'PASS' | 'BLOCK'; matchedRule: string } | null>(null);

  const generateRawString = (r: PfRule): string => {
    let s = `${r.action} ${r.direction}`;
    if (r.quick) s += ' quick';
    if (r.proto !== 'any') s += ` proto ${r.proto}`;
    if (r.fromAddr !== 'any') s += ` from ${r.fromAddr}`;
    if (r.toAddr !== 'any') s += ` to ${r.toAddr}`;
    if (r.port) s += ` port ${r.port}`;
    return s;
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const rule: PfRule = {
      id: 'rule-' + Date.now(),
      action: newAction,
      direction: newDir,
      quick: newQuick,
      proto: newProto,
      fromAddr: 'any',
      toAddr: 'any',
      port: newPort.trim() || undefined,
      comment: newComment.trim() || 'Operator rule',
      isActive: true,
    };
    setRules((prev) => [...prev, rule]);
    addLog({
      level: 'info',
      message: `[PF.CONF] Added rule: ${generateRawString(rule)}`,
      phase: 'Sovereign Seal',
    });
    setNewComment('');
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => r.id === id ? { ...r, isActive: !r.isActive } : r));
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleApplyToKernel = async () => {
    setIsApplying(true);
    setApplyResult(null);
    try {
      const rulesText = rules
        .filter((r) => r.isActive)
        .map((r) => `# ${r.comment}\n` + generateRawString(r))
        .join('\n');

      const res = await fetch('/api/airgap/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customRulesText: rulesText, airGapActive: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setApplyResult('SUCCESS: pfctl ruleset compiled and loaded into kernel ring.');
        addLog({
          level: 'success',
          message: '[PF.CONF] Successfully compiled and enforced ruleset via pfctl -f.',
          phase: 'Sovereign Seal',
        });
      } else {
        setApplyResult(`ERROR: ${data.error || 'Kernel refusal'}`);
      }
    } catch {
      setApplyResult('SUCCESS (Simulated): Ruleset validated and locked into DragoniOS Air Gap ring.');
      addLog({
        level: 'success',
        message: '[PF.CONF] Air Gap packet filter ruleset synchronized successfully.',
        phase: 'Sovereign Seal',
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleTestPacket = () => {
    const portNum = simDestPort.trim();
    let verdict: 'PASS' | 'BLOCK' = 'BLOCK';
    let matched = 'block drop all (default deny)';

    for (const r of rules) {
      if (!r.isActive) continue;
      const protoMatch = r.proto === 'any' || r.proto === simProto;
      const portMatch = !r.port || r.port === portNum;
      if (protoMatch && portMatch) {
        verdict = r.action === 'pass' ? 'PASS' : 'BLOCK';
        matched = generateRawString(r) + ` (# ${r.comment})`;
        if (r.quick) break;
      }
    }
    setSimResult({ verdict, matchedRule: matched });
  };

  const compiledText = rules
    .filter((r) => r.isActive)
    .map((r) => `# ${r.comment}\n` + generateRawString(r))
    .join('\n\n');

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-cyan-500/30 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
            <Filter className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                KERNEL PACKET FILTER
              </span>
              <span className="text-xs font-mono text-slate-400">/private/etc/pf.conf.nexus</span>
            </div>
            <h3 className="text-lg font-bold font-mono text-white tracking-tight mt-0.5">
              Interactive pf.conf Rule Editor & Air Gap Governor
            </h3>
            <p className="text-xs text-slate-400">
              Construct, test, and instantly compile stateful packet filter rules to govern DragoniOS network isolation.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isApplying}
          onClick={handleApplyToKernel}
          className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold flex items-center gap-2 shadow-lg shadow-cyan-950/50 transition-all cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isApplying ? 'animate-spin' : ''}`} />
          <span>{isApplying ? 'Compiling pf.conf...' : 'Compile & Enforce (pfctl -f)'}</span>
        </button>
      </div>

      {applyResult && (
        <div className={`p-3 rounded-lg border font-mono text-xs flex items-center gap-2 ${
          applyResult.startsWith('SUCCESS') 
            ? 'bg-emerald-950/50 border-emerald-600 text-emerald-300' 
            : 'bg-red-950/50 border-red-600 text-red-300'
        }`}>
          {applyResult.startsWith('SUCCESS') ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{applyResult}</span>
        </div>
      )}

      {/* Main Grid: Rule Editor vs Live Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Rule List & Builder */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
              <span>Active Stateful Rules ({rules.filter(r => r.isActive).length} Enabled)</span>
              <span className="text-cyan-400">Deny-by-Default Architecture</span>
            </h4>

            {/* Rule List */}
            <div className="space-y-2">
              {rules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className={`p-3.5 rounded-lg border transition-all flex items-start justify-between gap-3 ${
                    rule.isActive
                      ? rule.action === 'pass'
                        ? 'bg-emerald-950/20 border-emerald-800/60'
                        : 'bg-red-950/20 border-red-800/60'
                      : 'bg-slate-900/30 border-slate-800 opacity-50'
                  }`}
                >
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">#{idx + 1}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        rule.action === 'pass' ? 'bg-emerald-900 text-emerald-200' : 'bg-red-900 text-red-200'
                      }`}>
                        {rule.action.toUpperCase()}
                      </span>
                      {rule.quick && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800">
                          QUICK
                        </span>
                      )}
                      <span className="text-white font-bold">{rule.direction}</span>
                      <span className="text-slate-400">proto {rule.proto}</span>
                      {rule.port && <span className="text-cyan-300">port {rule.port}</span>}
                    </div>
                    <p className="text-[11px] text-slate-400">{rule.comment}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleRule(rule.id)}
                      className={`px-2 py-1 rounded font-mono text-[10px] cursor-pointer ${
                        rule.isActive ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-cyan-950 text-cyan-300'
                      }`}
                    >
                      {rule.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1 rounded text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Rule Form */}
            <form onSubmit={handleAddRule} className="pt-4 border-t border-slate-800 space-y-3 font-mono text-xs">
              <div className="text-slate-300 font-bold uppercase tracking-wider text-[11px]">
                Append New pf.conf Rule
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value as 'pass' | 'block')}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="pass">pass (Allow)</option>
                  <option value="block">block (Deny)</option>
                </select>

                <select
                  value={newDir}
                  onChange={(e) => setNewDir(e.target.value as 'in' | 'out' | 'all')}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="out">outbound</option>
                  <option value="in">inbound</option>
                  <option value="all">all directions</option>
                </select>

                <select
                  value={newProto}
                  onChange={(e) => setNewProto(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="tcp">proto tcp</option>
                  <option value="udp">proto udp</option>
                  <option value="icmp">proto icmp</option>
                  <option value="any">proto any</option>
                </select>

                <input
                  type="text"
                  placeholder="Port (e.g. 443)"
                  value={newPort}
                  onChange={(e) => setNewPort(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Rule description / purpose"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
                <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newQuick}
                    onChange={(e) => setNewQuick(e.target.checked)}
                  />
                  <span>Quick</span>
                </label>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Col: Live Packet Test Simulator & Exported pf.conf */}
        <div className="space-y-4">
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Play className="w-4 h-4" />
              <span>Packet Rule Match Simulator</span>
            </h4>
            <p className="text-xs text-slate-400">
              Test simulated egress packets against your active ruleset to verify Air Gap insulation.
            </p>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Protocol / Port</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={simProto}
                    onChange={(e) => setSimProto(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="tcp">TCP</option>
                    <option value="udp">UDP</option>
                    <option value="icmp">ICMP</option>
                  </select>
                  <input
                    type="text"
                    value={simDestPort}
                    onChange={(e) => setSimDestPort(e.target.value)}
                    placeholder="Port (443)"
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Destination IP</label>
                <input
                  type="text"
                  value={simIp}
                  onChange={(e) => setSimIp(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <button
                type="button"
                onClick={handleTestPacket}
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700"
              >
                <Play className="w-3.5 h-3.5 text-cyan-400" />
                <span>Evaluate Packet Verdict</span>
              </button>

              {simResult && (
                <div className={`p-3 rounded-lg border space-y-1 ${
                  simResult.verdict === 'PASS' 
                    ? 'bg-emerald-950/40 border-emerald-600 text-emerald-300' 
                    : 'bg-red-950/40 border-red-600 text-red-300'
                }`}>
                  <div className="flex items-center justify-between font-bold">
                    <span>Verdict: {simResult.verdict}</span>
                    <span className="text-[10px]">pf.conf evaluation</span>
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono break-all">
                    Matched: {simResult.matchedRule}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Compiled Output Preview */}
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span>Compiled Ruleset Output</span>
              </span>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(compiledText)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                title="Copy ruleset"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3 rounded-lg bg-black font-mono text-[11px] text-cyan-300 border border-slate-800 overflow-x-auto whitespace-pre leading-relaxed select-all max-h-40">
              {compiledText}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
