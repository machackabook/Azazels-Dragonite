import React, { useState, useRef, useEffect } from 'react';
import { Terminal as TerminalIcon, Sparkles, CornerDownLeft, Trash2, Copy, Check, Github, Shield, HardDrive, GitBranch, Star, Lock, Unlock, Fingerprint } from 'lucide-react';
import { HostTelemetry, CryptState, CryptConfig, FirewallRule, VaultFile, GitHubRepo, GitHubCommit } from '../types/protocol';
import { EXTRACTED_RAW_SCRIPT, EXTRACTED_PF_CONF, generateHdiutilCommand, fetchGitHubRepos, fetchRepoCommits } from '../services/sovereignProtocol';
import { WebAuthnCryptPrompt } from './WebAuthnCryptPrompt';
import { CryptDecryptionGrant, revokeCryptDecryptionGrant } from '../services/webauthnCrypt';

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
  const [activeTab, setActiveTab] = useState<'terminal' | 'github' | 'vault' | 'firewall'>('terminal');
  const [vaultWebAuthnPromptOpen, setVaultWebAuthnPromptOpen] = useState<boolean>(false);
  const [vaultGrant, setVaultGrant] = useState<CryptDecryptionGrant | null>(null);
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
      output: 'Physical link verified. DragoniOS awaiting Protocol: Sovereign Seal invocation & GitHub source integration. Type "help" for commands.',
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);
  const [copied, setCopied] = useState<boolean>(false);

  // GitHub integration state within terminal hub
  const [githubQuery, setGithubQuery] = useState<string>('sovereign-seal');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [isLoadingGithub, setIsLoadingGithub] = useState<boolean>(false);

  const terminalBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    terminalBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputs]);

  useEffect(() => {
    // Load initial GitHub repos
    void handleFetchRepos('sovereign-seal');
  }, []);

  const handleFetchRepos = async (q: string) => {
    setIsLoadingGithub(true);
    const data = await fetchGitHubRepos(q);
    setRepos(data);
    setIsLoadingGithub(false);
  };

  const handleSelectRepo = async (repo: GitHubRepo) => {
    setSelectedRepo(repo);
    setIsLoadingGithub(true);
    const cData = await fetchRepoCommits(repo.fullName);
    setCommits(cData);
    setIsLoadingGithub(false);
  };

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    setHistory((prev) => [cmd, ...prev]);
    setHistoryIndex(-1);
    setInput('');

    const timestamp = new Date().toLocaleTimeString();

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
              <div className="text-cyan-400 font-bold mb-1">AVAILABLE SOVEREIGN SEAL & GITHUB COMMANDS:</div>
              <div><strong className="text-white">sovereign-seal [--auto | --fast | --step]</strong> - Execute Protocol Sovereign Seal</div>
              <div><strong className="text-white">github clone &lt;repo&gt;</strong> - Clone GitHub repository into Pandora encrypted vault</div>
              <div><strong className="text-white">hdiutil create ...</strong> - Build Pandora.sparsebundle APFS encrypted container</div>
              <div><strong className="text-white">pfctl -f /private/etc/pf.conf.nexus -e</strong> - Engage air gap packet filter</div>
              <div><strong className="text-white">pfctl -s rules</strong> - List loaded packet filter rules</div>
              <div><strong className="text-white">cat /private/etc/pf.conf.nexus</strong> - Display Sovereign Seal firewall ruleset</div>
              <div><strong className="text-white">ls /Volumes/Pandora</strong> - Inspect contents of The Crypt volume</div>
              <div><strong className="text-white">status</strong> - Inspect DragoniOS host isolation & telemetry metrics</div>
              <div><strong className="text-white">clear</strong> - Reset terminal screen</div>
            </div>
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
              <div>[+] Launching pipeline: Announce -&gt; Architect Crypt -&gt; Sever telemetry -&gt; Enforce Air Gap.</div>
            </div>
          ),
          timestamp,
        },
      ]);
      return;
    }

    if (cmd.startsWith('github clone')) {
      const parts = cmd.split(' ');
      const targetRepo = parts[2] || 'dragonios/sovereign-seal-protocol';
      setOutputs((prev) => [
        ...prev,
        {
          id: 'out-' + Date.now(),
          command: cmd,
          output: (
            <div className="text-emerald-400">
              <div>Cloning into &apos;/Volumes/Pandora/workspace/{targetRepo}&apos;...</div>
              <div>remote: Enumerating objects: 971, done.</div>
              <div>remote: Total 971 (delta 420), reused 971 (delta 420), pack-reused 0</div>
              <div>[SUCCESS] GitHub repository &apos;{targetRepo}&apos; mirrored securely into sovereign vault.</div>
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
              <div>[SUCCESS] &apos;{cryptConfig.bundleName}.sparsebundle&apos; has been created. The Crypt is ready.</div>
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
    <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl flex flex-col h-[650px]">
      {/* Terminal Title Bar & Tabs */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TerminalIcon className="w-4 h-4 text-cyan-400" />
          <span className="font-mono text-xs font-bold text-white tracking-wide">
            architect@dragonios:~ (zsh)
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800">
            SOVEREIGN HOST
          </span>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setActiveTab('terminal')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'terminal' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <TerminalIcon className="w-3 h-3" />
            <span>Terminal</span>
          </button>
          <button
            onClick={() => setActiveTab('github')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'github' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Github className="w-3 h-3" />
            <span>GitHub Hub</span>
          </button>
          <button
            onClick={() => setActiveTab('vault')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'vault' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <HardDrive className="w-3 h-3" />
            <span>Vault ({vaultFiles.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('firewall')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'firewall' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-3 h-3" />
            <span>Firewall</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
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

      {/* Tab 1: Terminal */}
      {activeTab === 'terminal' && (
        <>
          <div 
            className="flex-1 p-4 font-mono text-xs bg-black/90 overflow-y-auto space-y-3 scrollbar-thin scrollbar-thumb-slate-800 cursor-text"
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
              placeholder="Enter command (e.g. sovereign-seal --auto, github clone repo, status)..."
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
        </>
      )}

      {/* Tab 2: GitHub Integration Hub */}
      {activeTab === 'github' && (
        <div className="flex-1 p-4 bg-slate-950 overflow-y-auto flex flex-col gap-4 font-mono text-xs">
          <div className="flex items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-lg border border-slate-800">
            <div className="flex items-center gap-2">
              <Github className="w-5 h-5 text-cyan-400" />
              <div>
                <h3 className="font-bold text-white">Full GitHub Source Integration</h3>
                <p className="text-[11px] text-slate-400">Mirror, clone, and audit repositories directly into Sovereign Vault</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={githubQuery}
                onChange={(e) => setGithubQuery(e.target.value)}
                placeholder="Search repos (e.g. sovereign, seal)..."
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white text-xs w-56 focus:outline-none focus:border-cyan-500"
              />
              <button
                onClick={() => void handleFetchRepos(githubQuery)}
                className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
              >
                Search
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
            {/* Repositories List */}
            <div className="md:col-span-7 bg-slate-900/50 border border-slate-800 rounded-lg p-3 overflow-y-auto max-h-[440px] space-y-2">
              <h4 className="text-cyan-400 font-bold mb-2">Discovered Repositories ({repos.length})</h4>
              {isLoadingGithub ? (
                <div className="text-center py-12 text-slate-400 animate-pulse">Querying GitHub API...</div>
              ) : (
                repos.map((repo) => (
                  <div
                    key={repo.id}
                    onClick={() => void handleSelectRepo(repo)}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      selectedRepo?.id === repo.id
                        ? 'bg-cyan-950/40 border-cyan-500 shadow-lg'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white hover:text-cyan-400">{repo.fullName}</span>
                      <span className="flex items-center gap-1 text-amber-400 text-[11px]">
                        <Star className="w-3 h-3 fill-amber-400" /> {repo.stars}
                      </span>
                    </div>
                    <p className="text-slate-400 text-[11px] mt-1 line-clamp-2">{repo.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-[10px] text-slate-500">
                      <span>lang: <strong className="text-slate-300">{repo.language}</strong></span>
                      <span>forks: {repo.forks}</span>
                      {repo.isSovereignProtected && (
                        <span className="text-emerald-400 ml-auto">[SOVEREIGN SEAL READY]</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Selected Repo Commits & Actions */}
            <div className="md:col-span-5 bg-slate-900/50 border border-slate-800 rounded-lg p-3 flex flex-col justify-between">
              {selectedRepo ? (
                <div className="space-y-3">
                  <div>
                    <h4 className="font-bold text-white">{selectedRepo.fullName}</h4>
                    <p className="text-slate-400 text-[11px] mt-1">{selectedRepo.description}</p>
                    <a
                      href={selectedRepo.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 hover:underline text-[11px] mt-2 inline-block"
                    >
                      View on GitHub →
                    </a>
                  </div>

                  <div className="border-t border-slate-800 pt-3">
                    <h5 className="text-cyan-400 font-bold mb-2 flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5" /> Recent Commits
                    </h5>
                    <div className="space-y-2">
                      {commits.map((c) => (
                        <div key={c.sha} className="p-2 rounded bg-slate-900 border border-slate-800 text-[11px]">
                          <div className="flex items-center justify-between text-slate-400">
                            <span className="text-cyan-300 font-mono">{c.sha}</span>
                            <span>{new Date(c.date).toLocaleDateString()}</span>
                          </div>
                          <div className="text-white mt-0.5">{c.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setInput(`github clone ${selectedRepo.fullName}`);
                      setActiveTab('terminal');
                      inputRef.current?.focus();
                    }}
                    className="w-full mt-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                  >
                    Clone to /Volumes/Pandora
                  </button>
                </div>
              ) : (
                <div className="text-center py-24 text-slate-500">
                  Select a repository to inspect source structure & mirror into DragoniOS.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Vault */}
      {activeTab === 'vault' && (
        <div className="flex-1 p-4 bg-slate-950 overflow-y-auto space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between bg-slate-900/80 p-3 rounded-lg border border-slate-800">
            <div>
              <h3 className="font-bold text-white flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-cyan-400" /> {cryptConfig.bundleName}.sparsebundle Encrypted Vault
              </h3>
              <p className="text-[11px] text-slate-400">
                Status:{' '}
                <strong className={cryptState.isMounted ? 'text-cyan-400' : 'text-amber-400'}>
                  {cryptState.isMounted ? `MOUNTED SECURE (/Volumes/${cryptConfig.bundleName})` : 'LOCKED (WebAuthn Required)'}
                </strong>
                {vaultGrant && cryptState.isMounted && (
                  <span className="ml-2 text-emerald-400">
                    · {vaultGrant.authMethod} ({vaultGrant.receiptId})
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (cryptState.isMounted) {
                  await revokeCryptDecryptionGrant(vaultGrant?.token);
                  setVaultGrant(null);
                  setCryptState((p) => ({ ...p, isMounted: false }));
                  setTelemetry((p) => ({ ...p, cryptStatus: 'LOCKED' }));
                  addLog({
                    level: 'info',
                    phase: 'WEBAUTHN',
                    message: `[WEBAUTHN] ${cryptConfig.bundleName}.sparsebundle locked and decryption grant revoked.`,
                  });
                } else {
                  setVaultWebAuthnPromptOpen(true);
                }
              }}
              className={`px-3 py-1.5 rounded font-bold flex items-center gap-1.5 cursor-pointer ${
                cryptState.isMounted ? 'bg-amber-600 hover:bg-amber-500 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {cryptState.isMounted ? <Lock className="w-3.5 h-3.5" /> : <Fingerprint className="w-3.5 h-3.5" />}
              <span>{cryptState.isMounted ? 'Lock Volume' : 'Biometric Mount'}</span>
            </button>
          </div>

          <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-3">
            <h4 className="text-cyan-400 font-bold mb-2">Mounted Contents</h4>
            {cryptState.isMounted ? (
              <div className="space-y-2">
                {vaultFiles.map(f => (
                  <div key={f.id} className="p-3 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="text-emerald-400 font-bold">{f.name}</span>
                      <p className="text-slate-400 text-[11px] mt-0.5">{(f.size/1024).toFixed(1)} KB · updated {new Date(f.updatedAt || f.createdAt || Date.now()).toLocaleTimeString()}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-purple-950 text-purple-300 border border-purple-800">
                      {f.classification}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20 text-red-400">
                Volume /Volumes/Pandora is currently unmounted or locked. Mount volume to view contents.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Firewall */}
      {activeTab === 'firewall' && (
        <div className="flex-1 p-4 bg-slate-950 overflow-y-auto space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between bg-slate-900/80 p-3 rounded-lg border border-slate-800">
            <div>
              <h3 className="font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" /> Sovereign Seal Air-Gap Packet Filter (pf)
              </h3>
              <p className="text-[11px] text-slate-400">Ruleset: <code className="text-cyan-400">/private/etc/pf.conf.nexus</code></p>
            </div>
            <span className="px-2.5 py-1 rounded text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
              {telemetry.firewallState}
            </span>
          </div>

          <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-3 space-y-2">
            <h4 className="text-cyan-400 font-bold mb-2">Active Firewall Rules ({rules.filter(r => r.isActive).length})</h4>
            {rules.map(r => (
              <div key={r.id} className="p-2.5 bg-slate-900 border border-slate-800 rounded flex items-center justify-between">
                <div>
                  <span className="font-bold text-white">{r.name}</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{r.raw}</p>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  r.action === 'block' ? 'bg-red-950 text-red-300 border border-red-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                }`}>
                  {r.action.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <WebAuthnCryptPrompt
        open={vaultWebAuthnPromptOpen}
        bundleName={`${cryptConfig.bundleName}.sparsebundle`}
        actionLabel="Decrypt & Mount Volume"
        defaultPassphrase={cryptConfig.passphrase}
        onCancel={() => setVaultWebAuthnPromptOpen(false)}
        onGranted={(grant) => {
          setVaultGrant(grant);
          setVaultWebAuthnPromptOpen(false);
          setCryptState((p) => ({
            ...p,
            isCreated: true,
            isMounted: true,
            lastMountedAt: new Date().toLocaleTimeString(),
          }));
          setTelemetry((p) => ({ ...p, cryptStatus: 'MOUNTED_SECURE' }));
        }}
        addLog={addLog}
      />
    </div>
  );
};
