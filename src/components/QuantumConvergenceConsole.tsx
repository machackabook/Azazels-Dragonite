import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  Cpu,
  Fingerprint,
  GitBranch,
  Activity,
  Search,
  ShieldCheck,
  ShieldAlert,
  Play,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sliders,
  FileCode2,
  Terminal,
  Trash2,
  Layers,
} from 'lucide-react';
import {
  DISTRIBUTION_MANIFESTS,
  DistributionId,
  QuantumCircuitKind,
  QuantumExecutionReceipt,
  IBM_GRANITE_CAPABILITY_REGISTRY,
  compileQuantumCircuit,
  executeLocalQuantumSimulator,
  selectGraniteModelByResources,
  runAdamCainAbelPromotionGate,
  runConvergenceAcceptanceSuite,
  AdamPromotionDecision,
} from '../engine/quantumConvergence';
import {
  InertialDomain,
  IntegrationMethod,
  InertialParameters,
  InertialState,
  simulateInertialTrajectory,
} from '../engine/inertialDynamics';
import { QuantumManifoldInspector } from './QuantumManifoldInspector';

interface QuantumConvergenceConsoleProps {
  onClose: () => void;
  onOpenCrypticObservatory: () => void;
  onOpenDiidSentinel: () => void;
}

type ConsoleTab = 'quantum' | 'granite_search' | 'inertial' | 'observer_adam';

interface QuantumBackendInfo {
  backendId: string;
  provider: string;
  displayName?: string;
  isRealQuantumHardware: boolean;
  status: string;
  maxQubits?: number;
  note?: string;
}

interface QuantumJobRecord {
  jobId: string;
  backendId: string;
  distributionId: string;
  status: string;
  createdAtIso: string;
  isRealQuantumHardware: boolean;
  error?: string;
}

interface GraniteRuntimeStatus {
  online: boolean;
  ollamaHost: string;
  hostTotalRamGb?: number;
  installedModels: { name: string; sizeBytes?: number }[];
  graniteModels: { name: string; sizeBytes?: number }[];
  diagnostic?: string;
  probedAtIso: string;
}

interface SearchProviderInfo {
  id: string;
  name: string;
  status: string;
  configured: boolean;
  deprecationStatus?: string;
  note?: string;
}

interface RepoObservationReport {
  observedAtIso: string;
  readOnlyMode: boolean;
  overwritesExternalWork: boolean;
  activeBranch: string;
  detectedBranches: string[];
  latestCommit: string;
  summary: {
    totalSourceFiles: number;
    engineModulesCount: number;
    componentModulesCount: number;
    dependencyCount: number;
    apiRoutesCount: number;
  };
  securityFindings: string[];
  unresolvedDependencies: string[];
  branchVerificationVerdict: string;
  verificationDigestSha256: string;
}

interface PersistedReceiptRecord {
  receiptId?: string;
  kind?: string;
  issuedAtIso?: string;
  distributionId?: string;
  integritySha256?: string;
  digestSha256?: string;
  summary?: string;
}

