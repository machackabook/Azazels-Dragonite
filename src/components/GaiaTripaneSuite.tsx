import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  FolderTree,
  FileJson,
  FileCode2,
  Save,
  Download,
  RefreshCw,
  Search,
  Cloud,
  Terminal,
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Send,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Package,
  Layers,
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  logout,
  searchDriveFiles,
  downloadDriveFileContent,
  DriveFileItem,
} from '../services/firebaseAuth';

interface GaiaFileEntry {
  path: string;
  size: number;
  sha256: string;
}

interface AirGapSnapshot {
  airGapActive: boolean;
  zeroTrustActive: boolean;
  allowOllamaLoopback: boolean;
  allowGeminiEgress: boolean;
}

interface CliTranscriptEntry {
  id: string;
  engine: string;
  prompt: string;
  output: string;
  status: 'ok' | 'blocked' | 'offline' | 'error';
  timestamp: string;
}

export const GaiaTripaneSuite: React.FC = () => {
  // Left Pane: gaia-env tree + Google Drive
  const [gaiaFiles, setGaiaFiles] = useState<GaiaFileEntry[]>([]);
  const [loadingTree, setLoadingTree] = useState<boolean>(false);
  const [selectedPath, setSelectedPath] = useState<string>('Azazel/profile.json');

  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveQuery, setDriveQuery] = useState<string>('tripane');
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveStatus, setDriveStatus] = useState<string>('');
  const [driveLoading, setDriveLoading] = useState<boolean>(false);

  // Center Pane: File & Azazel/profile.json Editor
  const [editorContent, setEditorContent] = useState<string>('');
  const [editorSourceLabel, setEditorSourceLabel] = useState<string>('gaia-env/Azazel/profile.json');
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [manifestDeps, setManifestDeps] = useState<Record<string, string>>({});
  const [activeProfileSummary, setActiveProfileSummary] = useState<{
    id: string;
    codename: string;
    version: string;
    host: string;
    primaryEngine: string;
    geminiModel: string;
    ollamaCustomModel: string;
    tumblerSummary: string;
    activeTacticsCount: number;
  } | null>(null);

  // Right Pane: GeminiCLI + Ollama 127.0.0.1 Custom Mode
  const [airGap, setAirGap] = useState<AirGapSnapshot>({
    airGapActive: true,
    zeroTrustActive: true,
    allowOllamaLoopback: true,
    allowGeminiEgress: true,
  });
  const [ollamaStatus, setOllamaStatus] = useState<'PROBING' | 'ONLINE' | 'OFFLINE_ON_LOOPBACK' | 'BLOCKED_BY_AIRGAP'>('PROBING');
  const [ollamaHint, setOllamaHint] = useState<string>('');
  const [ollamaModels, setOllamaModels] = useState<string[]>(['azazel-dragon:latest']);
  const [selectedEngine, setSelectedEngine] = useState<'geminicli-custom' | 'ollama-local'>('geminicli-custom');
  const [geminiModel, setGeminiModel] = useState<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'>('gemini-4-hydrogen');
  const [ollamaModelName, setOllamaModelName] = useState<string>('azazel-dragon:latest');
  const [promptInput, setPromptInput] = useState<string>('');
  const [runningCli, setRunningCli] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<CliTranscriptEntry[]>([]);

  const loadGaiaTree = async () => {
    setLoadingTree(true);
    try {
      const res = await fetch('/api/gaia-env/tree');
      if (res.ok) {
        const data = await res.json();
        setGaiaFiles(Array.isArray(data.files) ? data.files : []);
      }
    } catch {
      // handled cleanly by empty state
    } finally {
      setLoadingTree(false);
    }
  };

  const loadGaiaFile = async (relPath: string) => {
    try {
      const res = await fetch(`/api/backend-bridge?file=${encodeURIComponent(relPath)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.fileResult?.content !== undefined) {
        setSelectedPath(relPath);
        setEditorSourceLabel(`gaia-env/${relPath}`);
        setEditorContent(data.fileResult.content);
        setSaveMessage('');
      }
    } catch {
      // ignore network interruption
    }
  };

  const loadManifest = async () => {
    try {
      const res = await fetch('/api/backend-bridge?file=manifest.json');
      if (res.ok) {
        const data = await res.json();
        if (data.fileResult?.content) {
          const parsed = JSON.parse(data.fileResult.content);
          setManifestDeps(parsed.dependencies ?? {});
        }
      }
    } catch {
      // ignore
    }
  };

  const refreshRuntimeStatus = async () => {
    try {
      const agRes = await fetch('/api/airgap/status');
      if (agRes.ok) {
        const agData = await agRes.json();
        setAirGap({
          airGapActive: Boolean(agData.airGapActive),
          zeroTrustActive: Boolean(agData.zeroTrustActive),
          allowOllamaLoopback: Boolean(agData.allowOllamaLoopback),
          allowGeminiEgress: Boolean(agData.allowGeminiEgress),
        });
      }
    } catch {
      // ignore
    }

    setOllamaStatus('PROBING');
    try {
      const olRes = await fetch('/api/ollama/tags');
      const olData = await olRes.json();
      if (olRes.ok && olData.status === 'ONLINE') {
        setOllamaStatus('ONLINE');
        setOllamaHint('');
        if (Array.isArray(olData.models) && olData.models.length > 0) {
          const names = olData.models.map((m: { name?: string }) => m.name || 'azazel-dragon:latest');
          setOllamaModels(names);
          setOllamaModelName(names[0]);
        }
      } else if (olRes.status === 403) {
        setOllamaStatus('BLOCKED_BY_AIRGAP');
        setOllamaHint(olData.error || 'Blocked by Air Gap Firewall loopback rule.');
      } else {
        setOllamaStatus('OFFLINE_ON_LOOPBACK');
        setOllamaHint(olData.hint || olData.error || '127.0.0.1:11434 daemon not running.');
      }
    } catch {
      setOllamaStatus('OFFLINE_ON_LOOPBACK');
      setOllamaHint('Unable to probe http://127.0.0.1:11434.');
    }
  };

  const loadActiveProfile = async () => {
    try {
      const res = await fetch('/api/azazel/profile');
      if (!res.ok) return;
      const data = await res.json();
      const p = data.profile;
      if (!p?.profile) return;
      const t = data.tumbler;
      setActiveProfileSummary({
        id: p.profile.id,
        codename: p.profile.codename,
        version: p.profile.version,
        host: p.profile.host,
        primaryEngine: p.aiRuntime?.primaryEngine || 'geminicli-ollama-hybrid',
        geminiModel: p.aiRuntime?.geminiModel || 'gemini-4-hydrogen',
        ollamaCustomModel: p.aiRuntime?.ollamaCustomModel || 'azazel-dragon:latest',
        tumblerSummary: t ? `${t.rings?.length ?? 4}-ring / ${t.cycleSec ?? 15}s (${t.algorithm || 'HMAC-SHA256'})` : '4-ring / 15s',
        activeTacticsCount: Array.isArray(p.mitreSuite?.activeTactics) ? p.mitreSuite.activeTactics.length : 7,
      });
      if (p.aiRuntime?.geminiModel === 'gemini-4-hydrogen' || p.aiRuntime?.geminiModel === 'gemini-3.5-flash-lite') {
        setGeminiModel(p.aiRuntime.geminiModel);
      }
      if (typeof p.aiRuntime?.ollamaCustomModel === 'string' && p.aiRuntime.ollamaCustomModel.trim()) {
        setOllamaModelName(p.aiRuntime.ollamaCustomModel.trim());
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadGaiaTree();
    loadGaiaFile('Azazel/profile.json');
    loadManifest();
    loadActiveProfile();
    refreshRuntimeStatus();

    const unsub = initAuth(
      (user) => {
        setDriveUser(user);
        setDriveStatus(`Authorized as ${user.email || user.displayName || 'Google User'}`);
      },
      () => {
        setDriveUser(null);
      }
    );
    return () => unsub();
  }, []);

  const handleDriveSignIn = async () => {
    setDriveLoading(true);
    setDriveStatus('');
    try {
      const res = await googleSignIn();
      if (res) {
        setDriveUser(res.user);
        setDriveStatus(`Connected (${res.user.email || 'Drive Read-Only'})`);
        const files = await searchDriveFiles(driveQuery);
        setDriveFiles(files);
      }
    } catch (err: unknown) {
      setDriveStatus(err instanceof Error ? err.message : 'Google Drive sign-in failed.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleDriveSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setDriveLoading(true);
    setDriveStatus('');
    try {
      const files = await searchDriveFiles(driveQuery);
      setDriveFiles(files);
      setDriveStatus(`Found ${files.length} Drive file(s).`);
    } catch (err: unknown) {
      setDriveStatus(err instanceof Error ? err.message : 'Failed to query Google Drive.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleImportDriveFile = async (file: DriveFileItem) => {
    setDriveLoading(true);
    try {
      const text = await downloadDriveFileContent(file);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      setSelectedPath(`drive-imports/${safeName}`);
      setEditorSourceLabel(`Google Drive: ${file.name}`);
      setEditorContent(text);
      setSaveMessage(`Loaded "${file.name}" into Center Pane. Click Save to persist inside gaia-env/drive-imports/.`);
    } catch (err: unknown) {
      setDriveStatus(err instanceof Error ? err.message : 'Failed to load Drive file.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleSaveEditor = async () => {
    setIsSaving(true);
    setSaveMessage('');
    try {
      const res = await fetch('/api/gaia-env/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: selectedPath, content: editorContent }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveMessage(`Save error: ${data.error || 'Failed'}`);
      } else {
        setSaveMessage(
          `Saved ${data.path} (${data.bytes} B • sha256:${String(data.sha256).slice(0, 12)})${
            data.profileApplied ? ' — Live Runtime Synced' : ''
          }`
        );
        setEditorSourceLabel(`gaia-env/${data.path}`);
        loadGaiaTree();
        if (data.profileApplied) {
          loadActiveProfile();
          refreshRuntimeStatus();
        }
      }
    } catch (err: unknown) {
      setSaveMessage(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyActiveProfile = async () => {
    setIsSaving(true);
    setSaveMessage('');
    try {
      const res = await fetch('/api/azazel/apply-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editorContent }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveMessage(`Profile error: ${data.error || 'Invalid Azazel profile JSON'}`);
      } else {
        setSelectedPath('Azazel/profile.json');
        setEditorSourceLabel('gaia-env/Azazel/profile.json');
        setSaveMessage(
          `Applied ${data.profile.profile.codename} v${data.profile.profile.version} to live Air Gap, Tumbler, MITRE & AI runtime.`
        );
        loadGaiaTree();
        loadActiveProfile();
        refreshRuntimeStatus();
      }
    } catch (err: unknown) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to apply profile');
    } finally {
      setIsSaving(false);
    }
  };

  const downloadEditorFile = () => {
    const blob = new Blob([editorContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedPath.split('/').pop() || 'gaia-file.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isJsonValid = (() => {
    if (!selectedPath.endsWith('.json')) return true;
    try {
      JSON.parse(editorContent || '{}');
      return true;
    } catch {
      return false;
    }
  })();

  const handleRunCli = async (e?: React.FormEvent, overridePrompt?: string) => {
    if (e) e.preventDefault();
    const prompt = (overridePrompt ?? promptInput).trim();
    if (!prompt) return;
    if (!overridePrompt) setPromptInput('');
    setRunningCli(true);

    try {
      if (selectedEngine === 'ollama-local') {
        const res = await fetch('/api/ollama/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModelName,
            prompt,
            system: 'You are Azazel executing via Ollama 127.0.0.1:11434 inside gaia-env.',
          }),
        });
        const data = await res.json();
        setTranscript((prev) => [
          {
            id: `cli-${Date.now()}`,
            engine: `ollama@127.0.0.1:11434 (${ollamaModelName})`,
            prompt,
            output: res.ok
              ? String(data.response || JSON.stringify(data, null, 2))
              : `${data.status || 'ERROR'}: ${data.error || data.hint || 'Ollama unavailable'}`,
            status: res.ok ? 'ok' : res.status === 403 ? 'blocked' : 'offline',
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
      } else {
        const res = await fetch('/api/gemini-cli', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            model: geminiModel,
            ollamaCustomMode: true,
          }),
        });
        const data = await res.json();
        setTranscript((prev) => [
          {
            id: `cli-${Date.now()}`,
            engine: `GeminiCLI + Ollama Custom Mode (${geminiModel})`,
            prompt,
            output: res.ok ? String(data.output || '') : String(data.error || 'Request blocked or failed'),
            status: res.ok ? 'ok' : res.status === 403 ? 'blocked' : 'error',
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
      }
    } catch (err: unknown) {
      setTranscript((prev) => [
        {
          id: `cli-${Date.now()}`,
          engine: selectedEngine,
          prompt,
          output: err instanceof Error ? err.message : 'Network error',
          status: 'error',
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } finally {
      setRunningCli(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Architecture Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-cyan-950/70 border border-cyan-500/40 text-cyan-400">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                AZAZEL SUITE • GAIA-ENV TRIPANE
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                OLLAMA 127.0.0.1:11434 + GEMINICLI
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight">
              Azazel Profile Suite, Gaia-Env Directory & Google Drive Tripane
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Pane 1 browses <code className="text-cyan-300">gaia-env/</code> & Google Drive tripane files; Pane 2 edits <code className="text-cyan-300">Azazel/profile.json</code> & dependencies; Pane 3 runs GeminiCLI + Ollama Custom Mode through the Air Gap Firewall.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            loadGaiaTree();
            loadActiveProfile();
            refreshRuntimeStatus();
          }}
          className="px-3.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Sync Tripane & Air Gap</span>
        </button>
      </div>

      {/* Live Azazel Profile Runtime Bar */}
      {activeProfileSummary && (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-900/50 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 font-mono text-xs">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Active Profile</div>
            <div className="text-cyan-300 font-bold truncate">
              {activeProfileSummary.codename} v{activeProfileSummary.version}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Target Host</div>
            <div className="text-slate-200 truncate">{activeProfileSummary.host}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">AI Hybrid Runtime</div>
            <div className="text-emerald-300 truncate">
              {activeProfileSummary.geminiModel} + {activeProfileSummary.ollamaCustomModel}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Tumbler Handshake</div>
            <div className="text-amber-300 truncate">{activeProfileSummary.tumblerSummary}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">MITRE Active Tactics</div>
            <div className="text-cyan-200">{activeProfileSummary.activeTacticsCount} tactics armed</div>
          </div>
        </div>
      )}

      {/* True 3-Pane (Tripane) Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* PANE 1 (LEFT): gaia-env Tree + Google Drive Tripane Explorer */}
        <section className="xl:col-span-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-white uppercase tracking-wider">
              <FolderTree className="w-4 h-4 text-cyan-400" />
              <span>Pane 1: gaia-env & Drive</span>
            </div>
            <span className="text-[10px] font-mono text-slate-400">{gaiaFiles.length} files</span>
          </div>

          <div className="p-3 space-y-4 flex-1 overflow-y-auto max-h-[680px]">
            {/* Local gaia-env Directory */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 px-1 flex items-center justify-between">
                <span>Local /gaia-env Directory</span>
                {loadingTree && <span className="text-cyan-400">scanning...</span>}
              </div>
              <div className="space-y-1">
                {gaiaFiles.map((f) => {
                  const active = selectedPath === f.path;
                  return (
                    <button
                      key={f.path}
                      onClick={() => loadGaiaFile(f.path)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border font-mono text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
                          : 'bg-slate-900/40 border-slate-800/80 text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {f.path.endsWith('.json') ? (
                          <FileJson className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <FileCode2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        )}
                        <span className="truncate">{f.path}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 shrink-0">{f.size}B</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Google Drive Tripane Integration */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Google Drive Tripane Setup</span>
                </span>
                {driveUser && (
                  <button
                    onClick={logout}
                    className="text-[10px] font-mono text-slate-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sign out</span>
                  </button>
                )}
              </div>

              {!driveUser ? (
                <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-2.5">
                  <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
                    Authorize read-only Google Drive access to pull your Tripane setups, Azazel profiles, and reference archives directly into <code className="text-cyan-300">gaia-env/</code>.
                  </p>
                  <button
                    type="button"
                    onClick={handleDriveSignIn}
                    disabled={driveLoading}
                    className="w-full inline-flex items-center justify-center gap-3 px-3 py-2 rounded-md border border-[#747775] bg-white text-[#1f1f1f] text-xs font-medium hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    <span>{driveLoading ? 'Connecting...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <form onSubmit={handleDriveSearch} className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={driveQuery}
                        onChange={(e) => setDriveQuery(e.target.value)}
                        placeholder="Search tripane, profile.json..."
                        className="w-full pl-8 pr-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={driveLoading}
                      className="px-2.5 py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-mono font-bold cursor-pointer"
                    >
                      Go
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-1">
                    {['tripane', 'Azazel', 'gaia-env', 'profile.json'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDriveQuery(preset);
                          searchDriveFiles(preset).then(setDriveFiles).catch(() => {});
                        }}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 hover:border-cyan-600 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {driveFiles.map((df) => (
                      <button
                        key={df.id}
                        type="button"
                        onClick={() => handleImportDriveFile(df)}
                        className="w-full text-left p-2 rounded bg-slate-900/60 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-700 text-xs font-mono text-slate-200 cursor-pointer"
                      >
                        <div className="truncate font-semibold">{df.name}</div>
                        <div className="text-[10px] text-slate-500 truncate">{df.mimeType}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {driveStatus && (
                <div className="text-[11px] font-mono text-cyan-300 bg-slate-900/80 border border-slate-800 rounded p-2 break-words">
                  {driveStatus}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PANE 2 (CENTER): Azazel/profile.json & Dependency Matrix */}
        <section className="xl:col-span-5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-white uppercase tracking-wider truncate">
              <FileJson className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">Pane 2: {editorSourceLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              {selectedPath.endsWith('.json') && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    isJsonValid
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : 'bg-red-950 text-red-300 border border-red-700'
                  }`}
                >
                  {isJsonValid ? 'JSON VALID' : 'JSON SYNTAX ERROR'}
                </span>
              )}
              <button
                onClick={downloadEditorFile}
                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                title="Download active file"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleApplyActiveProfile}
                disabled={isSaving || !isJsonValid}
                className="px-3 py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Apply current JSON editor contents as live Azazel/profile.json runtime configuration"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Apply Profile</span>
              </button>
              <button
                onClick={handleSaveEditor}
                disabled={isSaving}
                className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save to gaia-env'}</span>
              </button>
            </div>
          </div>

          <div className="p-3 flex-1 flex flex-col gap-3">
            <textarea
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              spellCheck={false}
              className="w-full flex-1 min-h-[380px] p-3 rounded-lg bg-black border border-slate-800 font-mono text-xs text-cyan-200 leading-relaxed focus:outline-none focus:border-cyan-500 resize-y"
            />

            {saveMessage && (
              <div className="px-3 py-2 rounded bg-emerald-950/40 border border-emerald-700/60 text-xs font-mono text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveMessage}</span>
              </div>
            )}

            {/* Integrated Dependency Registry (includes Ollama 127.0.0.1 + GeminiCLI) */}
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-cyan-400" />
                <span>Integrated gaia-env Dependency Matrix</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {Object.entries(manifestDeps).map(([dep, ver]) => (
                  <div
                    key={dep}
                    className="px-2.5 py-1.5 rounded bg-black/60 border border-slate-800 font-mono text-[11px] flex items-center justify-between gap-2"
                  >
                    <span className="text-cyan-300 truncate">{dep}</span>
                    <span className="text-slate-400 truncate">{ver}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* PANE 3 (RIGHT): GeminiCLI + Ollama 127.0.0.1:11434 Wrapper via Air Gap */}
        <section className="xl:col-span-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-white uppercase tracking-wider">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Pane 3: GeminiCLI & Ollama</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 ${
                airGap.airGapActive
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                  : 'bg-amber-950 text-amber-300 border border-amber-700'
              }`}
            >
              {airGap.airGapActive ? <ShieldCheck className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
              <span>{airGap.airGapActive ? 'AIR GAP HOSTED' : 'BYPASS'}</span>
            </span>
          </div>

          <div className="p-3 space-y-3 flex-1 flex flex-col">
            {/* Loopback & Egress Status Badges */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">OLLAMA 127.0.0.1:11434</div>
                <div
                  className={`font-bold mt-0.5 ${
                    ollamaStatus === 'ONLINE'
                      ? 'text-emerald-400'
                      : ollamaStatus === 'BLOCKED_BY_AIRGAP'
                      ? 'text-red-400'
                      : 'text-amber-300'
                  }`}
                >
                  {ollamaStatus}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">GEMINI CLI EGRESS</div>
                <div className={`font-bold mt-0.5 ${airGap.allowGeminiEgress ? 'text-cyan-300' : 'text-red-400'}`}>
                  {airGap.allowGeminiEgress ? 'ATTESTED (:443)' : 'BLOCKED BY PF'}
                </div>
              </div>
            </div>

            {ollamaHint && ollamaStatus !== 'ONLINE' && (
              <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/60 text-[11px] font-mono text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{ollamaHint}</span>
              </div>
            )}

            {/* Engine & Model Selection */}
            <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setSelectedEngine('geminicli-custom')}
                  className={`flex-1 py-1.5 px-2 rounded font-bold cursor-pointer ${
                    selectedEngine === 'geminicli-custom'
                      ? 'bg-cyan-900 text-cyan-200 border border-cyan-600'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  GeminiCLI Custom Mode
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEngine('ollama-local')}
                  className={`flex-1 py-1.5 px-2 rounded font-bold cursor-pointer ${
                    selectedEngine === 'ollama-local'
                      ? 'bg-emerald-900 text-emerald-200 border border-emerald-600'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  Ollama 127.0.0.1
                </button>
              </div>

              {selectedEngine === 'geminicli-custom' ? (
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                    Model:
                  </span>
                  <select
                    value={geminiModel}
                    onChange={(e) => setGeminiModel(e.target.value as 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite')}
                    className="flex-1 px-2 py-1 rounded bg-black border border-slate-700 text-cyan-200 text-xs"
                  >
                    <option value="gemini-4-hydrogen">gemini-4-hydrogen (Azazel Custom)</option>
                    <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast CLI)</option>
                  </select>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-400">Local Tag:</span>
                  <select
                    value={ollamaModelName}
                    onChange={(e) => setOllamaModelName(e.target.value)}
                    className="flex-1 px-2 py-1 rounded bg-black border border-slate-700 text-emerald-200 text-xs"
                  >
                    {ollamaModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Quick Tactical Prompts */}
            <div className="flex flex-wrap gap-1.5">
              {[
                'Audit Azazel/profile.json zero-trust firewall settings',
                'Summarize Kali Dragon polyglot MITRE coverage',
                'Verify BLE GATT 0xAA01 & PHP search bridge flow',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleRunCli(undefined, q)}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-mono text-slate-300 cursor-pointer text-left"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Transcript Output */}
            <div className="flex-1 min-h-[220px] max-h-[320px] overflow-y-auto space-y-2 p-2.5 rounded-lg bg-black border border-slate-800 font-mono text-xs">
              {transcript.length === 0 ? (
                <div className="text-slate-500 text-[11px] leading-relaxed">
                  Ready. Traffic is inspected by the Air Gap Firewall (127.0.0.1:11434 loopback gate & attested port 443 egress). Issue a CLI command below.
                </div>
              ) : (
                transcript.map((item) => (
                  <div key={item.id} className="p-2.5 rounded bg-slate-900/70 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="text-cyan-400 font-bold">{item.engine}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <div className="text-emerald-300">&gt; {item.prompt}</div>
                    <pre
                      className={`whitespace-pre-wrap break-words text-[11px] leading-relaxed ${
                        item.status === 'ok'
                          ? 'text-slate-200'
                          : item.status === 'blocked'
                          ? 'text-red-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {item.output}
                    </pre>
                  </div>
                ))
              )}
            </div>

            {/* Command Input */}
            <form onSubmit={handleRunCli} className="flex items-center gap-2">
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask GeminiCLI / Ollama 127.0.0.1..."
                className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={runningCli}
                className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{runningCli ? 'Running' : 'Execute'}</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
