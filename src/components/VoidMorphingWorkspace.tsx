import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Atom,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Check,
  Cpu,
  Diamond,
  ExternalLink,
  Fingerprint,
  Globe,
  Layers,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  StepForward,
  X,
} from 'lucide-react';
import {
  AbsorbedModule,
  CATEGORY_COLORS,
  GATE_INSCRIPTION,
  LocalBridgeState,
  VoidEarthState,
  VoidGalaxyLink,
  VoidNodeCategory,
  VoidPlaybackMode,
  VoidPulsePacket,
  VoidPulseReceipt,
  VoidState,
  advancePulsePackets,
  buildStreetViewExternalUrl,
  clamp01,
  createInitialVoidKernel,
  createPulsePacket,
  fetchFilesystemGalaxy,
  sanitizeBridgePayload,
  validateLoopbackBridgeUrl,
} from '../engine/voidKernel';

interface VoidMorphingWorkspaceProps {
  onClose: () => void;
  initialLat: number;
  initialLng: number;
  onFocusTerraSphereCoordinate: (lat: number, lng: number) => void;
  onOpenWorldEngine?: () => void;
  onOpenCrystalRoot: () => void;
  onOpenQuantumConsole: () => void;
  onOpenCrypticObservatory: () => void;
  onOpenDiidSentinel: () => void;
}

type VoidDockTab = 'field' | 'modules' | 'pulse' | 'bridge';

