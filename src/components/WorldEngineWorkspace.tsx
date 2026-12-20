import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Atom,
  Binary,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Diamond,
  Fingerprint,
  GitCompare,
  Layers,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_WORLD_ENGINE_MODULES,
  ModuleFactorVector,
  SymplecticPhaseState,
  WorldEngineBenchmarkResult,
  WorldEngineInvocationResult,
  WorldEngineModuleConfig,
  WorldEngineModuleId,
  WorldEngineStateSnapshot,
  WorkspaceJumpTarget,
  createInitialSymplecticState,
  evaluateWorldEngineFormula,
  generateCubicFractalLattice,
  runBrowserSha256Batch,
  stepSymplecticDiamond,
} from '../engine/worldEngine';
import {
  DualTrace4PReport,
  EvolutionCandidateRecord,
  HTOS_VERSION,
  OPERATING_CYCLE_STAGES,
  OmniRoundtripReport,
  StrictMidwayVerificationReport,
  generateVicsekFractalEdges,
} from '../engine/htosKernel';
import {
  DEFAULT_IOKOMPRESS_PAYLOAD,
  NexusIoKompressAuditResult,
} from '../engine/nexusIoKompress';

const IOKOMPRESS_MANIFEST_PRESET = [
  '# NEXUS I/O-KOMPRESS v1.0 :: HT-OS 0.2 CANONICAL MANIFEST STREAM',
  'SYSTEM=WORLD_ENGINE::AE.CRYSTAL.MERKLE.SEED::HT-OS-0.2',
  'ANCHOR[1/5]=1e945b583ed6daaf1aef4602fc26e7335bb035f3f46849682420a71628e8a1c8 ARTIFACT_MANIFEST.md',
  'ANCHOR[2/5]=f0c83200fd92f0c6b5364aea2f44d2dab3ea0bd2f4b099fd748ac45e2cea7fc7 DECISION_LOG.md',
  'ANCHOR[3/5]=0ff988494f82fb05e0f66e3b8d501f5c1229ed98ea04cadb8cf883c34f873bcb MEMORY_HANDOFF.md',
  'ANCHOR[4/5]=1adcc307dd472aa0b7e6498a7b2cbd4b20eaa44f23d9ed823bfc475573b0e703 OPEN_WORK.md',
  'ANCHOR[5/5]=dd4c80a079e068d89aa6524249cdbfc0b5b95648ead9971e5e43ff76f7f40036 PROJECT_STATE.md',
  'PIPELINE=FRAME_9B(MODE_C_OR_R + UINT64_BE_LEN) -> PYTHON3_WORKER -> SHA256_DUAL_CHECK -> REVERSIBLE_ARX_8X32',
  'LINEAGE=TDOC-01..TDOC-18(MIDWAY_PIVOT)..TDOC-35 :: RAVENEYE · ADAM · CRYPTIC · NEXUS · GAIA · HCCGN_TCCO · DREAM_ENGINE',
  'LINEAGE=TDOC-01..TDOC-18(MIDWAY_PIVOT)..TDOC-35 :: RAVENEYE · ADAM · CRYPTIC · NEXUS · GAIA · HCCGN_TCCO · DREAM_ENGINE',
  'PAYLOAD=Bijective digit interlacing and probabilistic potential optimization chains. Bijective digit interlacing and probabilistic potential optimization chains.',
].join('\n');

interface WorldEngineWorkspaceProps {
  onClose: () => void;
  onOpenCrystalRoot: () => void;
  onOpenVoidWorkspace: () => void;
  onOpenQuantumConsole: () => void;
  onOpenCrypticObservatory: () => void;
  onOpenDiidSentinel: () => void;
}

type InspectorTab = 'strict_midway' | 'iokompress' | 'htos_synthesis' | 'modules' | 'tdocs';
type GaiaGeometryMode = 'menger' | 'vicsek' | 'hybrid';

interface GraphSample {
  timestampLabel: string;
  hashRateKhs: number;
  coherencePct: number;
  hamiltonianDriftLog: number;
  source: 'browser' | 'server';
}

