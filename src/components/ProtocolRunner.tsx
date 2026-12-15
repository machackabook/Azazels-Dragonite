import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  RotateCcw, 
  CheckCircle2, 
  CircleDot, 
  ChevronRight, 
  Terminal as TerminalIcon, 
  Zap, 
  ShieldCheck, 
  Copy, 
  Check, 
  Download,
  Flame,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { ProtocolLogEntry, HostTelemetry, CryptConfig } from '../types/protocol';
import { EXTRACTED_RAW_SCRIPT } from '../services/sovereignProtocol';

interface ProtocolRunnerProps {
  telemetry: HostTelemetry;
  setTelemetry: React.Dispatch<React.SetStateAction<HostTelemetry>>;
  cryptConfig: CryptConfig;
  onCryptCreated: () => void;
  onFirewallEngaged: () => void;
  logs: ProtocolLogEntry[];
  addLog: (entry: Omit<ProtocolLogEntry, 'id' | 'timestamp'>) => void;
  onReset: () => void;
}

export const ProtocolRunner: React.FC<ProtocolRunnerProps> = ({
  telemetry,
  setTelemetry,
  cryptConfig,
  onCryptCreated,
  onFirewallEngaged,
  logs,
  addLog,
  onReset,
}) => {
  const [mode, setMode] = useState<'step' | 'auto' | 'fast'>('auto');
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const steps = [
    {
      id: 'step-0',
      phase: 'INIT',
      title: 'Announce Protocol & Detect Link',
      command: 'echo "INITIATING PROTOCOL: SOVEREIGN SEAL..." && echo "Physical link detected. Preparing DragoniOS for autonomy."',
      description: 'Verifies physical hardware link and initiates Sovereign Seal autonomous staging.',
    },
    {
      id: 'step-1',
      phase: 'PHASE 1',
      title: 'Architect The Crypt (Sparsebundle Parameters)',
      command: `BUNDLE_NAME="${cryptConfig.bundleName}" && BUNDLE_SIZE="${cryptConfig.bundleSize}" && ENCRYPTION_TYPE="${cryptConfig.encryptionType}" && FILESYSTEM="${cryptConfig.filesystem}"`,
      description: `Defines parameters for dynamic expanding APFS container with ${cryptConfig.encryptionType} encryption up to ${cryptConfig.bundleSize}.`,
    },
    {
      id: 'step-2',
      phase: 'PHASE 1',
      title: 'Execute hdiutil & Mount The Crypt',
      command: `hdiutil create -size ${cryptConfig.bundleSize} -type SPARSESPARSE -fs ${cryptConfig.filesystem} -volname ${cryptConfig.bundleName} -encryption ${cryptConfig.encryptionType} ~/Desktop/${cryptConfig.bundleName}`,
      description: 'Generates encrypted sparse bundle on desktop, prompts for cryptographic key, and prepares secure mount.',
    },
    {
      id: 'step-3',
      phase: 'PHASE 2',
      title: 'Architect Air Gap Ruleset (/private/etc/pf.conf.nexus)',
      command: `cat > /private/etc/pf.conf.nexus << EOL\nblock all\npass on lo0\npass out proto {tcp, udp} to 1.1.1.1 port 53\npass out proto {tcp, udp} to 8.8.8.8 port 53\npass out proto tcp to any port 443\nEOL`,
      description: 'Constructs strict packet filter rules: blocks all traffic by default, allows loopback lo0, DNS 53 to trusted resolvers, and HTTPS 443 git sync.',
    },
    {
      id: 'step-4',
      phase: 'PHASE 2',
      title: 'Engage Packet Filter Firewall (pfctl -f & pfctl -e)',
      command: 'pfctl -f /private/etc/pf.conf.nexus && pfctl -e',
      description: 'Activates kernel firewall enforcement, severing com.apple background telemetry and untrusted flow diverts.',
    },
    {
      id: 'step-5',
      phase: 'COMPLETE',
      title: 'Sovereign Seal Complete & Autonomous Operation',
      command: 'echo "PROTOCOL SOVEREIGN SEAL COMPLETE." && echo "The Crypt is built. The Air Gap is established."',
      description: 'All external communications severed, storage encrypted. DragoniOS enters sovereign autonomy state.',
    },
  ];

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Handle single step execution
  const executeStep = (stepIdx: number) => {
    const step = steps[stepIdx];
    if (!step) return;

    addLog({
      level: 'cmd',
      message: `$ ${step.command.split('\n')[0]}`,
      phase: step.phase as any,
    });

    if (stepIdx === 0) {
      addLog({ level: 'info', message: 'INITIATING PROTOCOL: SOVEREIGN SEAL...', phase: 'INIT' });
      addLog({ level: 'info', message: 'Physical link detected. Preparing DragoniOS for autonomy.', phase: 'INIT' });
      setTelemetry((prev) => ({
        ...prev,
        physicalLink: 'VERIFIED',
        autonomyIndex: Math.max(prev.autonomyIndex, 35),
      }));
    } else if (stepIdx === 1) {
      addLog({ level: 'phase', message: `[PHASE 1] Architecting '${cryptConfig.bundleName}.sparsebundle'...`, phase: 'PHASE 1' });
      addLog({ level: 'info', message: `Parameters: Size=${cryptConfig.bundleSize}, FS=${cryptConfig.filesystem}, Cipher=${cryptConfig.encryptionType}`, phase: 'PHASE 1' });
      setTelemetry((prev) => ({
        ...prev,
        autonomyIndex: Math.max(prev.autonomyIndex, 50),
      }));
    } else if (stepIdx === 2) {
      addLog({ level: 'info', message: `Allocating sparse bundle container at ~/Desktop/${cryptConfig.bundleName}...`, phase: 'PHASE 1' });
      addLog({ level: 'success', message: `[SUCCESS] '${cryptConfig.bundleName}.sparsebundle' has been created. The Crypt is ready.`, phase: 'PHASE 1' });
      onCryptCreated();
      setTelemetry((prev) => ({
        ...prev,
        cryptStatus: 'MOUNTED_SECURE',
        autonomyIndex: Math.max(prev.autonomyIndex, 70),
      }));
    } else if (stepIdx === 3) {
      addLog({ level: 'phase', message: '[PHASE 2] Severing external communications...', phase: 'PHASE 2' });
      addLog({ level: 'info', message: 'Creating new firewall ruleset at /private/etc/pf.conf.nexus...', phase: 'PHASE 2' });
      addLog({ level: 'success', message: '[+] Firewall ruleset created. Default deny initialized.', phase: 'PHASE 2' });
      setTelemetry((prev) => ({
        ...prev,
        autonomyIndex: Math.max(prev.autonomyIndex, 85),
      }));
    } else if (stepIdx === 4) {
      addLog({ level: 'info', message: 'Loading ruleset via pfctl -f /private/etc/pf.conf.nexus...', phase: 'PHASE 2' });
      addLog({ level: 'info', message: 'Enabling packet filter engine via pfctl -e...', phase: 'PHASE 2' });
      addLog({ level: 'success', message: '[SUCCESS] Sovereign Seal firewall is now active. External com.apple and flow diverts are blocked.', phase: 'PHASE 2' });
      addLog({ level: 'success', message: '[+] DragoniOS is now operating in a state of controlled isolation.', phase: 'PHASE 2' });
      onFirewallEngaged();
      setTelemetry((prev) => ({
        ...prev,
        firewallState: 'ENFORCING',
        isolationStatus: 'SOVEREIGN_ISOLATED',
        autonomyIndex: 95,
        blockedTelemetryCount: prev.blockedTelemetryCount + 12,
      }));
    } else if (stepIdx === 5) {
      addLog({ level: 'success', message: 'PROTOCOL SOVEREIGN SEAL COMPLETE.', phase: 'SYSTEM' });
      addLog({ level: 'success', message: 'The Crypt is built. The Air Gap is established.', phase: 'SYSTEM' });
      setTelemetry((prev) => ({
        ...prev,
        autonomyIndex: 100,
        isolationStatus: 'SOVEREIGN_ISOLATED',
      }));
    }

    setCurrentStepIndex(stepIdx + 1);
  };

  // Run automatically
  useEffect(() => {
    let timer: any;
    if (isRunning && currentStepIndex < steps.length) {
      const delay = mode === 'fast' ? 120 : 1200;
      timer = setTimeout(() => {
        executeStep(currentStepIndex);
      }, delay);
    } else if (isRunning && currentStepIndex >= steps.length) {
      setIsRunning(false);
    }
    return () => clearTimeout(timer);
  }, [isRunning, currentStepIndex, mode]);

  const handleStartAuto = () => {
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleFastTurbo = () => {
    setMode('fast');
    setIsRunning(true);
  };

  const handleResetFlow = () => {
    setIsRunning(false);
    setCurrentStepIndex(0);
    onReset();
  };

  const copyFullScript = () => {
    navigator.clipboard.writeText(EXTRACTED_RAW_SCRIPT);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const downloadScriptFile = () => {
    const blob = new Blob([EXTRACTED_RAW_SCRIPT], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sovereign_seal.sh';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isProtocolFinished = currentStepIndex >= steps.length;

  return (
    <div className="space-y-6">
      {/* Top Banner / Mode Controller */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-cyan-950 text-cyan-400 border border-cyan-800">
              ORCHESTRATOR v2.4
            </span>
            <span className="text-xs font-mono text-slate-400">
              Source: Document 137451921129154222
            </span>
          </div>
          <h2 className="text-xl font-bold font-mono text-white tracking-tight flex items-center gap-2">
            Protocol Sovereign Seal Pipeline
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5 max-w-2xl">
            Execute the sequence to establish the encrypted Crypt (<code className="text-cyan-300">Pandora.sparsebundle</code>) and Packet Filter air gap network isolation on DragoniOS.
          </p>
        </div>

        {/* Mode Selector & Execution Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => { setMode('step'); setIsRunning(false); }}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-all cursor-pointer ${
                mode === 'step' 
                  ? 'bg-cyan-900 text-cyan-200 font-bold' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Step-by-Step
            </button>
            <button
              onClick={() => { setMode('auto'); }}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-all cursor-pointer ${
                mode === 'auto' 
                  ? 'bg-cyan-900 text-cyan-200 font-bold' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Automatic
            </button>
            <button
              onClick={() => { setMode('fast'); }}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                mode === 'fast' 
                  ? 'bg-emerald-900 text-emerald-200 font-bold' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3 h-3 text-emerald-400 fill-current" />
              Fast Turbo
            </button>
          </div>

          {/* Action Trigger Buttons */}
          {mode === 'step' ? (
            <button
              onClick={() => executeStep(currentStepIndex)}
              disabled={isProtocolFinished}
              className={`px-4 py-2 rounded-lg font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                isProtocolFinished
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)]'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
              <span>Step {currentStepIndex + 1}/{steps.length}: {isProtocolFinished ? 'Completed' : 'Execute Step'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {!isRunning ? (
                <button
                  onClick={handleStartAuto}
                  disabled={isProtocolFinished}
                  className={`px-4 py-2 rounded-lg font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    isProtocolFinished
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{currentStepIndex === 0 ? 'Start Automatic Sequence' : 'Resume Sequence'}</span>
                </button>
              ) : (
                <button
                  onClick={handlePause}
                  className="px-4 py-2 rounded-lg font-mono text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-2 transition-all cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Pause Sequence</span>
                </button>
              )}

              <button
                onClick={handleFastTurbo}
                className="px-3 py-2 rounded-lg font-mono text-xs font-bold bg-cyan-700/60 hover:bg-cyan-600 text-cyan-200 flex items-center gap-1.5 transition-all cursor-pointer"
                title="Instant execution without delays"
              >
                <Flame className="w-4 h-4 text-cyan-300" />
                <span>Turbo</span>
              </button>
            </div>
          )}

          <button
            onClick={handleResetFlow}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all cursor-pointer"
            title="Reset Protocol State"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress & Milestone Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {steps.map((step, idx) => {
          const isDone = idx < currentStepIndex;
          const isCurrent = idx === currentStepIndex;
          const isPending = idx > currentStepIndex;

          return (
            <div
              key={step.id}
              className={`p-3.5 rounded-xl border transition-all ${
                isDone
                  ? 'bg-emerald-950/20 border-emerald-800/60 text-slate-200'
                  : isCurrent
                  ? 'bg-cyan-950/40 border-cyan-500/80 shadow-[0_0_15px_rgba(6,182,212,0.15)] ring-1 ring-cyan-500/30'
                  : 'bg-slate-900/50 border-slate-800/60 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  isDone 
                    ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-700' 
                    : isCurrent 
                    ? 'bg-cyan-900/80 text-cyan-200 border border-cyan-500' 
                    : 'bg-slate-800 text-slate-400'
                }`}>
                  {step.phase}
                </span>
                <span className="text-xs font-mono">
                  {isDone ? (
                    <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Done
                    </span>
                  ) : isCurrent ? (
                    <span className="text-cyan-400 flex items-center gap-1 font-semibold animate-pulse">
                      <CircleDot className="w-3.5 h-3.5" /> In Progress
                    </span>
                  ) : (
                    <span className="text-slate-500">Pending</span>
                  )}
                </span>
              </div>

              <h4 className="text-xs sm:text-sm font-mono font-semibold text-white mb-1">
                {idx + 1}. {step.title}
              </h4>
              <p className="text-[11px] text-slate-400 line-clamp-2 mb-2">
                {step.description}
              </p>

              <div className="p-1.5 rounded bg-slate-950/90 font-mono text-[10px] text-cyan-300/90 truncate border border-slate-800">
                {step.command.split('\n')[0]}
              </div>
            </div>
          );
        })}
      </div>

      {/* Protocol Live Console / Logs */}
      <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl">
        <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TerminalIcon className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-mono font-bold text-white tracking-wide">
              DragoniOS Sovereign Seal Console Feed
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={copyFullScript}
              className="px-2.5 py-1 text-[11px] font-mono rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {copiedScript ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
            </button>
            <button
              onClick={downloadScriptFile}
              className="px-2.5 py-1 text-[11px] font-mono rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Download .sh</span>
            </button>
          </div>
        </div>

        {/* Log Viewer */}
        <div className="p-4 font-mono text-xs text-slate-300 h-64 overflow-y-auto space-y-1.5 bg-black/60 scrollbar-thin scrollbar-thumb-slate-800">
          {logs.length === 0 ? (
            <div className="text-slate-600 italic py-4">
              Awaiting execution signal. Select "Automatic", "Step-by-Step", or "Fast Turbo" to engage Protocol Sovereign Seal.
            </div>
          ) : (
            logs.map((log) => {
              let colorClass = 'text-slate-300';
              if (log.level === 'success') colorClass = 'text-emerald-400 font-semibold';
              if (log.level === 'warn') colorClass = 'text-amber-400';
              if (log.level === 'error') colorClass = 'text-red-400 font-bold';
              if (log.level === 'cmd') colorClass = 'text-cyan-400 font-bold';
              if (log.level === 'phase') colorClass = 'text-yellow-300 font-bold underline';

              return (
                <div key={log.id} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-slate-600 text-[10px] select-none pt-0.5">
                    [{log.timestamp}]
                  </span>
                  {log.phase && (
                    <span className="text-[10px] px-1 py-0.2 rounded bg-slate-900 text-cyan-400 border border-slate-800">
                      {log.phase}
                    </span>
                  )}
                  <span className={`flex-1 break-all ${colorClass}`}>
                    {log.message}
                  </span>
                </div>
              );
            })
          )}
          <div ref={logsEndRef} />
        </div>

        {/* Status Bar */}
        <div className="px-4 py-2 bg-slate-900/60 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] font-mono text-slate-400 gap-2">
          <div className="flex items-center gap-3">
            <span>Isolation: <strong className={telemetry.isolationStatus === 'SOVEREIGN_ISOLATED' ? 'text-emerald-400' : 'text-amber-400'}>{telemetry.isolationStatus}</strong></span>
            <span>Crypt: <strong className={telemetry.cryptStatus === 'MOUNTED_SECURE' ? 'text-cyan-400' : 'text-slate-400'}>{telemetry.cryptStatus}</strong></span>
          </div>
          <div className="text-slate-500">
            Target: <code>/private/etc/pf.conf.nexus</code> & <code>~/Desktop/Pandora.sparsebundle</code>
          </div>
        </div>
      </div>
    </div>
  );
};
