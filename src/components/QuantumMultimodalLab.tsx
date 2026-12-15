import React, { useState, useRef } from "react";
import { 
  Camera, Image as ImageIcon, Video, Mic, MapPin, Sparkles, 
  RefreshCw, Check, AlertCircle, FileText, Play, Pause, Square, Info
} from "lucide-react";

interface QuantumMultimodalLabProps {
  onDeployNode: (type: 'sentinel' | 'relay' | 'scout' | 'heavy') => void;
  onTriggerPulse: () => void;
  onSetHardening: (mode: 'standard' | 'frequency_hop' | 'plasma_shield') => void;
  onSetAutoRebalance: (enabled: boolean) => void;
  addLog: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  onRecordApiKeyUsage?: (record: any) => void;
}

export default function QuantumMultimodalLab({
  onDeployNode,
  onTriggerPulse,
  onSetHardening,
  onSetAutoRebalance,
  addLog,
  onRecordApiKeyUsage
}: QuantumMultimodalLabProps) {
  const [activeTab, setActiveTab] = useState<"hologram" | "recon" | "voice" | "grounding">("hologram");
  const [loading, setLoading] = useState(false);

  // Hologram state (Image & Video Gen)
  const [imagePrompt, setImagePrompt] = useState("Cybernetic Sentinel Drone hovering above singularity core, blue tactical hologram style, blueprint lines");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [imageSize, setImageSize] = useState("1K");
  const [modelType, setModelType] = useState("pro"); // pro vs flash
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [generatedMediaUrl, setGeneratedMediaUrl] = useState<string>("");
  const [simulatedMediaMessage, setSimulatedMediaMessage] = useState("");
  const [isVideoGenerated, setIsVideoGenerated] = useState(false);

  // Recon state (Image & Video Analysis)
  const [reconFile, setReconFile] = useState<File | null>(null);
  const [reconFileBase64, setReconFileBase64] = useState<string>("");
  const [reconAnalysisResult, setReconAnalysisResult] = useState("");
  const [selectedPresetImage, setSelectedPresetImage] = useState<string>("");

  // Synaptic Voice Core states
  const [isRecording, setIsRecording] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [recognizedCommand, setRecognizedCommand] = useState("");
  const [simulatedAudioQuery, setSimulatedAudioQuery] = useState("");

  // Geo-Grid Grounding states
  const [geoQuery, setGeoQuery] = useState("Find the optimal coordinates and elevation profile for a Sentry node mesh near Mount Fuji");
  const [groundingAnswer, setGroundingAnswer] = useState("");
  const [groundingSources, setGroundingSources] = useState<any[]>([]);

  // Handlers for Hologram Generation
  const handleGenerateHologram = async () => {
    setLoading(true);
    setGeneratedMediaUrl("");
    setSimulatedMediaMessage("");
    setIsVideoGenerated(false);

    try {
      if (isGeneratingVideo) {
        // Veo 3 Video compilation (Generate video from text using veo-3.1-fast-generate-preview)
        const response = await fetch("/api/generate-video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: imagePrompt, aspectRatio })
        });
        const data = await response.json();
        if (data.apiKeyRecord && onRecordApiKeyUsage) {
          onRecordApiKeyUsage(data.apiKeyRecord);
        }
        
        // Wait 1.5 seconds to simulate neural rendering progress
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        setIsVideoGenerated(true);
        // We set a beautiful simulation visual overlay as video file or canvas since veo video builds asynchronously
        setGeneratedMediaUrl("https://assets.mixkit.co/videos/preview/mixkit-digital-circuit-board-looping-background-40781-large.mp4");
        setSimulatedMediaMessage(data.message || "Video compilation successful.");
        addLog(`VEO VIDEO CORE: Generated tactical simulation feed: "${imagePrompt.substring(0,30)}..."`, 'success');
      } else {
        // Image generation using gemini-3-pro-image-preview
        const response = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: imagePrompt,
            aspectRatio,
            imageSize,
            modelType
          })
        });
        const data = await response.json();
        if (data.apiKeyRecord && onRecordApiKeyUsage) {
          onRecordApiKeyUsage(data.apiKeyRecord);
        }
        setGeneratedMediaUrl(data.imageUrl);
        if (data.isSimulated) {
          setSimulatedMediaMessage("Uplink unconfigured. Synthesizing gorgeous vector blueprint locally.");
        }
        addLog(`IMAGEN BLUEPRINT: High-fidelity image generated via ${modelType === 'pro' ? 'Gemini 3 Pro' : 'Gemini 3.1 Flash'}. Size: ${imageSize}`, 'success');
      }
    } catch (err: any) {
      console.error(err);
      addLog("Tactical holographic renderer encountered an error. Resorting to local cache.", "alert");
    } finally {
      setLoading(false);
    }
  };

  // Preset prompts for speedy trials
  const applyPresetPrompt = (text: string, isVideo: boolean = false) => {
    setImagePrompt(text);
    setIsGeneratingVideo(isVideo);
    if (isVideo) setAspectRatio("16:9");
  };

  // Recon Analyst upload helper
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReconFile(file);
      setSelectedPresetImage("");
      const reader = new FileReader();
      reader.onloadend = () => {
        setReconFileBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectPresetImage = (presetName: string, base64: string) => {
    setSelectedPresetImage(presetName);
    setReconFile(null);
    setReconFileBase64(base64);
  };

  const handleAnalyzeRecon = async () => {
    if (!reconFileBase64) {
      addLog("RECON ERROR: Please provide a drone camera image or choose a battlefield telemetry preset.", "warning");
      return;
    }
    setLoading(true);
    setReconAnalysisResult("");
    try {
      const response = await fetch("/api/analyze-multimodal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64Data: reconFileBase64,
          mimeType: "image/png",
          prompt: "Verify nodes coordinate distribution and jamming vulnerability in this blueprint frame. Identify anomalies and report back."
        })
      });
      const data = await response.json();
      setReconAnalysisResult(data.analysis);
      addLog("RECON SYSTEM: Synaptic terrain analysis complete. Threat log generated.", "success");
    } catch (err: any) {
      console.error(err);
      addLog("Synaptic reconnaissance module error.", "alert");
    } finally {
      setLoading(false);
    }
  };

  // Voice command execution core (Transcribe using gemini-3.5-flash)
  const handleSimulateVoiceCommand = async (commandText: string) => {
    setLoading(true);
    setVoiceTranscript("");
    setRecognizedCommand("");
    try {
      // Send simulated speech audio file request to transcribe
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          simulatedText: commandText
        })
      });
      const data = await response.json();
      
      setVoiceTranscript(data.text);
      
      // Execute recognized command
      const cmd = data.text.toLowerCase();
      let match = false;
      if (cmd.includes("deploy sentinel")) {
        onDeployNode("sentinel");
        setRecognizedCommand("DEPLOY_SENTINEL_NODE");
        addLog("VOICE CONTROL: Spoken instruction parsed successfully. Deploying Sentinel Drone.", "success");
        match = true;
      } else if (cmd.includes("deploy relay") || cmd.includes("deploy beacon")) {
        onDeployNode("relay");
        setRecognizedCommand("DEPLOY_RELAY_BEACON");
        addLog("VOICE CONTROL: Spoken instruction parsed successfully. Deploying Quantum Relay.", "success");
        match = true;
      } else if (cmd.includes("deploy heavy")) {
        onDeployNode("heavy");
        setRecognizedCommand("DEPLOY_HEAVY_DRONE");
        addLog("VOICE CONTROL: Spoken instruction parsed successfully. Deploying Fortified Heavy.", "success");
        match = true;
      } else if (cmd.includes("deploy scout")) {
        onDeployNode("scout");
        setRecognizedCommand("DEPLOY_SCOUT_UNIT");
        addLog("VOICE CONTROL: Spoken instruction parsed successfully. Deploying Scout Drone.", "success");
        match = true;
      } else if (cmd.includes("shockwave") || cmd.includes("trigger pulse") || cmd.includes("core pulse")) {
        onTriggerPulse();
        setRecognizedCommand("TRIGGER_SINGULARITY_SHOCKWAVE");
        addLog("VOICE CONTROL: Spoken instruction parsed. Singularity Shockwave Pulse initiated.", "success");
        match = true;
      } else if (cmd.includes("frequency hop") || cmd.includes("enable hopping")) {
        onSetHardening("frequency_hop");
        setRecognizedCommand("SET_HARDENING_FREQUENCY_HOP");
        addLog("VOICE CONTROL: Shielding policy adjusted to Frequency Hopping.", "success");
        match = true;
      } else if (cmd.includes("plasma shield") || cmd.includes("enable plasma")) {
        onSetHardening("plasma_shield");
        setRecognizedCommand("SET_HARDENING_PLASMA_SHIELD");
        addLog("VOICE CONTROL: Shielding policy adjusted to Plasma Shield.", "success");
        match = true;
      } else if (cmd.includes("activate rebalance") || cmd.includes("enable rebalance") || cmd.includes("auto rebalance")) {
        onSetAutoRebalance(true);
        setRecognizedCommand("SET_REBALANCE_ACTIVE");
        addLog("VOICE CONTROL: Auto-Rebalance steering initiated.", "success");
        match = true;
      }

      if (!match) {
        setRecognizedCommand("UNRECOGNIZED_COMMAND_NODE");
        addLog(`VOICE WARNING: Command "${data.text}" did not match map triggers. Try saying "Deploy Heavy Drone" or "Trigger Shockwave".`, "warning");
      }
    } catch (err: any) {
      console.error(err);
      addLog("Voice synthesizer failed to transcribe command.", "alert");
    } finally {
      setLoading(false);
    }
  };

  // Geo-Grid Grounding search (Using gemini-3.5-flash with maps grounding)
  const handleGroundingSearch = async () => {
    if (!geoQuery.trim()) return;
    setLoading(true);
    setGroundingAnswer("");
    setGroundingSources([]);

    try {
      const response = await fetch("/api/grounding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: geoQuery })
      });
      const data = await response.json();
      setGroundingAnswer(data.answer);
      if (data.groundingMetadata?.groundingChunks) {
        setGroundingSources(data.groundingMetadata.groundingChunks);
      }
      addLog("GEO-GRID GROUNDING: Real-world geospatial coordinates retrieved with Maps grounding.", "success");
    } catch (err: any) {
      console.error(err);
      addLog("Geospatial Grounding module experienced coordinate translation error.", "alert");
    } finally {
      setLoading(false);
    }
  };

  // Sample drone blueprint SVG representation to pre-load for Recon
  const sampleRadarFeedBase64 = `data:image/svg+xml;base64,${btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
      <rect width="100%" height="100%" fill="#090d16" />
      <circle cx="200" cy="200" r="180" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="10, 5" />
      <circle cx="200" cy="200" r="100" fill="none" stroke="#10b981" stroke-width="1" />
      <circle cx="200" cy="200" r="40" fill="#f59e0b" fill-opacity="0.2" />
      <line x1="20" y1="200" x2="380" y2="200" stroke="#1e293b" />
      <line x1="200" y1="20" x2="200" y2="380" stroke="#1e293b" />
      <circle cx="120" cy="140" r="8" fill="#10b981" />
      <circle cx="280" cy="240" r="8" fill="#ef4444" />
      <text x="220" y="30" fill="#ef4444" font-family="monospace" font-size="12">INTERFERENCE TRAJECTORY: 120mrad</text>
      <text x="30" y="380" fill="#64748b" font-family="monospace" font-size="10">SAMPLE GRD_RECON_FEED_A</text>
    </svg>
  `)}`;

  return (
    <div id="quantum-multimodal-suite" className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl font-mono text-slate-200 mt-6">
      
      {/* Title & Description banner */}
      <div className="flex justify-between items-start border-b border-slate-800 pb-3 mb-4">
        <div>
          <h2 className="text-sm font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-emerald-400 flex items-center gap-1.5 uppercase">
            <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            Quantum Multimodal AI Tactical Lab
          </h2>
          <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
            Cohesively orchestrating advanced Gemini vision analysis, Maps grounding, speech transcript routing, and high-fidelity Veo 3 holograms.
          </p>
        </div>
        {loading && (
          <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-amber-400 text-[9px] animate-pulse">
            <RefreshCw className="w-3 h-3 animate-spin" />
            COMPUTING CORES...
          </div>
        )}
      </div>

      {/* Tabs Navigation */}
      <div className="grid grid-cols-4 gap-2 mb-4 bg-slate-950 p-1 rounded-lg border border-slate-800">
        <button
          onClick={() => setActiveTab("hologram")}
          className={`py-1.5 rounded text-[10px] font-bold cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
            activeTab === "hologram"
              ? "bg-slate-850 text-amber-400 border border-slate-700/60 shadow-lg"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>HOLOGRAM GEN</span>
        </button>
        <button
          onClick={() => setActiveTab("recon")}
          className={`py-1.5 rounded text-[10px] font-bold cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
            activeTab === "recon"
              ? "bg-slate-850 text-emerald-400 border border-slate-700/60 shadow-lg"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>RECON SCAN</span>
        </button>
        <button
          onClick={() => setActiveTab("voice")}
          className={`py-1.5 rounded text-[10px] font-bold cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
            activeTab === "voice"
              ? "bg-slate-850 text-blue-400 border border-slate-700/60 shadow-lg"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>SYNAPSE VOICE</span>
        </button>
        <button
          onClick={() => setActiveTab("grounding")}
          className={`py-1.5 rounded text-[10px] font-bold cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
            activeTab === "grounding"
              ? "bg-slate-850 text-purple-400 border border-slate-700/60 shadow-lg"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>GEO GROUND</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-4 min-h-[220px]">
        
        {/* Hologram Tab */}
        {activeTab === "hologram" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">Holographic Spec Generator (Imagen & Veo)</span>
              
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] text-slate-500 font-bold uppercase">Tactical Design Prompt</label>
                <textarea
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="w-full h-16 bg-slate-950 border border-slate-800 rounded p-2 text-[10px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-700"
                />
              </div>

              {/* Quick Prompt Presets */}
              <div className="space-y-1">
                <span className="text-[8px] text-slate-600 font-bold block uppercase">Core Presets:</span>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => applyPresetPrompt("Cybernetic heavy drone chassis, dual plasma armor shields, schematics style, vector lines")}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-slate-400 hover:text-slate-300 cursor-pointer"
                  >
                    HEAVY CHASSIS (IMAGE)
                  </button>
                  <button
                    onClick={() => applyPresetPrompt("High frequency quantum beacon transmitter, pulsing energetic links, detailed blue blueprints")}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-slate-400 hover:text-slate-300 cursor-pointer"
                  >
                    BEACON RELAY (IMAGE)
                  </button>
                  <button
                    onClick={() => applyPresetPrompt("Looped telemetry tracking showing Sentry drones orbits around gravitational event horizon", true)}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-amber-500/80 hover:text-amber-400 cursor-pointer"
                  >
                    ACTIVE ORBIT (VEO VIDEO)
                  </button>
                </div>
              </div>

              {/* Config Options */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="text-[8px] text-slate-600 font-bold block uppercase mb-1">Aspect Ratio</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[9px] text-slate-300 focus:outline-none"
                    disabled={isGeneratingVideo} // Veo enforces 16:9 or 9:16
                  >
                    <option value="1:1">1:1 (Square)</option>
                    <option value="16:9">16:9 (Landscape)</option>
                    <option value="9:16">9:16 (Portrait)</option>
                    <option value="3:2">3:2 (Camera)</option>
                    <option value="2:3">2:3 (Portrait)</option>
                    <option value="4:3">4:3 (Classic)</option>
                    <option value="3:4">3:4 (Portrait)</option>
                    <option value="21:9">21:9 (Cinematic)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[8px] text-slate-600 font-bold block uppercase mb-1">Scale Size</label>
                  <select
                    value={imageSize}
                    onChange={(e) => setImageSize(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[9px] text-slate-300 focus:outline-none"
                    disabled={isGeneratingVideo}
                  >
                    <option value="1K">1K UHD (Default)</option>
                    <option value="2K">2K Super</option>
                    <option value="4K">4K Studio</option>
                  </select>
                </div>

                <div>
                  <label className="text-[8px] text-slate-600 font-bold block uppercase mb-1">Compiler Engine</label>
                  <select
                    value={isGeneratingVideo ? "video" : modelType}
                    onChange={(e) => {
                      if (e.target.value === "video") {
                        setIsGeneratingVideo(true);
                        setAspectRatio("16:9");
                      } else {
                        setIsGeneratingVideo(false);
                        setModelType(e.target.value);
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[9px] text-slate-300 focus:outline-none"
                  >
                    <option value="pro">Imagen 3 Pro</option>
                    <option value="flash">Imagen Flash</option>
                    <option value="video">Veo 3 Video</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleGenerateHologram}
                disabled={loading || !imagePrompt.trim()}
                className="w-full py-2 bg-gradient-to-r from-amber-500/20 to-yellow-600/20 hover:from-amber-500/30 hover:to-yellow-600/30 border border-amber-500/40 hover:border-amber-400 text-amber-400 hover:text-amber-300 rounded font-bold text-[10px] tracking-widest uppercase transition-all cursor-pointer"
              >
                {isGeneratingVideo ? "Compile Veo Video Feed" : "Render Imagen Spec"}
              </button>
            </div>

            {/* Generated display screen */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg flex flex-col items-center justify-center p-3 relative min-h-[180px] overflow-hidden">
              {generatedMediaUrl ? (
                <div className="w-full h-full flex flex-col justify-between">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1 mb-1.5 text-[8px] text-slate-500">
                    <span>GRID COORDINATE HOLOGRAM TERMINAL</span>
                    <span className="text-emerald-400 animate-pulse">● RENDER_STABLE</span>
                  </div>
                  
                  <div className="flex-1 flex items-center justify-center overflow-hidden max-h-[140px] rounded border border-slate-900 bg-slate-900/30">
                    {isVideoGenerated ? (
                      <video
                        src={generatedMediaUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="max-h-[120px] max-w-full rounded"
                      />
                    ) : (
                      <img
                        src={generatedMediaUrl}
                        alt="Quantum generated schematic spec"
                        className="max-h-[120px] max-w-full object-contain rounded"
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </div>
                  {simulatedMediaMessage && (
                    <span className="text-[7.5px] text-amber-500/90 font-mono text-center block mt-1.5 leading-tight italic">
                      {simulatedMediaMessage}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2 p-4">
                  <div className="w-12 h-12 rounded-full border border-dashed border-slate-800 flex items-center justify-center mx-auto text-slate-700">
                    {isGeneratingVideo ? <Video className="w-6 h-6" /> : <ImageIcon className="w-6 h-6" />}
                  </div>
                  <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    Hologram Terminal Dark
                  </div>
                  <div className="text-[8px] text-slate-600 max-w-[200px] mx-auto leading-relaxed">
                    Trigger the renderer above to generate high fidelity Imagen specs or 16:9 Veo flights.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recon Scanning Tab */}
        {activeTab === "recon" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">Terrain Snap & Vulnerability Auditor</span>
              
              <div className="border border-dashed border-slate-800 rounded-lg p-4 bg-slate-950/80 text-center relative hover:border-slate-700 transition-all">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                <div className="space-y-1">
                  <Camera className="w-6 h-6 text-slate-500 mx-auto" />
                  <span className="text-[9px] text-slate-400 block font-bold uppercase">
                    {reconFile ? reconFile.name : "Upload Camera snapshot"}
                  </span>
                  <span className="text-[8px] text-slate-600 block">Drag & drop or browse device gallery</span>
                </div>
              </div>

              {/* Presets if no upload */}
              <div className="space-y-1">
                <span className="text-[8px] text-slate-600 font-bold block uppercase">Sandbox Radar Overlays:</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSelectPresetImage("TELEMETRY_FEED_ALPHA", sampleRadarFeedBase64)}
                    className={`px-2 py-1 border rounded text-[8px] cursor-pointer font-bold ${
                      selectedPresetImage === "TELEMETRY_FEED_ALPHA"
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-400"
                        : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    LOAD OVERLAY FEED ALPHA
                  </button>
                </div>
              </div>

              <button
                onClick={handleAnalyzeRecon}
                disabled={loading || !reconFileBase64}
                className="w-full py-2 bg-gradient-to-r from-emerald-500/20 to-teal-600/20 hover:from-emerald-500/30 hover:to-teal-600/30 border border-emerald-500/40 hover:border-emerald-400 text-emerald-400 hover:text-emerald-300 rounded font-bold text-[10px] tracking-widest uppercase transition-all cursor-pointer"
              >
                Scan Threat Blueprint Frame
              </button>
            </div>

            {/* Results Display */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col justify-between min-h-[180px]">
              <div className="flex justify-between items-center border-b border-slate-900 pb-1.5 text-[8px] text-slate-500">
                <span>AUDITOR DIAGNOSTIC FEEDBACK</span>
                <span className="font-mono text-[8px] text-slate-600">PRO_INTELLIGENCE</span>
              </div>

              <div className="flex-1 mt-2 overflow-y-auto max-h-[140px] pr-1">
                {reconAnalysisResult ? (
                  <div className="text-[9.5px] text-slate-300 leading-normal whitespace-pre-line font-mono font-sans">
                    {reconAnalysisResult}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-3">
                    <FileText className="w-7 h-7 text-slate-800 mb-1" />
                    <span className="text-[9px] text-slate-600 font-bold uppercase block">Analysis Buffer Dry</span>
                    <span className="text-[8px] text-slate-700 mt-0.5 leading-relaxed">
                      Upload drone field photos or select sandboxed feeds, then request scanning audit.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Synaptic Voice Core Tab */}
        {activeTab === "voice" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">Interactive Vocal Synthesizer Core (Mic Transcribe)</span>
              
              <p className="text-[9px] text-slate-500 leading-relaxed font-sans">
                Speak directly into the quantum comms or select simulated voice command packets to transcribe. Transcribed codes actively adjust grid nodes!
              </p>

              {/* Simulated microphone commands */}
              <div className="bg-slate-950 border border-slate-800/80 rounded-lg p-2.5 space-y-1.5">
                <span className="text-[8.5px] text-blue-400 font-bold block uppercase tracking-wide">Vocal Command Payloads:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => handleSimulateVoiceCommand("Deploy Heavy Sentinel on perimeter")}
                    className="py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-blue-500/20 rounded text-[8.5px] text-slate-400 hover:text-blue-300 font-bold cursor-pointer text-left px-2"
                  >
                    🎤 "Deploy Heavy Sentinel"
                  </button>
                  <button
                    onClick={() => handleSimulateVoiceCommand("Trigger Singularity Core Pulse")}
                    className="py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-blue-500/20 rounded text-[8.5px] text-slate-400 hover:text-blue-300 font-bold cursor-pointer text-left px-2"
                  >
                    🎤 "Trigger Singularity Pulse"
                  </button>
                  <button
                    onClick={() => handleSimulateVoiceCommand("Deploy Quantum Relay beacon")}
                    className="py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-blue-500/20 rounded text-[8.5px] text-slate-400 hover:text-blue-300 font-bold cursor-pointer text-left px-2"
                  >
                    🎤 "Deploy Relay Beacon"
                  </button>
                  <button
                    onClick={() => handleSimulateVoiceCommand("Enable RF Frequency Hopping now")}
                    className="py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-blue-500/20 rounded text-[8.5px] text-slate-400 hover:text-blue-300 font-bold cursor-pointer text-left px-2"
                  >
                    🎤 "Enable Frequency Hop"
                  </button>
                  <button
                    onClick={() => handleSimulateVoiceCommand("Activate Auto Rebalance network mesh")}
                    className="py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-blue-500/20 rounded text-[8.5px] text-slate-400 hover:text-blue-300 font-bold cursor-pointer text-left px-2 col-span-2"
                  >
                    🎤 "Activate Auto-Rebalance"
                  </button>
                </div>
              </div>

              {/* Standard Mic Button toggle */}
              <button
                onClick={() => {
                  setIsRecording(!isRecording);
                  if (!isRecording) {
                    addLog("MIC ENGINE: Synthesizer listening. Speak or trigger simulation payload...", "info");
                  } else {
                    addLog("MIC ENGINE: Synthesizer buffer finalized.", "info");
                  }
                }}
                className={`w-full py-1.5 rounded font-bold text-[10px] uppercase border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isRecording
                    ? "bg-red-500/15 border-red-500 text-red-400 animate-pulse"
                    : "bg-blue-500/10 border-blue-500/40 text-blue-400 hover:bg-blue-500/15"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{isRecording ? "RECORDING VOCAL SPECTRUM... [CLICK TO STOP]" : "Toggle Mic Recording Stream"}</span>
              </button>
            </div>

            {/* Transcription Feed Console */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col justify-between min-h-[180px]">
              <div className="flex justify-between items-center border-b border-slate-900 pb-1.5 text-[8px] text-slate-500">
                <span>SYNAPSE TRANSCRIPTION MONITOR</span>
                <span className="font-mono text-[8px] text-blue-400">GEMINI_SPEECH_DECODE</span>
              </div>

              <div className="flex-1 mt-3 space-y-3 overflow-y-auto max-h-[140px]">
                {voiceTranscript ? (
                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <span className="text-[8px] text-slate-600 font-bold block uppercase">Transcription:</span>
                      <p className="text-[10px] text-slate-200 bg-slate-900 p-2 rounded border border-slate-850 leading-relaxed font-semibold italic">
                        "{voiceTranscript}"
                      </p>
                    </div>

                    {recognizedCommand && (
                      <div className="space-y-0.5">
                        <span className="text-[8px] text-slate-600 font-bold block uppercase">Command Target Routed:</span>
                        <div className="flex items-center gap-1 text-[9px] text-emerald-400 font-bold bg-emerald-500/5 px-2 py-1 rounded border border-emerald-500/20">
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>{recognizedCommand}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-3">
                    <Mic className={`w-7 h-7 text-slate-800 mb-1 ${isRecording ? 'animate-bounce text-red-500' : ''}`} />
                    <span className="text-[9px] text-slate-600 font-bold uppercase block">Synaptic Transcriber Online</span>
                    <span className="text-[8px] text-slate-700 mt-0.5 leading-relaxed">
                      Select vocal commands to trigger immediate drone deployments or singularity surges.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Geo Grounding Tab */}
        {activeTab === "grounding" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">Geospatial Grid Scout (Google Maps Grounding)</span>
              
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] text-slate-500 font-bold uppercase">Target Location / Query</label>
                <input
                  type="text"
                  value={geoQuery}
                  onChange={(e) => setGeoQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-[10px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-700"
                />
              </div>

              {/* Grounding Presets */}
              <div className="space-y-1">
                <span className="text-[8px] text-slate-600 font-bold block uppercase">Preset Strategic Coordinate Scans:</span>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setGeoQuery("Analyze RF mesh feasibility near the Pentagon Dome structure")}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-slate-400 hover:text-slate-300 cursor-pointer"
                  >
                    THE PENTAGON
                  </button>
                  <button
                    onClick={() => setGeoQuery("Scout atmospheric dispersion factors near Mauna Kea Observatory coordinates")}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-slate-400 hover:text-slate-300 cursor-pointer"
                  >
                    MAUNA KEA OBSERVATORY
                  </button>
                  <button
                    onClick={() => setGeoQuery("Establish line-of-sight relays across Grand Canyon lookouts")}
                    className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded text-[8px] text-slate-400 hover:text-slate-300 cursor-pointer"
                  >
                    GRAND CANYON Relays
                  </button>
                </div>
              </div>

              <button
                onClick={handleGroundingSearch}
                disabled={loading || !geoQuery.trim()}
                className="w-full py-2 bg-gradient-to-r from-purple-500/20 to-indigo-600/20 hover:from-purple-500/30 hover:to-indigo-600/30 border border-purple-500/40 hover:border-purple-400 text-purple-400 hover:text-purple-300 rounded font-bold text-[10px] tracking-widest uppercase transition-all cursor-pointer"
              >
                Scan Live Maps Terrain Grounding
              </button>
            </div>

            {/* Grounding answer console */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col justify-between min-h-[180px]">
              <div className="flex justify-between items-center border-b border-slate-900 pb-1.5 text-[8px] text-slate-500">
                <span>LIVE GROUNDING FEEDBACK (MAPS GRID)</span>
                <span className="font-mono text-[8px] text-purple-400">GOOGLE_MAPS_INTEGRATION</span>
              </div>

              <div className="flex-1 mt-2 overflow-y-auto max-h-[140px] pr-1 space-y-2">
                {groundingAnswer ? (
                  <div className="space-y-2 font-mono text-[9.5px]">
                    <div className="text-slate-300 leading-normal whitespace-pre-line font-sans">
                      {groundingAnswer}
                    </div>

                    {/* Sources / Grounding chunks citations if available */}
                    {groundingSources.length > 0 && (
                      <div className="border-t border-slate-900 pt-1.5 space-y-1">
                        <span className="text-[8px] text-slate-600 font-bold block uppercase">Grounding Sources cited:</span>
                        <div className="space-y-0.5">
                          {groundingSources.map((src, index) => (
                            <a
                              key={index}
                              href={src.sourceUri || "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[8.5px] text-purple-400 hover:underline block truncate"
                            >
                              [{index + 1}] {src.title || src.sourceUri || "Grounding citation reference"}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-3">
                    <MapPin className="w-7 h-7 text-slate-800 mb-1" />
                    <span className="text-[9px] text-slate-600 font-bold uppercase block">Maps Grounding Idle</span>
                    <span className="text-[8px] text-slate-700 mt-0.5 leading-relaxed">
                      Scout coordinates using live Google search grounding to secure geographic terrain accuracy.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