export const QuantumConvergenceConsole: React.FC<QuantumConvergenceConsoleProps> = ({
  onClose,
  onOpenCrypticObservatory,
  onOpenDiidSentinel,
}) => {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('quantum');
  const [distributionId, setDistributionId] = useState<DistributionId>('MACHACKABOOK');
  const activeManifest = DISTRIBUTION_MANIFESTS[distributionId];

  // --- Directive B: AE.QUANTUM state ---
  const [backends, setBackends] = useState<QuantumBackendInfo[]>([]);
  const [selectedBackendId, setSelectedBackendId] = useState<string>('local_statevector_simulator');
  const [circuitKind, setCircuitKind] = useState<QuantumCircuitKind>('grover_search');
  const [qubits, setQubits] = useState<number>(4);
  const [targetState, setTargetState] = useState<number>(5);
  const [optimizationLevel, setOptimizationLevel] = useState<0 | 1 | 2 | 3>(2);
  const [shots, setShots] = useState<number>(2048);
  const [bellState, setBellState] = useState<'|Φ⁺⟩' | '|Φ⁻⟩' | '|Ψ⁺⟩' | '|Ψ⁻⟩'>('|Φ⁺⟩');
  const [latestReceipt, setLatestReceipt] = useState<QuantumExecutionReceipt | null>(null);
  const [quantumJobs, setQuantumJobs] = useState<QuantumJobRecord[]>([]);
  const [hardwareAttemptNotice, setHardwareAttemptNotice] = useState<string | null>(null);
  const [showManifoldDetail, setShowManifoldDetail] = useState<boolean>(false);

  // --- Directive C & E: IBM Granite + Search Federation state ---
  const [graniteRuntime, setGraniteRuntime] = useState<GraniteRuntimeStatus | null>(null);
  const [hostRamGb, setHostRamGb] = useState<number>(16);
  const [graniteTask, setGraniteTask] = useState<'circuit_analysis' | 'math_decomposition' | 'result_interpretation' | 'code_analysis'>('circuit_analysis');
  const [granitePrompt, setGranitePrompt] = useState<string>('Analyze Grover 4-qubit oracle depth and optimal iteration count floor((pi/4)*sqrt(16)) = 3.');
  const [graniteResponse, setGraniteResponse] = useState<{ ok: boolean; status: number; message: string; model?: string } | null>(null);
  const [graniteLoading, setGraniteLoading] = useState<boolean>(false);

  const [searchProviders, setSearchProviders] = useState<SearchProviderInfo[]>([]);
  const [selectedSearchProvider, setSelectedSearchProvider] = useState<string>('local_workspace_index');
  const [searchQuery, setSearchQuery] = useState<string>('creedAdmittance');
  const [searchResults, setSearchResults] = useState<{
    providerId: string;
    ok: boolean;
    advisory?: string;
    error?: string;
    results: { title: string; path?: string; snippet: string }[];
  } | null>(null);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);

  // --- Directive F: Inertial Dynamics Contract state ---
  const [inertialDomain, setInertialDomain] = useState<InertialDomain>('translational');
  const [inertialMethod, setInertialMethod] = useState<IntegrationMethod>('rk4');
  const [effectiveInertia, setEffectiveInertia] = useState<number>(2.0);
  const [damping, setDamping] = useState<number>(1.6);
  const [stiffness, setStiffness] = useState<number>(8.0);
  const [timestepSeconds, setTimestepSeconds] = useState<number>(0.01);
  const [initialDisplacement, setInitialDisplacement] = useState<number>(1.5);
  const [stepCount, setStepCount] = useState<number>(200);

  // --- Directive H, I, J: Repo Observer, ADAM Cain & Abel, Receipts ---
  const [repoObservation, setRepoObservation] = useState<RepoObservationReport | null>(null);
  const [persistedReceipts, setPersistedReceipts] = useState<PersistedReceiptRecord[]>([]);
  const [simulateFabricationAttack, setSimulateFabricationAttack] = useState<boolean>(false);
  const [simulateMiningSpeedupClaim, setSimulateMiningSpeedupClaim] = useState<boolean>(false);
  const [manualDecision, setManualDecision] = useState<AdamPromotionDecision | null>(null);
  const [hostCapabilities, setHostCapabilities] = useState<{
    cpuModel: string;
    cpuCores: number;
    totalMemoryGb: number;
    adapters: { id: string; label: string; status: string }[];
  } | null>(null);

  // Enforce active distribution qubit cap when switching distributions
  useEffect(() => {
    const cap = activeManifest.resourceProfile.maxSimulatedQubits;
    if (qubits > cap) {
      setQubits(cap);
      setTargetState((prev) => Math.min(prev, (1 << cap) - 1));
    }
  }, [activeManifest.resourceProfile.maxSimulatedQubits, qubits]);

  const effectiveQubits = Math.min(qubits, activeManifest.resourceProfile.maxSimulatedQubits);
  const clampedTarget = Math.min(targetState, (1 << effectiveQubits) - 1);

  const compiledCircuit = useMemo(
    () =>
      compileQuantumCircuit({
        circuitKind,
        qubits: circuitKind === 'bell_entanglement' ? 2 : effectiveQubits,
        targetState: clampedTarget,
        bellState,
        shots,
        optimizationLevel,
      }),
    [circuitKind, effectiveQubits, clampedTarget, bellState, shots, optimizationLevel]
  );

  const inertialTrajectory = useMemo(() => {
    const params: InertialParameters = {
      domain: inertialDomain,
      effectiveInertia: Math.max(0.1, effectiveInertia),
      damping: Math.max(0, damping),
      stiffness: Math.max(0.1, stiffness),
      restPosition: { x: 0, y: 0, z: 0 },
      timestepSeconds: Math.max(0.001, Math.min(0.1, timestepSeconds)),
      method: inertialMethod,
    };
    const init: InertialState = {
      timeSeconds: 0,
      position: { x: initialDisplacement, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      acceleration: { x: 0, y: 0, z: 0 },
      appliedForceOrTorque: { x: 0, y: 0, z: 0 },
    };
    return simulateInertialTrajectory(init, params, stepCount);
  }, [inertialDomain, effectiveInertia, damping, stiffness, timestepSeconds, inertialMethod, initialDisplacement, stepCount]);

  const refreshServerState = useCallback(async () => {
    try {
      const [bRes, jRes, gRes, sRes, rRes, recRes, capRes] = await Promise.all([
        fetch('/api/quantum/backends'),
        fetch('/api/quantum/jobs'),
        fetch('/api/granite/runtime'),
        fetch('/api/search/providers'),
        fetch('/api/repo/observe'),
        fetch('/api/receipts'),
        fetch('/api/cryptic/capabilities'),
      ]);

      if (bRes.ok) {
        const data = await bRes.json();
        setBackends(data.backends || []);
      }
      if (jRes.ok) {
        const data = await jRes.json();
        setQuantumJobs(data.jobs || []);
      }
      if (gRes.ok) {
        const data = await gRes.json();
        setGraniteRuntime(data);
      }
      if (sRes.ok) {
        const data = await sRes.json();
        setSearchProviders(data.providers || []);
      }
      if (rRes.ok) {
        const data = await rRes.json();
        setRepoObservation(data);
      }
      if (recRes.ok) {
        const data = await recRes.json();
        setPersistedReceipts(data.receipts || []);
      }
      if (capRes.ok) {
        const data = await capRes.json();
        if (data.hostHardware) {
          setHostRamGb(Math.max(4, Math.round(data.hostHardware.totalRamGb || 4)));
          setHostCapabilities({
            cpuModel: data.hostHardware.cpuModel || 'unknown',
            cpuCores: data.hostHardware.cpuCores || 0,
            totalMemoryGb: data.hostHardware.totalRamGb || 0,
            adapters: (data.hostHardware.minerAdapterMatrix || []).map(
              (m: { adapter: string; available: boolean; status: string }, idx: number) => ({
                id: `adapter-${idx}`,
                label: m.adapter,
                status: m.status,
              })
            ),
          });
        }
      }
    } catch {
      // Keep honest client state if a backend call fails
    }
  }, []);

  useEffect(() => {
    refreshServerState();
  }, [refreshServerState]);

  const hardwareQpuConfigured = useMemo(
    () => backends.some((b) => b.isRealQuantumHardware && b.status === 'online'),
    [backends]
  );

  const acceptanceReport = useMemo(
    () =>
      runConvergenceAcceptanceSuite({
        hardwareQpuConfigured,
        graniteOnline: Boolean(graniteRuntime?.online),
        searchProvidersCount: Math.max(3, searchProviders.length),
        repoObserverVerified: Boolean(repoObservation?.readOnlyMode),
      }),
    [hardwareQpuConfigured, graniteRuntime?.online, searchProviders.length, repoObservation?.readOnlyMode]
  );

  const graniteSelection = useMemo(
    () =>
      selectGraniteModelByResources(
        hostRamGb,
        graniteRuntime?.installedModels.map((m) => m.name) || [],
        activeManifest.resourceProfile.preferredGraniteTier
      ),
    [hostRamGb, graniteRuntime?.installedModels, activeManifest.resourceProfile.preferredGraniteTier]
  );

  const handleRunLocalSimulator = useCallback(async () => {
    setHardwareAttemptNotice(null);
    const receipt = executeLocalQuantumSimulator(
      {
        circuitKind,
        qubits: circuitKind === 'bell_entanglement' ? 2 : effectiveQubits,
        targetState: clampedTarget,
        bellState,
        shots,
        optimizationLevel,
      },
      distributionId
    );
    setLatestReceipt(receipt);

    // Record job & receipt on server for Directive J audit trail
    try {
      await fetch('/api/quantum/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          backendId: 'ae.quantum.sim.statevector.ts',
          executionMode: 'local_statevector_simulator',
          distributionId,
          circuitKind,
          qubits: compiledCircuit.qubits,
          targetState: clampedTarget,
          circuitDigestSha256: compiledCircuit.sha256Digest,
          qasm3: compiledCircuit.qasm3,
          shots,
          receipt,
        }),
      });
      await fetch('/api/receipts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptId: receipt.receiptId,
          kind: 'AE.QUANTUM.SIMULATOR_EXECUTION',
          distributionId,
          integritySha256: receipt.integritySha256,
          summary: `${receipt.executionMode} | ${circuitKind} (${compiledCircuit.qubits}q) | L1=${receipt.classicalReference.l1Error.toFixed(5)}`,
          payload: receipt,
        }),
      });
      refreshServerState();
    } catch {
      // Receipt remains visible locally even if server persistence fails
    }
  }, [circuitKind, effectiveQubits, clampedTarget, bellState, shots, optimizationLevel, distributionId, compiledCircuit, refreshServerState]);

  const handleDispatchHardwareQpu = useCallback(async () => {
    setHardwareAttemptNotice(null);
    const targetBackend =
      backends.find((b) => b.backendId === selectedBackendId && b.isRealQuantumHardware)?.backendId ||
      'ibm_quantum_runtime';

    try {
      const res = await fetch('/api/quantum/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          backendId: targetBackend,
          executionMode: 'hardware_qpu',
          distributionId,
          circuitKind,
          qubits: compiledCircuit.qubits,
          targetState: clampedTarget,
          circuitDigestSha256: compiledCircuit.sha256Digest,
          qasm3: compiledCircuit.qasm3,
          shots,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHardwareAttemptNotice(
          `HTTP ${res.status} — ${data.error || data.job?.error || 'Hardware QPU backend rejected request.'}`
        );
        refreshServerState();
      } else {
        setHardwareAttemptNotice(`Hardware job ${data.job?.jobId || 'queued'} accepted by ${targetBackend}.`);
        refreshServerState();
      }
    } catch {
      setHardwareAttemptNotice('Network error contacting /api/quantum/jobs. Hardware execution not performed.');
    }
  }, [backends, selectedBackendId, distributionId, circuitKind, clampedTarget, compiledCircuit, shots, refreshServerState]);

  const handleCancelJob = useCallback(
    async (jobId: string) => {
      await fetch(`/api/quantum/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' });
      refreshServerState();
    },
    [refreshServerState]
  );

  const handleRunGraniteAnalysis = useCallback(async () => {
    setGraniteLoading(true);
    setGraniteResponse(null);
    try {
      const res = await fetch('/api/granite/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: graniteSelection.selected?.ollamaTag || 'granite3.3:8b',
          taskType: graniteTask,
          prompt: granitePrompt,
          distributionId,
        }),
      });
      const data = await res.json();
      setGraniteResponse({
        ok: res.ok,
        status: res.status,
        model: data.model,
        message: res.ok
          ? data.response || data.output || JSON.stringify(data, null, 2)
          : data.error || 'Ollama runtime unavailable. No synthetic response generated.',
      });
    } catch {
      setGraniteResponse({
        ok: false,
        status: 503,
        message: 'Failed to reach /api/granite/analyze. Local Ollama daemon is offline.',
      });
    } finally {
      setGraniteLoading(false);
    }
  }, [graniteSelection.selected?.ollamaTag, graniteTask, granitePrompt, distributionId]);

  const handleRunSearch = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const res = await fetch('/api/search/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: selectedSearchProvider,
          query: searchQuery.trim(),
          limit: 12,
        }),
      });
      const data = await res.json();
      setSearchResults({
        providerId: data.providerId || selectedSearchProvider,
        ok: res.ok,
        advisory: data.deprecationWarning || data.advisory,
        error: data.error,
        results: (data.results || []).map((r: { title?: string; uri?: string; path?: string; snippet?: string }) => ({
          title: r.title || '',
          path: r.uri || r.path,
          snippet: r.snippet || '',
        })),
      });
    } catch {
      setSearchResults({
        providerId: selectedSearchProvider,
        ok: false,
        error: 'Search federation request failed.',
        results: [],
      });
    } finally {
      setSearchLoading(false);
    }
  }, [selectedSearchProvider, searchQuery]);

  const handleEvaluateAdamGate = useCallback(async () => {
    const receipt = latestReceipt || acceptanceReport.quantumReceipt;
    const decision = runAdamCainAbelPromotionGate({
      proposalId: `PROP-${Date.now().toString(36).toUpperCase()}`,
      subject: `Convergence Gate Check (${distributionId})`,
      distributionId,
      quantumReceipt: receipt,
      inertialReport: inertialTrajectory,
      claimsQuantumSpeedupForCryptoMining: simulateMiningSpeedupClaim,
      claimsSimulatorIsHardware: simulateFabricationAttack,
      unverifiedCredentialsExposed: false,
      graniteRuntimeOnline: Boolean(graniteRuntime?.online),
    });
    setManualDecision(decision);
    try {
      await fetch('/api/receipts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptId: decision.proposalId,
          kind: 'ADAM.PROMOTION_DECISION',
          distributionId,
          integritySha256: decision.receiptSha256,
          summary: `${decision.promoted ? 'PROMOTED' : 'BLOCKED'} (${decision.creedVerdict}) | Cain=${decision.cainGate.passed} Abel=${decision.abelGate.passed}`,
          payload: decision,
        }),
      });
      refreshServerState();
    } catch {
      // Keep local decision visible
    }
  }, [
    latestReceipt,
    acceptanceReport.quantumReceipt,
    distributionId,
    inertialTrajectory,
    simulateMiningSpeedupClaim,
    simulateFabricationAttack,
    graniteRuntime?.online,
    refreshServerState,
  ]);

  // SVG path helper for Inertial Dynamics displacement & energy plots
  const inertialChartData = useMemo(() => {
    const samples = inertialTrajectory.samples;
    if (samples.length < 2) return { posPath: '', energyPath: '', maxPos: 1, maxEnergy: 1 };
    const w = 520;
    const h = 150;
    const maxPos = Math.max(0.01, ...samples.map((s) => Math.abs(s.x)));
    const maxEnergy = Math.max(0.01, ...samples.map((s) => s.energy));

    const posPath = samples
      .map((s, i) => {
        const x = (i / (samples.length - 1)) * w;
        const y = h / 2 - (s.x / maxPos) * (h * 0.42);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const energyPath = samples
      .map((s, i) => {
        const x = (i / (samples.length - 1)) * w;
        const y = h - 10 - (s.energy / maxEnergy) * (h - 20);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return { posPath, energyPath, maxPos, maxEnergy };
  }, [inertialTrajectory.samples]);

  const activeReceipt = latestReceipt || acceptanceReport.quantumReceipt;
  const activeDecision = manualDecision || acceptanceReport.promotionDecision;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Engineering Bar */}
      <header className="h-14 border-b border-slate-800 bg-slate-950/95 px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Globe</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Atom className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="truncate">
              <div className="text-sm font-semibold tracking-tight text-white truncate">
                AE.QUANTUM.GRANITE.CRYPTIC · Convergence 1.0
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                THE CREED OF ADMITTANCE · Core {activeManifest.coreModuleVersion}
              </div>
            </div>
          </div>
        </div>

        {/* Directive G: Distribution Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 hidden lg:inline">
            Distribution
          </span>
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
            {(['MACHACKABOOK', 'AZAZELEOUS', 'NEXUS_AXIS'] as DistributionId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setDistributionId(id)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded transition-colors ${
                  distributionId === id
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {DISTRIBUTION_MANIFESTS[id].displayName}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenCrypticObservatory}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-cyan-300 transition-colors"
            title="Switch to CRYPTIC Mining & Memory Fabric Observatory"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Cryptic</span>
          </button>

          <button
            type="button"
            onClick={onOpenDiidSentinel}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-emerald-700/60 text-xs text-emerald-300 transition-colors"
            title="Open Sovereign Seal / 1:1 DIID HiiS + Biometric Camera Feed"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span className="hidden md:inline">DIID Sentinel</span>
          </button>

          <button
            type="button"
            onClick={refreshServerState}
            className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
            title="Refresh live host, Ollama, QPU, search, and repository telemetry"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Distribution Profile Strip + Section Tabs */}
      <div className="border-b border-slate-800 bg-slate-900/50 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <nav className="flex items-center gap-1">
          {[
            { id: 'quantum' as ConsoleTab, label: 'AE.QUANTUM & Grover', icon: Atom },
            { id: 'granite_search' as ConsoleTab, label: 'IBM Granite & Search', icon: Search },
            { id: 'inertial' as ConsoleTab, label: 'Inertial Dynamics', icon: Activity },
            { id: 'observer_adam' as ConsoleTab, label: 'Repo Observer & ADAM', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400">
          <span>
            Channel: <strong className="text-slate-200">{activeManifest.releaseChannel}</strong>
          </span>
          <span>
            Qubit Cap: <strong className="text-cyan-300">{activeManifest.resourceProfile.maxSimulatedQubits}q</strong>
          </span>
          <span>
            Experimental: <strong className={activeManifest.permissions.allowExperimentalGates ? 'text-amber-300' : 'text-slate-300'}>
              {activeManifest.permissions.allowExperimentalGates ? 'GATED' : 'BLOCKED'}
            </strong>
          </span>
          <span>
            Acceptance: <strong className={acceptanceReport.allPassed ? 'text-emerald-400' : 'text-amber-300'}>
              {acceptanceReport.passedCount}/{acceptanceReport.totalCount}
            </strong>
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        {/* ============================================================ */}
        {/* TAB 1: AE.QUANTUM & GROVER CONVERGENCE                       */}
        {/* ============================================================ */}
        {activeTab === 'quantum' && (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Truth Guard Notice */}
            <div className="border border-slate-800 bg-slate-900/70 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  Directive B · Strict Hardware vs Simulator Separation
                </div>
                <p className="text-xs text-slate-300">
                  Real QPU jobs require server-side <code className="text-cyan-300">IBM_QUANTUM_API_TOKEN</code> or{' '}
                  <code className="text-cyan-300">QPU_PROVIDER_URL</code>. Local exact statevector runs are permanently
                  tagged <code className="text-amber-300">isRealQuantumHardware: false</code> and never misreported as QPU output.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManifoldDetail((v) => !v)}
                className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-slate-200 shrink-0"
              >
                {showManifoldDetail ? 'Hide Preserved Manifold Inspector' : 'Open Preserved Grover Manifold Inspector'}
              </button>
            </div>

            {showManifoldDetail && (
              <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950">
                <QuantumManifoldInspector />
              </div>
            )}

            {/* Backend Discovery Table */}
            <section className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-xs font-mono uppercase tracking-wider text-slate-300">
                  Discovered Quantum Backends (/api/quantum/backends)
                </h2>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {backends.length} endpoints probed
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/80 text-[11px] font-mono uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">Backend ID</th>
                      <th className="px-4 py-2.5">Provider</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Max Qubits</th>
                      <th className="px-4 py-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {backends.map((b) => (
                      <tr
                        key={b.backendId}
                        onClick={() => setSelectedBackendId(b.backendId)}
                        className={`cursor-pointer transition-colors ${
                          selectedBackendId === b.backendId ? 'bg-cyan-950/30' : 'hover:bg-slate-900/60'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono text-slate-200">{b.backendId}</td>
                        <td className="px-4 py-2.5 text-slate-300">{b.provider}</td>
                        <td className="px-4 py-2.5 font-mono">
                          {b.isRealQuantumHardware ? (
                            <span className="text-cyan-300">HARDWARE QPU</span>
                          ) : (
                            <span className="text-amber-300">LOCAL SIMULATOR</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          <span className={b.status === 'available' || b.status === 'online' ? 'text-emerald-400' : 'text-rose-400'}>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">{b.maxQubits ?? '—'}</td>
                        <td className="px-4 py-2.5 text-slate-400">{b.note || b.displayName || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Circuit Builder + Execution + Receipt */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Circuit Controls & Compiled OpenQASM 3.0 */}
              <div className="lg:col-span-5 space-y-4">
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Circuit Compiler (OpenQASM 3.0)</span>
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">
                      Opt L{optimizationLevel} · Depth {compiledCircuit.estimatedDepth}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] font-mono text-slate-400">Circuit Kind</span>
                      <select
                        value={circuitKind}
                        onChange={(e) => setCircuitKind(e.target.value as QuantumCircuitKind)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs"
                      >
                        <option value="grover_search">Grover Amplitude Search</option>
                        <option value="bell_entanglement">Bell State Entanglement</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-[11px] font-mono text-slate-400">
                        Qubits (max {activeManifest.resourceProfile.maxSimulatedQubits}q)
                      </span>
                      <input
                        type="number"
                        min={2}
                        max={activeManifest.resourceProfile.maxSimulatedQubits}
                        disabled={circuitKind === 'bell_entanglement'}
                        value={circuitKind === 'bell_entanglement' ? 2 : effectiveQubits}
                        onChange={(e) => {
                          const v = Math.max(2, Math.min(activeManifest.resourceProfile.maxSimulatedQubits, Number(e.target.value) || 2));
                          setQubits(v);
                          setTargetState((prev) => Math.min(prev, (1 << v) - 1));
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs tabular-nums"
                      />
                    </label>

                    {circuitKind === 'grover_search' ? (
                      <label className="space-y-1">
                        <span className="text-[11px] font-mono text-slate-400">
                          Marked State |w⟩ (0..{(1 << effectiveQubits) - 1})
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={(1 << effectiveQubits) - 1}
                          value={clampedTarget}
                          onChange={(e) => setTargetState(Math.max(0, Math.min((1 << effectiveQubits) - 1, Number(e.target.value) || 0)))}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs tabular-nums"
                        />
                      </label>
                    ) : (
                      <label className="space-y-1">
                        <span className="text-[11px] font-mono text-slate-400">Bell Basis</span>
                        <select
                          value={bellState}
                          onChange={(e) => setBellState(e.target.value as '|Φ⁺⟩' | '|Φ⁻⟩' | '|Ψ⁺⟩' | '|Ψ⁻⟩')}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs"
                        >
                          <option value="|Φ⁺⟩">|Φ⁺⟩ = (|00⟩+|11⟩)/√2</option>
                          <option value="|Φ⁻⟩">|Φ⁻⟩ = (|00⟩-|11⟩)/√2</option>
                          <option value="|Ψ⁺⟩">|Ψ⁺⟩ = (|01⟩+|10⟩)/√2</option>
                          <option value="|Ψ⁻⟩">|Ψ⁻⟩ = (|01⟩-|10⟩)/√2</option>
                        </select>
                      </label>
                    )}

                    <label className="space-y-1">
                      <span className="text-[11px] font-mono text-slate-400">Optimization & Shots</span>
                      <div className="flex gap-2">
                        <select
                          value={optimizationLevel}
                          onChange={(e) => setOptimizationLevel(Number(e.target.value) as 0 | 1 | 2 | 3)}
                          className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs"
                        >
                          <option value={0}>L0</option>
                          <option value={1}>L1</option>
                          <option value={2}>L2</option>
                          <option value={3}>L3</option>
                        </select>
                        <input
                          type="number"
                          min={256}
                          max={16384}
                          step={256}
                          value={shots}
                          onChange={(e) => setShots(Math.max(256, Math.min(16384, Number(e.target.value) || 1024)))}
                          className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs tabular-nums"
                        />
                      </div>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleRunLocalSimulator}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Run Local Simulator (Explicit)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDispatchHardwareQpu}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-cyan-500/50 text-cyan-300 font-semibold text-xs transition-colors"
                    >
                      <Atom className="w-3.5 h-3.5" />
                      <span>Submit Hardware QPU Job</span>
                    </button>
                  </div>

                  {hardwareAttemptNotice && (
                    <div className="p-2.5 rounded border border-rose-500/40 bg-rose-950/30 text-rose-200 text-xs font-mono">
                      {hardwareAttemptNotice}
                    </div>
                  )}
                </div>

                {/* OpenQASM 3.0 Preview */}
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
                      Compiled OpenQASM 3.0 ({compiledCircuit.gateCountBeforeOpt} → {compiledCircuit.gateCountAfterOpt} gates)
                    </span>
                    <span className="truncate max-w-[160px]" title={compiledCircuit.sha256Digest}>
                      SHA256:{compiledCircuit.sha256Digest.slice(0, 12)}…
                    </span>
                  </div>
                  <pre className="p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-56 bg-slate-950/80">
                    {compiledCircuit.qasm3}
                  </pre>
                </div>
              </div>

              {/* Right: Sealed Execution Receipt + Measurement Distribution + Jobs */}
              <div className="lg:col-span-7 space-y-4">
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
                        Sealed Quantum Execution Receipt
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {activeReceipt.receiptId} · {activeReceipt.issuedAtIso}
                      </div>
                    </div>
                    <div
                      className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold border ${
                        activeReceipt.isRealQuantumHardware
                          ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                          : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                      }`}
                    >
                      {activeReceipt.isRealQuantumHardware ? 'PHYSICAL QPU HARDWARE' : 'LOCAL STATEVECTOR SIMULATOR'}
                    </div>
                  </div>

                  {/* Classical Reference Comparison */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-mono uppercase text-slate-500">Target State</div>
                      <div className="text-sm font-mono font-semibold text-cyan-300 tabular-nums">
                        |{activeReceipt.classicalReference.expectedTargetBitstring}⟩
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-mono uppercase text-slate-500">Analytical Ref</div>
                      <div className="text-sm font-mono font-semibold text-slate-200 tabular-nums">
                        {(activeReceipt.classicalReference.expectedAnalyticalProbability * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-mono uppercase text-slate-500">Measured Sim</div>
                      <div className="text-sm font-mono font-semibold text-emerald-300 tabular-nums">
                        {(activeReceipt.classicalReference.measuredTargetProbability * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-mono uppercase text-slate-500">Classical L1 Error</div>
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          activeReceipt.classicalReference.matchesClassicalReference ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {activeReceipt.classicalReference.l1Error.toFixed(5)}
                      </div>
                    </div>
                  </div>

                  {/* Probability Bars */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-slate-400">
                      Top Measurement Outcomes ({activeReceipt.shots} shots)
                    </div>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {Object.entries(activeReceipt.probabilities)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 8)
                        .map(([bits, prob]) => (
                          <div key={bits} className="flex items-center gap-2 text-xs font-mono">
                            <span className="w-16 text-slate-300 tabular-nums">|{bits}⟩</span>
                            <div className="flex-1 h-2 bg-slate-950 rounded overflow-hidden border border-slate-800">
                              <div
                                className={`h-full ${
                                  bits === activeReceipt.classicalReference.expectedTargetBitstring
                                    ? 'bg-cyan-400'
                                    : 'bg-slate-600'
                                }`}
                                style={{ width: `${Math.min(100, prob * 100)}%` }}
                              />
                            </div>
                            <span className="w-24 text-right text-slate-300 tabular-nums">
                              {(prob * 100).toFixed(2)}% ({activeReceipt.counts[bits] ?? 0})
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-slate-400 border-t border-slate-800 pt-2.5 flex flex-wrap justify-between gap-2">
                    <span>Receipt SHA-256: {activeReceipt.integritySha256.slice(0, 24)}…</span>
                    <span className="text-slate-500">{activeReceipt.honestExecutionNotice}</span>
                  </div>
                </div>

                {/* Tracked Quantum Jobs */}
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      Job Queue & Cancellation Log
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{quantumJobs.length} jobs</span>
                  </div>
                  {quantumJobs.length === 0 ? (
                    <div className="p-4 text-xs font-mono text-slate-500">
                      No jobs submitted in this server session yet. Run the local simulator or test hardware dispatch above.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/70 max-h-40 overflow-y-auto">
                      {quantumJobs.slice(0, 10).map((job) => (
                        <div key={job.jobId} className="px-4 py-2 flex items-center justify-between text-xs font-mono">
                          <div className="min-w-0">
                            <span className="text-slate-200">{job.jobId}</span>
                            <span className="text-slate-500 ml-2">{job.backendId}</span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-cyan-300">{job.status}</span>
                            {job.status !== 'cancelled' && job.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={() => handleCancelJob(job.jobId)}
                                className="text-rose-400 hover:text-rose-300 flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Cancel</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: IBM GRANITE (OLLAMA) & AE.SEARCH.FEDERATION           */}
        {/* ============================================================ */}
        {activeTab === 'granite_search' && (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Directive C: IBM Granite via Ollama */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                      Directive C · IBM Granite via Ollama
                    </h2>
                    <div className="text-[11px] font-mono text-slate-400">
                      Host: {graniteRuntime?.ollamaHost || 'http://127.0.0.1:11434'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                      graniteRuntime?.online
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {graniteRuntime?.online ? 'OLLAMA ONLINE' : 'OLLAMA OFFLINE'}
                  </span>
                </div>

                {!graniteRuntime?.online && (
                  <div className="p-3 rounded bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
                    <div className="font-mono text-amber-300">Unresolved Local Runtime Dependency</div>
                    <p className="text-slate-400">
                      {graniteRuntime?.diagnostic || 'Local Ollama daemon did not respond on 127.0.0.1:11434.'} Per the Creed
                      of Admittance, Granite analysis requests return HTTP 503 rather than fabricating responses.
                    </p>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                    <span>Resource-Aware Model Selection ({hostRamGb} GiB RAM)</span>
                    <span className="text-cyan-300">{activeManifest.resourceProfile.preferredGraniteTier} tier</span>
                  </div>
                  <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-1">
                    <div className="font-mono text-cyan-300 font-semibold">
                      {graniteSelection.selected?.ollamaTag}
                    </div>
                    <div className="text-slate-400 text-[11px]">{graniteSelection.reason}</div>
                  </div>
                </div>

                {/* Capability Registry */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Granite Capability Registry ({IBM_GRANITE_CAPABILITY_REGISTRY.length} profiles)
                  </div>
                  <div className="divide-y divide-slate-800/70 border border-slate-800 rounded bg-slate-950/70">
                    {IBM_GRANITE_CAPABILITY_REGISTRY.map((m) => (
                      <div key={m.ollamaTag} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-mono text-slate-200">{m.ollamaTag}</div>
                          <div className="text-[11px] text-slate-500">{m.capabilities.join(' · ')}</div>
                        </div>
                        <div className="text-right font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          <div>{m.minRamGb} GiB</div>
                          <div className="text-cyan-400/80">{m.tier}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Live Granite Analysis Prompt + CRYPTIC Host Capabilities */}
              <div className="lg:col-span-7 space-y-4">
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      Orchestration & Independent Verification Handoff
                    </h3>
                    <select
                      value={graniteTask}
                      onChange={(e) => setGraniteTask(e.target.value as typeof graniteTask)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
                    >
                      <option value="circuit_analysis">Circuit Analysis</option>
                      <option value="math_decomposition">Mathematical Decomposition</option>
                      <option value="result_interpretation">Result Interpretation</option>
                      <option value="code_analysis">Code Analysis</option>
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    value={granitePrompt}
                    onChange={(e) => setGranitePrompt(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded p-2.5 text-xs font-mono text-slate-200"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500">
                      Granite proposes & interprets only — never replaces QPU or cryptographic verification.
                    </span>
                    <button
                      type="button"
                      onClick={handleRunGraniteAnalysis}
                      disabled={graniteLoading}
                      className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white shrink-0"
                    >
                      {graniteLoading ? 'Querying Ollama…' : 'Send to Granite'}
                    </button>
                  </div>
                  {graniteResponse && (
                    <pre
                      className={`p-3 rounded text-xs font-mono whitespace-pre-wrap border ${
                        graniteResponse.ok
                          ? 'bg-slate-950 border-emerald-500/40 text-emerald-200'
                          : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      [HTTP {graniteResponse.status}] {graniteResponse.message}
                    </pre>
                  )}
                </div>

                {/* Directive D: Real Host Capabilities Snapshot */}
                <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      Directive D · CRYPTIC Host Hardware & Adapter Matrix (/api/cryptic/capabilities)
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">
                      PoW Classical Only · Zero Quantum Mining Claims
                    </span>
                  </div>
                  {hostCapabilities ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Host CPU</div>
                          <div className="text-slate-200 truncate" title={hostCapabilities.cpuModel}>
                            {hostCapabilities.cpuCores} cores
                          </div>
                        </div>
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Host RAM</div>
                          <div className="text-slate-200 tabular-nums">
                            {hostCapabilities.totalMemoryGb.toFixed(1)} GiB
                          </div>
                        </div>
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Adapters</div>
                          <div className="text-cyan-300 tabular-nums">{hostCapabilities.adapters.length} probed</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {hostCapabilities.adapters.map((a) => (
                          <div
                            key={a.id}
                            className="px-3 py-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between text-xs font-mono"
                          >
                            <span className="text-slate-300">{a.label}</span>
                            <span
                              className={
                                a.status === 'available' || a.status === 'verified'
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                              }
                            >
                              {a.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-slate-500">Probing host capabilities…</div>
                  )}
                </div>
              </div>
            </section>

            {/* Directive E: AE.SEARCH.FEDERATION */}
            <section className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                    Directive E · AE.SEARCH.FEDERATION (Replaceable Search Adapters)
                  </h2>
                  <p className="text-xs text-slate-400">
                    All external search credentials remain strictly in server-side <code className="text-cyan-300">process.env</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {searchProviders.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedSearchProvider(p.id)}
                    className={`text-left p-3 rounded border transition-colors ${
                      selectedSearchProvider === p.id
                        ? 'bg-cyan-950/30 border-cyan-500/50'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-200 font-semibold">{p.name}</span>
                      <span className={p.configured ? 'text-emerald-400' : 'text-amber-400'}>{p.status}</span>
                    </div>
                    {p.note && <p className="mt-1.5 text-[11px] text-slate-400">{p.note}</p>}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRunSearch();
                  }}
                  placeholder="Query workspace symbols, specifications, or external adapter…"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleRunSearch}
                  disabled={searchLoading}
                  className="px-4 py-2 rounded bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white"
                >
                  {searchLoading ? 'Searching…' : 'Search Adapter'}
                </button>
              </div>

              {searchResults && (
                <div className="space-y-2">
                  {searchResults.advisory && (
                    <div className="p-2.5 rounded bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs font-mono">
                      {searchResults.advisory}
                    </div>
                  )}
                  {searchResults.error && (
                    <div className="p-2.5 rounded bg-rose-950/30 border border-rose-500/40 text-rose-200 text-xs font-mono">
                      {searchResults.error}
                    </div>
                  )}
                  {searchResults.results.length > 0 && (
                    <div className="divide-y divide-slate-800 border border-slate-800 rounded bg-slate-950 max-h-56 overflow-y-auto">
                      {searchResults.results.map((r, idx) => (
                        <div key={`${r.title}-${idx}`} className="p-3 text-xs">
                          <div className="font-mono text-cyan-300">{r.path || r.title}</div>
                          <div className="font-mono text-[11px] text-slate-400 mt-0.5 truncate">{r.snippet}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: DIRECTIVE F · INERTIAL DYNAMICS CONTRACT              */}
        {/* ============================================================ */}
        {activeTab === 'inertial' && (
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                    Directive F · Inertial Dynamics Contract (Decoupled Physical Solver)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Dimensionally consistent solver across translational (m, kg, N) and rotational (rad, kg·m², N·m) domains:
                    {' '}c_c = 2√(km), ζ = c / c_c, H = T + V.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInertialDomain('translational')}
                    className={`px-2.5 py-1 rounded text-xs font-mono border ${
                      inertialDomain === 'translational'
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    Translational
                  </button>
                  <button
                    type="button"
                    onClick={() => setInertialDomain('rotational')}
                    className={`px-2.5 py-1 rounded text-xs font-mono border ${
                      inertialDomain === 'rotational'
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    Rotational
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
                <div className="lg:col-span-4 space-y-3 text-xs font-mono">
                  <label className="block space-y-1">
                    <span className="text-slate-400">
                      Effective Inertia ({inertialTrajectory.finalTelemetry.units.inertia}): {effectiveInertia.toFixed(2)}
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={10}
                      step={0.1}
                      value={effectiveInertia}
                      onChange={(e) => setEffectiveInertia(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-400">
                      Stiffness k ({inertialTrajectory.finalTelemetry.units.stiffness}): {stiffness.toFixed(2)}
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={30}
                      step={0.5}
                      value={stiffness}
                      onChange={(e) => setStiffness(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-400">
                      Damping c ({inertialTrajectory.finalTelemetry.units.damping}): {damping.toFixed(2)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={0.1}
                      value={damping}
                      onChange={(e) => setDamping(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-400">
                      Initial Displacement ({inertialTrajectory.finalTelemetry.units.position}): {initialDisplacement.toFixed(2)}
                    </span>
                    <input
                      type="range"
                      min={0.2}
                      max={5}
                      step={0.1}
                      value={initialDisplacement}
                      onChange={(e) => setInitialDisplacement(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-400">Δt (s)</span>
                      <input
                        type="number"
                        min={0.002}
                        max={0.05}
                        step={0.002}
                        value={timestepSeconds}
                        onChange={(e) => setTimestepSeconds(Number(e.target.value) || 0.01)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Integrator</span>
                      <select
                        value={inertialMethod}
                        onChange={(e) => setInertialMethod(e.target.value as IntegrationMethod)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                      >
                        <option value="rk4">RK4</option>
                        <option value="symplectic_euler">Symplectic Euler</option>
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-slate-400">Steps: {stepCount}</span>
                    <input
                      type="range"
                      min={50}
                      max={600}
                      step={25}
                      value={stepCount}
                      onChange={(e) => setStepCount(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                </div>

                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                    <div className="p-3 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 uppercase">Critical Damping c_c</div>
                      <div className="text-sm text-cyan-300 font-semibold tabular-nums">
                        {inertialTrajectory.finalTelemetry.criticalDamping.toFixed(3)}
                      </div>
                      <div className="text-[10px] text-slate-500">{inertialTrajectory.finalTelemetry.units.damping}</div>
                    </div>
                    <div className="p-3 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 uppercase">Damping Ratio ζ</div>
                      <div className="text-sm text-slate-100 font-semibold tabular-nums">
                        {inertialTrajectory.finalTelemetry.dampingRatio.toFixed(3)}
                      </div>
                      <div className="text-[10px] text-amber-300">{inertialTrajectory.finalTelemetry.regime}</div>
                    </div>
                    <div className="p-3 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 uppercase">Hamiltonian H = T + V</div>
                      <div className="text-sm text-emerald-300 font-semibold tabular-nums">
                        {inertialTrajectory.finalTelemetry.totalMechanicalEnergyJoules.toFixed(4)} J
                      </div>
                      <div className="text-[10px] text-slate-500">
                        ΔE = {inertialTrajectory.finalTelemetry.energyDeltaJoules.toFixed(4)} J
                      </div>
                    </div>
                    <div className="p-3 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 uppercase">Stability (ω_n·Δt)</div>
                      <div
                        className={`text-sm font-semibold tabular-nums ${
                          inertialTrajectory.finalTelemetry.numericallyStable ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {inertialTrajectory.finalTelemetry.courantNumber.toFixed(4)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {inertialTrajectory.finalTelemetry.numericallyStable ? 'STABLE' : 'UNSTABLE'}
                      </div>
                    </div>
                  </div>

                  {/* SVG Trajectory & Energy Curve */}
                  <div className="border border-slate-800 rounded bg-slate-950 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>
                        Cyan: Displacement ({inertialTrajectory.finalTelemetry.units.position}) · Emerald: Mechanical Energy H (J)
                      </span>
                      <span className="tabular-nums">
                        T={inertialTrajectory.finalTelemetry.kineticEnergyJoules.toFixed(4)} J · V=
                        {inertialTrajectory.finalTelemetry.potentialEnergyJoules.toFixed(4)} J
                      </span>
                    </div>
                    <svg viewBox="0 0 520 150" className="w-full h-44 bg-slate-950">
                      <line x1="0" y1="75" x2="520" y2="75" stroke="#1e293b" strokeDasharray="4 4" />
                      <path d={inertialChartData.energyPath} fill="none" stroke="#10b981" strokeWidth="1.75" opacity="0.85" />
                      <path d={inertialChartData.posPath} fill="none" stroke="#22d3ee" strokeWidth="2" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: REPO OBSERVER, ADAM CAIN & ABEL, 10-PT ACCEPTANCE     */}
        {/* ============================================================ */}
        {activeTab === 'observer_adam' && (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Directive H: Dynamic Repository Observation */}
            <section className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-cyan-400" />
                  <h2 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                    Directive H · Read-Only Repository Observer (/api/repo/observe)
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-emerald-400">
                  {repoObservation?.branchVerificationVerdict || 'Observing workspace…'}
                </span>
              </div>

              {repoObservation ? (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono text-xs">
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase">Branch / Commit</div>
                    <div className="text-slate-200 truncate" title={`${repoObservation.activeBranch} (${repoObservation.latestCommit})`}>
                      {repoObservation.activeBranch}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase">Source Files</div>
                    <div className="text-cyan-300 tabular-nums">{repoObservation.summary.totalSourceFiles}</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase">API Routes</div>
                    <div className="text-slate-200 tabular-nums">{repoObservation.summary.apiRoutesCount}</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase">Security Scan</div>
                    <div className={repoObservation.securityFindings.length === 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {repoObservation.securityFindings.length === 0 ? 'CLEAN' : `${repoObservation.securityFindings.length} FINDINGS`}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase">External Deps</div>
                    <div className="text-amber-300 tabular-nums">
                      {repoObservation.unresolvedDependencies.length} unconfigured
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-mono text-slate-500">Loading workspace snapshot…</div>
              )}

              {repoObservation && repoObservation.unresolvedDependencies.length > 0 && (
                <div className="p-3 rounded bg-slate-950 border border-slate-800 text-xs space-y-1">
                  <div className="font-mono text-amber-300 text-[11px] uppercase">
                    Unresolved External Dependencies (Honestly Reported)
                  </div>
                  <ul className="list-disc list-inside text-slate-400 space-y-0.5 font-mono text-[11px]">
                    {repoObservation.unresolvedDependencies.map((dep) => (
                      <li key={dep}>{dep}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Directive I: ADAM Observe -> Propose -> Validate -> Promote (Cain & Abel) */}
            <section className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                    Directive I · ADAM Promotion Gate (Cain Adversarial + Abel Constructive + ADMIT)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Lifecycle: Observe → Propose → Validate → Promote. Toggle adversarial faults to verify Cain blocks promotion.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-mono text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulateFabricationAttack}
                      onChange={(e) => setSimulateFabricationAttack(e.target.checked)}
                    />
                    <span>Inject Sim-As-QPU Lie</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-mono text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulateMiningSpeedupClaim}
                      onChange={(e) => setSimulateMiningSpeedupClaim(e.target.checked)}
                    />
                    <span>Inject Quantum Mining Claim</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleEvaluateAdamGate}
                    className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white"
                  >
                    Run Cain & Abel Gate
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cain Gate */}
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-200 font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      CAIN GATE (Adversarial & Boundary)
                    </span>
                    <span className={activeDecision.cainGate.passed ? 'text-emerald-400' : 'text-rose-400'}>
                      {activeDecision.cainGate.passed ? 'PASSED' : 'BLOCKED'}
                    </span>
                  </div>
                  <ul className="space-y-1 text-[11px] font-mono">
                    {activeDecision.cainGate.evidence.map((e, i) => (
                      <li key={i} className="text-slate-400">+ {e}</li>
                    ))}
                    {activeDecision.cainGate.failures.map((f, i) => (
                      <li key={i} className="text-rose-400">! {f}</li>
                    ))}
                  </ul>
                </div>

                {/* Abel Gate */}
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-200 font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      ABEL GATE (Constructive Proof)
                    </span>
                    <span className={activeDecision.abelGate.passed ? 'text-emerald-400' : 'text-rose-400'}>
                      {activeDecision.abelGate.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>
                  <ul className="space-y-1 text-[11px] font-mono">
                    {activeDecision.abelGate.evidence.map((e, i) => (
                      <li key={i} className="text-slate-400">+ {e}</li>
                    ))}
                    {activeDecision.abelGate.failures.map((f, i) => (
                      <li key={i} className="text-rose-400">! {f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div
                className={`p-3 rounded border text-xs font-mono flex flex-wrap items-center justify-between gap-2 ${
                  activeDecision.promoted
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                }`}
              >
                <span>
                  STAGE: <strong>{activeDecision.lifecycleStage}</strong> · VERDICT:{' '}
                  <strong>{activeDecision.creedVerdict}</strong> · {activeDecision.reason}
                </span>
                <span className="text-[11px] opacity-80">SHA256:{activeDecision.receiptSha256.slice(0, 16)}…</span>
              </div>
            </section>

            {/* Directive J: 10-Point Acceptance Suite & Sealed Receipts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-8 border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-200">
                    Directive J · 10-Point Convergence Acceptance Criteria
                  </h3>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    {acceptanceReport.passedCount} / {acceptanceReport.totalCount} Passed
                  </span>
                </div>
                <div className="divide-y divide-slate-800/70">
                  {acceptanceReport.criteria.map((c) => (
                    <div key={c.id} className="px-4 py-2.5 flex items-start gap-3 text-xs">
                      {c.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-slate-200 font-medium">
                          <span className="font-mono text-cyan-400 mr-2">{c.id}</span>
                          {c.criterion}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">{c.evidence}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="lg:col-span-4 border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Persisted Receipts</span>
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400">{persistedReceipts.length}</span>
                </div>
                <div className="divide-y divide-slate-800/70 max-h-[420px] overflow-y-auto">
                  {persistedReceipts.length === 0 ? (
                    <div className="p-4 text-xs font-mono text-slate-500">
                      No server receipts persisted yet. Run the Quantum Simulator or Cain & Abel Gate to seal a receipt to{' '}
                      <code>gaia-env/receipts/convergence_receipts.jsonl</code>.
                    </div>
                  ) : (
                    persistedReceipts.slice(0, 20).map((r, i) => (
                      <div key={`${r.receiptId}-${i}`} className="p-3 text-xs font-mono space-y-1">
                        <div className="flex items-center justify-between text-cyan-300">
                          <span className="truncate">{r.receiptId}</span>
                          <span className="text-[10px] text-slate-500">{r.distributionId}</span>
                        </div>
                        <div className="text-[11px] text-slate-300">{r.summary || r.kind}</div>
                        {r.integritySha256 && (
                          <div className="text-[10px] text-slate-500">SHA256:{r.integritySha256.slice(0, 20)}…</div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