const FACTOR_KEYS: Array<keyof ModuleFactorVector> = [
  'intent',
  'context',
  'tools',
  'memory',
  'time',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function projectPoint3D(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number
): { sx: number; sy: number; depth: number; perspective: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  const cameraDist = 4.3;
  const perspective = cameraDist / Math.max(1.2, cameraDist - z2);
  return {
    sx: cx + x1 * scale * perspective,
    sy: cy - y2 * scale * perspective,
    depth: z2,
    perspective,
  };
}

export const WorldEngineWorkspace: React.FC<WorldEngineWorkspaceProps> = ({
  onClose,
  onOpenCrystalRoot,
  onOpenVoidWorkspace,
  onOpenQuantumConsole,
  onOpenCrypticObservatory,
  onOpenDiidSentinel,
}) => {
  const [snapshot, setSnapshot] = useState<WorldEngineStateSnapshot | null>(null);
  const [strictReport, setStrictReport] = useState<StrictMidwayVerificationReport | null>(null);
  const [strictBusy, setStrictBusy] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('strict_midway');
  const [modules, setModules] = useState<WorldEngineModuleConfig[]>(() =>
    DEFAULT_WORLD_ENGINE_MODULES.map((m) => ({ ...m, factors: { ...m.factors } }))
  );
  const [selectedModuleId, setSelectedModuleId] = useState<WorldEngineModuleId>('RAVENEYE');
  const [invocationBusy, setInvocationBusy] = useState<WorldEngineModuleId | null>(null);
  const [invocations, setInvocations] = useState<Record<string, WorldEngineInvocationResult>>({});

  // HT-OS 0.2 OMNI ULEB128, Æ DUALTRACE.4P & Evolution Cycle state
  const [omniPayload, setOmniPayload] = useState<string>(
    'HT-OS 0.2 | AE.WORLD.MIDWAY.v1 | ARTIFACT_MANIFEST.md | MEMORY_HANDOFF.md | SOURCE_MANIFEST_2__caf06c10.json | PLATINUM_DIAMOND | SYMPLECTIC_PHASE_SPACE | custom_unknown_literal_preserved'
  );
  const [omniResult, setOmniResult] = useState<OmniRoundtripReport | null>(null);
  const [omniBusy, setOmniBusy] = useState<boolean>(false);
  const [dualTraceResult, setDualTraceResult] = useState<DualTrace4PReport | null>(null);
  const [dualTraceBusy, setDualTraceBusy] = useState<boolean>(false);
  const [evolutionCandidates, setEvolutionCandidates] = useState<EvolutionCandidateRecord[]>([]);
  const [evolutionTarget, setEvolutionTarget] =
    useState<EvolutionCandidateRecord['targetComponent']>('SYMPLECTIC_DT');
  const [evolutionBusy, setEvolutionBusy] = useState<boolean>(false);

  // NEXUS I/O-KOMPRESS v1.0 state
  const [ioKompressPayload, setIoKompressPayload] = useState<string>(DEFAULT_IOKOMPRESS_PAYLOAD);
  const [ioKompressLevel, setIoKompressLevel] = useState<number>(1);
  const [ioKompressAudit, setIoKompressAudit] = useState<NexusIoKompressAuditResult | null>(null);
  const [ioKompressBusy, setIoKompressBusy] = useState<boolean>(false);
  const [showArxTrace, setShowArxTrace] = useState<boolean>(false);

  // Benchmark & Graph states
  const [serverBenchBusy, setServerBenchBusy] = useState<boolean>(false);
  const [browserStreamActive, setBrowserStreamActive] = useState<boolean>(false);
  const [latestBrowserBench, setLatestBrowserBench] = useState<WorldEngineBenchmarkResult | null>(
    null
  );
  const [latestServerBench, setLatestServerBench] = useState<WorldEngineBenchmarkResult | null>(
    null
  );
  const [graphSamples, setGraphSamples] = useState<GraphSample[]>([]);

  // 35-TDoc filter states
  const [tdocSearch, setTdocSearch] = useState<string>('');
  const [tdocModuleFilter, setTdocModuleFilter] = useState<WorldEngineModuleId | 'ALL'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // GAIA Procedural Rendering Controls (Menger / Vicsek / Hybrid, LOD, Particles, Lighting, Frame Budget)
  const [geometryMode, setGeometryMode] = useState<GaiaGeometryMode>('hybrid');
  const [fractalDepth, setFractalDepth] = useState<1 | 2>(2);
  const [particleCount, setParticleCount] = useState<number>(140);
  const [lightingIntensity, setLightingIntensity] = useState<number>(1.0);
  const [showGaiaControls, setShowGaiaControls] = useState<boolean>(false);
  const [showCosmicWeb, setShowCosmicWeb] = useState<boolean>(true);
  const [showDiamondDust, setShowDiamondDust] = useState<boolean>(true);
  const [orbitRunning, setOrbitRunning] = useState<boolean>(true);
  const [frameTelemetry, setFrameTelemetry] = useState<{
    fps: number;
    frameMs: number;
    activeEdges: number;
  }>({ fps: 60, frameMs: 16.6, activeEdges: 0 });
  const [symplecticReadout, setSymplecticReadout] = useState<{
    h0: number;
    currentH: number;
    drift: number;
    steps: number;
  }>({ h0: 0, currentH: 0, drift: 0, steps: 0 });

  // Canvas & animation refs
  const latticeContainerRef = useRef<HTMLDivElement>(null);
  const latticeCanvasRef = useRef<HTMLCanvasElement>(null);
  const graphContainerRef = useRef<HTMLDivElement>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement>(null);

  const yawRef = useRef<number>(0.62);
  const pitchRef = useRef<number>(0.34);
  const draggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const orbitRunningRef = useRef<boolean>(true);
  const showCosmicWebRef = useRef<boolean>(true);
  const showDiamondDustRef = useRef<boolean>(true);
  const particleCountRef = useRef<number>(140);
  const lightingIntensityRef = useRef<number>(1.0);
  const selectedModuleRef = useRef<WorldEngineModuleId>('RAVENEYE');
  const modulesRef = useRef<WorldEngineModuleConfig[]>(modules);
  const symplecticRef = useRef<SymplecticPhaseState>(createInitialSymplecticState(1.45, 0.38));
  const moduleScreenPtsRef = useRef<
    Array<{ moduleId: WorldEngineModuleId; sx: number; sy: number }>
  >([]);

  useEffect(() => {
    orbitRunningRef.current = orbitRunning;
  }, [orbitRunning]);
  useEffect(() => {
    showCosmicWebRef.current = showCosmicWeb;
  }, [showCosmicWeb]);
  useEffect(() => {
    showDiamondDustRef.current = showDiamondDust;
  }, [showDiamondDust]);
  useEffect(() => {
    particleCountRef.current = particleCount;
  }, [particleCount]);
  useEffect(() => {
    lightingIntensityRef.current = lightingIntensity;
  }, [lightingIntensity]);
  useEffect(() => {
    selectedModuleRef.current = selectedModuleId;
  }, [selectedModuleId]);
  useEffect(() => {
    modulesRef.current = modules;
  }, [modules]);

  // Procedural GAIA geometry generator supporting Menger, Vicsek, and Hybrid lattices
  const latticeData = useMemo(() => {
    const base = generateCubicFractalLattice(fractalDepth);
    if (geometryMode === 'menger') {
      return base;
    }
    const vicsek = generateVicsekFractalEdges(fractalDepth);
    if (geometryMode === 'vicsek') {
      return {
        ...base,
        vertices: vicsek.vertices,
        edges: vicsek.edges,
      };
    }
    // Hybrid: combine Menger + Diamond core with Vicsek 6-axis cross arms
    const vertOffset = base.vertices.length;
    const shiftedEdges = vicsek.edges
      .filter((e) => e.layer !== 'outer_cube')
      .map((e) => ({
        a: e.a + vertOffset,
        b: e.b + vertOffset,
        layer: e.layer,
      }));
    return {
      ...base,
      vertices: [...base.vertices, ...vicsek.vertices],
      edges: [...base.edges, ...shiftedEdges],
    };
  }, [fractalDepth, geometryMode]);

  const latticeDataRef = useRef(latticeData);
  useEffect(() => {
    latticeDataRef.current = latticeData;
  }, [latticeData]);

  const formulaEval = useMemo(() => evaluateWorldEngineFormula(modules), [modules]);
  const formulaEvalRef = useRef(formulaEval);
  useEffect(() => {
    formulaEvalRef.current = formulaEval;
  }, [formulaEval]);

  const jumpToWorkspace = useCallback(
    (target: WorkspaceJumpTarget) => {
      if (target === 'world_engine') return;
      if (target === 'crystal') onOpenCrystalRoot();
      else if (target === 'void') onOpenVoidWorkspace();
      else if (target === 'quantum') onOpenQuantumConsole();
      else if (target === 'cryptic') onOpenCrypticObservatory();
      else if (target === 'sovereign') onOpenDiidSentinel();
      else if (target === 'globe') onClose();
    },
    [
      onClose,
      onOpenCrystalRoot,
      onOpenVoidWorkspace,
      onOpenQuantumConsole,
      onOpenCrypticObservatory,
      onOpenDiidSentinel,
    ]
  );

  const pushGraphSample = useCallback((bench: WorldEngineBenchmarkResult) => {
    const drift = Math.max(1e-9, symplecticRef.current.energyDrift);
    const stabilityScore = Math.max(0, Math.min(100, (-Math.log10(drift) / 8) * 100));
    const sample: GraphSample = {
      timestampLabel: new Date(bench.measuredAtIso).toLocaleTimeString([], {
        hour12: false,
        minute: '2-digit',
        second: '2-digit',
      }),
      hashRateKhs: Number((bench.hashesPerSecond / 1000).toFixed(2)),
      coherencePct: Number(formulaEvalRef.current.coherencePercent.toFixed(2)),
      hamiltonianDriftLog: Number(stabilityScore.toFixed(1)),
      source: bench.engine === 'node_sha256' ? 'server' : 'browser',
    };
    setGraphSamples((prev) => [...prev.slice(-31), sample]);
  }, []);

  // Run Strict 7-Gate Midway Cryptographic Verification
  const handleRunStrictMidwayVerify = useCallback(async () => {
    setStrictBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/world-engine/strict-midway-verify', { method: 'POST' });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: StrictMidwayVerificationReport;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.report) {
        throw new Error(data.error || `Strict midway verification failed (HTTP ${res.status})`);
      }
      setStrictReport(data.report);
      setOmniResult(data.report.omniRoundtrip);
      setDualTraceResult(data.report.dualTrace4P);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Strict midway verification error.');
    } finally {
      setStrictBusy(false);
    }
  }, []);

  // Load initial World Engine state + auto-run Strict Midway Verification + Evolution ledger
  const loadWorldEngineState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stateRes, strictRes, evolRes, ioLatestRes] = await Promise.all([
        fetch('/api/world-engine/state', { headers: { Accept: 'application/json' } }),
        fetch('/api/world-engine/strict-midway-verify', { method: 'POST' }),
        fetch('/api/world-engine/evolution-candidate', { headers: { Accept: 'application/json' } }),
        fetch('/api/world-engine/iokompress/latest', { headers: { Accept: 'application/json' } }),
      ]);

      if (!stateRes.ok) {
        throw new Error(`Failed to load World Engine state (HTTP ${stateRes.status})`);
      }
      const data = (await stateRes.json()) as WorldEngineStateSnapshot;
      setSnapshot(data);
      if (data.latestServerBenchmark) {
        setLatestServerBench(data.latestServerBenchmark);
        pushGraphSample(data.latestServerBenchmark);
      }

      if (strictRes.ok) {
        const strictJson = (await strictRes.json()) as {
          ok?: boolean;
          report?: StrictMidwayVerificationReport;
        };
        if (strictJson.ok && strictJson.report) {
          setStrictReport(strictJson.report);
          setOmniResult(strictJson.report.omniRoundtrip);
          setDualTraceResult(strictJson.report.dualTrace4P);
        }
      }

      if (evolRes.ok) {
        const evolJson = (await evolRes.json()) as {
          ok?: boolean;
          candidates?: EvolutionCandidateRecord[];
        };
        if (evolJson.ok && Array.isArray(evolJson.candidates)) {
          setEvolutionCandidates(evolJson.candidates);
        }
      }

      if (ioLatestRes.ok) {
        const ioJson = (await ioLatestRes.json()) as {
          ok?: boolean;
          audit?: NexusIoKompressAuditResult | null;
        };
        if (ioJson.ok && ioJson.audit) {
          setIoKompressAudit(ioJson.audit);
        } else {
          const runRes = await fetch('/api/world-engine/iokompress/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ payload: DEFAULT_IOKOMPRESS_PAYLOAD, zlibLevel: 1 }),
          });
          if (runRes.ok) {
            const runJson = (await runRes.json()) as {
              ok?: boolean;
              audit?: NexusIoKompressAuditResult;
            };
            if (runJson.ok && runJson.audit) {
              setIoKompressAudit(runJson.audit);
            }
          }
        }
      }

      const browserInit = await runBrowserSha256Batch(1200, 'AE.WORLD.DIAMOND.BROWSER');
      setLatestBrowserBench(browserInit);
      pushGraphSample(browserInit);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load World Engine snapshot.');
    } finally {
      setLoading(false);
    }
  }, [pushGraphSample]);

  useEffect(() => {
    void loadWorldEngineState();
  }, [loadWorldEngineState]);

  // Continuous live browser WebCrypto SHA-256 stream (opt-in)
  useEffect(() => {
    if (!browserStreamActive) return;
    let cancelled = false;
    let timerId: number | null = null;

    const runTick = async () => {
      if (cancelled) return;
      try {
        const res = await runBrowserSha256Batch(
          1600,
          `AE.WORLD.STREAM.${Date.now().toString(36)}`
        );
        if (!cancelled) {
          setLatestBrowserBench(res);
          pushGraphSample(res);
        }
      } catch {
        // ignore transient crypto failure
      }
      if (!cancelled) {
        timerId = window.setTimeout(runTick, 1250);
      }
    };

    void runTick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [browserStreamActive, pushGraphSample]);

  const handleRunServerBenchmark = useCallback(async () => {
    setServerBenchBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/world-engine/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          iterations: 24000,
          saltPrefix: 'AE.WORLD.MOLTEN_PLATINUM.DIAMOND',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        benchmark?: WorldEngineBenchmarkResult;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.benchmark) {
        throw new Error(data.error || `Server SHA-256 benchmark failed (HTTP ${res.status})`);
      }
      setLatestServerBench(data.benchmark);
      pushGraphSample(data.benchmark);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Server benchmark error.');
    } finally {
      setServerBenchBusy(false);
    }
  }, [pushGraphSample]);

  const handleRunOmniRoundtrip = useCallback(async () => {
    setOmniBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/world-engine/omni-roundtrip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: omniPayload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: OmniRoundtripReport;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.report) {
        throw new Error(data.error || 'OMNI ULEB128 roundtrip failed.');
      }
      setOmniResult(data.report);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'OMNI roundtrip error.');
    } finally {
      setOmniBusy(false);
    }
  }, [omniPayload]);

  const handleRunDualTrace4P = useCallback(async () => {
    setDualTraceBusy(true);
    setError(null);
    try {
      const seedHex =
        strictReport?.midwayHashSha256 ||
        snapshot?.midwayCheck.midwayHashSha256 ||
        '0ff988494f82fb05e0f66e3b8d501f5c1229ed98ea04cadb8cf883c34f873bcb';
      const res = await fetch('/api/world-engine/dualtrace-4p', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seedHex }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: DualTrace4PReport;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.report) {
        throw new Error(data.error || 'Æ DUALTRACE.4P verification failed.');
      }
      setDualTraceResult(data.report);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Æ DUALTRACE.4P error.');
    } finally {
      setDualTraceBusy(false);
    }
  }, [strictReport, snapshot]);

  const handleEvaluateEvolution = useCallback(
    async (forceRegressionTest: boolean) => {
      setEvolutionBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/world-engine/evolution-candidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetComponent: evolutionTarget,
            forceRegressionTest,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          candidate?: EvolutionCandidateRecord;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.candidate) {
          throw new Error(data.error || 'Evolution evaluation failed.');
        }
        setEvolutionCandidates((prev) => [data.candidate!, ...prev.slice(0, 19)]);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Evolution cycle error.');
      } finally {
        setEvolutionBusy(false);
      }
    },
    [evolutionTarget]
  );

  const handleRunIoKompress = useCallback(
    async (overridePayload?: string, overrideLevel?: number) => {
      setIoKompressBusy(true);
      setError(null);
      try {
        const payloadToSend = overridePayload ?? ioKompressPayload;
        const levelToSend = overrideLevel ?? ioKompressLevel;
        const res = await fetch('/api/world-engine/iokompress/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            payload: payloadToSend,
            zlibLevel: levelToSend,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          audit?: NexusIoKompressAuditResult;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.audit) {
          throw new Error(data.error || `NEXUS I/O-KOMPRESS failed (HTTP ${res.status})`);
        }
        setIoKompressAudit(data.audit);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'NEXUS I/O-KOMPRESS error.');
      } finally {
        setIoKompressBusy(false);
      }
    },
    [ioKompressPayload, ioKompressLevel]
  );

  const handleInvokeModule = useCallback(
    async (moduleId: WorldEngineModuleId) => {
      setInvocationBusy(moduleId);
      setSelectedModuleId(moduleId);
      setError(null);
      try {
        const res = await fetch('/api/world-engine/invoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moduleId }),
        });
        const data = (await res.json()) as WorldEngineInvocationResult & { error?: string };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Module ${moduleId} invocation failed.`);
        }
        setInvocations((prev) => ({ ...prev, [moduleId]: data }));
        if (moduleId === 'CRYPTIC' && typeof data.metrics.measuredHashesPerSec === 'number') {
          const bench: WorldEngineBenchmarkResult = {
            engine: 'node_sha256',
            measuredAtIso: data.invokedAtIso,
            iterations: Number(data.metrics.iterations || 12000),
            durationMs: Number(data.metrics.durationMs || data.durationMs),
            hashesPerSecond: Number(data.metrics.measuredHashesPerSec),
            bestLeadingZeroBits: Number(data.metrics.bestLeadingZeroBits || 0),
            bestNonce: Number(data.metrics.bestNonce || 0),
            bestDigestSha256: data.evidenceDigestSha256,
            saltPrefix: 'AE.WORLD.CRYPTIC.PLATINUM',
            platinumHardeningFactor: 0.92,
          };
          setLatestServerBench(bench);
          pushGraphSample(bench);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : `Failed to invoke ${moduleId}.`);
      } finally {
        setInvocationBusy(null);
      }
    },
    [pushGraphSample]
  );

  const handleUpdateFactor = useCallback(
    (moduleId: WorldEngineModuleId, key: keyof ModuleFactorVector, value: number) => {
      const clamped = Math.max(0.1, Math.min(1.0, value));
      setModules((prev) =>
        prev.map((m) =>
          m.id === moduleId ? { ...m, factors: { ...m.factors, [key]: clamped } } : m
        )
      );
    },
    []
  );

  const handleCopy = useCallback((id: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    });
  }, []);

  // ==========================================================================
  // GAIA HIGH-DPI FRACTAL LATTICE (MENGER / VICSEK / HYBRID) & SYMPLECTIC CORE
  // ==========================================================================
  useEffect(() => {
    const container = latticeContainerRef.current;
    const canvas = latticeCanvasRef.current;
    if (!container || !canvas) return;

    let disposed = false;
    let rafId: number | null = null;
    let lastUiSync = 0;
    let lastFrameTime = performance.now();
    let smoothedMs = 16.6;

    let width = Math.max(1, container.clientWidth);
    let height = Math.max(1, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = (now: number) => {
      if (disposed) return;

      const dtMs = Math.max(1, Math.min(100, now - lastFrameTime));
      lastFrameTime = now;
      smoothedMs = smoothedMs * 0.9 + dtMs * 0.1;

      if (orbitRunningRef.current && !draggingRef.current.active) {
        yawRef.current += 0.0042;
      }

      symplecticRef.current = stepSymplecticDiamond(symplecticRef.current, 0.015, 130);
      const symp = symplecticRef.current;
      const data = latticeDataRef.current;

      if (now - lastUiSync > 260) {
        lastUiSync = now;
        setSymplecticReadout({
          h0: symp.h0,
          currentH: symp.currentH,
          drift: symp.energyDrift,
          steps: symp.stepCount,
        });
        setFrameTelemetry({
          fps: Math.min(120, Math.round(1000 / Math.max(1, smoothedMs))),
          frameMs: Number(smoothedMs.toFixed(1)),
          activeEdges: data.edges.length,
        });
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);

        const cx = width * 0.5;
        const cy = height * 0.52;
        const scale = Math.min(width, height) * 0.255;
        const light = lightingIntensityRef.current;

        const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(width, height) * 0.72);
        bg.addColorStop(0, '#091322');
        bg.addColorStop(0.55, '#040811');
        bg.addColorStop(1, '#020408');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const yaw = yawRef.current;
        const pitch = pitchRef.current;
        const tSec = now * 0.001;

        // 1. Crystalline Diamond Dust micro-facet field (controlled population)
        if (showDiamondDustRef.current) {
          const maxPts = Math.min(data.diamondDustPoints.length, particleCountRef.current);
          for (let i = 0; i < maxPts; i++) {
            const pt = data.diamondDustPoints[i];
            const p = projectPoint3D(pt.x, pt.y, pt.z, yaw * 0.7, pitch, cx, cy, scale);
            const twinkle = 0.45 + 0.55 * Math.sin(tSec * 2.1 + pt.phase);
            const alpha = Math.max(0.08, Math.min(0.92, pt.brightness * twinkle * 0.65 * light));
            const r = Math.max(0.65, 1.35 * p.perspective);
            ctx.fillStyle = `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2. Project GAIA Fractal Lattice + Diamond Core vertices
        const projectedVerts = data.vertices.map((v) =>
          projectPoint3D(v.x, v.y, v.z, yaw, pitch, cx, cy, scale)
        );

        for (const edge of data.edges) {
          const a = projectedVerts[edge.a];
          const b = projectedVerts[edge.b];
          const avgDepth = (a.depth + b.depth) * 0.5;
          const depthFactor = Math.max(0.22, Math.min(1, ((avgDepth + 1.8) / 3.2) * light));

          if (edge.layer === 'outer_cube') {
            ctx.strokeStyle = `rgba(226, 232, 240, ${(0.42 * depthFactor).toFixed(3)})`;
            ctx.lineWidth = 1.35;
          } else if (edge.layer === 'menger_sub') {
            ctx.strokeStyle = `rgba(148, 163, 184, ${(0.24 * depthFactor).toFixed(3)})`;
            ctx.lineWidth = 0.75;
          } else {
            ctx.strokeStyle = `rgba(56, 189, 248, ${(0.68 * depthFactor).toFixed(3)})`;
            ctx.lineWidth = 1.25;
          }

          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }

        // 3. 35-TDoc Cosmic Web Shell + Midway Boundary (TDOC-18 ◉)
        const projModules = data.moduleAnchors.map((m) => ({
          moduleId: m.moduleId,
          ...projectPoint3D(m.x, m.y, m.z, yaw, pitch, cx, cy, scale),
        }));
        moduleScreenPtsRef.current = projModules.map((m) => ({
          moduleId: m.moduleId,
          sx: m.sx,
          sy: m.sy,
        }));

        if (showCosmicWebRef.current) {
          const projTdocs = data.tdocNodes.map((n) => ({
            ...n,
            ...projectPoint3D(n.x, n.y, n.z, yaw * 0.92, pitch, cx, cy, scale),
          }));

          ctx.lineWidth = 0.65;
          for (let i = 0; i < projTdocs.length; i++) {
            const td = projTdocs[i];
            const modTarget = projModules[i % projModules.length];
            ctx.strokeStyle = td.isMidway
              ? 'rgba(52, 211, 153, 0.72)'
              : 'rgba(186, 230, 253, 0.13)';
            ctx.beginPath();
            ctx.moveTo(td.sx, td.sy);
            ctx.lineTo(modTarget.sx, modTarget.sy);
            ctx.stroke();

            ctx.fillStyle = td.isMidway
              ? '#34d399'
              : td.slot < 18
              ? 'rgba(56, 189, 248, 0.75)'
              : 'rgba(203, 213, 225, 0.72)';
            ctx.beginPath();
            ctx.arc(td.sx, td.sy, td.isMidway ? 4.8 : 2.1, 0, Math.PI * 2);
            ctx.fill();

            if (td.isMidway) {
              ctx.strokeStyle = 'rgba(52, 211, 153, 0.92)';
              ctx.lineWidth = 1.35;
              ctx.beginPath();
              ctx.arc(td.sx, td.sy, 10, 0, Math.PI * 2);
              ctx.stroke();
              ctx.font = '600 10px "JetBrains Mono", monospace';
              ctx.fillStyle = '#a7f3d0';
              ctx.fillText('TDOC-18 ◉ MIDWAY VERIFIED', td.sx + 13, td.sy + 3);
            }
          }
        }

        // 4. Symplectic Phase-Space Trajectory Ribbon
        if (symp.trail.length > 1) {
          ctx.lineWidth = 1.75;
          for (let i = 1; i < symp.trail.length; i++) {
            const prevPt = projectPoint3D(
              symp.trail[i - 1].x,
              symp.trail[i - 1].y,
              symp.trail[i - 1].z,
              yaw,
              pitch,
              cx,
              cy,
              scale
            );
            const curPt = projectPoint3D(
              symp.trail[i].x,
              symp.trail[i].y,
              symp.trail[i].z,
              yaw,
              pitch,
              cx,
              cy,
              scale
            );
            const frac = i / symp.trail.length;
            ctx.strokeStyle = `rgba(224, 242, 254, ${(frac * 0.85 * Math.min(1.2, light)).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(prevPt.sx, prevPt.sy);
            ctx.lineTo(curPt.sx, curPt.sy);
            ctx.stroke();
          }

          const head = projectPoint3D(symp.qx, symp.qy, symp.qz, yaw, pitch, cx, cy, scale);
          const orbGlow = ctx.createRadialGradient(head.sx, head.sy, 1, head.sx, head.sy, 14);
          orbGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          orbGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
          orbGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = orbGlow;
          ctx.beginPath();
          ctx.arc(head.sx, head.sy, 14, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5. Center Diamond Singularity Glyph (◉)
        const centerGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24 * light);
        centerGlow.addColorStop(0, 'rgba(248, 250, 252, 0.9)');
        centerGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.35)');
        centerGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = centerGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 24 * light, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // 6. Seven Named World Engine Module Nodes
        const selMod = selectedModuleRef.current;
        const modMap = new Map(modulesRef.current.map((m) => [m.id, m]));
        for (const pm of projModules) {
          const cfg = modMap.get(pm.moduleId);
          if (!cfg) continue;
          const isSelected = pm.moduleId === selMod;

          ctx.strokeStyle = isSelected
            ? 'rgba(226, 232, 240, 0.52)'
            : 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = isSelected ? 1.2 : 0.7;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(pm.sx, pm.sy);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pm.sx, pm.sy, isSelected ? 9.5 : 6.2, 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? 'rgba(248, 250, 252, 0.16)' : 'rgba(15, 23, 42, 0.85)';
          ctx.fill();
          ctx.strokeStyle = isSelected ? '#ffffff' : cfg.accentHex;
          ctx.lineWidth = isSelected ? 1.8 : 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pm.sx, pm.sy, isSelected ? 3.5 : 2.6, 0, Math.PI * 2);
          ctx.fillStyle = cfg.accentHex;
          ctx.fill();

          ctx.font = isSelected
            ? '600 11px "JetBrains Mono", monospace'
            : '10px "JetBrains Mono", monospace';
          ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(226, 232, 240, 0.85)';
          ctx.fillText(
            pm.moduleId === 'DREAM_ENGINE' ? '@dream' : pm.moduleId.replace('_', '/'),
            pm.sx + 12,
            pm.sy + 3.5
          );
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // ==========================================================================
  // HIGH-DPI MULTI-SERIES HASH-RATE & COHERENCE GRAPH CANVAS
  // ==========================================================================
  useEffect(() => {
    const container = graphContainerRef.current;
    const canvas = graphCanvasRef.current;
    if (!container || !canvas) return;

    const drawGraph = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#030710';
      ctx.fillRect(0, 0, width, height);

      const padL = 52;
      const padR = 16;
      const padT = 16;
      const padB = 22;
      const plotW = Math.max(10, width - padL - padR);
      const plotH = Math.max(10, height - padT - padB);

      ctx.strokeStyle = 'rgba(203, 213, 225, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = padT + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      if (graphSamples.length === 0) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText('Awaiting measured SHA-256 hash-rate telemetry…', padL + 8, padT + plotH * 0.5);
        ctx.restore();
        return;
      }

      const maxKhs = Math.max(10, ...graphSamples.map((s) => s.hashRateKhs)) * 1.15;

      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (let i = 0; i <= 4; i++) {
        const y = padT + (plotH * i) / 4;
        const val = maxKhs * (1 - i / 4);
        ctx.fillText(`${val.toFixed(0)}k`, padL - 6, y + 3);
      }
      ctx.textAlign = 'left';

      const xAt = (idx: number) =>
        graphSamples.length === 1
          ? padL + plotW * 0.5
          : padL + (idx / (graphSamples.length - 1)) * plotW;

      // Dashed coherence % line
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      graphSamples.forEach((s, idx) => {
        const x = xAt(idx);
        const y = padT + plotH * (1 - Math.max(0, Math.min(100, s.coherencePct)) / 100);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // SHA-256 Hash-Rate curve + area fill
      const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      areaGrad.addColorStop(0, 'rgba(56, 189, 248, 0.30)');
      areaGrad.addColorStop(1, 'rgba(56, 189, 248, 0.01)');

      ctx.beginPath();
      graphSamples.forEach((s, idx) => {
        const x = xAt(idx);
        const y = padT + plotH * (1 - s.hashRateKhs / maxKhs);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(xAt(graphSamples.length - 1), padT + plotH);
      ctx.lineTo(xAt(0), padT + plotH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      graphSamples.forEach((s, idx) => {
        const x = xAt(idx);
        const y = padT + plotH * (1 - s.hashRateKhs / maxKhs);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      graphSamples.forEach((s, idx) => {
        const x = xAt(idx);
        const y = padT + plotH * (1 - s.hashRateKhs / maxKhs);
        if (s.source === 'server') {
          ctx.fillStyle = '#f8fafc';
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
          ctx.restore();
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(graphSamples[0].timestampLabel, padL, height - 5);
      const last = graphSamples[graphSamples.length - 1];
      ctx.textAlign = 'right';
      ctx.fillText(
        `${last.timestampLabel} · ${last.hashRateKhs.toFixed(1)} kH/s`,
        padL + plotW,
        height - 5
      );
      ctx.textAlign = 'left';

      ctx.restore();
    };

    drawGraph();
    const ro = new ResizeObserver(drawGraph);
    ro.observe(container);
    return () => ro.disconnect();
  }, [graphSamples]);

  // Pointer orbit & click hit-test
  const handleLatticePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handleLatticePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.lastX;
    const dy = e.clientY - draggingRef.current.lastY;
    draggingRef.current.lastX = e.clientX;
    draggingRef.current.lastY = e.clientY;
    yawRef.current += dx * 0.008;
    pitchRef.current = Math.max(-1.25, Math.min(1.25, pitchRef.current + dy * 0.008));
  }, []);

  const handleLatticePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  const handleLatticeClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = latticeCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let closest: WorldEngineModuleId | null = null;
    let bestDist = 26;
    for (const pt of moduleScreenPtsRef.current) {
      const d = Math.hypot(pt.sx - x, pt.sy - y);
      if (d < bestDist) {
        bestDist = d;
        closest = pt.moduleId;
      }
    }
    if (closest) {
      setSelectedModuleId(closest);
      setInspectorTab('modules');
    }
  }, []);

  const selectedModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) ?? modules[0],
    [modules, selectedModuleId]
  );

  const selectedModuleEval = useMemo(
    () => formulaEval.moduleResults.find((r) => r.id === selectedModule.id),
    [formulaEval, selectedModule]
  );

  const filteredTDocs = useMemo(() => {
    if (!snapshot) return [];
    const q = tdocSearch.trim().toLowerCase();
    return snapshot.tdocs.filter((t) => {
      if (tdocModuleFilter !== 'ALL' && t.moduleId !== tdocModuleFilter) return false;
      if (!q) return true;
      return (
        t.tdocId.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.sourcePath.toLowerCase().includes(q) ||
        t.sha256.toLowerCase().includes(q)
      );
    });
  }, [snapshot, tdocSearch, tdocModuleFilter]);

  return (
    <div className="fixed inset-0 z-50 bg-[#020408] text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Top Platinum-Diamond Command Header */}
      <header className="h-14 border-b border-slate-300/15 bg-[#040812] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-300/15 text-xs text-slate-200 shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Globe</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <Diamond className="w-4 h-4 text-sky-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight text-white truncate">
                WORLD ENGINE (◉) · {HTOS_VERSION} · Hamiltonian / GAIA / OMNI / Æ
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
                Π = {formulaEval.totalProduct.toExponential(3)} · 35D{' '}
                {formulaEval.coherencePercent.toFixed(1)}% · GAIA {frameTelemetry.fps} fps (
                {frameTelemetry.frameMs} ms · {frameTelemetry.activeEdges} edges)
              </div>
            </div>
          </div>
        </div>

        {/* Cross-Workspace Switchers */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleRunStrictMidwayVerify()}
            disabled={strictBusy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-mono text-emerald-200 transition-colors disabled:opacity-50"
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${strictBusy ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {strictBusy ? 'Verifying…' : 'Strict Midway Check'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenCrystalRoot}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-sky-400/35 text-xs text-sky-200"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Crystal Root</span>
          </button>
          <button
            type="button"
            onClick={onOpenVoidWorkspace}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-sky-500/35 text-xs text-sky-300"
          >
            <Orbit className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Æ VOID</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuantumConsole}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-indigo-400/35 text-xs text-indigo-300"
          >
            <Atom className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Quantum</span>
          </button>
          <button
            type="button"
            onClick={onOpenCrypticObservatory}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-400/35 text-xs text-cyan-300"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Cryptic</span>
          </button>
          <button
            type="button"
            onClick={onOpenDiidSentinel}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-400/35 text-xs text-emerald-300"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Sovereign Seal</span>
          </button>
        </div>
      </header>

      {/* LIVE STRICT MIDWAY TELEMETRY BAR (Zero-Pill Inline Metrics) */}
      <div className="border-b border-slate-300/15 bg-[#030711] px-4 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums shrink-0">
        {strictReport ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
              <span
                className={`font-semibold ${
                  strictReport.overallPassed ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {strictReport.overallPassed ? 'STRICT MIDWAY VERIFIED' : 'VERIFICATION FAULT'} (
                {strictReport.passedGates}/{strictReport.totalGates})
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-sky-300">
                midway:{strictReport.midwayHashSha256.slice(0, 16)}…
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">
                Integrity:{' '}
                <strong className="text-emerald-300">
                  {strictReport.contentIntegrityPassed ? 'PASS' : 'FAIL'}
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">
                Ed25519 Auth:{' '}
                <strong className="text-emerald-300">
                  {strictReport.authenticityVerified ? 'SEPARATED-OK' : 'FAIL'}
                </strong>
              </span>
              <span className="text-slate-600 hidden md:inline">·</span>
              <span className="text-slate-300 hidden md:inline">
                OMNI ULEB128:{' '}
                <strong className="text-sky-200">
                  {strictReport.omniRoundtrip.exactByteMatch ? '0-LOSS' : 'ERR'}
                </strong>
              </span>
              <span className="text-slate-600 hidden lg:inline">·</span>
              <span className="text-slate-300 hidden lg:inline">
                Æ 4P Residual:{' '}
                <strong className="text-sky-200">
                  {strictReport.dualTrace4P.maxResidualL2.toExponential(1)}
                </strong>
              </span>
              {ioKompressAudit && (
                <>
                  <span className="text-slate-600 hidden xl:inline">·</span>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('iokompress')}
                    className="text-slate-300 hover:text-white hidden xl:inline transition-colors"
                  >
                    I/O-Kompress:{' '}
                    <strong
                      className={
                        ioKompressAudit.status === 'PASS' ? 'text-emerald-300' : 'text-rose-300'
                      }
                    >
                      {ioKompressAudit.status} ({ioKompressAudit.transport.encoding})
                    </strong>
                  </button>
                </>
              )}
            </div>
            <div className="text-[10px] text-slate-400 shrink-0">
              {strictReport.verificationId} · {strictReport.totalDurationMs} ms ·{' '}
              {new Date(strictReport.executedAtIso).toLocaleTimeString([], { hour12: false })}
            </div>
          </>
        ) : (
          <div className="text-slate-400">
            Running HT-OS 0.2 7-gate strict cryptographic verification on artifact manifest midway point…
          </div>
        )}
      </div>

      {error && (
        <div className="px-4 py-2 bg-rose-950/60 border-b border-rose-500/35 text-xs text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* LEFT STAGE: GAIA Menger/Vicsek Fractal Lattice + Symplectic Core + Hash-Rate Graph */}
        <section className="lg:col-span-7 flex flex-col min-h-0 border-r border-slate-300/15">
          <div
            ref={latticeContainerRef}
            className="relative flex-1 min-h-[300px] overflow-hidden select-none"
          >
            <canvas
              ref={latticeCanvasRef}
              onPointerDown={handleLatticePointerDown}
              onPointerMove={handleLatticePointerMove}
              onPointerUp={handleLatticePointerUp}
              onClick={handleLatticeClick}
              className="absolute inset-0 w-full h-full block cursor-grab active:cursor-grabbing"
            />

            {/* Unboxed Top-Left Live Formula, GAIA Mode & Symplectic Telemetry */}
            <div className="absolute top-3 left-4 pointer-events-none space-y-1 max-w-lg">
              <div className="text-[10px] font-mono uppercase tracking-widest text-slate-300">
                GAIA {geometryMode.toUpperCase()} L{fractalDepth} · Symplectic Diamond (◉) · 35-TDoc
                Web
              </div>
              <div className="font-mono text-xs text-sky-200 tabular-nums">
                World Engine = Π(m₁..m₇) = {formulaEval.totalProduct.toExponential(4)} · log₁₀{' '}
                {formulaEval.log10Total.toFixed(2)}
              </div>
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                H(q,p) = {symplecticReadout.currentH.toFixed(5)} · ΔH ={' '}
                {symplecticReadout.drift.toExponential(2)} · steps {symplecticReadout.steps}
              </div>
            </div>

            {/* Collapsible GAIA Rendering Controls Drawer (Directive IV) */}
            {showGaiaControls && (
              <div className="absolute top-3 right-4 w-64 bg-[#050b16]/95 border border-slate-300/20 rounded-lg p-3 space-y-2.5 text-xs shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-300/10 pb-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    GAIA Rendering Controls
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGaiaControls(false)}
                    className="text-slate-400 hover:text-white font-mono text-[10px]"
                  >
                    Hide
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="font-mono text-[10px] text-slate-400">Fractal Geometry</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['menger', 'vicsek', 'hybrid'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setGeometryMode(mode)}
                        className={`py-1 rounded font-mono text-[10px] uppercase border transition-colors ${
                          geometryMode === mode
                            ? 'bg-sky-500/25 border-sky-300/60 text-white'
                            : 'bg-slate-900 border-slate-300/15 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                    <span>Diamond Dust Particles</span>
                    <span className="text-sky-200">{particleCount}</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={180}
                    step={10}
                    value={particleCount}
                    onChange={(e) => setParticleCount(parseInt(e.target.value, 10))}
                    className="w-full accent-sky-300 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                    <span>Lighting Intensity</span>
                    <span className="text-sky-200">{lightingIntensity.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={1.5}
                    step={0.05}
                    value={lightingIntensity}
                    onChange={(e) => setLightingIntensity(parseFloat(e.target.value))}
                    className="w-full accent-sky-300 cursor-pointer"
                  />
                </div>

                <div className="pt-1.5 border-t border-slate-300/10 font-mono text-[10px] text-slate-400 tabular-nums">
                  Budget: {frameTelemetry.frameMs} ms/frame · {frameTelemetry.activeEdges} edges
                </div>
              </div>
            )}

            {/* Bottom-Left Compact Rendering Bar */}
            <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOrbitRunning((p) => !p)}
                className="flex items-center gap-1 px-2 py-1 rounded bg-[#050b16]/90 hover:bg-slate-800 border border-slate-300/20 text-[11px] font-mono text-slate-200"
              >
                {orbitRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{orbitRunning ? 'Orbit' : 'Paused'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setGeometryMode((m) =>
                    m === 'hybrid' ? 'menger' : m === 'menger' ? 'vicsek' : 'hybrid'
                  )
                }
                className="flex items-center gap-1 px-2 py-1 rounded bg-[#050b16]/90 hover:bg-slate-800 border border-slate-300/20 text-[11px] font-mono text-sky-200 uppercase"
              >
                <Layers className="w-3 h-3" />
                <span>
                  {geometryMode} L{fractalDepth}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setFractalDepth((d) => (d === 2 ? 1 : 2))}
                className="px-2 py-1 rounded bg-[#050b16]/90 hover:bg-slate-800 border border-slate-300/20 text-[11px] font-mono text-slate-300"
              >
                LOD {fractalDepth === 2 ? 'High' : 'Fast'}
              </button>
              <button
                type="button"
                onClick={() => setShowCosmicWeb((p) => !p)}
                className={`px-2 py-1 rounded border text-[11px] font-mono transition-colors ${
                  showCosmicWeb
                    ? 'bg-sky-950/80 border-sky-400/50 text-sky-200'
                    : 'bg-[#050b16]/90 border-slate-300/15 text-slate-400'
                }`}
              >
                35-TDoc Web
              </button>
              <button
                type="button"
                onClick={() => setShowDiamondDust((p) => !p)}
                className={`px-2 py-1 rounded border text-[11px] font-mono transition-colors ${
                  showDiamondDust
                    ? 'bg-slate-800/90 border-slate-200/40 text-white'
                    : 'bg-[#050b16]/90 border-slate-300/15 text-slate-400'
                }`}
              >
                Dust
              </button>
              <button
                type="button"
                onClick={() => setShowGaiaControls((p) => !p)}
                className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-mono transition-colors ${
                  showGaiaControls
                    ? 'bg-sky-500/25 border-sky-300/60 text-white'
                    : 'bg-[#050b16]/90 border-slate-300/20 text-slate-300 hover:text-white'
                }`}
              >
                <Sliders className="w-3 h-3" />
                <span>GAIA Controls</span>
              </button>
            </div>
          </div>

          {/* Precision Multi-Series Hash-Rate & Coherence Graphing Bar */}
          <div className="h-48 border-t border-slate-300/15 bg-[#030710] flex flex-col shrink-0">
            <div className="px-4 py-1.5 border-b border-slate-300/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Activity className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="text-xs font-semibold text-white">
                  Measured SHA-256 Hash Rate &amp; Coherence
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums hidden sm:inline">
                  · Node:{' '}
                  {latestServerBench
                    ? `${(latestServerBench.hashesPerSecond / 1000).toFixed(1)} kH/s (${latestServerBench.bestLeadingZeroBits}b)`
                    : '—'}{' '}
                  · Browser:{' '}
                  {latestBrowserBench
                    ? `${(latestBrowserBench.hashesPerSecond / 1000).toFixed(1)} kH/s`
                    : '—'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBrowserStreamActive((p) => !p)}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border transition-colors ${
                    browserStreamActive
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-300/20 text-slate-300'
                  }`}
                >
                  {browserStreamActive ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                  <span>{browserStreamActive ? 'Stop Stream' : 'Stream SHA-256'}</span>
                </button>
                <button
                  type="button"
                  disabled={serverBenchBusy}
                  onClick={() => void handleRunServerBenchmark()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-white text-slate-950 text-[11px] font-mono font-semibold transition-colors disabled:opacity-50"
                >
                  <Zap className="w-3 h-3" />
                  <span>{serverBenchBusy ? 'Hashing…' : 'Node 24k'}</span>
                </button>
              </div>
            </div>

            <div ref={graphContainerRef} className="relative flex-1 min-h-0">
              <canvas ref={graphCanvasRef} className="absolute inset-0 w-full h-full block" />
            </div>
          </div>
        </section>

        {/* RIGHT INSPECTOR: Strict Midway Telemetry, HT-OS 0.2 Synthesis, 7 Modules, 35 TDocs */}
        <aside className="lg:col-span-5 flex flex-col min-h-0 bg-[#040811]">
          <nav className="border-b border-slate-300/15 px-3 flex items-center gap-1 overflow-x-auto shrink-0">
            {(
              [
                { id: 'strict_midway', label: 'Strict Midway (7)' },
                { id: 'iokompress', label: 'I/O-Kompress v1.0' },
                { id: 'htos_synthesis', label: 'HT-OS · OMNI / Æ' },
                { id: 'modules', label: '7 Modules' },
                { id: 'tdocs', label: '35 TDocs' },
              ] as const
            ).map((tab) => {
              const active = inspectorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`px-3 py-2.5 text-xs border-b-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-sky-300 text-white font-semibold'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* ============================================================
                TAB 1: STRICT 7-GATE MIDWAY CRYPTOGRAPHIC VERIFICATION
               ============================================================ */}
            {inspectorTab === 'strict_midway' && (
              <div className="space-y-4">
                {strictReport ? (
                  <>
                    {/* Executive Verdict + Separation of Content Integrity vs Authenticity */}
                    <div
                      className={`rounded-lg border p-4 space-y-3 ${
                        strictReport.overallPassed
                          ? 'border-emerald-400/45 bg-[#051513]'
                          : 'border-rose-400/45 bg-[#18070d]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">
                            {strictReport.htosVersion} · {strictReport.verificationId}
                          </div>
                          <h3 className="text-sm font-semibold text-white mt-0.5">
                            {strictReport.overallPassed
                              ? `All ${strictReport.passedGates}/${strictReport.totalGates} Strict Midway Gates Passed`
                              : `${strictReport.passedGates}/${strictReport.totalGates} Strict Gates Passed — Review Required`}
                          </h3>
                        </div>
                        <button
                          type="button"
                          disabled={strictBusy}
                          onClick={() => void handleRunStrictMidwayVerify()}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-100 hover:bg-white text-slate-950 text-xs font-mono font-semibold shrink-0 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${strictBusy ? 'animate-spin' : ''}`} />
                          <span>Re-Verify</span>
                        </button>
                      </div>

                      {/* Directive VIII Explicit Separation Matrix */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-[11px]">
                        <div className="p-2 rounded bg-black/40 border border-white/5">
                          <div className="text-[10px] text-slate-400">Content Integrity</div>
                          <div
                            className={`font-semibold mt-0.5 ${
                              strictReport.contentIntegrityPassed
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {strictReport.contentIntegrityPassed ? 'SHA-256 EXACT' : 'FAULT'}
                          </div>
                        </div>
                        <div className="p-2 rounded bg-black/40 border border-white/5">
                          <div className="text-[10px] text-slate-400">Authenticity</div>
                          <div
                            className={`font-semibold mt-0.5 ${
                              strictReport.authenticityVerified
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {strictReport.authenticityVerified ? 'Ed25519 VALID' : 'UNVERIFIED'}
                          </div>
                        </div>
                        <div className="p-2 rounded bg-black/40 border border-white/5">
                          <div className="text-[10px] text-slate-400">Authorization</div>
                          <div className="font-semibold text-sky-200 mt-0.5 truncate">
                            {strictReport.ed25519Receipt.keySeparationVerified
                              ? 'KEY-SEPARATED'
                              : 'CHECK'}
                          </div>
                        </div>
                      </div>

                      {/* Exact Bit-for-Bit Midway Hash Comparison */}
                      <div className="space-y-2 pt-2 border-t border-white/10 font-mono text-[11px] tabular-nums">
                        <div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
                            <span>
                              Midway Point Hash (TDOC-18/35 · {strictReport.midwayAnchorFile})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy('strict-midway', strictReport.midwayHashSha256)
                              }
                              className="text-sky-300 hover:text-white"
                            >
                              {copiedId === 'strict-midway' ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div className="text-sky-300 break-all">
                            {strictReport.midwayHashSha256}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
                            <span>Converged Platinum-Diamond Root</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy('strict-conv', strictReport.finalConvergedRootSha256)
                              }
                              className="text-emerald-300 hover:text-white"
                            >
                              {copiedId === 'strict-conv' ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div className="text-emerald-300 break-all">
                            {strictReport.finalConvergedRootSha256}
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-400">
                          Transition {strictReport.stateTransition.transitionId} · Op:{' '}
                          {strictReport.stateTransition.operator} ·{' '}
                          {strictReport.totalDurationMs} ms
                        </div>
                      </div>
                    </div>

                    {/* All 7 Strict Verification Gates */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                        7-Gate Strict Cryptographic Telemetry
                      </div>
                      <div className="space-y-1.5">
                        {strictReport.gates.map((g) => (
                          <div
                            key={g.gateId}
                            className={`p-2.5 rounded border text-xs ${
                              g.passed
                                ? 'border-slate-300/15 bg-[#060d19]'
                                : 'border-rose-500/40 bg-rose-950/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {g.passed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                )}
                                <span className="font-medium text-white truncate">{g.name}</span>
                              </div>
                              <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                                {g.category} · {g.durationMs}ms
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                              {g.detail}
                            </p>
                            {g.digestPreview && (
                              <div className="font-mono text-[10px] text-sky-300/80 mt-0.5 tabular-nums">
                                digest:{g.digestPreview}…
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 5 Pinned Handoff Anchors Verbatim */}
                    {snapshot && (
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                            5 Pinned Artifact Manifest Anchors
                          </h4>
                          <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                            {snapshot.midwayCheck.valid64HexCount}/5 Valid 64-Hex SHA-256
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {snapshot.midwayCheck.anchorAudit.map((anchor) => {
                            const isMidway = anchor.half === 'MIDWAY_PIVOT';
                            return (
                              <div
                                key={anchor.fileName}
                                className={`p-2.5 rounded border space-y-1 ${
                                  isMidway
                                    ? 'border-emerald-400/50 bg-[#061816]'
                                    : 'border-slate-300/10 bg-[#060c18]'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono text-[11px]">
                                  <span className="text-white font-semibold">
                                    {anchor.slotIndex}/5 · {anchor.fileName}
                                  </span>
                                  <span
                                    className={isMidway ? 'text-emerald-300' : 'text-slate-400'}
                                  >
                                    {isMidway ? '◉ MIDWAY PIVOT · ' : ''}
                                    {anchor.hexLength} hex
                                  </span>
                                </div>
                                <div className="font-mono text-[10px] text-slate-300 break-all tabular-nums">
                                  {anchor.pastedHash}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center font-mono text-xs text-slate-400">
                    Executing strict 7-gate midway verification…
                  </div>
                )}
              </div>
            )}

            {/* ============================================================
                TAB 2: NEXUS I/O-KOMPRESS v1.0 (PYTHON 3 · ZLIB FRAME · ARX)
               ============================================================ */}
            {inspectorTab === 'iokompress' && (
              <div className="space-y-4">
                {/* Pipeline Input & Controls */}
                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase tracking-widest text-sky-300">
                        NEXUS I/O-KOMPRESS v1.0 · STREAM AUDIT
                      </div>
                      <h3 className="text-sm font-semibold text-white mt-0.5">
                        9B Binary Frame → Python 3 → SHA-256 → ReversibleARX
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={ioKompressBusy}
                      onClick={() => void handleRunIoKompress()}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/55 text-xs font-mono font-semibold text-sky-100 shrink-0 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${ioKompressBusy ? 'animate-spin' : ''}`} />
                      <span>{ioKompressBusy ? 'Running…' : 'Run Audit'}</span>
                    </button>
                  </div>

                  {/* Quick Mode Presets & Zlib Level */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={ioKompressBusy}
                        onClick={() => {
                          setIoKompressPayload(DEFAULT_IOKOMPRESS_PAYLOAD);
                          void handleRunIoKompress(DEFAULT_IOKOMPRESS_PAYLOAD, ioKompressLevel);
                        }}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-300/20 font-mono text-[10px] text-slate-200 disabled:opacity-50"
                      >
                        Default 76B (Auto C/R)
                      </button>
                      <button
                        type="button"
                        disabled={ioKompressBusy}
                        onClick={() => {
                          setIoKompressPayload(IOKOMPRESS_MANIFEST_PRESET);
                          void handleRunIoKompress(IOKOMPRESS_MANIFEST_PRESET, ioKompressLevel);
                        }}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-sky-400/30 font-mono text-[10px] text-sky-200 disabled:opacity-50"
                      >
                        Manifest 1.0KB (Mode C)
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                      <label htmlFor="iok-zlib-level">zlib L</label>
                      <select
                        id="iok-zlib-level"
                        value={ioKompressLevel}
                        onChange={(e) => setIoKompressLevel(Number(e.target.value))}
                        className="bg-slate-950 border border-slate-300/20 rounded px-1.5 py-0.5 text-[11px] text-slate-200 tabular-nums focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={ioKompressPayload}
                    onChange={(e) => setIoKompressPayload(e.target.value)}
                    placeholder="Enter UTF-8 payload to frame and audit…"
                    className="w-full rounded bg-slate-950 border border-slate-300/15 p-2 font-mono text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
                  />
                </div>

                {ioKompressAudit ? (
                  <>
                    {/* Verdict & Dual-Runtime Cross-Check Banner */}
                    <div
                      className={`rounded-lg border p-3.5 space-y-2.5 ${
                        ioKompressAudit.status === 'PASS'
                          ? 'border-emerald-400/45 bg-[#051513]'
                          : 'border-rose-400/45 bg-[#18070d]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                        <span
                          className={`font-semibold ${
                            ioKompressAudit.status === 'PASS'
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }`}
                        >
                          AUDIT {ioKompressAudit.status} ·{' '}
                          {ioKompressAudit.runtime.executor === 'python3_subprocess'
                            ? 'PYTHON 3 WORKER'
                            : 'NODE/TS FALLBACK'}
                        </span>
                        <span className="text-[11px] text-slate-300">
                          {ioKompressAudit.performance.total_pipeline_ms} ms total ·{' '}
                          {(ioKompressAudit.performance.processing_seconds * 1000).toFixed(3)} ms py
                        </span>
                      </div>

                      <div className="font-mono text-[10px] text-slate-300 leading-relaxed tabular-nums">
                        Dual-Runtime Cross-Check:{' '}
                        <strong
                          className={
                            ioKompressAudit.runtime.dualRuntimeCrossCheck
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }
                        >
                          {ioKompressAudit.runtime.dualRuntimeCrossCheck
                            ? 'BIT-IDENTICAL (Python 3 === Node/TS)'
                            : 'SINGLE-RUNTIME'}
                        </strong>{' '}
                        · python3:{' '}
                        {ioKompressAudit.runtime.pythonDetected ? 'YES' : 'NO'} · bun:{' '}
                        {ioKompressAudit.runtime.bunDetected ? 'YES' : 'NO'} · uv:{' '}
                        {ioKompressAudit.runtime.uvDetected ? 'YES' : 'NO'}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        {ioKompressAudit.runtime.note}
                      </p>
                    </div>

                    {/* Transport Framing Telemetry */}
                    <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-2.5 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400">
                          Binary Transport Frame (1B Mode + 8B uint64 BE + Body)
                        </span>
                        <span
                          className={
                            ioKompressAudit.transport.encoding === 'C'
                              ? 'text-sky-300 font-semibold'
                              : 'text-slate-200 font-semibold'
                          }
                        >
                          Mode {ioKompressAudit.transport.encoding} ·{' '}
                          {ioKompressAudit.transport.encoding === 'C'
                            ? `zlib L${ioKompressAudit.transport.zlib_level}`
                            : 'raw passthrough'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2 rounded bg-black/45 border border-white/5">
                          <div className="text-[10px] text-slate-400">Original</div>
                          <div className="text-white font-semibold mt-0.5">
                            {ioKompressAudit.transport.original_bytes} B
                          </div>
                        </div>
                        <div className="p-2 rounded bg-black/45 border border-white/5">
                          <div className="text-[10px] text-slate-400">Transferred</div>
                          <div className="text-sky-200 font-semibold mt-0.5">
                            {ioKompressAudit.transport.transferred_bytes} B
                          </div>
                        </div>
                        <div className="p-2 rounded bg-black/45 border border-white/5">
                          <div className="text-[10px] text-slate-400">Saved / Ratio</div>
                          <div className="text-emerald-300 font-semibold mt-0.5">
                            {ioKompressAudit.transport.saved_bytes} B (
                            {(ioKompressAudit.transport.compression_ratio * 100).toFixed(1)}%)
                          </div>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-400">
                        9B Header Hex:{' '}
                        <span className="text-slate-200">
                          {ioKompressAudit.transport.frame_header_hex}
                        </span>
                      </div>
                    </div>

                    {/* Cryptographic Verification (SHA-256 + MD5 Legacy) */}
                    <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-2.5 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400">
                          Cryptographic Verification
                        </span>
                        <span
                          className={
                            ioKompressAudit.cryptography.sha256_verified
                              ? 'text-emerald-300 font-semibold'
                              : 'text-rose-300 font-semibold'
                          }
                        >
                          {ioKompressAudit.cryptography.sha256_verified
                            ? 'SHA-256 DUAL-VERIFIED'
                            : 'SHA-256 MISMATCH'}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>
                            SHA-256 ({ioKompressAudit.cryptography.sha256_format.format} ·{' '}
                            {ioKompressAudit.cryptography.sha256_format.characters} hex)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy('iok-sha256', ioKompressAudit.cryptography.sha256)
                            }
                            className="text-sky-300 hover:text-white"
                          >
                            {copiedId === 'iok-sha256' ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        <div className="text-sky-300 break-all mt-0.5">
                          {ioKompressAudit.cryptography.sha256}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10">
                        <div className="text-[10px] text-slate-400">
                          MD5 Legacy ({ioKompressAudit.cryptography.md5_format.format} ·{' '}
                          {ioKompressAudit.cryptography.md5_format.characters} hex)
                        </div>
                        <div className="text-slate-300 break-all mt-0.5">
                          {ioKompressAudit.cryptography.md5_legacy}
                        </div>
                      </div>
                    </div>

                    {/* Experimental ReversibleARX (8x32-bit Roundtrip Proof) */}
                    <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-2.5 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider text-slate-300">
                          ReversibleARX ({ioKompressAudit.reversible_arx.state_words}×
                          {ioKompressAudit.reversible_arx.word_size}-bit)
                        </span>
                        <span
                          className={
                            ioKompressAudit.reversible_arx.roundtrip_verified
                              ? 'text-emerald-300 font-semibold'
                              : 'text-rose-300 font-semibold'
                          }
                        >
                          {ioKompressAudit.reversible_arx.roundtrip_verified
                            ? 'ROUNDTRIP EXACT'
                            : 'ROUNDTRIP FAULT'}
                        </span>
                      </div>

                      <div className="flex items-start gap-2 p-2 rounded bg-amber-950/35 border border-amber-400/30 text-[10px] text-amber-200 font-sans">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                        <span>
                          Experimental reversible state transform (
                          <code className="font-mono">is_cryptographic_hash: false</code>) — NOT a
                          cryptographic hash or encryption algorithm.
                        </span>
                      </div>

                      <div className="space-y-1.5 text-[10px]">
                        <div>
                          <div className="text-slate-400">Initial State (8×32-bit)</div>
                          <div className="text-slate-200 break-all">
                            {ioKompressAudit.reversible_arx.initial_hex}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">
                            Peak Forward State (4 rounds: 0x11111111..0x44444444)
                          </div>
                          <div className="text-sky-300 break-all">
                            {ioKompressAudit.reversible_arx.peak_forward_hex}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Recovered State (4 reverse rounds)</div>
                          <div className="text-emerald-300 break-all">
                            {ioKompressAudit.reversible_arx.recovered_hex}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setShowArxTrace((v) => !v)}
                          className="text-[10px] text-sky-300 hover:text-white"
                        >
                          {showArxTrace
                            ? 'Hide 9-step round trace'
                            : `Inspect all ${ioKompressAudit.reversible_arx.round_trace.length} ARX round states`}
                        </button>

                        {showArxTrace && (
                          <div className="mt-2 space-y-1 max-h-52 overflow-y-auto">
                            {ioKompressAudit.reversible_arx.round_trace.map((row) => (
                              <div
                                key={`${row.direction}-${row.step}`}
                                className="p-1.5 rounded bg-black/50 border border-white/5 text-[10px]"
                              >
                                <div className="flex items-center justify-between text-slate-400">
                                  <span>
                                    {row.direction} #{row.step}
                                  </span>
                                  <span>c=0x{row.constantHex}</span>
                                </div>
                                <div className="text-slate-200 break-all mt-0.5">
                                  {row.stateHex}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center font-mono text-xs text-slate-400">
                    Click Run Audit to execute the Python 3 + Node/TS NEXUS I/O-KOMPRESS v1.0
                    pipeline.
                  </div>
                )}
              </div>
            )}

            {/* ============================================================
                TAB 3: HT-OS 0.2 SYNTHESIS — OMNI ULEB128 · Æ 4P · EVOLUTION
               ============================================================ */}
            {inspectorTab === 'htos_synthesis' && (
              <div className="space-y-5">
                {/* IX. 9-Stage Operating Cycle Banner */}
                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-sky-300">
                      HT-OS 0.2 · Governed Operating Cycle
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Unified State · Verified Evolution
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                    {OPERATING_CYCLE_STAGES.map((stage, i) => (
                      <React.Fragment key={stage}>
                        <span
                          className={`px-1.5 py-0.5 rounded border ${
                            stage === 'VERIFY' || stage === 'CHECKPOINT'
                              ? 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
                              : 'border-slate-300/15 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {stage}
                        </span>
                        {i < OPERATING_CYCLE_STAGES.length - 1 && (
                          <span className="text-slate-600">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* V. OMNI DATA — Versioned ULEB128 Lexicon + Reversible Literal Framing */}
                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Binary className="w-4 h-4 text-sky-300 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-white">
                          OMNI Data · ULEB128 Reversible Lexicon
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          Variable-length ULEB128 IDs + exact lossless literal framing
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={omniBusy}
                      onClick={() => void handleRunOmniRoundtrip()}
                      className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/50 font-mono text-[11px] text-sky-100 disabled:opacity-50"
                    >
                      {omniBusy ? 'Encoding…' : 'Verify Roundtrip'}
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={omniPayload}
                    onChange={(e) => setOmniPayload(e.target.value)}
                    className="w-full rounded bg-slate-950 border border-slate-300/15 p-2 font-mono text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
                  />

                  {omniResult && (
                    <div className="p-2.5 rounded bg-black/50 border border-slate-300/10 font-mono text-[11px] tabular-nums space-y-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={
                            omniResult.exactByteMatch
                              ? 'text-emerald-300 font-semibold'
                              : 'text-rose-300 font-semibold'
                          }
                        >
                          {omniResult.exactByteMatch
                            ? 'EXACT BYTE-FOR-BYTE MATCH (0-BIT LOSS)'
                            : 'DIGEST MISMATCH'}
                        </span>
                        <span className="text-slate-400">
                          {omniResult.originalByteLength}B → {omniResult.encodedByteLength}B (
                          {(omniResult.compressionRatio * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Lexicon hits: {omniResult.lexiconHits} · Literal frames:{' '}
                        {omniResult.literalFramesPreserved} · Max ULEB128 width:{' '}
                        {omniResult.maxUleb128ByteWidth}B · Rev: {omniResult.lexiconRevision}
                      </div>
                      <div className="text-[10px] text-sky-300/90 truncate">
                        input sha256: {omniResult.inputSha256}
                      </div>
                      <div className="text-[10px] text-emerald-300/90 truncate">
                        recon sha256: {omniResult.reconstructedSha256}
                      </div>
                    </div>
                  )}
                </div>

                {/* VI. Æ PAIRED PROCESSING — AE.SL6.DUALTRACE.4P */}
                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GitCompare className="w-4 h-4 text-sky-300 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-white">
                          Æ Paired Processing · AE.SL6.DUALTRACE.4P
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          4 Lanes: 1234 · 4321 (Inv) · 4321 (Rev) · 1234 (Inv)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={dualTraceBusy}
                      onClick={() => void handleRunDualTrace4P()}
                      className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/50 font-mono text-[11px] text-sky-100 disabled:opacity-50"
                    >
                      {dualTraceBusy ? 'Tracing…' : 'Execute 4 Lanes'}
                    </button>
                  </div>

                  {dualTraceResult && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                        <span
                          className={
                            dualTraceResult.allLanesVerified
                              ? 'text-emerald-300 font-semibold'
                              : 'text-rose-300 font-semibold'
                          }
                        >
                          {dualTraceResult.allLanesVerified
                            ? '4-LANE INVERSE & POLARITY VERIFIED'
                            : 'RESIDUAL BOUND EXCEEDED'}
                        </span>
                        <span className="text-slate-400">
                          max L2 = {dualTraceResult.maxResidualL2.toExponential(2)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] tabular-nums">
                        {dualTraceResult.lanes.map((lane) => (
                          <div
                            key={lane.laneId}
                            className="p-2 rounded bg-black/45 border border-slate-300/10 space-y-0.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-white font-semibold">{lane.sequence}</span>
                              <span className="text-sky-300">
                                {lane.orientation} ({lane.polarity > 0 ? '+1' : '-1'})
                              </span>
                            </div>
                            <div className="text-slate-400 truncate">
                              {lane.laneId.replace('LANE_', 'L')}
                            </div>
                            <div className="text-emerald-300">
                              res: {lane.residualL2.toExponential(2)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* III. CONTROLLED EVOLUTION — Candidate Evaluation & Failed-Record Preservation */}
                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Controlled Evolution · Baseline vs. Candidate Gate
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        Approves verified improvements; preserves failed candidates without mutating
                        kernel
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={evolutionTarget}
                      onChange={(e) =>
                        setEvolutionTarget(
                          e.target.value as EvolutionCandidateRecord['targetComponent']
                        )
                      }
                      className="flex-1 min-w-[140px] bg-slate-950 border border-slate-300/15 rounded px-2 py-1.5 text-xs font-mono text-slate-200 focus:outline-none"
                    >
                      <option value="SYMPLECTIC_DT">Symplectic dt Precision</option>
                      <option value="OMNI_LEXICON_FRAME">OMNI ULEB128 Framing</option>
                      <option value="HASH_BATCH_TUNING">SHA-256 Batch Horizon</option>
                      <option value="GAIA_LATTICE_LOD">GAIA Adaptive LOD Budget</option>
                    </select>
                    <button
                      type="button"
                      disabled={evolutionBusy}
                      onClick={() => void handleEvaluateEvolution(false)}
                      className="px-2.5 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 font-mono text-[11px] text-emerald-200 disabled:opacity-50"
                    >
                      Evaluate Candidate
                    </button>
                    <button
                      type="button"
                      disabled={evolutionBusy}
                      onClick={() => void handleEvaluateEvolution(true)}
                      className="px-2.5 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 font-mono text-[11px] text-amber-200 disabled:opacity-50"
                    >
                      Test Regression
                    </button>
                  </div>

                  {evolutionCandidates.length > 0 && (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {evolutionCandidates.map((cand) => {
                        const approved = cand.status === 'APPROVED_CHECKPOINT';
                        return (
                          <div
                            key={cand.candidateId}
                            className={`p-2.5 rounded border text-xs space-y-1 ${
                              approved
                                ? 'border-emerald-500/30 bg-[#051412]'
                                : 'border-amber-500/35 bg-[#161005]'
                            }`}
                          >
                            <div className="flex items-center justify-between font-mono text-[10px]">
                              <span className="text-white font-semibold">
                                {cand.candidateId} · {cand.targetComponent}
                              </span>
                              <span className={approved ? 'text-emerald-300' : 'text-amber-300'}>
                                {approved ? 'APPROVED CHECKPOINT' : 'PRESERVED FAILED RECORD'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">{cand.hypothesis}</div>
                            <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                              Base: {cand.baselineMetric} → Cand: {cand.candidateMetric} (
                              {cand.deltaPercent > 0 ? '+' : ''}
                              {cand.deltaPercent}%) · {cand.metricUnit}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================
                TAB 3: 7 MODULES + LIVE FORMULA + SIDE PROJECTS AS FUNCTIONS
               ============================================================ */}
            {inspectorTab === 'modules' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-2">
                  {modules.map((mod) => {
                    const active = mod.id === selectedModule.id;
                    const ev = formulaEval.moduleResults.find((r) => r.id === mod.id);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => setSelectedModuleId(mod.id)}
                        className={`text-left p-2.5 rounded border transition-colors ${
                          active
                            ? 'bg-[#0b1628] border-sky-300/60 text-white'
                            : 'bg-[#060c18] border-slate-300/10 text-slate-300 hover:border-slate-300/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold truncate">
                            {mod.code}
                          </span>
                          <span className="font-mono text-[10px] text-sky-300 tabular-nums">
                            {ev ? `${(ev.geometricMean * 100).toFixed(0)}%` : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {mod.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="border border-slate-300/15 bg-[#060d1a] rounded-lg p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                        {selectedModule.nomenclature}
                      </div>
                      <h3 className="text-sm font-semibold text-white mt-0.5">
                        {selectedModule.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">{selectedModule.role}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-[10px] text-slate-400">Module Π</div>
                      <div className="text-sm font-semibold text-white">
                        {selectedModuleEval ? selectedModuleEval.product.toFixed(4) : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-300/10">
                    {FACTOR_KEYS.map((key) => {
                      const val = selectedModule.factors[key];
                      return (
                        <div key={key} className="grid grid-cols-12 items-center gap-2 text-xs">
                          <label className="col-span-3 font-mono text-[11px] text-slate-300 capitalize">
                            {key}
                          </label>
                          <input
                            type="range"
                            min={0.1}
                            max={1.0}
                            step={0.01}
                            value={val}
                            onChange={(e) =>
                              handleUpdateFactor(selectedModule.id, key, parseFloat(e.target.value))
                            }
                            className="col-span-7 accent-sky-300 cursor-pointer"
                          />
                          <span className="col-span-2 text-right font-mono text-[11px] text-sky-200 tabular-nums">
                            {val.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-300/10">
                    <button
                      type="button"
                      disabled={invocationBusy === selectedModule.id}
                      onClick={() => void handleInvokeModule(selectedModule.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/50 text-sky-100 text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>
                        {invocationBusy === selectedModule.id
                          ? 'Executing…'
                          : selectedModule.actionLabel}
                      </span>
                    </button>
                    {selectedModule.linkedWorkspace !== 'world_engine' && (
                      <button
                        type="button"
                        onClick={() => jumpToWorkspace(selectedModule.linkedWorkspace)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-300/20 text-xs text-slate-200 transition-colors"
                      >
                        <span>Open Workspace</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {invocations[selectedModule.id] && (
                    <div className="p-3 rounded bg-black/50 border border-emerald-400/30 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300">
                        <span>VERIFIED SERVER EXECUTION</span>
                        <span className="tabular-nums">
                          {invocations[selectedModule.id].durationMs} ms
                        </span>
                      </div>
                      <div className="text-slate-200">{invocations[selectedModule.id].summary}</div>
                      <ul className="space-y-1 text-[11px] text-slate-400">
                        {invocations[selectedModule.id].highlights.map((h) => (
                          <li key={h}>• {h}</li>
                        ))}
                      </ul>
                      <div className="font-mono text-[10px] text-slate-500 break-all tabular-nums">
                        evidence sha256:{invocations[selectedModule.id].evidenceDigestSha256}
                      </div>
                    </div>
                  )}
                </div>

                {/* Side Projects Linked as Callable Functions */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Side Projects Linked as Callable Functions
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {snapshot?.sideProjects.length ?? 7} linked
                    </span>
                  </div>
                  <div className="divide-y divide-slate-300/10 border border-slate-300/15 rounded-lg bg-[#060c18]">
                    {(snapshot?.sideProjects ?? []).map((proj) => (
                      <div key={proj.id} className="p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {proj.name}
                            </div>
                            <div className="font-mono text-[10px] text-sky-300/90 truncate">
                              {proj.nomenclature}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={invocationBusy === proj.moduleId}
                              onClick={() => void handleInvokeModule(proj.moduleId)}
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-300/20 font-mono text-[10px] text-sky-200"
                            >
                              Invoke
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToWorkspace(proj.workspaceTarget)}
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-300/20 font-mono text-[10px] text-slate-200 flex items-center gap-0.5"
                            >
                              <span>Open</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {proj.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================
                TAB 4: ALL 35 TDOCS (TDOC-01 .. TDOC-35) WITH MIDWAY BOUNDARY
               ============================================================ */}
            {inspectorTab === 'tdocs' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[160px] flex items-center gap-2 bg-slate-950 border border-slate-300/15 rounded px-2.5 py-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <input
                      type="text"
                      value={tdocSearch}
                      onChange={(e) => setTdocSearch(e.target.value)}
                      placeholder="Filter TDOC-01..35, path, or sha256…"
                      className="bg-transparent text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none w-full"
                    />
                  </div>
                  <select
                    value={tdocModuleFilter}
                    onChange={(e) =>
                      setTdocModuleFilter(e.target.value as WorldEngineModuleId | 'ALL')
                    }
                    className="bg-slate-950 border border-slate-300/15 rounded px-2 py-1.5 text-xs font-mono text-slate-200 focus:outline-none"
                  >
                    <option value="ALL">All 7 Modules</option>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id === 'DREAM_ENGINE' ? '@dream' : m.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  Showing {filteredTDocs.length} / {snapshot?.tdocs.length ?? 35} bound TDocs ·{' '}
                  {snapshot?.tdocs.filter((t) => t.sourceExists).length ?? 0} verified on disk
                </div>

                <div className="space-y-1.5">
                  {filteredTDocs.map((tdoc) => {
                    const isMidway = tdoc.half === 'MIDWAY_BOUNDARY';
                    return (
                      <div
                        key={tdoc.tdocId}
                        className={`p-2.5 rounded border transition-colors ${
                          isMidway
                            ? 'border-emerald-400/60 bg-[#061a18]'
                            : 'border-slate-300/10 bg-[#060c18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-white font-semibold tabular-nums">
                            {tdoc.tdocId} ·{' '}
                            <span className={isMidway ? 'text-emerald-300' : 'text-sky-300'}>
                              {tdoc.moduleId === 'DREAM_ENGINE' ? '@dream' : tdoc.moduleId}
                            </span>
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {tdoc.sourceExists ? formatBytes(tdoc.sizeBytes) : 'MISSING'}
                            </span>
                            {tdoc.linkedWorkspace !== 'world_engine' && (
                              <button
                                type="button"
                                onClick={() => jumpToWorkspace(tdoc.linkedWorkspace)}
                                className="text-[10px] text-sky-300 hover:text-white flex items-center gap-0.5"
                              >
                                <span>Open</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="text-xs text-slate-200 mt-0.5">{tdoc.title}</div>
                        <div className="font-mono text-[10px] text-slate-500 truncate mt-0.5 tabular-nums">
                          {tdoc.sourcePath}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 truncate mt-0.5 tabular-nums">
                          sha256:{tdoc.sha256.slice(0, 28)}… · {tdoc.hardeningTier}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
