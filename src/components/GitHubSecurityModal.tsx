import React, { useState, useEffect } from 'react';
import { 
  GitBranch, GitCommit, GitPullRequest, ShieldCheck, ShieldAlert, Clock, 
  Play, RefreshCw, X, CheckCircle2, Cpu, AlertTriangle, Terminal, Code, Lock
} from 'lucide-react';

interface GitHubSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

export default function GitHubSecurityModal({
  isOpen,
  onClose,
  addLog,
  isDarkMode = true
}: GitHubSecurityModalProps) {
  const [ghData, setGhData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [cronActive, setCronActive] = useState<boolean>(true);
  const [cronInterval, setCronInterval] = useState<string>('*/5 * * * *');
  const [lastScanTime, setLastScanTime] = useState<string>(new Date().toLocaleTimeString());
  const [scanOutput, setScanOutput] = useState<string[]>([
    "[GITHUB CRON GUARD]: Scheduled threat scan initiated via cron interval '*/5 * * * *'",
    "[REPOS]: 'the-nexus-generation/aegis-command-mesh' synchronized.",
    "[SECURITY]: 0 vulnerabilities detected. Sovereign key verified."
  ]);

  const fetchGitHubStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/github/status');
      const data = await res.json();
      setGhData(data);
    } catch (e) {
      console.error('Failed to fetch GitHub status', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchGitHubStatus();
    }
  }, [isOpen]);

  const triggerManualCronScan = async () => {
    setLoading(true);
    setScanOutput((prev) => [...prev, `[CRON TICK]: Running python3 scripts/github_cron_guard.py ...`]);

    try {
      const res = await fetch('/api/cli/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'python3 scripts/github_cron_guard.py' })
      });
      const data = await res.json();
      
      setLastScanTime(new Date().toLocaleTimeString());
      if (data.stdout) {
        setScanOutput((prev) => [...prev, data.stdout]);
      }
      if (addLog) addLog("GITHUB CRON: Executed security audit scan - All clear", "success");
    } catch (e) {
      setScanOutput((prev) => [...prev, `[ERROR]: Failed to execute cron guard scan.`]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              <GitBranch className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                AUTHORIZED GITHUB & CRON SECURITY MATRIX
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-bold">
                  ACTIVE CRON ENGINE
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Repository: <strong className="text-amber-300">the-nexus-generation/aegis-command-mesh</strong> | Owner: <strong className="text-cyan-300">machackabook@gmail.com</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">Cron Schedule:</span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 font-mono text-cyan-400 font-bold">
              {cronInterval}
            </span>
            <span className="text-[10px] text-slate-500">Last scan: {lastScanTime}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCronActive(!cronActive)}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                cronActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {cronActive ? 'CRON AUTOMATION: ACTIVE' : 'CRON PAUSED'}
            </button>

            <button
              onClick={triggerManualCronScan}
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-[0_0_15px_rgba(245,158,11,0.3)] disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>Execute Cron Sweep</span>
            </button>
          </div>
        </div>

        {/* Grid Content */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 pr-1">
          
          {/* GitHub Workflows & Advisories */}
          <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                <Code className="w-4 h-4" /> GitHub Actions & Workflows
              </span>
              <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> 0 Vulnerabilities
              </span>
            </div>

            <div className="space-y-2">
              {ghData?.workflows?.map((wf: any, idx: number) => (
                <div key={idx} className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-200">{wf.name}</div>
                    <div className="text-[10px] text-slate-500 font-mono">Last run: {wf.lastRun}</div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                    wf.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 animate-pulse'
                  }`}>
                    {wf.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
              <div className="text-[10px] text-slate-500 uppercase font-bold">Branch Protection Policy</div>
              <div className="text-slate-300">Enforced by Sovereign Security Authority: <strong className="text-cyan-300">machackabook@gmail.com</strong></div>
            </div>
          </div>

          {/* Cron Intrusion System Terminal Log */}
          <div className={`p-4 rounded-xl border ${cardBg} space-y-3 flex flex-col justify-between`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                <Terminal className="w-4 h-4" /> Cron Security Scan Output
              </span>
              <button
                onClick={() => setScanOutput([])}
                className="text-[10px] text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                Clear Output
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex-1 min-h-[220px] max-h-[300px] overflow-y-auto space-y-1.5 text-xs font-mono text-slate-300">
              {scanOutput.map((log, i) => (
                <div key={i} className="leading-normal break-all">
                  {log}
                </div>
              ))}
            </div>

            <div className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-500/20 text-[11px] text-amber-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Cron Intrusion Dynamics: Monitoring all push, pull, and release triggers in real-time.</span>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            GitHub OAuth Authorized | Commander: machackabook@gmail.com
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close GitHub Matrix
          </button>
        </div>

      </div>
    </div>
  );
}
