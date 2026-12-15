import React, { useState, useRef, useEffect } from 'react';
import { Terminal as TerminalIcon, Sparkles, CornerDownLeft, Trash2, Copy, Check, Monitor } from 'lucide-react';
import { HostTelemetry, CryptState, CryptConfig, FirewallRule, VaultFile } from '../types/protocol';
import { EXTRACTED_RAW_SCRIPT, EXTRACTED_PF_CONF, generateHdiutilCommand } from '../services/sovereignProtocol';

interface DragonTerminalProps {
  telemetry: HostTelemetry;
  setTelemetry: React.Dispatch<React.SetStateAction<HostTelemetry>>;
  cryptState: CryptState;
  setCryptState: React.Dispatch<React.SetStateAction<CryptState>>;
  cryptConfig: CryptConfig;
  rules: FirewallRule[];
  vaultFiles: VaultFile[];
  onTriggerProtocol: (mode: 'step' | 'auto' | 'fast') => void;
  addLog: (entry: any) => void;
}

interface CommandOutput {
  id: string;
  command: string;
  output: string | React.ReactNode;
  timestamp: string;
}

export const DragonTerminal: React.FC<DragonTerminalProps> = ({
  telemetry,
  setTelemetry,
  cryptState,
  setCryptState,
  cryptConfig,
  rules,
  vaultFiles,
  onTriggerProtocol,
  addLog,
}) => {
  const [input, setInput] = useState<string>('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [outputs, setOutputs] = useState<CommandOutput[]>([
    {
      id: 'init-1',
      command: 'uname -a',
      output: 'DragoniOS Darwin Kernel Version 24.3.0: sovereign-seal-nexus; root:xnu/RELEASE_ARM64_T8112',
      timestamp: new Date().toLocaleTimeString(),
    },
    {
      id: 'init-2',
      command: 'echo $HOST_STATUS',
      output: 'Physical link verified. DragoniOS awaiting Protocol: Sovereign Seal invocation. Type "help" for operational commands.',
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);
  const [copied, setCopied] = useState<boolean>(false);
  const [crtEnabled, setCrtEnabled] = useState<boolean>(true);
  const terminalBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    terminalBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputs]);

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    setHistory((prev) => [cmd, ...prev]);
    setHistoryIndex(-1);
    setInput('');

    const timestamp = new Date().toLocaleTimeString();

    // Process commands
    if (cmd === 'clear') {
      setOutputs([]);
      return;
    }

    if (cmd === 'help' || cmd === '?') {
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="space-y-1 text-slate-300">
              <div className="text-cyan-400 font-bold mb-1">AVAILABLE SOVEREIGN SEAL COMMANDS:</div>
              <div><strong className="text-white">sovereign-seal [--auto | --fast | --step]</strong> - Execute Protocol Sovereign Seal</div>
              <div><strong className="text-white">hdiutil create ...</strong> - Build Pandora.sparsebundle APFS encrypted container</div>
              <div><strong className="text-white">pfctl -f /private/etc/pf.conf.nexus -e</strong> - Engage air gap packet filter</div>
              <div><strong className="text-white">pfctl -s rules</strong> - List loaded packet filter rules</div>
              <div><strong className="text-white">cat /private/etc/pf.conf.nexus</strong> - Display Sovereign Seal firewall ruleset</div>
              <div><strong className="text-white">ls /Volumes/Pandora</strong> - Inspect contents of The Crypt volume</div>
              <div><strong className="text-white">mount / unmount</strong> - Mount or lock Pandora container</div>
              <div><strong className="text-white">status</strong> - Inspect DragoniOS host isolation & telemetry metrics</div>
              <div><strong className="text-white">recreate-doc</strong> - Print Document 137451921129154222 reconstruction summary</div>
              <div><strong className="text-white">crt [on | off]</strong> - Toggle retro CRT scanline overlay effect</div>
              <div><strong className="text-white">clear</strong> - Reset terminal screen</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd === 'crt' || cmd === 'crt on' || cmd === 'crt off') {
      const nextCrt = cmd === 'crt on' ? true : cmd === 'crt off' ? false : !crtEnabled;
      setCrtEnabled(nextCrt);
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <span className="text-cyan-300">
              [DISPLAY] Retro CRT scanline overlay {nextCrt ? 'ENABLED (phosphor glow active)' : 'DISABLED'}.
            </span>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.startsWith('sovereign-seal')) {
      const mode = cmd.includes('--fast') ? 'fast' : cmd.includes('--step') ? 'step' : 'auto';
      onTriggerProtocol(mode);
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-cyan-400">
              <div>[+] Invoking Protocol Sovereign Seal in <strong>{mode.toUpperCase()}</strong> mode...</div>
              <div>[+] Launching pipeline: Announce -&gt; Architect Crypt -&gt; Sever com.apple telemetry -&gt; Enforce Air Gap.</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.startsWith('hdiutil create')) {
      setCryptState((prev) => ({
        ...prev,
        isCreated: true,
        isMounted: true,
      }));
      setTelemetry((prev) => ({
        ...prev,
        cryptStatus: 'MOUNTED_SECURE',
        autonomyIndex: Math.max(prev.autonomyIndex, 70),
      }));
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-emerald-400">
              <div>created: /Users/architect/Desktop/{cryptConfig.bundleName}.sparsebundle</div>
              <div>[SUCCESS] '{cryptConfig.bundleName}.sparsebundle' has been created. The Crypt is ready.</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.startsWith('pfctl -f') || cmd.startsWith('pfctl -e')) {
      setTelemetry((prev) => ({
        ...prev,
        firewallState: 'ENFORCING',
        isolationStatus: 'SOVEREIGN_ISOLATED',
        autonomyIndex: 95,
      }));
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-emerald-400">
              <div>pfctl: ruleset loaded from /private/etc/pf.conf.nexus</div>
              <div>pfctl: pf enabled. All outbound flow diverts & telemetry blocked.</div>
              <div>[SUCCESS] Sovereign Seal firewall is now active. Controlled isolation established.</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd === 'pfctl -s rules') {
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-cyan-300 font-mono whitespace-pre leading-relaxed">
              {rules.filter(r => r.isActive).map(r => r.raw).join('\n')}
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.includes('cat /private/etc/pf.conf.nexus')) {
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-cyan-300 font-mono whitespace-pre leading-relaxed">
              {EXTRACTED_PF_CONF}
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.includes('ls /Volumes/Pandora')) {
      if (!cryptState.isMounted) {
        setOutputs((prev) => [
          ...prev,
          {
            id: 'out-' + Date.now(),
            command: cmd,
            output: <span className="text-red-400">ls: /Volumes/Pandora: No such file or directory (The Crypt is locked)</span>,
            timestamp,
          },
        ]);
      } else {
        setOutputs((prev) => [
          ...prev,
          {
            id: 'out-' + Date.now(),
            command: cmd,
            output: (
              <div className="text-slate-300 font-mono space-y-1">
                {vaultFiles.map(f => (
                  <div key={f.id} className="flex justify-between max-w-md">
                    <span className="text-emerald-400">{f.name}</span>
                    <span className="text-slate-500">{(f.size/1024).toFixed(1)} KB</span>
                    <span className="text-purple-400">[{f.classification}]</span>
                  </div>
                ))}
              </div>
            ),
            timestamp,
          },
        ]);
      }
      return;
    }

    if (cmd === 'status') {
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-slate-300 font-mono space-y-1">
              <div><strong>Host:</strong> {telemetry.hostname}</div>
              <div><strong>Kernel:</strong> {telemetry.osName}</div>
              <div><strong>Autonomy Index:</strong> <span className="text-cyan-400">{telemetry.autonomyIndex}%</span></div>
              <div><strong>Air Gap Status:</strong> <span className={telemetry.isolationStatus === 'SOVEREIGN_ISOLATED' ? 'text-emerald-400 font-bold' : 'text-amber-400'}>{telemetry.isolationStatus}</span></div>
              <div><strong>Firewall Engine:</strong> <span className={telemetry.firewallState === 'ENFORCING' ? 'text-emerald-400' : 'text-red-400'}>{telemetry.firewallState}</span></div>
              <div><strong>The Crypt:</strong> <span className={telemetry.cryptStatus === 'MOUNTED_SECURE' ? 'text-cyan-400' : 'text-slate-400'}>{telemetry.cryptStatus}</span></div>
              <div><strong>Blocked Telemetry Packets:</strong> {telemetry.blockedTelemetryCount}</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd === 'recreate-doc') {
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-cyan-300 font-mono space-y-1">
              <div>[RECONSTRUCTION] Document ID: 137451921129154222</div>
              <div>[DECODING] 1,438,266 bits processed -&gt; 147,514 bytes PKZIP -&gt; Snappy decompressed 17,299 bytes Protobuf.</div>
              <div>[ARCHITECT] Script &quot;PROTOCOL: SOVEREIGN SEAL&quot; successfully restored for DragoniOS.</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    // Default unrecognized command
    setOutputs((prev) => [
      ...prev,
      {
        id: 'out-' + Date.now(),
        command: cmd,
        output: <span className="text-red-400">zsh: command not found: {cmd}. Type &apos;help&apos; for list of commands.</span>,
        timestamp,
      },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0 && historyIndex < history.length - 1) {
        const newIdx = historyIndex + 1;
        setHistoryIndex(newIdx);
        setInput(history[newIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIdx = historyIndex - 1;
        setHistoryIndex(newIdx);
        setInput(history[newIdx]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInput('');
      }
    }
  };

  const copyTerminalContent = () => {
    const text = outputs.map(o => `$ ${o.command}\n${typeof o.output === 'string' ? o.output : '[Complex Output]'}`).join('\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl flex flex-col h-[600px]">
      {/* Terminal Title Bar */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TerminalIcon className="w-4 h-4 text-cyan-400" />
          <span className="font-mono text-xs font-bold text-white tracking-wide">
            architect@dragonios:~ (zsh)
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800">
            SOVEREIGN HOST
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCrtEnabled((v) => !v)}
            aria-pressed={crtEnabled}
            className={`px-2 py-1 rounded border text-[10px] font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              crtEnabled
                ? 'bg-emerald-950/70 border-emerald-600/70 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title="Toggle retro CRT scanline overlay"
          >
            <Monitor className="w-3 h-3" />
            <span>CRT: {crtEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <button
            onClick={() => setOutputs([])}
            className="p-1 hover:text-white text-slate-400 text-xs font-mono flex items-center gap-1 cursor-pointer"
            title="Clear terminal"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={copyTerminalContent}
            className="p-1 hover:text-white text-slate-400 text-xs font-mono flex items-center gap-1 cursor-pointer"
            title="Copy terminal session"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Terminal Screen with Optional Retro CRT Scanline Overlay */}
      <div className="relative flex-1 flex flex-col overflow-hidden bg-black/90">
        {crtEnabled && (
          <div className="pointer-events-none absolute inset-0 z-10 crt-scanlines" aria-hidden="true" />
        )}
        <div 
          className={`flex-1 p-4 font-mono text-xs overflow-y-auto space-y-3 scrollbar-thin scrollbar-thumb-slate-800 cursor-text ${
            crtEnabled ? 'crt-phosphor' : ''
          }`}
          onClick={() => inputRef.current?.focus()}
        >
        <div className="text-slate-500 pb-2 border-b border-slate-900 leading-relaxed">
          DragoniOS Sovereign Host Shell [Release Build 24.3.0]<br />
          Operating with encrypted autonomous credentials. Type <code className="text-cyan-400">help</code> or <code className="text-cyan-400">sovereign-seal --auto</code> to initiate.
        </div>

        {outputs.map((out) => (
          <div key={out.id} className="space-y-1">
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <span className="text-emerald-400">architect@dragonios</span>
              <span className="text-slate-500">:</span>
              <span className="text-blue-400">~</span>
              <span className="text-slate-400">$</span>
              <span className="text-white">{out.command}</span>
              <span className="text-[10px] text-slate-600 ml-auto select-none font-normal">
                {out.timestamp}
              </span>
            </div>
            <div className="pl-4 text-slate-300 leading-relaxed">
              {out.output}
            </div>
          </div>
        ))}

        <div ref={terminalBottomRef} />
        </div>
      </div>

      {/* Terminal Input Bar */}
      <form onSubmit={handleCommand} className="p-3 bg-slate-900/90 border-t border-slate-800 flex items-center gap-2">
        <span className="font-mono text-xs font-bold text-emerald-400 select-none">architect@dragonios</span>
        <span className="text-slate-500 select-none">:</span>
        <span className="font-mono text-xs text-blue-400 select-none">~</span>
        <span className="font-mono text-xs text-slate-400 select-none">$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter command (e.g. sovereign-seal --auto, status, help)..."
          className="flex-1 bg-transparent font-mono text-xs text-white focus:outline-none placeholder:text-slate-600"
          autoFocus
        />
        <button
          type="submit"
          className="p-1.5 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 cursor-pointer"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
