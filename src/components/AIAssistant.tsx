import React, { useState, useEffect, useRef } from "react";
import { ArmyNode, HardeningMode, SingularityState } from "../types";
import { 
  Cpu, Send, Terminal, ShieldAlert, Sparkles, HelpCircle, 
  RefreshCw, CheckCircle, Zap, Shield, ArrowRight, Radio
} from "lucide-react";

interface AIAssistantProps {
  nodes: ArmyNode[];
  jammingCount: number;
  hardening: HardeningMode;
  singularity: SingularityState;
  resilienceIndex: number;
  onDeployNode: (type: 'sentinel' | 'relay' | 'scout' | 'heavy') => void;
  onTriggerPulse: () => void;
  onRecallAll?: () => void;
  setHardening: (mode: HardeningMode) => void;
  addLog: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  onRecordApiKeyUsage?: (record: any) => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  isAdvanced?: boolean;
}

export default function AIAssistant({
  nodes,
  jammingCount,
  hardening,
  singularity,
  resilienceIndex,
  onDeployNode,
  onTriggerPulse,
  onRecallAll,
  setHardening,
  addLog,
  onRecordApiKeyUsage
}: AIAssistantProps) {
  const [characterMode, setCharacterMode] = useState<"basic" | "advanced">("basic");
  const [selectedModel, setSelectedModel] = useState<"pro" | "flash" | "lite">("flash");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init",
      role: "assistant",
      content: "Tactical uplink established. Basic Sentry AI-v1 online. State your query, Commander, or switch to Advanced mode for Quantum Oracle strategy.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      isAdvanced: false
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentRecommendation, setCurrentRecommendation] = useState<{
    title: string;
    desc: string;
    actionLabel?: string;
    actionType?: "deploy" | "pulse" | "hardening";
    actionArg?: any;
    severity: "low" | "medium" | "high";
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat window
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Real-time Recommendation Engine (Updates "over and over" based on live telemetry)
  useEffect(() => {
    const activeNodes = nodes.filter(n => n.state !== 'disabled');
    const disabledNodes = nodes.filter(n => n.state === 'disabled');
    const jammedNodes = nodes.filter(n => n.state === 'jammed');

    if (resilienceIndex < 50 && activeNodes.length > 0) {
      setCurrentRecommendation({
        title: "CRITICAL NETWORK GAP DETECTED",
        desc: "Mesh Link Resilience is critically low (<50%). Deploy high-range Quantum Relay beacons to bridge network partition gaps.",
        actionLabel: "DEPLOY QUANTUM RELAY",
        actionType: "deploy",
        actionArg: "relay",
        severity: "high"
      });
    } else if (jammingCount > 0 && hardening === "standard") {
      setCurrentRecommendation({
        title: "EMP COUNTERMEASURE INACTIVE",
        desc: "Active interference zones detected, but standard direct link protocol is active. Shift immediately to RF Frequency Hopping.",
        actionLabel: "ENABLE RF HOPPING",
        actionType: "hardening",
        actionArg: "frequency_hopping",
        severity: "high"
      });
    } else if (jammedNodes.length > 2 && !singularity.pulseActive) {
      setCurrentRecommendation({
        title: "CORE BURST READY",
        desc: "Multiple Sentry drones are jammed and losing shield integrity. Trigger Singularity Shockwave Pulse to force a system reboot.",
        actionLabel: "TRIGGER CORE PULSE",
        actionType: "pulse",
        severity: "medium"
      });
    } else if (disabledNodes.length > 0) {
      setCurrentRecommendation({
        title: "DISABLED UNITS DETECTED",
        desc: "Some Golden Army units have suffered catastrophic battery/shield drain and are disabled. Deploy Fortified Heavies to absorb incoming threats.",
        actionLabel: "DEPLOY HEAVY DRONE",
        actionType: "deploy",
        actionArg: "heavy",
        severity: "medium"
      });
    } else if (nodes.length < 5) {
      setCurrentRecommendation({
        title: "SQUAD DEFICIT WARNING",
        desc: "Swarm density is extremely low. Deploy additional Sentinel or Scout units to establish a self-healing perimeter.",
        actionLabel: "DEPLOY SENTINEL",
        actionType: "deploy",
        actionArg: "sentinel",
        severity: "low"
      });
    } else if (hardening === "standard" && activeNodes.length > 4) {
      setCurrentRecommendation({
        title: "ENCRYPTED CHANNELS OFF",
        desc: "Network density is stable, but encryption healing is offline. Enable Cryptographic Healing to boost automatic shield self-repair rates (+60%).",
        actionLabel: "ACTIVATE CRYPTO HEALING",
        actionType: "hardening",
        actionArg: "cryptographic_healing",
        severity: "low"
      });
    } else {
      // Optimal state
      setCurrentRecommendation({
        title: "TACTICAL TOPOLOGY OPTIMAL",
        desc: "Swarm integrity is stable. Links are secure and maintaining resilient routing hops around the core horizon.",
        severity: "low"
      });
    }
  }, [nodes, jammingCount, hardening, singularity, resilienceIndex]);

  // Executing the inline recommendations directly
  const handleExecuteAction = () => {
    if (!currentRecommendation) return;

    const { actionType, actionArg } = currentRecommendation;
    if (actionType === "deploy" && actionArg) {
      onDeployNode(actionArg);
      addLog(`AI ADVICE EXECUTED: Automatically deployed specialized "${actionArg.toUpperCase()}" drone on tactical coordinates.`, 'success');
    } else if (actionType === "pulse") {
      onTriggerPulse();
      addLog("AI ADVICE EXECUTED: Triggered Singularity Shockwave EMP to reboot jammed links.", 'success');
    } else if (actionType === "hardening" && actionArg) {
      setHardening(actionArg);
      addLog(`AI ADVICE EXECUTED: Shifted tactical shielding protocol to [${actionArg.toUpperCase()}].`, 'success');
    }
  };

  // Basic AI character offline logic (Local state-machine)
  const getBasicResponse = (text: string): string => {
    const q = text.toLowerCase().trim();
    
    if (q.includes("hello") || q.includes("hi") || q.includes("greetings") || q.includes("hey") || q.includes("halo")) {
      return "SENTRY_AI-v1: Greetings, Commander! Core temperature is currently within parameters. Please do not tap on my visor. State your tactical query.";
    }
    
    if (q.includes("purpose") || q.includes("what is this") || q.includes("about") || q.includes("app") || q.includes("how does") || q.includes("do?")) {
      return "SENTRY_AI-v1 REPORT: This tactical war-room coordinates our Golden Army swarm! Our objective is to maintain link survivability around the central gravitational Singularity. You can deploy drones (Sentinel, Relay, Scout, Heavy), trigger singularity shockwaves, and flash operating systems onto individual units. Got it?";
    }

    if (q.includes("singularity") || q.includes("gravity") || q.includes("resonance")) {
      return "SENTRY_AI-v1 ANALYSIS: The central Singularity pulls nodes inward based on its gravitational mass. Resonance frequency controls pulse shockwaves. Do not let them drift too far, or their links will break!";
    }

    if (q.includes("jamming") || q.includes("emp") || q.includes("red") || q.includes("interference")) {
      return "SENTRY_AI-v1 RADAR ALERT: Red circles are electromagnetic jamming sectors! They drain battery power and deal shield damage. Deploy Fortified Heavies under Plasma Shielding mode to withstand them!";
    }

    if (q.includes("shield") || q.includes("battery") || q.includes("recovery")) {
      return "SENTRY_AI-v1 CALIBRATION: Shield and battery values are critical! If a node's battery is empty, it becomes DISABLED. You can reboot jammed units by triggering the Singularity Core Pulse!";
    }

    return "SENTRY_AI-v1: Query matched 0 local parameters. (Notice: Switch to the Advanced Quantum AI switch above to query Aegis Prime, our deep-thinking strategic Oracle!)";
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsgText = inputText;
    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      content: userMsgText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      isAdvanced: characterMode === "advanced"
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText("");

    if (characterMode === "basic") {
      setIsLoading(true);
      setTimeout(() => {
        const replyText = getBasicResponse(userMsgText);
        setMessages(prev => [...prev, {
          id: `msg-ai-${Date.now()}`,
          role: "assistant",
          content: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          isAdvanced: false
        }]);
        setIsLoading(false);
      }, 400);
    } else {
      // Advanced AI Mode (Gemini API)
      setIsLoading(true);
      try {
        const activeNodes = nodes.filter(n => n.state !== 'disabled').length;
        const disabledNodes = nodes.filter(n => n.state === 'disabled').length;
        
        // Assemble chat history
        const chatHistory = messages.map(m => ({
          role: m.role,
          content: m.content
        })).slice(-6); // pass last 6 messages

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: userMsgText,
            history: chatHistory,
            selectedModel,
            simState: {
              hardening,
              formation: singularity.autoHookEnabled ? "orbit (auto-hook active)" : "standard",
              activeNodes,
              disabledNodes,
              jammingCount,
              resilience: resilienceIndex,
              singularityMass: singularity.mass,
              singularityResonance: singularity.resonance
            }
          })
        });

        const data = await response.json();
        
        if (data.apiKeyRecord && onRecordApiKeyUsage) {
          onRecordApiKeyUsage(data.apiKeyRecord);
        }

        setMessages(prev => [...prev, {
          id: `msg-ai-${Date.now()}`,
          role: "assistant",
          content: data.reply || "Quantum link degraded. Failed to establish synaptic transmission.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          isAdvanced: true
        }]);
      } catch (err) {
        console.error(err);
        setMessages(prev => [...prev, {
          id: `msg-ai-${Date.now()}`,
          role: "assistant",
          content: "TACTICAL ERROR: Quantum link offline. Server is unreachable. Please verify development server is fully started.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          isAdvanced: true
        }]);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleToggleMode = (mode: "basic" | "advanced") => {
    setCharacterMode(mode);
    const greeting = mode === "advanced" 
      ? "Quantum core synchronized. Advanced Tactical Oracle [AEGIS PRIME] is online. Commander, let us optimize our military topology. What strategic analysis do you require?"
      : "Quantum core detached. Basic Sentry AI-v1 online. State your simple query, Commander.";
    
    setMessages(prev => [...prev, {
      id: `msg-toggle-${Date.now()}`,
      role: "assistant",
      content: greeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      isAdvanced: mode === "advanced"
    }]);
  };

  return (
    <div id="ai-assistant-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col h-[300px] lg:h-[350px] shadow-xl text-slate-100 font-mono">
      
      {/* Panel Header */}
      <div id="ai-assistant-header" className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <Cpu className={`w-4 h-4 ${characterMode === "advanced" ? "text-amber-400 animate-pulse" : "text-slate-400"}`} />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {characterMode === "advanced" ? "Advanced Quantum Oracle" : "Basic Tactical Sentry"}
            </span>
          </div>
          {characterMode === "advanced" && (
            <div className="flex items-center gap-2 mt-1 bg-slate-950/60 p-1 rounded border border-slate-800/80 w-fit">
              <span className="text-[8px] text-slate-500 font-bold tracking-widest uppercase">MODEL:</span>
              <button
                onClick={() => setSelectedModel("lite")}
                className={`px-1 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-all ${
                  selectedModel === "lite" ? "bg-blue-500/10 text-blue-400 border border-blue-500/30" : "text-slate-500 hover:text-slate-300"
                }`}
                title="Gemini 3.1 Flash Lite - Fast/Low-latency response"
              >
                LITE (FAST)
              </button>
              <button
                onClick={() => setSelectedModel("flash")}
                className={`px-1 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-all ${
                  selectedModel === "flash" ? "bg-amber-500/10 text-amber-400 border border-amber-500/30" : "text-slate-500 hover:text-slate-300"
                }`}
                title="Gemini 3.5 Flash - Standard tactical advisor"
              >
                FLASH
              </button>
              <button
                onClick={() => setSelectedModel("pro")}
                className={`px-1 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-all ${
                  selectedModel === "pro" ? "bg-purple-500/10 text-purple-400 border border-purple-500/30" : "text-slate-500 hover:text-slate-300"
                }`}
                title="Gemini 3.1 Pro - Maximum reasoning intelligence"
              >
                PRO (INTEL)
              </button>
            </div>
          )}
        </div>

        {/* Advisor Mode Toggle Buttons */}
        <div className="flex bg-slate-950 p-0.5 rounded border border-slate-800">
          <button
            onClick={() => handleToggleMode("basic")}
            className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-all ${
              characterMode === "basic"
                ? "bg-slate-800 text-slate-200 border border-slate-700/60"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            BASIC AI
          </button>
          <button
            onClick={() => handleToggleMode("advanced")}
            className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-all flex items-center gap-0.5 ${
              characterMode === "advanced"
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-[0_0_8px_rgba(245,158,11,0.15)]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <Sparkles className="w-2.5 h-2.5" />
            ADVANCED AI
          </button>
        </div>
      </div>

      {/* Grid Layout splits pane into Proactive Recommendations vs Chat Logs */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3 overflow-hidden min-h-0">
        
        {/* Proactive Recommendation Deck (Updates 'over and over' automatically!) */}
        <div className="md:col-span-1 bg-slate-950/60 border border-slate-800/80 rounded-lg p-2.5 flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="flex items-center gap-1 border-b border-slate-900 pb-1.5 mb-2">
              <Radio className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tactical Advices</span>
            </div>
            
            {currentRecommendation ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    currentRecommendation.severity === "high" ? "bg-red-500" :
                    currentRecommendation.severity === "medium" ? "bg-amber-500" : "bg-emerald-500"
                  }`}></span>
                  <h4 className="text-[9px] font-bold text-slate-200 break-words tracking-tight">
                    {currentRecommendation.title}
                  </h4>
                </div>
                <p className="text-[9px] text-slate-400 leading-normal font-sans">
                  {currentRecommendation.desc}
                </p>
              </div>
            ) : (
              <div className="text-[10px] text-slate-600 italic">No instructions calibrated.</div>
            )}
          </div>

          {currentRecommendation?.actionLabel && (
            <button
              onClick={handleExecuteAction}
              className="mt-3 w-full py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/30 text-amber-400 hover:text-amber-300 text-[8px] font-bold font-mono uppercase rounded flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <span>{currentRecommendation.actionLabel}</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        {/* Interactive Chat Log Console */}
        <div className="md:col-span-2 flex flex-col bg-slate-950/30 border border-slate-800/40 rounded-lg p-2 overflow-hidden">
          
          {/* Messages Buffer */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-[10px] scrollbar-thin scrollbar-thumb-slate-800 mb-2">
            {messages.map((m) => (
              <div 
                key={m.id} 
                className={`flex flex-col max-w-[90%] ${
                  m.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <div className="flex items-center gap-1 text-[8px] text-slate-500 mb-0.5">
                  <span className="font-bold uppercase">
                    {m.role === "user" ? "Commander" : m.isAdvanced ? "Aegis Prime" : "Sentry-v1"}
                  </span>
                  <span>•</span>
                  <span>{m.timestamp}</span>
                </div>
                <div 
                  className={`p-2 rounded leading-normal break-words ${
                    m.role === "user" 
                      ? "bg-slate-800 text-slate-100 rounded-tr-none border border-slate-700/50" 
                      : m.isAdvanced 
                        ? "bg-amber-950/20 text-amber-300 rounded-tl-none border border-amber-900/30" 
                        : "bg-slate-900 text-slate-300 rounded-tl-none border border-slate-800"
                  }`}
                  style={{ whiteSpace: "pre-wrap" }}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-1.5 text-slate-500 text-[9px] animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Synaptic downlink computing...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Prompt Entry Form */}
          <form onSubmit={handleSendMessage} className="flex gap-1.5 shrink-0">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={characterMode === "advanced" ? "Ask Aegis Prime strategic question..." : "Type greeting (hello, purpose)..."}
              className="flex-1 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[10px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-700 font-mono"
            />
            <button
              type="submit"
              disabled={isLoading || !inputText.trim()}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded text-slate-300 hover:text-slate-100 transition-all cursor-pointer flex items-center justify-center shrink-0 border border-slate-700/60"
            >
              <Send className="w-3 h-3" />
            </button>
          </form>

        </div>

      </div>

    </div>
  );
}