const VERTEX_SHADER_SOURCE = `#version 300 es
precision highp float;
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_entropy;
uniform float u_audio;
uniform float u_threat;
uniform float u_pulse;

void main() {
  vec2 res = max(u_resolution, vec2(1.0));
  vec2 uv = gl_FragCoord.xy / res;
  vec2 p = uv - 0.5;
  p.x *= res.x / res.y;

  float d = length(p);
  float angle = atan(p.y, p.x);

  // Core AE-M3 morphing wave field
  float warp = sin(d * 12.0 - u_time * 0.8 + u_entropy * 10.0);
  float harmonic = cos(angle * 3.0 + u_time * 0.35 - d * (6.0 + u_entropy * 8.0)) * 0.18;
  float pulseWave = sin(u_time + u_audio * 5.0 + u_pulse * 1.5);

  vec3 deepTeal = vec3(0.0, 0.20, 0.40);
  vec3 cosmicViolet = vec3(0.20, 0.0, 0.30);
  vec3 col = mix(deepTeal, cosmicViolet, clamp(d * 1.35, 0.0, 1.0));

  float crest = 0.25 * warp + 0.14 * harmonic + 0.08 * pulseWave;
  col += crest * vec3(0.18, 0.42, 0.58);

  // Subtle concentric telemetry rings
  float ring = smoothstep(0.015, 0.0, abs(fract(d * 5.0 - u_time * 0.06) - 0.5) - 0.47);
  col += ring * vec3(0.05, 0.16, 0.24) * (0.5 + 0.5 * u_entropy);

  // Genuine threat uniform modulation
  col += vec3(0.80, 0.0, 0.10) * clamp(u_threat, 0.0, 1.0) * (0.45 + 0.55 * smoothstep(0.95, 0.08, d));

  // Obsidian radial vignette (#02040a -> #000000)
  float vignette = smoothstep(1.15, 0.18, d);
  vec3 obsidianBase = vec3(0.008, 0.016, 0.039);
  vec3 finalCol = mix(vec3(0.0), max(obsidianBase, col), vignette);

  outColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VoidMorphingWorkspace: React.FC<VoidMorphingWorkspaceProps> = ({
  onClose,
  initialLat,
  initialLng,
  onFocusTerraSphereCoordinate,
  onOpenWorldEngine,
  onOpenCrystalRoot,
  onOpenQuantumConsole,
  onOpenCrypticObservatory,
  onOpenDiidSentinel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const kernelRef = useRef(createInitialVoidKernel());
  const voidStateRef = useRef<VoidState>({
    entropy: 0.42,
    pulse: 0,
    mode: 'IDLE',
    links: [],
    audioEnergy: 0,
    threat: 0,
    securityState: 'STABLE',
    clockMs: 0,
    playbackMode: 'live',
    stepIncrementMs: 2,
    stepCount: 0,
    rootHash: null,
    manifestEntriesCount: 0,
    manifestLinkedCount: 0,
  });

  const pulsePacketsRef = useRef<VoidPulsePacket[]>([]);
  const hoveredNodeIdRef = useRef<string | null>(null);
  const selectedNodeIdRef = useRef<string | null>(null);
  const screenCoordsRef = useRef<Map<string, { sx: number; sy: number; r: number }>>(new Map());
  const drawFrameRef = useRef<(() => void) | null>(null);

  // Audio analyser refs (opt-in microphone)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioAnalyserRef = useRef<AnalyserNode | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Opt-in local WebSocket bridge ref
  const wsRef = useRef<WebSocket | null>(null);

  // React UI state synced cleanly from engine refs
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [dockTab, setDockTab] = useState<VoidDockTab>('field');
  const [inscriptionVisible, setInscriptionVisible] = useState<boolean>(true);
  const [webglStatus, setWebglStatus] = useState<'active' | 'software' | 'fallback' | 'context_lost'>('active');
  const [rendererLabel, setRendererLabel] = useState<string>('WebGL2');

  const [entropy, setEntropy] = useState<number>(0.42);
  const [threat, setThreat] = useState<number>(0.0);
  const [audioEnergy, setAudioEnergy] = useState<number>(0.0);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);

  const [playbackMode, setPlaybackMode] = useState<VoidPlaybackMode>('live');
  const [clockDisplayMs, setClockDisplayMs] = useState<number>(0);
  const [stepCount, setStepCount] = useState<number>(0);
  const [securityState, setSecurityState] = useState<VoidState['securityState']>('STABLE');

  const [galaxyLoading, setGalaxyLoading] = useState<boolean>(false);
  const [galaxyError, setGalaxyError] = useState<string | null>(null);
  const [galaxyNodes, setGalaxyNodes] = useState<VoidGalaxyLink[]>([]);
  const [rootHash, setRootHash] = useState<string | null>(null);
  const [manifestEntriesCount, setManifestEntriesCount] = useState<number>(0);
  const [manifestLinkedCount, setManifestLinkedCount] = useState<number>(0);
  const [categoryFilter, setCategoryFilter] = useState<VoidNodeCategory | 'all'>('all');

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<boolean>(false);

  const [modulesSnapshot, setModulesSnapshot] = useState<AbsorbedModule[]>(() =>
    kernelRef.current.getModules()
  );
  const [earthState, setEarthState] = useState<VoidEarthState>({
    status: 'idle',
    lat: initialLat,
    lng: initialLng,
    accuracyM: null,
    updatedAtIso: null,
    errorMessage: null,
  });
  const earthStateRef = useRef<VoidEarthState>(earthState);
  useEffect(() => {
    earthStateRef.current = earthState;
  }, [earthState]);

  const [pulseReceipts, setPulseReceipts] = useState<VoidPulseReceipt[]>([]);
  const [activePulseCount, setActivePulseCount] = useState<number>(0);

  const [bridgeInputUrl, setBridgeInputUrl] = useState<string>('ws://localhost:7777');
  const [bridgeState, setBridgeState] = useState<LocalBridgeState>({
    url: 'ws://localhost:7777',
    status: 'idle',
    lastMessageAtIso: null,
    messagesReceived: 0,
    lastError: null,
  });

  // Sync selected node ref
  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  const selectedNode = useMemo(
    () => galaxyNodes.find((n) => n.id === selectedNodeId) ?? null,
    [galaxyNodes, selectedNodeId]
  );

  const visibleCategorySet = useMemo(() => {
    if (categoryFilter === 'all') return null;
    return new Set<VoidNodeCategory>([categoryFilter]);
  }, [categoryFilter]);

  const categoryFilterRef = useRef<VoidNodeCategory | 'all'>('all');
  useEffect(() => {
    categoryFilterRef.current = categoryFilter;
  }, [categoryFilter]);

  // Load verifiable Filesystem Galaxy from /absorbvoid/index.json
  const handleLoadFilesystemGalaxy = useCallback(async () => {
    setGalaxyLoading(true);
    setGalaxyError(null);
    try {
      const result = await fetchFilesystemGalaxy();
      voidStateRef.current.links = result.links;
      voidStateRef.current.rootHash = result.rootHash;
      voidStateRef.current.manifestEntriesCount = result.manifestEntriesCount;
      voidStateRef.current.manifestLinkedCount = result.manifestLinkedCount;
      voidStateRef.current.mode = 'GALAXY';
      // Match AE-M3 spec: hydrating Filesystem Galaxy elevates baseline entropy to 0.60 if still at default idle
      if (Math.abs(voidStateRef.current.entropy - 0.42) < 0.001) {
        voidStateRef.current.entropy = 0.6;
        setEntropy(0.6);
      }

      setGalaxyNodes(result.links);
      setRootHash(result.rootHash);
      setManifestEntriesCount(result.manifestEntriesCount);
      setManifestLinkedCount(result.manifestLinkedCount);
      setModulesSnapshot([...kernelRef.current.getModules()]);
      drawFrameRef.current?.();
    } catch (err: unknown) {
      setGalaxyError(err instanceof Error ? err.message : 'Unable to fetch /absorbvoid/index.json');
    } finally {
      setGalaxyLoading(false);
    }
  }, []);

  useEffect(() => {
    handleLoadFilesystemGalaxy();
  }, [handleLoadFilesystemGalaxy]);

  // Deterministic single simulation advance (used by both Live loop and +2ms Step)
  const advanceSimulationByMs = useCallback((dtMs: number, countAsManualStep: boolean) => {
    const state = voidStateRef.current;
    state.clockMs += dtMs;
    if (countAsManualStep) {
      state.stepCount += 1;
      state.mode = 'STEP_AUDIT';
    }

    // Sample live microphone FFT if active
    if (audioAnalyserRef.current && audioDataRef.current) {
      audioAnalyserRef.current.getByteFrequencyData(audioDataRef.current);
      let sum = 0;
      const buf = audioDataRef.current;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      const energy = clamp01(sum / (buf.length * 140));
      state.audioEnergy = energy;
    }

    // Step OS.absorb registered modules
    kernelRef.current.step(dtMs, state);

    // Step Filesystem Galaxy gentle precession & OS.field attraction toward selected star
    const omniavaActive = kernelRef.current.modules.get('omniava')?.active ?? false;
    const angularSpeed = omniavaActive ? 0.03 + state.entropy * 0.07 : 0;
    const selectedTarget = selectedNodeIdRef.current
      ? state.links.find((l) => l.id === selectedNodeIdRef.current)
      : null;

    if (angularSpeed > 0) {
      const dTheta = (dtMs / 1000) * angularSpeed;
      for (const node of state.links) {
        node.orbitAngle += dTheta * (0.65 + (1 - node.orbitRadius) * 0.7);
        const homeX = Math.cos(node.orbitAngle) * node.orbitRadius;
        const homeY = Math.sin(node.orbitAngle) * node.orbitRadius;
        if (selectedTarget && node.id !== selectedTarget.id && node.category === selectedTarget.category) {
          kernelRef.current.field.attract(
            node,
            {
              x: homeX * 0.82 + selectedTarget.x * 0.18,
              y: homeY * 0.82 + selectedTarget.y * 0.18,
            },
            0.14,
            dtMs
          );
        } else {
          kernelRef.current.field.attract(node, { x: homeX, y: homeY }, 0.22, dtMs);
        }
      }
    }

    // Advance midpoint pulse packets (0.66 -> 0.33 handoff)
    if (pulsePacketsRef.current.length > 0) {
      const { packets, newReceipts } = advancePulsePackets(
        pulsePacketsRef.current,
        dtMs,
        state.clockMs
      );
      pulsePacketsRef.current = packets;
      if (newReceipts.length > 0) {
        setPulseReceipts((prev) => [...newReceipts, ...prev].slice(0, 24));
      }
      setActivePulseCount(packets.filter((p) => p.phase !== 'settled').length);
    }
  }, []);

  // Manual exact +2ms step handler
  const handleStep2Ms = useCallback(() => {
    voidStateRef.current.playbackMode = 'paused';
    setPlaybackMode('paused');
    advanceSimulationByMs(voidStateRef.current.stepIncrementMs, true);
    setClockDisplayMs(voidStateRef.current.clockMs);
    setStepCount(voidStateRef.current.stepCount);
    setSecurityState(voidStateRef.current.securityState);
    setModulesSnapshot([...kernelRef.current.getModules()]);
    drawFrameRef.current?.();
  }, [advanceSimulationByMs]);

  const handleSetPlaybackMode = useCallback((mode: VoidPlaybackMode) => {
    voidStateRef.current.playbackMode = mode;
    if (mode !== 'paused' && voidStateRef.current.mode === 'STEP_AUDIT') {
      voidStateRef.current.mode = voidStateRef.current.links.length > 0 ? 'GALAXY' : 'IDLE';
    }
    setPlaybackMode(mode);
  }, []);

  const handleResetClock = useCallback(() => {
    voidStateRef.current.clockMs = 0;
    voidStateRef.current.stepCount = 0;
    pulsePacketsRef.current = [];
    setClockDisplayMs(0);
    setStepCount(0);
    setActivePulseCount(0);
    drawFrameRef.current?.();
  }, []);

  // Uniform slider handlers
  const handleChangeEntropy = useCallback((val: number) => {
    const clamped = clamp01(val);
    voidStateRef.current.entropy = clamped;
    setEntropy(clamped);
    drawFrameRef.current?.();
  }, []);

  const handleChangeThreat = useCallback((val: number) => {
    const clamped = clamp01(val);
    voidStateRef.current.threat = clamped;
    setThreat(clamped);
    drawFrameRef.current?.();
  }, []);

  const handleChangeAudio = useCallback((val: number) => {
    const clamped = clamp01(val);
    voidStateRef.current.audioEnergy = clamped;
    setAudioEnergy(clamped);
    drawFrameRef.current?.();
  }, []);

  // Opt-in Microphone FFT sampling
  const stopMicrophone = useCallback(() => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    audioAnalyserRef.current = null;
    audioDataRef.current = null;
    setMicActive(false);
  }, []);

  const handleToggleMicrophone = useCallback(async () => {
    if (micActive) {
      stopMicrophone();
      return;
    }
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Browser audio input unavailable.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioStreamRef.current = stream;
      audioCtxRef.current = ctx;
      audioAnalyserRef.current = analyser;
      audioDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      setMicActive(true);
    } catch (err: unknown) {
      setMicError(err instanceof Error ? err.message : 'Microphone permission denied.');
    }
  }, [micActive, stopMicrophone]);

  // OS.absorb module toggle
  const handleToggleModule = useCallback((moduleName: string) => {
    const mod = kernelRef.current.modules.get(moduleName);
    if (!mod) return;
    const nextActive = !mod.active;
    kernelRef.current.setModuleActive(moduleName, nextActive);
    if (moduleName === 'earth') {
      mod.telemetry = {
        ...mod.telemetry,
        portal: nextActive ? 'ACTIVE' : 'STANDBY',
      };
      if (nextActive) {
        voidStateRef.current.entropy = 0.2;
        voidStateRef.current.audioEnergy = 0.05;
        voidStateRef.current.mode = 'PORTAL';
        setEntropy(0.2);
        setAudioEnergy(0.05);
      } else {
        voidStateRef.current.mode = voidStateRef.current.links.length > 0 ? 'GALAXY' : 'IDLE';
      }
    }
    setModulesSnapshot([...kernelRef.current.getModules()]);
    drawFrameRef.current?.();
  }, []);

  // Real Geolocation acquisition for `earth` module
  const handleLocateEarth = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setEarthState((prev) => ({
        ...prev,
        status: 'unavailable',
        errorMessage: 'Geolocation API unavailable in this browser.',
      }));
      return;
    }
    setEarthState((prev) => ({ ...prev, status: 'acquiring', errorMessage: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyM = Math.round(pos.coords.accuracy);
        const nowIso = new Date().toISOString();
        setEarthState({
          status: 'locked',
          lat,
          lng,
          accuracyM,
          updatedAtIso: nowIso,
          errorMessage: null,
        });
        const earthMod = kernelRef.current.modules.get('earth');
        if (earthMod) {
          earthMod.active = true;
          earthMod.telemetry = {
            coords: `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
            accuracyM,
            portal: 'LOCKED',
          };
          setModulesSnapshot([...kernelRef.current.getModules()]);
        }
        drawFrameRef.current?.();
      },
      (err) => {
        setEarthState((prev) => ({
          ...prev,
          status: 'denied',
          errorMessage: err.message || 'Location permission declined.',
        }));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // Dispatch midpoint pulse packet (0.66 -> 0.33)
  const handleDispatchPulse = useCallback(
    (sourceOverride?: VoidGalaxyLink) => {
      const links = voidStateRef.current.links;
      if (links.length < 2) return;
      const source =
        sourceOverride ||
        links.find((l) => l.id === selectedNodeIdRef.current) ||
        links[0];
      // Pick a distinct verified target or opposite orbital partner
      const candidates = links.filter((l) => l.id !== source.id);
      const preferred =
        candidates.find((l) => l.manifestVerified && l.category !== source.category) ||
        candidates[Math.floor((voidStateRef.current.clockMs + links.length) % candidates.length)];
      if (!preferred) return;

      const pkt = createPulsePacket(source, preferred, voidStateRef.current.clockMs);
      pulsePacketsRef.current = [...pulsePacketsRef.current.slice(-11), pkt];
      setActivePulseCount(pulsePacketsRef.current.filter((p) => p.phase !== 'settled').length);
      drawFrameRef.current?.();
    },
    []
  );

  // Opt-in local WebSocket bridge (ws://localhost:7777)
  const disconnectBridge = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setBridgeState((prev) => ({
      ...prev,
      status: 'idle',
      lastError: null,
    }));
  }, []);

  const handleConnectBridge = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      disconnectBridge();
      return;
    }
    const validation = validateLoopbackBridgeUrl(bridgeInputUrl);
    if (!validation.ok) {
      setBridgeState((prev) => ({
        ...prev,
        status: 'error',
        lastError: validation.error,
      }));
      return;
    }

    setBridgeState({
      url: validation.normalized,
      status: 'connecting',
      lastMessageAtIso: null,
      messagesReceived: 0,
      lastError: null,
    });

    try {
      const ws = new WebSocket(validation.normalized);
      wsRef.current = ws;

      ws.onopen = () => {
        setBridgeState((prev) => ({
          ...prev,
          status: 'connected',
          lastError: null,
        }));
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        const sanitized = sanitizeBridgePayload(event.data);
        if (!sanitized) return;
        if (typeof sanitized.entropy === 'number') {
          voidStateRef.current.entropy = sanitized.entropy;
          setEntropy(sanitized.entropy);
        }
        if (typeof sanitized.audioEnergy === 'number') {
          voidStateRef.current.audioEnergy = sanitized.audioEnergy;
          setAudioEnergy(sanitized.audioEnergy);
        }
        if (typeof sanitized.threat === 'number') {
          voidStateRef.current.threat = sanitized.threat;
          setThreat(sanitized.threat);
        }
        if (sanitized.securityState) {
          voidStateRef.current.securityState = sanitized.securityState;
          setSecurityState(sanitized.securityState);
        }
        setBridgeState((prev) => ({
          ...prev,
          lastMessageAtIso: new Date().toISOString(),
          messagesReceived: prev.messagesReceived + 1,
        }));
        drawFrameRef.current?.();
      };

      ws.onerror = () => {
        setBridgeState((prev) => ({
          ...prev,
          status: 'offline',
          lastError: `Offline (no local listener responding at ${validation.normalized})`,
        }));
      };

      ws.onclose = () => {
        wsRef.current = null;
        setBridgeState((prev) =>
          prev.status === 'offline' || prev.status === 'error'
            ? prev
            : { ...prev, status: 'offline', lastError: `Closed (${validation.normalized})` }
        );
      };
    } catch (err: unknown) {
      setBridgeState((prev) => ({
        ...prev,
        status: 'error',
        lastError: err instanceof Error ? err.message : 'Unable to initialize WebSocket.',
      }));
    }
  }, [bridgeInputUrl, disconnectBridge]);

  // Cleanup microphone & bridge on unmount
  useEffect(() => {
    return () => {
      stopMicrophone();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [stopMicrophone]);

  // ============================================================================
  // WEBGL2 AE-M3 SHADER + CONSTELLATION / EARTH PORTAL RENDER LOOP
  // ============================================================================
  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = webglCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !glCanvas || !overlayCanvas) return;

    let disposed = false;
    let rafId: number | null = null;
    let softTimerId: number | null = null;
    let isSoftwareGl = false;

    const gl = glCanvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    let program: WebGLProgram | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    let positionBuffer: WebGLBuffer | null = null;
    let uniforms: {
      resolution: WebGLUniformLocation | null;
      time: WebGLUniformLocation | null;
      entropy: WebGLUniformLocation | null;
      audio: WebGLUniformLocation | null;
      threat: WebGLUniformLocation | null;
      pulse: WebGLUniformLocation | null;
    } | null = null;

    const initWebGLResources = (ctx: WebGL2RenderingContext): boolean => {
      const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = dbg
        ? String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(ctx.getParameter(ctx.RENDERER) || '');
      isSoftwareGl = /swiftshader|llvmpipe|software|angle.+swiftshader/i.test(rawRenderer);
      setRendererLabel(isSoftwareGl ? 'WebGL2 · Software' : 'WebGL2 · GPU');
      setWebglStatus(isSoftwareGl ? 'software' : 'active');

      const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
      const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
      if (!vs || !fs) return false;

      const prog = ctx.createProgram();
      if (!prog) {
        ctx.deleteShader(vs);
        ctx.deleteShader(fs);
        return false;
      }
      ctx.attachShader(prog, vs);
      ctx.attachShader(prog, fs);
      ctx.linkProgram(prog);
      ctx.deleteShader(vs);
      ctx.deleteShader(fs);

      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
        ctx.deleteProgram(prog);
        return false;
      }

      const buf = ctx.createBuffer();
      const vertexArray = ctx.createVertexArray();
      if (!buf || !vertexArray) {
        ctx.deleteProgram(prog);
        return false;
      }

      ctx.bindVertexArray(vertexArray);
      ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
      // Fullscreen quad (two triangles)
      ctx.bufferData(
        ctx.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        ctx.STATIC_DRAW
      );
      const posLoc = ctx.getAttribLocation(prog, 'a_position');
      ctx.enableVertexAttribArray(posLoc);
      ctx.vertexAttribPointer(posLoc, 2, ctx.FLOAT, false, 0, 0);
      ctx.bindVertexArray(null);

      program = prog;
      positionBuffer = buf;
      vao = vertexArray;
      uniforms = {
        resolution: ctx.getUniformLocation(prog, 'u_resolution'),
        time: ctx.getUniformLocation(prog, 'u_time'),
        entropy: ctx.getUniformLocation(prog, 'u_entropy'),
        audio: ctx.getUniformLocation(prog, 'u_audio'),
        threat: ctx.getUniformLocation(prog, 'u_threat'),
        pulse: ctx.getUniformLocation(prog, 'u_pulse'),
      };
      return true;
    };

    if (!gl || !initWebGLResources(gl)) {
      setWebglStatus('fallback');
      setRendererLabel('2D Constellation Fallback');
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglStatus('context_lost');
    };
    const handleContextRestored = () => {
      if (gl && initWebGLResources(gl)) {
        drawFrame();
      }
    };
    glCanvas.addEventListener('webglcontextlost', handleContextLost);
    glCanvas.addEventListener('webglcontextrestored', handleContextRestored);

    let viewportW = Math.max(1, container.clientWidth);
    let viewportH = Math.max(1, container.clientHeight);
    let activeDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSizes = () => {
      viewportW = Math.max(1, container.clientWidth);
      viewportH = Math.max(1, container.clientHeight);
      activeDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      glCanvas.width = Math.floor(viewportW * activeDpr);
      glCanvas.height = Math.floor(viewportH * activeDpr);
      overlayCanvas.width = Math.floor(viewportW * activeDpr);
      overlayCanvas.height = Math.floor(viewportH * activeDpr);

      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }
    };

    syncCanvasSizes();
    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSizes();
      drawFrame();
    });
    resizeObserver.observe(container);

    const drawOverlay = () => {
      const ctx = overlayCanvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(activeDpr, activeDpr);
      ctx.clearRect(0, 0, viewportW, viewportH);

      const state = voidStateRef.current;
      const cx = viewportW * 0.5;
      const cy = viewportH * 0.48;
      const radiusScale = Math.min(viewportW, viewportH) * 0.42;

      // Subtle fallback radial atmosphere when WebGL2 unavailable
      if (!gl || !program) {
        const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(viewportW, viewportH) * 0.7);
        bgGrad.addColorStop(0, 'rgba(6, 48, 78, 0.55)');
        bgGrad.addColorStop(0.55, 'rgba(20, 8, 42, 0.85)');
        bgGrad.addColorStop(1, '#000000');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, viewportW, viewportH);
      }

      // Faint orbital reference rings for the Filesystem Galaxy
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (const rFrac of [0.24, 0.44, 0.64, 0.84]) {
        ctx.beginPath();
        ctx.arc(cx, cy, radiusScale * rFrac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Compute screen positions for all links
      const coords = new Map<string, { sx: number; sy: number; r: number }>();
      const activeFilter = categoryFilterRef.current;
      const visibleLinks = state.links.filter(
        (node) => activeFilter === 'all' || node.category === activeFilter
      );

      for (const node of visibleLinks) {
        const sx = cx + node.x * radiusScale;
        const sy = cy + node.y * radiusScale;
        const r = node.manifestVerified ? 4.4 : 3.2;
        coords.set(node.id, { sx, sy, r });
      }
      screenCoordsRef.current = coords;

      // Constellation links within same category (clean sparse neighbor chords)
      const byCategory = new Map<VoidNodeCategory, VoidGalaxyLink[]>();
      for (const node of visibleLinks) {
        const arr = byCategory.get(node.category) || [];
        arr.push(node);
        byCategory.set(node.category, arr);
      }
      for (const [cat, group] of byCategory.entries()) {
        if (group.length < 2) continue;
        ctx.strokeStyle = `${CATEGORY_COLORS[cat]}22`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = 0; i < group.length; i++) {
          const a = coords.get(group[i].id);
          const b = coords.get(group[(i + 1) % group.length].id);
          if (a && b) {
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
          }
        }
        ctx.stroke();
      }

      // Midpoint Pulse Packet arcs (0.66 -> 0.33 payload exchange)
      for (const pkt of pulsePacketsRef.current) {
        if (pkt.phase === 'settled') continue;
        const src = coords.get(pkt.sourceId);
        const dst = coords.get(pkt.targetId);
        if (!src || !dst) continue;

        ctx.strokeStyle = pkt.phase === 'returning' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(src.sx, src.sy);
        ctx.lineTo(dst.sx, dst.sy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Midpoint 0.66 marker tick
        const midX = src.sx + (dst.sx - src.sx) * 0.66;
        const midY = src.sy + (dst.sy - src.sy) * 0.66;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(midX, midY, 5, 0, Math.PI * 2);
        ctx.stroke();

        // Active packet orb
        const px = src.sx + (dst.sx - src.sx) * pkt.progress;
        const py = src.sy + (dst.sy - src.sy) * pkt.progress;
        ctx.fillStyle = pkt.phase === 'returning' ? '#38bdf8' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(
          `${pkt.progress.toFixed(2)} ${pkt.phase === 'returning' ? '←' : '→'}`,
          px + 8,
          py - 6
        );
      }

      // Draw Filesystem Galaxy stars
      const selId = selectedNodeIdRef.current;
      const hovId = hoveredNodeIdRef.current;

      for (const node of visibleLinks) {
        const pt = coords.get(node.id);
        if (!pt) continue;
        const isSelected = node.id === selId;
        const isHovered = node.id === hovId;
        const baseColor = CATEGORY_COLORS[node.category];

        // Soft luminous halo
        if (isSelected || isHovered || node.manifestVerified) {
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, isSelected ? 13 : isHovered ? 10 : 7.5, 0, Math.PI * 2);
          ctx.fillStyle = isSelected
            ? 'rgba(56, 189, 248, 0.22)'
            : isHovered
            ? 'rgba(226, 232, 240, 0.16)'
            : `${baseColor}1f`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, isSelected ? 5.6 : isHovered ? 4.8 : pt.r, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#ffffff' : baseColor;
        ctx.fill();

        if (isSelected || isHovered) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, isSelected ? 10 : 8, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp unboxed node label
          const shortLabel = node.label.length > 36 ? `${node.label.slice(0, 34)}…` : node.label;
          ctx.font = '11px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
          ctx.fillText(shortLabel, pt.sx + 13, pt.sy - 2);
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
          ctx.fillText(`sha256:${node.id.slice(0, 12)}`, pt.sx + 13, pt.sy + 11);
        }
      }

      // Procedural Earth Portal (rendered cleanly when `earth` module is active — zero external PNGs!)
      const earthMod = kernelRef.current.modules.get('earth');
      if (earthMod?.active) {
        const portalRadius = Math.min(82, Math.max(54, viewportW * 0.068));
        const px = viewportW - portalRadius - 28;
        const py = 128 + portalRadius;
        const t = state.clockMs / 1000;

        // Atmospheric Fresnel outer glow
        const atmos = ctx.createRadialGradient(px, py, portalRadius * 0.65, px, py, portalRadius * 1.35);
        atmos.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        atmos.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
        ctx.fillStyle = atmos;
        ctx.beginPath();
        ctx.arc(px, py, portalRadius * 1.35, 0, Math.PI * 2);
        ctx.fill();

        // Ocean body sphere gradient
        const sphere = ctx.createRadialGradient(
          px - portalRadius * 0.3,
          py - portalRadius * 0.3,
          portalRadius * 0.15,
          px,
          py,
          portalRadius
        );
        sphere.addColorStop(0, '#0ea5e9');
        sphere.addColorStop(0.55, '#0c4a6e');
        sphere.addColorStop(1, '#020617');
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(px, py, portalRadius, 0, Math.PI * 2);
        ctx.fill();

        // Clipped procedural latitude/longitude meridians + target reticle
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, portalRadius, 0, Math.PI * 2);
        ctx.clip();

        ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
        ctx.lineWidth = 0.85;
        for (let latDeg = -60; latDeg <= 60; latDeg += 30) {
          const yOff = Math.sin((latDeg * Math.PI) / 180) * portalRadius;
          const rx = Math.cos((latDeg * Math.PI) / 180) * portalRadius;
          ctx.beginPath();
          ctx.ellipse(px, py + yOff, rx, rx * 0.18, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let i = 0; i < 6; i++) {
          const lonPhase = (i * Math.PI) / 6 + t * 0.2;
          const rx = Math.abs(Math.cos(lonPhase)) * portalRadius;
          ctx.beginPath();
          ctx.ellipse(px, py, Math.max(2, rx), portalRadius, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Geolocation coordinate marker on sphere
        const { lat, lng } = earthStateRef.current;
        const markerX = px + Math.sin(((lng + t * 14) * Math.PI) / 180) * portalRadius * 0.72;
        const markerY = py - Math.sin((lat * Math.PI) / 180) * portalRadius * 0.72;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(markerX, markerY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(markerX, markerY, 8.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Crisp rim ring + caption
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, portalRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
        ctx.textAlign = 'center';
        ctx.fillText('EARTH PORTAL', px, py + portalRadius + 16);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.fillText(
          `${earthStateRef.current.lat.toFixed(2)}°, ${earthStateRef.current.lng.toFixed(2)}°`,
          px,
          py + portalRadius + 29
        );
        ctx.textAlign = 'left';
      }

      ctx.restore();
    };

    const drawFrame = () => {
      if (disposed) return;
      const state = voidStateRef.current;

      if (gl && program && vao && uniforms && !gl.isContextLost()) {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform2f(uniforms.resolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.time, state.clockMs / 1000);
        gl.uniform1f(uniforms.entropy, state.entropy);
        gl.uniform1f(uniforms.audio, state.audioEnergy);
        gl.uniform1f(uniforms.threat, state.threat);
        gl.uniform1f(uniforms.pulse, state.pulse);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindVertexArray(null);
      }

      drawOverlay();
    };

    drawFrameRef.current = drawFrame;

    let lastWallMs = performance.now();
    let lastUiSyncMs = 0;

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        softTimerId = window.setTimeout(tick, 32);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(50, Math.max(0, now - lastWallMs));
      lastWallMs = now;

      const state = voidStateRef.current;
      if (state.playbackMode === 'live') {
        advanceSimulationByMs(rawDt, false);
      } else if (state.playbackMode === 'slow') {
        advanceSimulationByMs(rawDt * 0.1, false);
      }

      drawFrame();

      if (now - lastUiSyncMs > 120) {
        lastUiSyncMs = now;
        setClockDisplayMs(state.clockMs);
        setSecurityState(state.securityState);
        if (audioAnalyserRef.current) {
          setAudioEnergy(state.audioEnergy);
        }
      }

      scheduleNext();
    };

    drawFrame();
    scheduleNext();

    return () => {
      disposed = true;
      drawFrameRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (softTimerId !== null) window.clearTimeout(softTimerId);
      resizeObserver.disconnect();
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      glCanvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (gl) {
        if (positionBuffer) gl.deleteBuffer(positionBuffer);
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [advanceSimulationByMs]);

  // Pointer hit-testing for Filesystem Galaxy stars
  const findNearestNode = useCallback((clientX: number, clientY: number): string | null => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let closestId: string | null = null;
    let closestDist = 18; // px hit radius
    for (const [id, pt] of screenCoordsRef.current.entries()) {
      const dist = Math.hypot(pt.sx - x, pt.sy - y);
      if (dist < closestDist) {
        closestDist = dist;
        closestId = id;
      }
    }
    return closestId;
  }, []);

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const hit = findNearestNode(e.clientX, e.clientY);
      if (hit !== hoveredNodeIdRef.current) {
        hoveredNodeIdRef.current = hit;
        if (overlayCanvasRef.current) {
          overlayCanvasRef.current.style.cursor = hit ? 'pointer' : 'default';
        }
        drawFrameRef.current?.();
      }
    },
    [findNearestNode]
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const hit = findNearestNode(e.clientX, e.clientY);
      setSelectedNodeId(hit);
      drawFrameRef.current?.();
    },
    [findNearestNode]
  );

  const handleCopyDigest = useCallback((digest: string) => {
    void navigator.clipboard.writeText(digest).then(() => {
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    });
  }, []);

  const filteredCount = useMemo(() => {
    if (!visibleCategorySet) return galaxyNodes.length;
    return galaxyNodes.filter((n) => visibleCategorySet.has(n.category)).length;
  }, [galaxyNodes, visibleCategorySet]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-[#02040a] text-slate-100 select-none"
    >
      {/* Full-Bleed WebGL2 AE-M3 Morphing Shader Canvas */}
      <canvas
        id="void-canvas"
        ref={webglCanvasRef}
        className="absolute inset-0 w-full h-full block"
      />

      {/* Interactive Constellation, Midpoint Pulse & Procedural Earth Portal Canvas */}
      <canvas
        ref={overlayCanvasRef}
        onPointerMove={handleCanvasPointerMove}
        onClick={handleCanvasClick}
        className="absolute inset-0 w-full h-full block"
      />

      {/* Minimal Semantic Top Bar Overlay (pointer-events-none container, zero center occlusion) */}
      <header className="absolute top-0 left-0 right-0 z-20 pointer-events-none px-4 py-3 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col gap-1.5 max-w-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-xs text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Globe</span>
            </button>
            <div className="flex items-baseline gap-2.5">
              <h1 className="text-sm font-semibold tracking-tight text-white">
                Æ VOID · AE-M3
              </h1>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {rendererLabel} · {filteredCount}/{galaxyNodes.length} stars · {securityState}
              </span>
            </div>
          </div>

          {inscriptionVisible && (
            <div className="pl-1 text-[11px] text-slate-400 leading-relaxed">
              <span className="text-sky-300/90 font-medium">{GATE_INSCRIPTION.title}</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span>{GATE_INSCRIPTION.lines.join(' ')}</span>
              <button
                type="button"
                onClick={() => setInscriptionVisible(false)}
                className="ml-2 text-slate-500 hover:text-slate-300 underline decoration-slate-700"
              >
                hide
              </button>
            </div>
          )}
        </div>

        {/* Clean Cross-Workspace Navigation (Matches NEXUS Shell) */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!inscriptionVisible && (
            <button
              type="button"
              onClick={() => setInscriptionVisible(true)}
              className="px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
            >
              Gate Inscription
            </button>
          )}
          {onOpenWorldEngine && (
            <button
              type="button"
              onClick={onOpenWorldEngine}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-slate-300/30 text-xs text-slate-100 transition-colors"
            >
              <Diamond className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden sm:inline">World Engine</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCrystalRoot}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-xs text-sky-300 transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Crystal Root</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuantumConsole}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-xs text-indigo-300 transition-colors"
          >
            <Atom className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quantum</span>
          </button>
          <button
            type="button"
            onClick={onOpenCrypticObservatory}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-xs text-cyan-300 transition-colors"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cryptic</span>
          </button>
          <button
            type="button"
            onClick={onOpenDiidSentinel}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-zinc-950/88 hover:bg-zinc-900 border border-white/10 text-xs text-emerald-300 transition-colors"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sovereign Seal</span>
          </button>
        </div>
      </header>

      {/* WebGL Context Lost Notice */}
      {webglStatus === 'context_lost' && (
        <div className="absolute top-16 left-4 z-30 px-3 py-2 rounded bg-zinc-950/92 border border-amber-500/40 text-xs text-amber-200">
          WebGL2 context lost — waiting for GPU restore.
        </div>
      )}

      {/* Selected Star Verifiable Provenance Inspector (Right Edge, Unobtrusive) */}
      {selectedNode && (
        <aside className="absolute top-16 right-4 z-20 w-80 bg-zinc-950/92 border border-white/10 rounded-lg p-3.5 text-xs shadow-2xl">
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                {selectedNode.category} · {selectedNode.sourceDir}
              </div>
              <div className="text-sm font-medium text-white truncate mt-0.5" title={selectedNode.label}>
                {selectedNode.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Close star inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2.5 space-y-2 font-mono text-[11px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Manifest Status</span>
              <span className={selectedNode.manifestVerified ? 'text-sky-300' : 'text-slate-300'}>
                {selectedNode.manifestVerified ? 'gaia.source.v1 verified' : 'workspace sha256 indexed'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Size</span>
              <span className="text-slate-200 tabular-nums">{formatBytes(selectedNode.sizeBytes)}</span>
            </div>
            <div>
              <div className="text-slate-500 text-[10px] uppercase tracking-wider mb-0.5">Path</div>
              <div className="text-slate-300 break-all">{selectedNode.data}</div>
            </div>
            <div>
              <div className="flex items-center justify-between text-slate-500 text-[10px] uppercase tracking-wider mb-0.5">
                <span>SHA-256 Digest</span>
                <button
                  type="button"
                  onClick={() => handleCopyDigest(selectedNode.id)}
                  className="flex items-center gap-1 text-sky-400 hover:text-sky-300"
                >
                  {copiedHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="text-slate-300 break-all tabular-nums">{selectedNode.id}</div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDispatchPulse(selectedNode)}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-sky-600/90 hover:bg-sky-500 text-white text-xs font-medium transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Dispatch Pulse (0.66 → 0.33)</span>
            </button>
          </div>
        </aside>
      )}

      {/* Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL2 canvas) */}
      <section className="absolute bottom-3 left-3 right-3 z-20 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-5xl bg-zinc-950/92 border border-white/10 rounded-lg shadow-2xl overflow-hidden">
          {/* Always-Visible Compact Pacing & Dock Toggle Header */}
          <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
            {/* Deterministic 2ms Step Clock Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSetPlaybackMode(playbackMode === 'live' ? 'paused' : 'live')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors border ${
                  playbackMode === 'live'
                    ? 'bg-sky-600/90 text-white border-sky-400/60'
                    : 'bg-zinc-900 text-slate-300 hover:text-white border-white/10'
                }`}
              >
                {playbackMode === 'live' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playbackMode === 'live' ? 'Pause' : 'Live'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSetPlaybackMode(playbackMode === 'slow' ? 'paused' : 'slow')}
                className={`px-2 py-1 rounded text-xs font-mono transition-colors border ${
                  playbackMode === 'slow'
                    ? 'bg-violet-600/90 text-white border-violet-400/60'
                    : 'bg-zinc-900 text-slate-300 hover:text-white border-white/10'
                }`}
                title="Slow-motion 0.1x continuous inspection"
              >
                0.1×
              </button>

              <button
                type="button"
                onClick={handleStep2Ms}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-mono transition-colors"
                title="Advance AE-M3 shader, OS.field, and pulse packets by exactly 2 milliseconds"
              >
                <StepForward className="w-3.5 h-3.5" />
                <span>+2ms Step</span>
              </button>

              <button
                type="button"
                onClick={handleResetClock}
                className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-slate-400 hover:text-white transition-colors"
                title="Reset AE-M3 clock and clear active pulse arcs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div className="hidden md:flex items-center gap-2 pl-2 ml-1 border-l border-white/10 font-mono text-[11px] text-slate-300 tabular-nums">
                <span>{(clockDisplayMs / 1000).toFixed(3)}s</span>
                <span className="text-slate-600">·</span>
                <span>{stepCount} steps</span>
                <span className="text-slate-600">·</span>
                <span>H {entropy.toFixed(2)}</span>
                <span className="text-slate-600">·</span>
                <span>A {audioEnergy.toFixed(2)}</span>
              </div>
            </div>

            {/* Dock Tabs + Collapse Toggle */}
            <div className="flex items-center gap-1">
              {dockExpanded && (
                <div className="flex items-center gap-1 mr-1">
                  {(
                    [
                      { id: 'field', label: 'Field & Galaxy', icon: Layers },
                      { id: 'modules', label: 'OS.absorb', icon: Compass },
                      { id: 'pulse', label: `Pulse (${activePulseCount})`, icon: Send },
                      { id: 'bridge', label: 'Bridge :7777', icon: Radio },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = dockTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDockTab(tab.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                          active
                            ? 'bg-white/12 text-white font-medium'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setDockExpanded((prev) => !prev)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
              >
                {dockExpanded ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Hide Controls</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Show Controls</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Expanded Dock Content */}
          {dockExpanded && (
            <div className="p-3 text-xs">
              {dockTab === 'field' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* AE-M3 Shader Uniform Sliders */}
                  <div className="md:col-span-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="void-entropy" className="text-slate-300 font-medium">
                        Entropy Uniform
                      </label>
                      <span className="font-mono text-sky-300 tabular-nums">{entropy.toFixed(2)}</span>
                    </div>
                    <input
                      id="void-entropy"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={entropy}
                      onChange={(e) => handleChangeEntropy(parseFloat(e.target.value))}
                      className="w-full accent-sky-400 h-1.5 bg-zinc-800 rounded cursor-pointer"
                    />

                    <div className="flex items-center justify-between pt-1">
                      <label htmlFor="void-audio" className="text-slate-300 font-medium">
                        Audio Energy
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-violet-300 tabular-nums">{audioEnergy.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={handleToggleMicrophone}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-colors ${
                            micActive
                              ? 'bg-violet-600/80 text-white border-violet-400/60'
                              : 'bg-zinc-900 text-slate-300 hover:text-white border-white/10'
                          }`}
                        >
                          {micActive ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                          <span>{micActive ? 'Stop Mic' : 'Sample Mic'}</span>
                        </button>
                      </div>
                    </div>
                    <input
                      id="void-audio"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={audioEnergy}
                      disabled={micActive}
                      onChange={(e) => handleChangeAudio(parseFloat(e.target.value))}
                      className="w-full accent-violet-400 h-1.5 bg-zinc-800 rounded cursor-pointer disabled:opacity-50"
                    />
                    {micError && <div className="text-[11px] text-amber-300">{micError}</div>}

                    <div className="flex items-center justify-between pt-1">
                      <label htmlFor="void-threat" className="text-slate-300 font-medium">
                        Threat Modulation
                      </label>
                      <span className="font-mono text-rose-300 tabular-nums">{threat.toFixed(2)}</span>
                    </div>
                    <input
                      id="void-threat"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={threat}
                      onChange={(e) => handleChangeThreat(parseFloat(e.target.value))}
                      className="w-full accent-rose-500 h-1.5 bg-zinc-800 rounded cursor-pointer"
                    />
                  </div>

                  {/* Filesystem Galaxy (/absorbvoid/index.json) Summary & Category Filters */}
                  <div className="md:col-span-7 md:border-l md:border-white/10 md:pl-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-slate-200 font-medium">
                          Verifiable Filesystem Galaxy · /absorbvoid/index.json
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {galaxyNodes.length} SHA-256 nodes · {manifestLinkedCount}/{manifestEntriesCount} gaia.source.v1 linked
                          {rootHash ? ` · root ${rootHash.slice(0, 12)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleLoadFilesystemGalaxy}
                        disabled={galaxyLoading}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-slate-200 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${galaxyLoading ? 'animate-spin' : ''}`} />
                        <span>Reload Index</span>
                      </button>
                    </div>

                    {galaxyError && (
                      <div className="text-[11px] text-rose-300 font-mono">{galaxyError}</div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {(
                        ['all', 'manifest', 'quantum', 'security', 'doctrine', 'code', 'media'] as const
                      ).map((cat) => {
                        const active = categoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategoryFilter(cat)}
                            className={`px-2 py-1 rounded text-[11px] font-mono transition-colors border ${
                              active
                                ? 'bg-white/12 text-white border-white/25'
                                : 'bg-zinc-900/80 text-slate-400 hover:text-slate-200 border-white/10'
                            }`}
                          >
                            {cat === 'all' ? 'All Layers' : cat}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-[11px] text-slate-400 pt-1">
                      Click any star in the galaxy to inspect its SHA-256 provenance digest or dispatch a midpoint pulse packet.
                    </div>
                  </div>
                </div>
              )}

              {dockTab === 'modules' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {modulesSnapshot.map((mod) => (
                    <div
                      key={mod.name}
                      className="border border-white/10 rounded bg-zinc-900/60 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono text-xs text-white font-semibold">
                            OS.absorb(&quot;{mod.name}&quot;)
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleModule(mod.name)}
                            className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                              mod.active
                                ? 'bg-sky-600/85 text-white border-sky-400/60'
                                : 'bg-zinc-950 text-slate-400 hover:text-white border-white/10'
                            }`}
                          >
                            {mod.active ? 'Active' : 'Mount'}
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {mod.summary}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 font-mono text-[10px] text-slate-400 space-y-0.5 tabular-nums">
                        {Object.entries(mod.telemetry).map(([k, v]) => (
                          <div key={k} className="flex items-center justify-between">
                            <span>{k}</span>
                            <span className="text-slate-200">{String(v)}</span>
                          </div>
                        ))}
                      </div>

                      {mod.name === 'earth' && (
                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleLocateEarth}
                              className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded bg-sky-600/80 hover:bg-sky-500 text-white text-[11px] font-medium transition-colors"
                            >
                              <Globe className="w-3 h-3" />
                              <span>
                                {earthState.status === 'acquiring' ? 'Locating…' : 'Locate Me'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onFocusTerraSphereCoordinate(earthState.lat, earthState.lng);
                                onClose();
                              }}
                              className="flex-1 px-2 py-1 rounded bg-zinc-950 hover:bg-zinc-800 border border-white/10 text-slate-200 text-[11px] transition-colors"
                            >
                              Focus TerraSphere
                            </button>
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>
                              {earthState.lat.toFixed(4)}°, {earthState.lng.toFixed(4)}°
                            </span>
                            <a
                              href={buildStreetViewExternalUrl(earthState.lat, earthState.lng)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                            >
                              <span>Street View</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                          {earthState.errorMessage && (
                            <div className="text-[10px] text-amber-300">{earthState.errorMessage}</div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {dockTab === 'pulse' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-4 space-y-2">
                    <div className="text-slate-200 font-medium">
                      Midpoint Pulse Packet Router
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Packets travel outward from source to target; upon crossing progress <span className="font-mono text-amber-300">0.66</span>, payload handoff snaps progress to <span className="font-mono text-sky-300">0.33</span> and logs an auditable receipt.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDispatchPulse()}
                      disabled={galaxyNodes.length < 2}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-medium transition-colors disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {selectedNode
                          ? `Dispatch from ${selectedNode.label.slice(0, 22)}`
                          : 'Dispatch Midpoint Pulse'}
                      </span>
                    </button>
                  </div>

                  <div className="md:col-span-8 md:border-l md:border-white/10 md:pl-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-slate-300 font-medium">
                        Midpoint Handoff Receipts ({pulseReceipts.length})
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {activePulseCount} in flight
                      </span>
                    </div>
                    {pulseReceipts.length === 0 ? (
                      <div className="text-[11px] text-slate-500 py-3 font-mono">
                        No midpoint exchanges logged yet. Dispatch a pulse or step +2ms to watch the 0.66 → 0.33 transition.
                      </div>
                    ) : (
                      <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[11px] tabular-nums">
                        {pulseReceipts.map((rcp) => (
                          <div
                            key={rcp.id}
                            className="flex items-center justify-between gap-2 text-slate-300 border-b border-white/5 pb-1"
                          >
                            <span className="truncate">
                              <span className="text-amber-300">{rcp.handoffRule}</span>{' '}
                              {rcp.sourceLabel.slice(0, 20)} → {rcp.targetLabel.slice(0, 20)}
                            </span>
                            <span className="text-slate-500 shrink-0">
                              {(rcp.clockMs / 1000).toFixed(3)}s · {rcp.payloadDigest}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {dockTab === 'bridge' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-7 space-y-2">
                    <div className="flex items-center gap-2 text-slate-200 font-medium">
                      <Shield className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Opt-In Local Telemetry Bridge (Loopback Only)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={bridgeInputUrl}
                        onChange={(e) => setBridgeInputUrl(e.target.value)}
                        placeholder="ws://localhost:7777"
                        className="flex-1 px-2.5 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500/60"
                      />
                      <button
                        type="button"
                        onClick={handleConnectBridge}
                        className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                          bridgeState.status === 'connected' || bridgeState.status === 'connecting'
                            ? 'bg-rose-600/80 hover:bg-rose-500 text-white border-rose-400/60'
                            : 'bg-sky-600/85 hover:bg-sky-500 text-white border-sky-400/60'
                        }`}
                      >
                        {bridgeState.status === 'connected'
                          ? 'Disconnect'
                          : bridgeState.status === 'connecting'
                          ? 'Cancel'
                          : 'Connect Bridge'}
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Accepts JSON telemetry packets <span className="font-mono text-slate-300">{`{"entropy": 0.42, "audioEnergy": 0.15, "threat": 0.0}`}</span> from a local Unreal/host emitter.
                    </div>
                  </div>

                  <div className="md:col-span-5 md:border-l md:border-white/10 md:pl-4 font-mono text-[11px] space-y-1 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Status</span>
                      <span
                        className={
                          bridgeState.status === 'connected'
                            ? 'text-emerald-400'
                            : bridgeState.status === 'offline' || bridgeState.status === 'error'
                            ? 'text-amber-300'
                            : 'text-slate-300'
                        }
                      >
                        {bridgeState.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Messages</span>
                      <span className="text-slate-200">{bridgeState.messagesReceived}</span>
                    </div>
                    {bridgeState.lastError && (
                      <div className="text-amber-300/90 text-[10px] leading-snug pt-1">
                        {bridgeState.lastError}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
