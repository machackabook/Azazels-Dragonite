import React, { useState, useEffect, useRef } from 'react';
import { 
  Terminal, Play, RefreshCw, X, Download, Copy, Check, Sparkles, 
  Code, ShieldCheck, Cpu, HardDrive, CornerDownLeft, Trash2, Zap
} from 'lucide-react';

interface CommandLineTerminalModalProps {
  isOpen: boolean;
  onClose: () => void;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

interface CommandHistoryItem {
  id: string;
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  timestamp: string;
}

export default function CommandLineTerminalModal({
  isOpen,
  onClose,
  addLog,
  isDarkMode = true
}: CommandLineTerminalModalProps) {
  const [commandInput, setCommandInput] = useState<string>('python3 scripts/os_interpunct.py');
  const [history, setHistory] = useState<CommandHistoryItem[]>([
    {
      id: 'init-cmd-1',
      command: 'python3 scripts/os_interpunct.py',
      stdout: `=== INITIALIZING OS INTERPUNCT PIPELINE STATE ===
[1/5] Hardware Dynamics Baselines Initiated via internal tracking threads.
[2/5] Simulating high-velocity mouse cursor dynamics...
[3/5] Harvester launched. Initiating MHTML grab pattern for: https://heygaia.io
Ingestion successful. Standalone asset mounted at: ledger_harvest/mock_snapshot_7a91f82b0e41.mhtml
[4/5] Gemma-3n processed platform parameters.
[5/5] Vosk/Lyra speakable sound engine mounted locally.
=== PIPELINE RUN COMPLETE. SYSTEM STABLE IN LEDGER ARCHIVE ===`,
      stderr: '',
      exitCode: 0,
      timestamp: new Date().toLocaleTimeString()
    }
  ]);

  const [executing, setExecuting] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollTop = terminalEndRef.current.scrollHeight;
    }
  }, [history]);

  const handleExecuteCommand = async (cmdToRun?: string) => {
    const cmd = cmdToRun || commandInput;
    if (!cmd.trim() || executing) return;

    setExecuting(true);
    try {
      const res = await fetch('/api/cli/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd })
      });
      const data = await res.json();

      const newHistoryItem: CommandHistoryItem = {
        id: `cmd-${Date.now()}`,
        command: cmd,
        stdout: data.stdout || '',
        stderr: data.stderr || '',
        exitCode: data.exitCode ?? 0,
        timestamp: new Date().toLocaleTimeString()
      };

      setHistory((prev) => [...prev, newHistoryItem]);
      if (addLog) addLog(`CLI EXEC: '${cmd}' (exit code: ${data.exitCode})`, data.exitCode === 0 ? 'success' : 'alert');
    } catch (e: any) {
      setHistory((prev) => [
        ...prev,
        {
          id: `cmd-err-${Date.now()}`,
          command: cmd,
          stdout: '',
          stderr: e.message || 'Execution failed',
          exitCode: 1,
          timestamp: new Date().toLocaleTimeString()
        }
      ]);
    } finally {
      setExecuting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleExecuteCommand();
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadTerminalLog = () => {
    const content = history
      .map(
        (h) =>
          `[$ ${h.timestamp}] ${h.command}\n${h.stdout}${
            h.stderr ? `\n[STDERR]:\n${h.stderr}` : ''
          }\n----------------------------------------`
      )
      .join('\n\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terminal_session_log_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
              <Terminal className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                COMMAND LINE INTERACTIVE TERMINAL
                <span className="text-[10px] bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded font-bold">
                  SHELL ACTIVE
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Direct execution shell for Python scripts, threat diagnostics & system commands.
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

        {/* Quick Command Preset Chips */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-[10px] uppercase text-slate-500 font-bold">Preset Scripts:</span>
          
          <button
            onClick={() => {
              setCommandInput('python3 scripts/os_interpunct.py');
              handleExecuteCommand('python3 scripts/os_interpunct.py');
            }}
            className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer"
          >
            🐍 os_interpunct.py
          </button>

          <button
            onClick={() => {
              setCommandInput('python3 scripts/github_cron_guard.py');
              handleExecuteCommand('python3 scripts/github_cron_guard.py');
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all cursor-pointer"
          >
            🛡️ github_cron_guard.py
          </button>

          <button
            onClick={() => {
              setCommandInput('python3 scripts/threat_takeover.py "machackabook@gmail.com"');
              handleExecuteCommand('python3 scripts/threat_takeover.py "machackabook@gmail.com"');
            }}
            className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-bold transition-all cursor-pointer"
          >
            ⚡ threat_takeover.py
          </button>

          <button
            onClick={() => {
              setCommandInput('ls -la scripts');
              handleExecuteCommand('ls -la scripts');
            }}
            className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition-all cursor-pointer"
          >
            📁 ls -la scripts
          </button>
        </div>

        {/* Terminal Screen Container */}
        <div className={`p-4 rounded-xl border ${cardBg} flex-1 flex flex-col justify-between overflow-hidden shadow-inner min-h-[320px]`}>
          
          {/* Output Buffer */}
          <div
            ref={terminalEndRef}
            className="flex-1 overflow-y-auto space-y-3 font-mono text-xs pr-2 max-h-[420px]"
          >
            {history.map((item) => (
              <div key={item.id} className="space-y-1.5 border-b border-slate-900/80 pb-3">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-purple-400 font-bold">commander@nexus:~$</span>
                    <span className="text-slate-100 font-bold">{item.command}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      item.exitCode === 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      EXIT {item.exitCode}
                    </span>
                    <button
                      onClick={() => copyToClipboard(item.stdout || item.stderr, item.id)}
                      className="hover:text-slate-200 transition-colors"
                      title="Copy output"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {item.stdout && (
                  <pre className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-slate-200 text-[11px] leading-relaxed whitespace-pre-wrap font-mono overflow-x-auto">
                    {item.stdout}
                  </pre>
                )}

                {item.stderr && (
                  <pre className="p-3 bg-red-950/20 rounded-lg border border-red-500/30 text-red-300 text-[11px] leading-relaxed whitespace-pre-wrap font-mono overflow-x-auto">
                    {item.stderr}
                  </pre>
                )}
              </div>
            ))}
          </div>

          {/* Interactive Command Input Box */}
          <div className="pt-3 border-t border-slate-800 flex items-center gap-2 mt-2">
            <span className="text-purple-400 font-bold text-xs shrink-0">
              commander@nexus:~$
            </span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter shell or python command..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-purple-500 font-mono"
            />
            <button
              onClick={() => handleExecuteCommand()}
              disabled={executing}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-[0_0_15px_rgba(168,85,247,0.3)] disabled:opacity-50 shrink-0"
            >
              {executing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CornerDownLeft className="w-3.5 h-3.5" />}
              <span>Run</span>
            </button>
          </div>

        </div>

        {/* Footer Toolbar */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <button
              onClick={downloadTerminalLog}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Save Session Log
            </button>
            <button
              onClick={() => setHistory([])}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Terminal
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Terminal
          </button>
        </div>

      </div>
    </div>
  );
}
