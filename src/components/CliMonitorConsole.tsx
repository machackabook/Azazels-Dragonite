import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Download,
  Search,
  Send,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import type {
  DlpAndAccessPolicy,
  EndpointDevice,
  EndpointLogEntry,
  LogChannel,
  RsaAuthPrompt,
} from '../types/enclave';

interface CliHistoryLine {
  id: string;
  input?: string;
  output: string;
  tone: 'normal' | 'success' | 'warn' | 'error';
}

interface CliMonitorConsoleProps {
  devices: EndpointDevice[];
  logs: EndpointLogEntry[];
  pendingPrompts: RsaAuthPrompt[];
  policy: DlpAndAccessPolicy;
  sseConnected: boolean;
  onExecuteCli: (command: string, targetDeviceId: string) => Promise<{
    output: string;
    tone: 'normal' | 'success' | 'warn' | 'error';
  }>;
  onResolvePrompt: (promptId: string, action: 'once' | 'always' | 'deny') => void;
  onSimulateIncomingPrompt: () => void;
  onExportLogs: () => void;
}

export function CliMonitorConsole({
  devices,
  logs,
  pendingPrompts,
  policy,
  sseConnected,
  onExecuteCli,
  onResolvePrompt,
  onSimulateIncomingPrompt,
  onExportLogs,
}: CliMonitorConsoleProps) {
  const [commandInput, setCommandInput] = useState('');
  const [targetDeviceId, setTargetDeviceId] = useState(devices[0]?.id ?? 'gw-local-01');
  const [channelFilter, setChannelFilter] = useState<'All' | LogChannel>('All');
  const [logSearch, setLogSearch] = useState('');
  const [history, setHistory] = useState<CliHistoryLine[]>([
    {
      id: 'init-1',
      output:
        'AetherBridge Enclave CLI ready. Type "help" to list allowlisted adb, oclp-cli, enclave, dlp, and gateway verbs.',
      tone: 'normal',
    },
  ]);

  const filteredLogs = logs.filter((entry) => {
    const matchesChannel = channelFilter === 'All' || entry.channel === channelFilter;
    const q = logSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      entry.message.toLowerCase().includes(q) ||
      entry.endpointName.toLowerCase().includes(q) ||
      entry.channel.toLowerCase().includes(q);
    return matchesChannel && matchesQuery;
  });

  const handleRunCommand = async (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    if (trimmed.toLowerCase() === 'clear') {
      setHistory([]);
      setCommandInput('');
      return;
    }

    setCommandInput('');
    const result = await onExecuteCli(trimmed, targetDeviceId);
    setHistory((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        input: trimmed,
        output: result.output,
        tone: result.tone,
      },
    ]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleRunCommand(commandInput);
  };

  return (
    <div className="space-y-6">
      {/* Device RSA Authorization Prompt Notification Center */}
      <section className="bg-[#0F1218] border border-[#232936] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {pendingPrompts.length > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
            )}
            <div>
              <h2 className="text-sm font-semibold text-[#E6EAF2]">
                CLI Device Authorization Prompt Queue ({pendingPrompts.length})
              </h2>
              <p className="text-xs text-[#8E98A8] mt-0.5">
                Incoming USB or wireless endpoints require explicit RSA key verification before CLI shell attachment.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSimulateIncomingPrompt}
            className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Trigger Handshake Prompt</span>
          </button>
        </div>

        {pendingPrompts.length === 0 ? (
          <div className="px-4 py-3 bg-[#161A22] border border-[#232936] rounded-lg text-xs text-[#8E98A8]">
            No unverified device handshakes waiting. RSA prompt enforcement is{' '}
            {policy.requireRsaPrompt ? 'active' : 'optional'}.
          </div>
        ) : (
          <div className="divide-y divide-[#232936] border border-[#232936] rounded-lg">
            {pendingPrompts.map((prompt) => (
              <div
                key={prompt.id}
                className="p-4 bg-[#161A22]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium text-[#E6EAF2] flex flex-wrap items-center gap-2">
                    <span>{prompt.deviceName}</span>
                    <span className="text-[#5B6475]" aria-hidden="true">·</span>
                    <span className="text-xs text-[#8E98A8]">{prompt.transport}</span>
                    <span className="text-[#5B6475]" aria-hidden="true">·</span>
                    <span className="text-xs font-mono text-[#8E98A8]">{prompt.sourceAddress}</span>
                  </div>
                  <div className="text-xs font-mono text-[#F59E0B] truncate">
                    {prompt.rsaFingerprint}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'once')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg whitespace-nowrap"
                  >
                    Authorize Once
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'always')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg whitespace-nowrap"
                  >
                    Always Trust
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePrompt(prompt.id, 'deny')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#FCA5A5] border border-[#DC2626]/40 rounded-lg whitespace-nowrap"
                  >
                    Quarantine
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Split: Interactive CLI + Remote Endpoint Log Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive CLI */}
        <section className="xl:col-span-5 bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#232936] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EAF2]">
              <Terminal className="w-4 h-4 text-[#3B82F6]" />
              <span>Interactive Enclave CLI</span>
            </div>
            <select
              value={targetDeviceId}
              onChange={(e) => setTargetDeviceId(e.target.value)}
              className="px-2.5 py-1 text-xs bg-[#161A22] border border-[#232936] rounded-md text-[#E6EAF2] max-w-[180px]"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 bg-[#090B0F] h-[340px] overflow-y-auto font-mono text-xs space-y-3">
            {history.map((item) => (
              <div key={item.id} className="space-y-1">
                {item.input && (
                  <div className="text-[#60A5FA]">
                    <span className="text-[#8E98A8] mr-2">$</span>
                    {item.input}
                  </div>
                )}
                <pre
                  className={`whitespace-pre-wrap leading-relaxed ${
                    item.tone === 'error'
                      ? 'text-[#FCA5A5]'
                      : item.tone === 'warn'
                        ? 'text-[#F59E0B]'
                        : item.tone === 'success'
                          ? 'text-[#4ADE80]'
                          : 'text-[#C7D0DF]'
                  }`}
                >
                  {item.output}
                </pre>
              </div>
            ))}
          </div>

          {/* Quick Command Presets */}
          <div className="px-4 py-2.5 bg-[#161A22] border-t border-[#232936] flex flex-wrap gap-1.5">
            {[
              'adb devices',
              'adb shell pm trim-caches',
              'oclp-cli status',
              'enclave mount',
              'dlp status',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void handleRunCommand(preset)}
                className="px-2 py-1 text-[11px] font-mono bg-[#0F1218] hover:bg-[#232936] text-[#C7D0DF] border border-[#232936] rounded transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-[#232936] bg-[#0F1218] flex items-center gap-2"
          >
            <span className="font-mono text-xs text-[#3B82F6] pl-1">$</span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Enter CLI command (e.g. adb devices, dlp status, help)..."
              className="flex-1 bg-transparent text-xs font-mono text-[#E6EAF2] placeholder:text-[#5B6475] focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-3 h-3" />
              <span>Run</span>
            </button>
          </form>
        </section>

        {/* Remote Endpoint Logging Stream */}
        <section className="xl:col-span-7 bg-[#0F1218] border border-[#232936] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#232936] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#E6EAF2]">
                Remote Endpoint Audit Stream ({filteredLogs.length})
              </h3>
              <div className="text-xs text-[#8E98A8] mt-0.5">
                Gateway Stream: {sseConnected ? 'Connected (SSE Live)' : 'Local Relay Buffer'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E98A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Search logs..."
                  className="pl-8 pr-2.5 py-1.5 w-44 text-xs bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <button
                type="button"
                onClick={onExportLogs}
                className="px-3 py-1.5 text-xs font-medium bg-[#161A22] hover:bg-[#232936] text-[#E6EAF2] border border-[#232936] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Log</span>
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 border-b border-[#232936] bg-[#161A22]/40 flex flex-wrap items-center gap-1">
            {(['All', 'ADB', 'CLI', 'Gateway', 'OCLP', 'DLP'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  channelFilter === ch
                    ? 'bg-[#232936] text-[#E6EAF2]'
                    : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#232936] h-[392px] overflow-y-auto font-mono text-xs">
            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-[#8E98A8]">
                No endpoint logs match the current filter.
              </div>
            ) : (
              filteredLogs.map((entry) => (
                <div key={entry.id} className="px-5 py-2.5 space-y-1 hover:bg-[#161A22]/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="text-[#8E98A8] tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="text-[#60A5FA]">{entry.channel}</span>
                      <span className="text-[#8E98A8]">{entry.endpointName}</span>
                    </div>
                    <span
                      className={
                        entry.severity === 'Blocked'
                          ? 'text-[#FCA5A5]'
                          : entry.severity === 'Warn'
                            ? 'text-[#F59E0B]'
                            : 'text-[#4ADE80]'
                      }
                    >
                      {entry.severity}
                    </span>
                  </div>
                  <div className="text-[#E6EAF2] leading-relaxed">{entry.message}</div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
