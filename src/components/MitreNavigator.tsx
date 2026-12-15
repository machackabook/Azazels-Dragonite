import React, { useState, useMemo, useEffect } from 'react';
import {
  Shield,
  Search,
  Download,
  Copy,
  Check,
  Terminal,
  FileCode,
  Sparkles,
  Flame,
  Layers,
  Filter,
  Save,
  CheckCircle2,
} from 'lucide-react';
import {
  KALI_DRAGON_BANNER,
  MITRE_TACTICS,
  MITRE_TECHNIQUES,
  MitreTechnique,
} from '../data/mitreAttackData';

export const MitreNavigator: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [selectedTech, setSelectedTech] = useState<MitreTechnique>(MITRE_TECHNIQUES[0]);
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const t of MITRE_TECHNIQUES) initial[t.id] = t.defaultScore;
    return initial;
  });
  const [polyglotLangs, setPolyglotLangs] = useState<{ bash: boolean; python: boolean; php: boolean; node: boolean }>({
    bash: true,
    python: true,
    php: true,
    node: true,
  });
  const [copiedBanner, setCopiedBanner] = useState<boolean>(false);
  const [copiedPolyglot, setCopiedPolyglot] = useState<boolean>(false);
  const [polyglotSavedMsg, setPolyglotSavedMsg] = useState<string>('');
  const [activeSubView, setActiveSubView] = useState<'matrix' | 'polyglot'>('matrix');
  const [azazelActiveTactics, setAzazelActiveTactics] = useState<string[]>([
    'TA0043',
    'TA0001',
    'TA0002',
    'TA0003',
    'TA0005',
    'TA0007',
    'TA0011',
  ]);
  const [onlyAzazelTactics, setOnlyAzazelTactics] = useState<boolean>(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/azazel/profile');
        if (!res.ok) return;
        const data = await res.json();
        const tactics = data.profile?.mitreSuite?.activeTactics;
        if (Array.isArray(tactics) && tactics.length > 0) {
          setAzazelActiveTactics(tactics);
        }
      } catch {
        // retain defaults
      }
    };
    fetchProfile();
  }, []);

  const filteredTechniques = useMemo(() => {
    return MITRE_TECHNIQUES.filter((t) => {
      const matchesPlatform =
        selectedPlatform === 'ALL' || t.platforms.includes(selectedPlatform);
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.kaliTools.some((k) => k.toLowerCase().includes(q));
      return matchesPlatform && matchesSearch;
    });
  }, [searchTerm, selectedPlatform]);

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200';
    if (score >= 75) return 'border-cyan-500/70 bg-cyan-950/50 text-cyan-200';
    if (score >= 50) return 'border-amber-500/70 bg-amber-950/40 text-amber-200';
    return 'border-slate-700 bg-slate-900/60 text-slate-300';
  };

  // Generate a true multi-runtime single-file polyglot (Bash + Python 3 + PHP BLE GATT + Node.js headers)
  const polyglotCode = useMemo(() => {
    const techId = selectedTech.id;
    const techName = selectedTech.name;
    const techTools = selectedTech.kaliTools.join(', ');
    const techScore = scores[techId] ?? selectedTech.defaultScore;
    const safeDefense = selectedTech.azazelDefense.replace(/'/g, "'\\''");
    const bannerCommented = KALI_DRAGON_BANNER.split('\n')
      .map((l) => `# ${l}`)
      .join('\n');

    // Pure single-runtime shortcuts when only PHP or only Node is chosen
    if (!polyglotLangs.bash && !polyglotLangs.python && polyglotLangs.php && !polyglotLangs.node) {
      return `<?php
// KALI LINUX DRAGON // AZAZEL PHP BLE GATT HOOK (${techId}: ${techName})
$bridgeUrl = "http://127.0.0.1:3000/api/backend-bridge?file=Azazel/profile.json&q=${techId}&gatt_uuid=0xAA01";
$headers = [
  "X-Azazel-Technique: ${techId}",
  "X-Zero-Trust: ENFORCED",
  "X-BLE-GATT-Service: 0000aa01-0000-1000-8000-00805f9b34fb"
];
echo "[KALI-DRAGON][PHP] BLE GATT & Localhost Bridge -> " . $bridgeUrl . PHP_EOL;
?>`;
    }

    if (!polyglotLangs.bash && !polyglotLangs.python && !polyglotLangs.php && polyglotLangs.node) {
      return `#!/usr/bin/env node
// KALI LINUX DRAGON // AZAZEL NODE.JS HEADER HOOK (${techId}: ${techName})
const azazelHeaders = {
  "X-Azazel-Technique": ${JSON.stringify(techId)},
  "X-Azazel-Score": "${techScore}%",
  "X-Zero-Trust": "ENFORCED",
  "X-Localhost-Bridge": "http://127.0.0.1:3000/api/backend-bridge?file=Azazel/profile.json&q=${techId}&gatt_uuid=0xAA01"
};
console.log("[KALI-DRAGON][NODE.JS] Polyglot headers armed:", JSON.stringify(azazelHeaders, null, 2));`;
    }

    // Multi-runtime polyglot matrix (supports any combination of Bash, Python 3, PHP, Node.js)
    const lines: string[] = [];
    lines.push('#!/usr/bin/env bash');

    if (polyglotLangs.node) {
      // Valid in Bash (assignment + colon), Python 3 (0//1 + opens """), and Node.js (x=0 // comment, then true /* opens block comment)
      lines.push('x=0//1; """:"');
      lines.push('true /*');
    } else {
      lines.push('""":"');
    }

    lines.push('# ==============================================================================');
    lines.push(`# KALI LINUX DRAGON // AZAZEL MULTI-RUNTIME POLYGLOT (${techId}: ${techName})`);
    lines.push('# ==============================================================================');
    lines.push(bannerCommented);

    if (polyglotLangs.bash) {
      lines.push('# [RUNTIME 1: BASH / KALI SHELL]');
      lines.push(`echo "[KALI-DRAGON][BASH] Auditing ${techId} (${techName})"`);
      lines.push(`echo "[TOOLS] ${techTools}"`);
      lines.push(`echo '[DEFENSE] ${safeDefense}'`);
      lines.push('exit 0');
    } else {
      lines.push('exit 0');
    }

    lines.push('"""');

    if (polyglotLangs.python) {
      lines.push('# [RUNTIME 2: PYTHON 3]');
      lines.push('import json, os, sys');
      lines.push(`tech_meta = {"id": ${JSON.stringify(techId)}, "name": ${JSON.stringify(techName)}, "score": ${techScore}, "tools": ${JSON.stringify(selectedTech.kaliTools)}}`);
      lines.push(`print(f"[KALI-DRAGON][PYTHON3] Verified {tech_meta['id']} ({tech_meta['score']}%) on Python {sys.version.split()[0]}")`);
      lines.push(`print("[KALI-DRAGON][PYTHON3] Countermeasure:", ${JSON.stringify(selectedTech.azazelDefense)})`);
    }

    if (polyglotLangs.php) {
      lines.push('_php_ble_gatt = """');
      lines.push('<?php');
      lines.push(`// [RUNTIME 3: PHP BLE GATT & LOCALHOST SEARCH PARAMS HOOK (${techId})]`);
      lines.push(`$gatt_uuid = "0xAA01";`);
      lines.push(`$bridge_url = "http://127.0.0.1:3000/api/backend-bridge?file=Azazel/profile.json&q=${techId}&gatt_uuid=" . $gatt_uuid;`);
      lines.push(`$php_headers = ["X-Azazel-Technique: ${techId}", "X-BLE-GATT-Char: 0xAA02", "X-Zero-Trust: ENFORCED"];`);
      lines.push(`echo "[KALI-DRAGON][PHP] BLE GATT Bridge -> " . $bridge_url . PHP_EOL;`);
      lines.push('?>');
      lines.push('"""');
    }

    if (polyglotLangs.node) {
      lines.push('_node_headers = """');
      lines.push('*/');
      lines.push(`// [RUNTIME 4: NODE.JS HEADERS & SOVEREIGN SEAL TELEMETRY (${techId})]`);
      lines.push('const azazelHeaders = {');
      lines.push(`  "X-Azazel-Profile": "azazel-sovereign-v4",`);
      lines.push(`  "X-MITRE-Technique": ${JSON.stringify(techId)},`);
      lines.push(`  "X-Defense-Coverage": "${techScore}%",`);
      lines.push(`  "X-Zero-Trust": "ENFORCED",`);
      lines.push(`  "X-AirGap-Loopback": "127.0.0.1:11434",`);
      lines.push(`  "X-BLE-GATT-Bridge": "http://127.0.0.1:3000/api/backend-bridge?file=Azazel/profile.json&q=${techId}&gatt_uuid=0xAA01"`);
      lines.push('};');
      lines.push('console.log("[KALI-DRAGON][NODE.JS] Polyglot headers armed:", JSON.stringify(azazelHeaders));');
      lines.push('// """');
    }

    return lines.join('\n');
  }, [selectedTech, scores, polyglotLangs]);

  const handleSavePolyglot = async () => {
    setPolyglotSavedMsg('');
    const targetPath = `polyglot/azazel_${selectedTech.id.toLowerCase()}_polyglot.sh`;
    try {
      const res = await fetch('/api/gaia-env/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: targetPath, content: polyglotCode + '\n' }),
      });
      const data = await res.json();
      if (res.ok) {
        setPolyglotSavedMsg(`Saved to gaia-env/${data.path} (sha256:${String(data.sha256).slice(0, 12)})`);
      } else {
        setPolyglotSavedMsg(`Save error: ${data.error || 'Failed'}`);
      }
    } catch {
      setPolyglotSavedMsg('Failed to persist polyglot to gaia-env.');
    }
  };

  const handleDownloadPolyglot = () => {
    const blob = new Blob([polyglotCode + '\n'], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `azazel_${selectedTech.id.toLowerCase()}_polyglot.sh`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportNavigatorLayer = () => {
    const layer = {
      name: 'Azazel Kali Dragon Defense Layer',
      versions: { attack: '15', navigator: '4.5', layer: '4.5' },
      domain: 'enterprise-attack',
      description: 'Exported from Sovereign Seal MITRE ATT&CK Navigator Suite',
      filters: { platforms: ['macOS', 'Linux', 'Network', 'Containers'] },
      techniques: MITRE_TECHNIQUES.map((t) => ({
        techniqueID: t.id,
        score: scores[t.id] ?? t.defaultScore,
        comment: `${t.azazelDefense} | Kali tools: ${t.kaliTools.join(', ')}`,
      })),
    };
    const blob = new Blob([JSON.stringify(layer, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'azazel_mitre_navigator_layer.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner with Kali Dragon Emblem */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              MITRE ATT&amp;CK v15 ENTERPRISE
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-300 border border-red-800">
              KALI DRAGON POLYGLOT
            </span>
            <span className="text-xs font-mono text-slate-400">
              14 Tactics • {MITRE_TECHNIQUES.length} Core Techniques
            </span>
          </div>
          <h2 className="text-xl font-bold font-mono text-white tracking-tight flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-400" />
            <span>MITRE ATT&amp;CK Suite Navigator &amp; Kali Dragon Polyglot</span>
          </h2>
          <p className="text-xs text-slate-400 max-w-2xl">
            Map offensive Kali Linux toolchains directly against DragoniOS Zero-Trust Air Gap countermeasures, adjust defense coverage scores, and synthesize multi-language polyglot runners.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              onClick={() => setActiveSubView('matrix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-all ${
                activeSubView === 'matrix'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              14-Tactic Navigator Matrix
            </button>
            <button
              onClick={() => setActiveSubView('polyglot')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
                activeSubView === 'polyglot'
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Kali Dragon Polyglot Forge</span>
            </button>
            <button
              onClick={exportNavigatorLayer}
              className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Layer JSON</span>
            </button>
          </div>
        </div>

        {/* Kali Linux Dragon Sigil */}
        <div className="lg:col-span-5 bg-black/80 border border-cyan-900/60 rounded-xl p-3 relative overflow-hidden">
          <button
            onClick={() => {
              navigator.clipboard.writeText(KALI_DRAGON_BANNER);
              setCopiedBanner(true);
              setTimeout(() => setCopiedBanner(false), 1800);
            }}
            className="absolute top-2 right-2 p-1.5 rounded bg-slate-900 text-slate-400 hover:text-cyan-400 cursor-pointer"
            title="Copy Kali Dragon ASCII"
          >
            {copiedBanner ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <pre className="text-[9px] leading-[1.15] font-mono text-cyan-400 overflow-x-auto select-all">
            {KALI_DRAGON_BANNER}
          </pre>
        </div>
      </div>

      {activeSubView === 'matrix' ? (
        <>
          {/* Filter Bar */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter by Technique ID (T1059), Name, or Kali Tool (nmap, responder, sqlmap)..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <button
                type="button"
                onClick={() => setOnlyAzazelTactics((v) => !v)}
                className={`px-3 py-2 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                  onlyAzazelTactics
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-600'
                }`}
              >
                {onlyAzazelTactics
                  ? `Showing Azazel Active (${azazelActiveTactics.length})`
                  : `Azazel Profile Tactics (${azazelActiveTactics.length})`}
              </button>
              <Filter className="w-4 h-4 text-cyan-400" />
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="ALL">All Platforms</option>
                <option value="Linux">Linux / Kali</option>
                <option value="macOS">macOS / DragoniOS</option>
                <option value="Network">Network / PF</option>
                <option value="Android">Android / ADB</option>
              </select>
            </div>
          </div>

          {/* 14-Column Horizontal Scrollable ATT&CK Navigator Matrix */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 overflow-x-auto">
            <div className="flex gap-3 min-w-[1900px]">
              {MITRE_TACTICS.filter((tactic) => !onlyAzazelTactics || azazelActiveTactics.includes(tactic.id)).map((tactic) => {
                const tacticTechs = filteredTechniques.filter((t) => t.tacticId === tactic.id);
                const isAzazelArmed = azazelActiveTactics.includes(tactic.id);
                return (
                  <div key={tactic.id} className="w-44 shrink-0 flex flex-col gap-2">
                    <div
                      className={`p-2.5 rounded-lg border text-center ${
                        isAzazelArmed
                          ? 'bg-cyan-950/40 border-cyan-600/70'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 text-[10px] font-mono text-cyan-400 font-bold">
                        <span>{tactic.id}</span>
                        {isAzazelArmed && (
                          <span className="px-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[9px]">
                            ARMED
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono font-bold text-white truncate">{tactic.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">{tacticTechs.length} matched</div>
                    </div>

                    <div className="space-y-2">
                      {tacticTechs.map((tech) => {
                        const score = scores[tech.id] ?? tech.defaultScore;
                        const isSelected = selectedTech.id === tech.id;
                        return (
                          <button
                            key={tech.id}
                            onClick={() => setSelectedTech(tech)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer ${getScoreColor(
                              score
                            )} ${isSelected ? 'ring-2 ring-white shadow-lg' : 'hover:brightness-110'}`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1">
                              <span>{tech.id}</span>
                              <span>{score}%</span>
                            </div>
                            <div className="text-xs font-semibold leading-snug mb-1.5">
                              {tech.name}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {tech.kaliTools.slice(0, 2).map((tool) => (
                                <span
                                  key={tool}
                                  className="px-1.5 py-0.5 rounded bg-black/50 text-[9px] font-mono text-slate-300"
                                >
                                  {tool}
                                </span>
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Technique Inspector */}
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono text-xs font-bold">
                  {selectedTech.id}
                </span>
                <h3 className="text-lg font-mono font-bold text-white">{selectedTech.name}</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedTech.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <div className="text-[11px] font-mono text-red-400 font-bold mb-1">
                    Kali Linux Toolchain Mapping
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTech.kaliTools.map((tool) => (
                      <span
                        key={tool}
                        className="px-2 py-0.5 rounded bg-black border border-slate-700 font-mono text-xs text-red-300"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-800/60">
                  <div className="text-[11px] font-mono text-emerald-400 font-bold mb-1">
                    Azazel / Sovereign Seal Countermeasure
                  </div>
                  <p className="text-xs font-mono text-emerald-200">{selectedTech.azazelDefense}</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-400">Defense Coverage Score</span>
                <span className="text-cyan-400 font-bold">{scores[selectedTech.id] ?? selectedTech.defaultScore}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={scores[selectedTech.id] ?? selectedTech.defaultScore}
                onChange={(e) =>
                  setScores((prev) => ({
                    ...prev,
                    [selectedTech.id]: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="text-[11px] font-mono text-slate-400">
                Platforms: {selectedTech.platforms.join(', ')}
              </div>
              <button
                onClick={() => setActiveSubView('polyglot')}
                className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold cursor-pointer"
              >
                Generate Polyglot for {selectedTech.id}
              </button>
            </div>
          </div>
        </>
      ) : (
        /* Kali Dragon Polyglot Forge */
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <FileCode className="w-4 h-4 text-red-400" />
                <span>Kali Dragon Multi-Runtime Polyglot Builder ({selectedTech.id})</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Combine valid Bash, Python 3, PHP BLE GATT hooks, and Node.js headers into a single polyglot file.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              {(['bash', 'python', 'php', 'node'] as const).map((lang) => (
                <label key={lang} className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={polyglotLangs[lang]}
                    onChange={(e) =>
                      setPolyglotLangs((prev) => ({ ...prev, [lang]: e.target.checked }))
                    }
                    className="accent-cyan-500"
                  />
                  <span className="uppercase">{lang}</span>
                </label>
              ))}
              <button
                onClick={handleSavePolyglot}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save to gaia-env</span>
              </button>
              <button
                onClick={handleDownloadPolyglot}
                className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(polyglotCode);
                  setCopiedPolyglot(true);
                  setTimeout(() => setCopiedPolyglot(false), 1800);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPolyglot ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPolyglot ? 'Copied' : 'Copy Polyglot'}</span>
              </button>
            </div>
          </div>

          {polyglotSavedMsg && (
            <div className="px-3 py-2 rounded-lg bg-emerald-950/40 border border-emerald-700/60 text-xs font-mono text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{polyglotSavedMsg}</span>
            </div>
          )}

          <pre className="p-4 rounded-xl bg-black border border-slate-800 font-mono text-xs text-emerald-400 overflow-x-auto leading-relaxed select-all">
            {polyglotCode}
          </pre>
        </div>
      )}
    </div>
  );
};
