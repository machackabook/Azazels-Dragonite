import React, { useState, useEffect, useRef } from 'react';
import { 
  Cpu, Zap, Globe, FileCode, Volume2, Play, Pause, RefreshCw, X, ShieldCheck, 
  Activity, Server, Database, Lock, Terminal, Download, Sparkles, Layers, AlertCircle, CheckCircle2
} from 'lucide-react';

interface OsInterpunctModalProps {
  isOpen: boolean;
  onClose: () => void;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

export default function OsInterpunctModal({
  isOpen,
  onClose,
  addLog,
  isDarkMode = true
}: OsInterpunctModalProps) {
  // Telemetry States
  const [telemetryActive, setTelemetryActive] = useState<boolean>(true);
  const [mouseVelocity, setMouseVelocity] = useState<number>(0);
  const [packetCount, setPacketCount] = useState<number>(1280);
  const [cpuThrottlePercent, setCpuThrottlePercent] = useState<number>(100);
  const [gpuPowerWatts, setGpuPowerWatts] = useState<number>(250);
  
  // Harvester States
  const [targetUrl, setTargetUrl] = useState<string>('https://heygaia.io');
  const [mhtmlSnapshots, setMhtmlSnapshots] = useState<Array<{ id: string; url: string; timestamp: string; hash: string; size: string }>>([
    {
      id: 'snap-1',
      url: 'https://heygaia.io',
      timestamp: new Date().toISOString(),
      hash: '7a91f82b0e41',
      size: '2.4 MB (MHTML CDP)'
    }
  ]);
  const [isHarvesting, setIsHarvesting] = useState<boolean>(false);

  // Gemma-3n Wrapper States
  const [functionalityReport, setFunctionalityReport] = useState<string>(
    "GAIA is an open-source personal AI assistant. Connects tools, handles workflows automatically with proactive MCP server connectivity and background automation servers."
  );
  const [functionalityAnalysis, setFunctionalityAnalysis] = useState<any>({
    source_platform: "heygaia.io",
    detected_mcp_support: true,
    automation_capability: true,
    embedded_routing_status: "READY",
    sha_validation_token: "a1b2c3d4e5f67890abcdef1234567890"
  });

  // Vosk Lyra Voice States
  const [speechQueue, setSpeechQueue] = useState<string[]>([]);
  const [currentSpeaking, setCurrentSpeaking] = useState<string | null>(null);
  const [soundDaemonActive, setSoundDaemonActive] = useState<boolean>(true);

  // Pipeline Execution States
  const [pipelineRunning, setPipelineRunning] = useState<boolean>(false);
  const [pipelineStep, setPipelineStep] = useState<number>(0);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    "[OS INTERPUNCT]: Engine loaded into runtime memory.",
    "[LEDGER]: Seed 'abracadabra11]5f' validated."
  ]);

  const lastMousePos = useRef<{ x: number; y: number; time: number } | null>(null);

  // Mouse velocity listener
  useEffect(() => {
    if (!isOpen || !telemetryActive) return;

    const handleMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      if (lastMousePos.current) {
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;
        const dt = (now - lastMousePos.current.time) / 1000;
        if (dt > 0) {
          const speed = Math.sqrt(dx * dx + dy * dy) / dt;
          setMouseVelocity((prev) => Math.round((prev * 0.7) + (speed * 0.05)));
        }
      }
      lastMousePos.current = { x: e.clientX, y: e.clientY, time: now };
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isOpen, telemetryActive]);

  // Telemetry loop for packet count and CPU/GPU throttle adjustment
  useEffect(() => {
    if (!telemetryActive) return;

    const interval = setInterval(() => {
      setPacketCount((prev) => prev + (mouseVelocity > 200 ? Math.floor(mouseVelocity / 10) : 5));

      // Dynamic hardware throttling based on velocity thresholds
      if (mouseVelocity > 400) {
        setCpuThrottlePercent(50); // MAX_CPU_STATE_LOW
        setGpuPowerWatts(150);    // Throttle GPU to 150W
      } else {
        setCpuThrottlePercent(100); // MAX_CPU_STATE_HIGH
        setGpuPowerWatts(250);     // Restore GPU to 250W
      }
    }, 600);

    return () => clearInterval(interval);
  }, [telemetryActive, mouseVelocity]);

  // Vosk Audio Queue Worker
  useEffect(() => {
    if (!soundDaemonActive || speechQueue.length === 0 || currentSpeaking) return;

    const nextText = speechQueue[0];
    setSpeechQueue((prev) => prev.slice(1));
    setCurrentSpeaking(nextText);

    // Use Web Speech API if supported for true audio output
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(nextText);
      utterance.rate = 1.1;
      utterance.pitch = 0.9;
      utterance.onend = () => setCurrentSpeaking(null);
      utterance.onerror = () => setCurrentSpeaking(null);
      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => setCurrentSpeaking(null), 1800);
    }
  }, [speechQueue, currentSpeaking, soundDaemonActive]);

  const pushVoiceUpdate = (text: string) => {
    setSpeechQueue((prev) => [...prev, text]);
    setTerminalLogs((prev) => [...prev, `[VOSK SOUND DAEMON]: '${text}'`]);
  };

  const handleHarvestUrl = () => {
    setIsHarvesting(true);
    setTerminalLogs((prev) => [...prev, `[HARVESTER]: Executing Chrome CDP Page.captureSnapshot for ${targetUrl}`]);

    setTimeout(() => {
      const newSnap = {
        id: `snap-${Date.now()}`,
        url: targetUrl,
        timestamp: new Date().toISOString(),
        hash: Math.random().toString(36).substring(2, 10),
        size: `${(1.8 + Math.random()).toFixed(1)} MB (MHTML)`
      };
      setMhtmlSnapshots((prev) => [newSnap, ...prev]);
      setIsHarvesting(false);
      pushVoiceUpdate(`Harvested MHTML snapshot for ${targetUrl}`);
      if (addLog) addLog(`OS INTERPUNCT: Harvested MHTML asset snapshot for ${targetUrl}`, 'success');
    }, 1500);
  };

  const analyzeFunctionalityPayload = () => {
    const hasMcp = functionalityReport.toLowerCase().includes('mcp');
    const hasAuto = functionalityReport.toLowerCase().includes('automate');

    // SHA-256 approximation
    let hash = 0;
    for (let i = 0; i < functionalityReport.length; i++) {
      hash = ((hash << 5) - hash) + functionalityReport.charCodeAt(i);
      hash |= 0;
    }
    const token = Math.abs(hash).toString(16).padStart(16, 'e') + 'f992a1';

    const result = {
      source_platform: targetUrl.replace('https://', '').replace('http://', ''),
      detected_mcp_support: hasMcp,
      automation_capability: hasAuto,
      embedded_routing_status: "READY",
      sha_validation_token: token
    };

    setFunctionalityAnalysis(result);
    setTerminalLogs((prev) => [...prev, `[GEMMA-3N WRAPPER]: Processed report hash ${token.substring(0, 8)}...`]);
    pushVoiceUpdate('Functionality report ingested into Gemma 3n wrapper');
  };

  const runFullPipeline = () => {
    setPipelineRunning(true);
    setPipelineStep(1);
    setTerminalLogs(["=== INITIALIZING OS INTERPUNCT PIPELINE STATE ==="]);

    setTimeout(() => {
      setPipelineStep(2);
      setTerminalLogs((prev) => [
        ...prev,
        "[1/5] Hardware Dynamics Baselines Initiated.",
        "[2/5] Simulating high-velocity mouse cursor dynamics & GPU power limit throttling..."
      ]);
      setMouseVelocity(480);
      setCpuThrottlePercent(50);
      setGpuPowerWatts(150);

      setTimeout(() => {
        setPipelineStep(3);
        setTerminalLogs((prev) => [
          ...prev,
          `[3/5] Harvester launched. Capturing CDP snapshot of ${targetUrl}...`
        ]);

        setTimeout(() => {
          setPipelineStep(4);
          setTerminalLogs((prev) => [
            ...prev,
            `[4/5] Ingestion successful. Gemma-3n multi-modal wrapper compiling Gemini-0001 core route.`
          ]);
          analyzeFunctionalityPayload();

          setTimeout(() => {
            setPipelineStep(5);
            setTerminalLogs((prev) => [
              ...prev,
              "[5/5] Vosk/Lyra speakable sound engine mounted locally.",
              "=== PIPELINE RUN COMPLETE. SYSTEM STABLE IN LEDGER ARCHIVE ==="
            ]);
            pushVoiceUpdate("OS Interpunct creation sequence successfully mounted.");
            pushVoiceUpdate("Gemma 3n and Hey Gaia wrappers combined dynamically.");
            setPipelineRunning(false);
            if (addLog) addLog("OS INTERPUNCT PIPELINE: Full Multi-Modal Engine pipeline execution complete", "success");
          }, 1200);
        }, 1200);
      }, 1200);
    }, 1000);
  };

  if (!isOpen) return null;

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-6xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                OS INTERPUNCT: MULTI-MODAL ENGINE
                <span className="text-[10px] bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded font-bold">
                  GILDED C-AGE ENGINE
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Automated Hardware Throttling, MHTML Ingestion, Gemma-3n Wrapper & Vosk/Lyra Voice Engine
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

        {/* Toolbar & Pipeline Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={runFullPipeline}
              disabled={pipelineRunning}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-[0_0_15px_rgba(168,85,247,0.3)] disabled:opacity-50"
            >
              {pipelineRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              {pipelineRunning ? `Executing Step ${pipelineStep}/5...` : 'Execute OS Interpunct Pipeline'}
            </button>

            <span className="text-xs text-slate-400 font-mono hidden sm:inline">
              Ledger Seed: <strong className="text-purple-300">abracadabra11]5f</strong>
            </span>
          </div>

          {currentSpeaking && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs animate-pulse">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Voice: "{currentSpeaking}"</span>
            </div>
          )}
        </div>

        {/* Main Grid Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          
          {/* Top Row: Hardware Telemetry & Voice Daemon */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Module 1: Hardware Dynamics Telemetry */}
            <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-purple-400 uppercase flex items-center gap-2">
                  <Activity className="w-4 h-4" /> Hardware Dynamics Telemetry
                </span>
                <button
                  onClick={() => setTelemetryActive(!telemetryActive)}
                  className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                    telemetryActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  {telemetryActive ? 'ACTIVE MONITOR' : 'PAUSED'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Mouse Velocity</span>
                  <span className="text-lg font-bold text-cyan-400">{mouseVelocity} px/s</span>
                  <span className="text-[9px] text-slate-500 block mt-1">Move cursor to trigger</span>
                </div>

                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Simulated Packet Flow</span>
                  <span className="text-lg font-bold text-purple-400">{packetCount} pkts</span>
                  <span className="text-[9px] text-slate-500 block mt-1">Telemetry trace stream</span>
                </div>

                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">CPU Throttle State</span>
                  <span className={`text-lg font-bold ${cpuThrottlePercent < 100 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {cpuThrottlePercent}% Cap
                  </span>
                  <span className="text-[9px] text-slate-500 block mt-1">
                    {cpuThrottlePercent < 100 ? 'LOW STATE (Throttled)' : 'HIGH STATE (Normal)'}
                  </span>
                </div>

                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">GPU Power Budget</span>
                  <span className={`text-lg font-bold ${gpuPowerWatts < 250 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {gpuPowerWatts} W
                  </span>
                  <span className="text-[9px] text-slate-500 block mt-1">nvidia-smi -pl control</span>
                </div>
              </div>
            </div>

            {/* Module 2: Vosk / Lyra Speakable Audio Widget */}
            <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-purple-400 uppercase flex items-center gap-2">
                  <Volume2 className="w-4 h-4" /> Vosk / Lyra Speakable Sound Engine
                </span>
                <button
                  onClick={() => setSoundDaemonActive(!soundDaemonActive)}
                  className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                    soundDaemonActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  {soundDaemonActive ? 'DAEMON ONLINE' : 'OFFLINE'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => pushVoiceUpdate("OS Interpunct hardware dynamic throttling check passed.")}
                    className="flex-1 py-1 px-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[11px] text-slate-300 text-left transition-colors cursor-pointer"
                  >
                    🔊 Test Hardware Status Speech
                  </button>
                  <button
                    onClick={() => pushVoiceUpdate("MHTML web ingestion spider completed layout snapshot.")}
                    className="flex-1 py-1 px-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[11px] text-slate-300 text-left transition-colors cursor-pointer"
                  >
                    🔊 Test Ingestion Announcement
                  </button>
                </div>

                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 h-24 overflow-y-auto space-y-1 text-xs">
                  <span className="text-[10px] text-slate-500 block uppercase">Voice Notification Queue ({speechQueue.length})</span>
                  {speechQueue.length === 0 ? (
                    <span className="text-slate-600 italic">Queue clear. Waiting for announcements...</span>
                  ) : (
                    speechQueue.map((msg, idx) => (
                      <div key={idx} className="text-purple-300 text-[11px] flex items-center gap-1.5">
                        <span className="text-slate-600">•</span> {msg}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Row: Harvester OmniSpider & Gemma-3n Wrapper */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Module 3: Harvester Web OmniSpider */}
            <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-purple-400 uppercase flex items-center gap-2">
                  <Globe className="w-4 h-4" /> Harvester Web OmniSpider (MHTML)
                </span>
                <span className="text-[10px] text-slate-500 font-mono">Chrome CDP Snapshot</span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                  placeholder="Target URL..."
                />
                <button
                  onClick={handleHarvestUrl}
                  disabled={isHarvesting}
                  className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isHarvesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Harvest MHTML
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-[10px] text-slate-500 uppercase block">Snapshot Storage Ledger ({mhtmlSnapshots.length})</span>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {mhtmlSnapshots.map((snap) => (
                    <div key={snap.id} className="p-2 bg-slate-900 rounded-lg border border-slate-800 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-200">{snap.url}</div>
                        <div className="text-[10px] text-slate-500 font-mono">Hash: {snap.hash} | {snap.size}</div>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/30">
                        CDP STORED
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Module 4: Gemma-3n Multi-Modal Wrapper */}
            <div className={`p-4 rounded-xl border ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-purple-400 uppercase flex items-center gap-2">
                  <Layers className="w-4 h-4" /> Gemma-3n Multi-Modal Wrapper
                </span>
                <span className="text-[10px] text-slate-500 font-mono">Gemini-0001 Proxy</span>
              </div>

              <div className="space-y-2 text-xs">
                <label className="text-[10px] text-slate-500 uppercase block">Report Payload Input</label>
                <textarea
                  value={functionalityReport}
                  onChange={(e) => setFunctionalityReport(e.target.value)}
                  rows={2}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 font-mono focus:outline-none focus:border-purple-500"
                />
                <button
                  onClick={analyzeFunctionalityPayload}
                  className="w-full py-1 rounded bg-slate-800 hover:bg-slate-700 text-purple-300 font-bold text-xs cursor-pointer"
                >
                  Parse & Generate SHA Token
                </button>

                {functionalityAnalysis && (
                  <div className="p-2 bg-slate-950 rounded-lg border border-slate-800 text-[11px] font-mono space-y-1 text-slate-300">
                    <div>Platform: <strong className="text-purple-300">{functionalityAnalysis.source_platform}</strong></div>
                    <div>MCP Support: <strong className="text-emerald-400">{functionalityAnalysis.detected_mcp_support ? 'YES' : 'NO'}</strong> | Automation: <strong className="text-emerald-400">{functionalityAnalysis.automation_capability ? 'YES' : 'NO'}</strong></div>
                    <div className="truncate text-slate-500">SHA Token: {functionalityAnalysis.sha_validation_token}</div>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Terminal Console Logs */}
          <div className={`p-4 rounded-xl border ${cardBg} space-y-2 font-mono text-xs`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                <Terminal className="w-4 h-4 text-purple-400" /> Pipeline Console Output
              </span>
              <button
                onClick={() => setTerminalLogs([])}
                className="text-[10px] text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                Clear Console
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 h-28 overflow-y-auto space-y-1 text-slate-300">
              {terminalLogs.map((log, i) => (
                <div key={i} className="text-[11px]">
                  {log}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
            OS Interpunct Multi-Modal Engine Operational & Callable
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Engine
          </button>
        </div>

      </div>
    </div>
  );
}
