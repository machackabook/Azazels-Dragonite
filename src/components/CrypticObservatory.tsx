import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Download,
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import {
  CANONICAL_PRIME_ANCHOR,
  ObservatoryGraphNode,
  AcceptanceSuiteReport,
  PolyglotProviderCapability,
  ErrorCorrectionReport,
  ArxTransformResult,
  GeometricRoundTripReport,
  SpacetimeDisplacement,
  ComputationEventRecord,
} from '../types/cryptic';
import { crypticKernel, KernelSnapshot } from '../engine/crypticKernel';
import {
  MINING_ALGORITHM_REGISTRY,
  verifyArx256Bidirectional,
  verifyMinervaUnboundInverse,
  sha256,
  utf8ToBytes,
  bytesToHex,
  BITCOIN_GENESIS_EXPECTED_HASH,
} from '../engine/cryptoAndInverse';
import {
  buildReversiblePrimeRegistry,
  traverseForwardResidue,
  traverseReverseResidue,
  invertForwardIndex,
  verifyEightDigitCandidateCount,
} from '../engine/primeCoprimeFabric';
import {
  buildVoidMatrixLattice,
  verifyGeometricPipeline,
  computeSpacetimeDisplacement,
} from '../engine/mathUnified';
import { runReedSolomonCycle, runQcLdpcCycle } from '../engine/errorCorrection';
import {
  memoryFabric,
  verifyTransformationChain,
  createBitcoinGenesisFixtureRecord,
} from '../engine/memoryFabric';
import { runAllAcceptanceTests } from '../engine/acceptanceTests';
import { DragonTerminal } from './DragonTerminal';
import { QuantumManifoldInspector } from './QuantumManifoldInspector';
import { HostTelemetry, CryptState, CryptConfig, FirewallRule, VaultFile } from '../types/protocol';

interface CrypticObservatoryProps {
  onClose: () => void;
}

type ObservatoryTab =
  | 'graph'
  | 'lanes'
  | 'prime_math'
  | 'quantum_manifold'
  | 'error_correction'
  | 'memory_ledger'
  | 'tests_polyglot'
  | 'dragon_terminal';

const BROWSER_DEFAULT_POLYGLOT: PolyglotProviderCapability[] = [
  {
    language: 'TypeScript/JavaScript',
    providerId: 'ae.axs.ts.browser',
    available: true,
    executionContext: 'browser_native',
    version: 'ES2022 / V8',
    packageManager: 'npm / bun',
    note: 'Active in-browser execution kernel for AE.MATH.UNIFIED, SHA-256d, BLAKE2b, Scrypt, GF(256).',
  },
  {
    language: 'Python',
    providerId: 'ae.axs.py.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'pip / uv',
    note: 'Awaiting host capability probe (/api/cryptic/capabilities).',
  },
  {
    language: 'Rust',
    providerId: 'ae.axs.rs.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'cargo',
    note: 'Awaiting host capability probe.',
  },
  {
    language: 'Go',
    providerId: 'ae.axs.go.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'go mod',
    note: 'Awaiting host capability probe.',
  },
  {
    language: 'Bash',
    providerId: 'ae.axs.sh.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'apt / brew',
    note: 'Awaiting host capability probe.',
  },
  {
    language: 'PowerShell',
    providerId: 'ae.axs.pwsh.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'PSResourceGet',
    note: 'Awaiting host capability probe.',
  },
  {
    language: 'Wolfram',
    providerId: 'ae.axs.wl.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'Paclet',
    note: 'Requires local Wolfram Engine / wolframscript license.',
  },
  {
    language: 'SQL',
    providerId: 'ae.axs.sql.host',
    available: false,
    executionContext: 'unavailable',
    version: null,
    packageManager: 'IndexedDB / sqlite3 / psql',
    note: 'Browser structured store uses IndexedDB; SQL host provider probed separately.',
  },
];

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const CrypticObservatory: React.FC<CrypticObservatoryProps> = ({ onClose }) => {
  const [snapshot, setSnapshot] = useState<KernelSnapshot>(() => crypticKernel.getSnapshot());
  const [activeTab, setActiveTab] = useState<ObservatoryTab>('graph');

  // Graph interaction state (pan, zoom, filters, node inspection)
  const [graphZoom, setGraphZoom] = useState(1);
  const [graphPan, setGraphPan] = useState({ x: 0, y: 0 });
  const [isDraggingGraph, setIsDraggingGraph] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('node-lane-L1');
  const [filterLane, setFilterLane] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);

  // Prime Tree, ARX & Reversible Geometry interactive state
  const [primeStepInput, setPrimeStepInput] = useState<number>(42);
  const [arxInputText, setArxInputText] = useState<string>('GRAND_SEED_POD:97152');
  const [arxResult, setArxResult] = useState<ArxTransformResult>(() =>
    verifyArx256Bidirectional(sha256(utf8ToBytes('GRAND_SEED_POD:97152')), 4)
  );
  const [geoReport, setGeoReport] = useState<GeometricRoundTripReport>(() =>
    verifyGeometricPipeline(
      [
        [1, 2, 3],
        [-2.5, 4.0, 1.25],
        [3.1, -1.7, 5.5],
        [0.5, 0.5, -2.0],
      ],
      [2, 1, 1],
      12
    )
  );
  const [spacetimeSample] = useState<SpacetimeDisplacement>(() =>
    computeSpacetimeDisplacement([0, 0, 0], [12, 5, 0], 1e-6, 1.0)
  );
  const candidateVerification = useMemo(() => verifyEightDigitCandidateCount(), []);
  const voidMatrix = useMemo(() => buildVoidMatrixLattice(), []);
  const primeRegistry = useMemo(
    () => buildReversiblePrimeRegistry(snapshot.primeConfig, 20),
    [snapshot.primeConfig]
  );

  // Sovereign Protocol / DragonTerminal state
  const [telemetry, setTelemetry] = useState<HostTelemetry>({
    hostname: 'dragonios.sovereign.node',
    osName: 'DragoniOS Darwin 24.3.0 (ARM64_T8112)',
    autonomyIndex: 94,
    isolationStatus: 'SOVEREIGN_ISOLATED',
    firewallState: 'ENFORCING',
    cryptStatus: 'MOUNTED_SECURE',
    blockedTelemetryCount: 1428,
  });
  const [cryptState, setCryptState] = useState<CryptState>({
    isCreated: true,
    isMounted: true,
    sizeMb: 4096,
    mountPoint: '/Volumes/Pandora',
    encryptionAlgorithm: 'AES-XTS-256 / APFS',
    allocatedBytes: 24 * 1024 * 1024,
    virtualFilesCount: 3,
    checksum: 'sha256:97152a8c4e1b0f32',
  });
  const [cryptConfig] = useState<CryptConfig>({
    bundleName: 'Pandora',
    fileSystem: 'APFS',
    sizeMb: 4096,
  });
  const [rules] = useState<FirewallRule[]>([
    { id: 'r1', name: 'Drop Apple Telemetry / Analytics', action: 'block', destination: '*.apple.com', protocol: 'TCP', isActive: true, raw: 'block drop proto tcp to *.apple.com' },
    { id: 'r2', name: 'Allow Local Loopback', action: 'allow', destination: 'lo0', protocol: 'ANY', isActive: true, raw: 'pass quick on lo0 all' },
    { id: 'r3', name: 'Allow HTTPS Secure Uplink', action: 'allow', destination: 'port 443', protocol: 'TCP', isActive: true, raw: 'pass out proto tcp from any to any port 443 flags S/SA keep state' },
  ]);
  const [vaultFiles] = useState<VaultFile[]>([
    { id: 'v1', name: 'SovereignSeal.ts', size: 14200, classification: 'TOP_SECRET', updatedAt: new Date().toISOString(), content: '// Sovereign protocol code' },
    { id: 'v2', name: 'PandoraMasterKey.bin', size: 512, classification: 'TOP_SECRET', updatedAt: new Date().toISOString(), content: '0x97152DEADBEEF...' },
    { id: 'v3', name: 'GitHubMirrorConfig.json', size: 2400, classification: 'CONFIDENTIAL', updatedAt: new Date().toISOString(), content: '{"mirrors": ["github.com/dragonios"]}' },
  ]);

  // Error correction interactive state
  const [ecPayloadText, setEcPayloadText] = useState<string>('GAIA-NEXUS-FABRIC');
  const [rsCorruptPos, setRsCorruptPos] = useState<string>('1,5,10');
  const [ldpcCorruptBits, setLdpcCorruptBits] = useState<string>('3,12');
  const [rsReport, setRsReport] = useState<ErrorCorrectionReport>(() =>
    runReedSolomonCycle(utf8ToBytes('GAIA-NEXUS-FABRIC'), 8, [1, 5, 10])
  );
  const [ldpcReport, setLdpcReport] = useState<ErrorCorrectionReport>(() =>
    runQcLdpcCycle(new Uint8Array([0xa5, 0x3c]), [3, 12])
  );

  // Memory ledger & tamper verification state
  const [ledgerQuery, setLedgerQuery] = useState('');
  const [ledgerVerifyMsg, setLedgerVerifyMsg] = useState<string | null>(null);
  const [genesisCheck, setGenesisCheck] = useState<{
    singleHex: string;
    doubleHex: string;
    verified: boolean;
  } | null>(null);

  // Acceptance tests & polyglot capabilities
  const [testReport, setTestReport] = useState<AcceptanceSuiteReport | null>(null);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [polyglotCaps, setPolyglotCaps] = useState<PolyglotProviderCapability[]>(BROWSER_DEFAULT_POLYGLOT);

  useEffect(() => {
    void crypticKernel.initialize();
    const unsub = crypticKernel.subscribe((snap) => {
      setSnapshot(snap);
    });

    // Verify historical Bitcoin Genesis fixture on mount
    void createBitcoinGenesisFixtureRecord(
      memoryFabric.providerName,
      memoryFabric.persistenceScope
    ).then((res) => {
      setGenesisCheck({
        singleHex: res.singleSha256DisplayHex,
        doubleHex: res.doubleSha256DisplayHex,
        verified: res.matchesHistoricalGenesis,
      });
    });

    // Probe real Node host capabilities via read-only /api/cryptic/capabilities
    void fetch('/api/cryptic/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.providers && Array.isArray(data.providers)) {
          setPolyglotCaps([BROWSER_DEFAULT_POLYGLOT[0], ...data.providers]);
        }
      })
      .catch(() => {
        // Leave browser-only capabilities honestly reported
      });

    return () => {
      unsub();
    };
  }, []);

  const filteredGraphNodes = useMemo(() => {
    return snapshot.graphNodes.filter((n) => {
      if (filterLane !== 'all' && n.lane && n.lane !== filterLane) return false;
      if (filterStatus !== 'all' && n.verificationStatus !== filterStatus) return false;
      return true;
    });
  }, [snapshot.graphNodes, filterLane, filterStatus]);

  const visibleNodeIds = useMemo(() => new Set(filteredGraphNodes.map((n) => n.id)), [filteredGraphNodes]);

  const filteredGraphEdges = useMemo(() => {
    return snapshot.graphEdges.filter(
      (e) => visibleNodeIds.has(e.sourceId) && visibleNodeIds.has(e.targetId)
    );
  }, [snapshot.graphEdges, visibleNodeIds]);

  const selectedNode: ObservatoryGraphNode | null = useMemo(() => {
    return snapshot.graphNodes.find((n) => n.id === selectedNodeId) ?? snapshot.graphNodes[0] ?? null;
  }, [snapshot.graphNodes, selectedNodeId]);

  const filteredEvents = useMemo(() => {
    const q = ledgerQuery.trim().toLowerCase();
    return snapshot.recentEvents.filter((ev) => {
      if (!q) return true;
      return `${ev.eventId} ${ev.computationId} ${ev.algorithmId} ${ev.lane} ${ev.displayHashHex} ${ev.receiptState}`
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.recentEvents, ledgerQuery]);

  const handleRunAcceptanceTests = async () => {
    setIsRunningTests(true);
    const report = await runAllAcceptanceTests();
    setTestReport(report);
    setIsRunningTests(false);
  };

  const handleRunArxTest = () => {
    setArxResult(verifyArx256Bidirectional(sha256(utf8ToBytes(arxInputText || 'SEED')), 4));
  };

  const handleRunErrorCorrection = () => {
    const rsIndices = rsCorruptPos
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0)
      .slice(0, 4);
    const ldpcBits = ldpcCorruptBits
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0 && n < 32)
      .slice(0, 3);

    const payloadBytes = utf8ToBytes(ecPayloadText || 'GAIA');
    try {
      setRsReport(runReedSolomonCycle(payloadBytes, 8, rsIndices));
    } catch (err: unknown) {
      setRsReport({
        ...rsReport,
        originalPreserved: false,
        minervaReverified: false,
        note: err instanceof Error ? err.message : String(err),
      });
    }
    setLdpcReport(runQcLdpcCycle(payloadBytes.subarray(0, 2), ldpcBits));
  };

  const handleVerifyEvent = async (ev: ComputationEventRecord, simulateTamper = false) => {
    const target = simulateTamper
      ? { ...ev, displayHashHex: 'deadbeef'.repeat(8) }
      : ev;
    const res = await verifyTransformationChain(target);
    if (simulateTamper) {
      setLedgerVerifyMsg(
        `Tamper test on ${ev.eventId}: tamperDetected=${res.tamperDetected} (sealMatch=${res.blake2bSealMatches}, hmacMatch=${res.hmacAuthMatches}). Original record untouched.`
      );
    } else {
      setLedgerVerifyMsg(
        `Verified ${ev.eventId}: digestMatch=${res.digestMatches}, blake2bSeal=${res.blake2bSealMatches}, hmacAuth=${res.hmacAuthMatches}, tamperDetected=${res.tamperDetected}.`
      );
    }
  };

  const handleSaveSnapshot = async () => {
    const snap = await crypticKernel.saveCurrentGraphSnapshot();
    setSnapshotNotice(`Saved ${snap.snapshotId} (${snapshot.persistenceScope})`);
    window.setTimeout(() => setSnapshotNotice(null), 3500);
  };

  const handleExportGraphJson = () => {
    const payload = JSON.stringify(
      {
        exportedAtIso: new Date().toISOString(),
        schemaVersion: '2.0.0',
        nodes: snapshot.graphNodes,
        edges: snapshot.graphEdges,
        throughput: snapshot.throughput,
      },
      null,
      2
    );
    downloadTextFile(`cryptic-graph-${Date.now()}.json`, payload, 'application/json');
  };

  const handleExportJsonl = () => {
    downloadTextFile(
      `cryptic-events-${Date.now()}.jsonl`,
      memoryFabric.exportEventsJsonl(snapshot.recentEvents),
      'application/x-ndjson'
    );
  };

  const handleExportCsv = () => {
    downloadTextFile(
      `cryptic-events-${Date.now()}.csv`,
      memoryFabric.exportEventsCsv(snapshot.recentEvents),
      'text/csv'
    );
  };

  const handleExportManifest = () => {
    const manifest = memoryFabric.generateIntegrityManifest(snapshot.recentEvents);
    downloadTextFile(
      `cryptic-integrity-manifest-${Date.now()}.json`,
      JSON.stringify(manifest, null, 2),
      'application/json'
    );
  };

  const primeFwd = traverseForwardResidue(snapshot.primeConfig, primeStepInput);
  const primeRev = traverseReverseResidue(snapshot.primeConfig, primeStepInput);
  const primeInv = invertForwardIndex(snapshot.primeConfig, primeFwd.index);
  const latestTick = snapshot.recentClockTicks[0] ?? null;
  const activeAdapter = MINING_ALGORITHM_REGISTRY[snapshot.algorithmId];

  const totalQueueDepth = Object.values(snapshot.adaptiveController.queues).reduce(
    (sum, q) => sum + q.depth,
    0
  );
  const coveragePct =
    (snapshot.throughput.uniqueCompleted / candidateVerification.computedQualifyingCount) * 100;
  const maxLaneResidual = Math.max(
    snapshot.lanes.L1.reconstructionResidual,
    snapshot.lanes.L2.reconstructionResidual,
    snapshot.lanes.L3.reconstructionResidual,
    snapshot.lanes.L4.reconstructionResidual
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#07090E] text-slate-100 flex flex-col overflow-hidden">
      {/* Top Telemetry Ribbon */}
      <header className="shrink-0 h-13 px-4 bg-[#0B0F19] border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Globe 3D</span>
          </button>

          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight text-white whitespace-nowrap truncate">
              CRYPTIC · GAIA/NEXUS Computational Observatory {CANONICAL_PRIME_ANCHOR.symbol}
            </h1>
            <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2 whitespace-nowrap">
              <span>AE.SL6.DUALTRACE.4P</span>
              <span aria-hidden="true">·</span>
              <span>M=97152 / m=1518</span>
              <span aria-hidden="true">·</span>
              <span>Storage: {snapshot.storageProvider} ({snapshot.persistenceScope})</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="cryptic-algo-select" className="sr-only">
            Mining algorithm adapter
          </label>
          <select
            id="cryptic-algo-select"
            value={snapshot.algorithmId}
            onChange={(e) => crypticKernel.setAlgorithm(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono rounded-md px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
          >
            {Object.values(MINING_ALGORITHM_REGISTRY).map((alg) => (
              <option key={alg.algorithmId} value={alg.algorithmId}>
                {alg.displayName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => (snapshot.running ? crypticKernel.stop() : crypticKernel.start())}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              snapshot.running
                ? 'bg-amber-600 hover:bg-amber-500 text-slate-950'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
          >
            {snapshot.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{snapshot.running ? 'Pause' : 'Start'}</span>
          </button>

          <button
            type="button"
            onClick={() => void crypticKernel.executeSingleTick()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <StepForward className="w-3.5 h-3.5 text-cyan-400" />
            <span>Step Tick</span>
          </button>

          <button
            type="button"
            onClick={() => void crypticKernel.reset()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* Honest Adapter / Kernel Boundary Banner when needed */}
      {(snapshot.lastKernelError || activeAdapter?.implementationStatus !== 'implemented_verified') && (
        <div className="shrink-0 px-4 py-2 bg-amber-950/60 border-b border-amber-800/70 text-xs text-amber-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {snapshot.lastKernelError ?? activeAdapter?.statusNote}
            </span>
          </div>
          <span className="font-mono text-[11px] text-amber-300 whitespace-nowrap">
            Status: {activeAdapter?.implementationStatus}
          </span>
        </div>
      )}

      {/* 12-Metric Unified Real-Telemetry Strip */}
      <section
        aria-label="Live Kernel Telemetry"
        className="shrink-0 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 border-b border-slate-800 bg-[#0B0F19]"
      >
        {[
          {
            label: 'Unique Hashes',
            value: snapshot.throughput.uniqueCompleted.toLocaleString(),
            unit: 'evals',
            sub: `dup ${snapshot.throughput.duplicateCandidates}`,
          },
          {
            label: 'Shadow Checks',
            value: snapshot.throughput.shadowVerifications.toLocaleString(),
            unit: 'verif',
            sub: 'excluded from unique',
          },
          {
            label: 'Unique Rate',
            value: snapshot.throughput.uniqueHashRatePerSec.toFixed(1),
            unit: 'H/s',
            sub: `${snapshot.throughput.elapsedSeconds.toFixed(2)}s active`,
          },
          {
            label: 'CPU / GPU',
            value: `${latestTick ? latestTick.cpuUtilizationPct.toFixed(0) : '0'}%`,
            unit: 'GPU N/A',
            sub: `batch ${snapshot.adaptiveController.batchSizePerTick}`,
          },
          {
            label: 'Queue Depth',
            value: String(totalQueueDepth),
            unit: '5 queues',
            sub: snapshot.adaptiveController.phase,
          },
          {
            label: 'Coverage',
            value: `${coveragePct.toFixed(6)}%`,
            unit: 'of 26.08M',
            sub: 'gcd(x,1518)=1',
          },
          {
            label: 'Prime Cursor',
            value: String(snapshot.primeCursorStep % snapshot.primeConfig.phi),
            unit: '/ 28160',
            sub: `u=${snapshot.currentPrimeResidue}`,
          },
          {
            label: 'Lane Residual',
            value: String(maxLaneResidual),
            unit: 'max Δ',
            sub: snapshot.lanes.L1.midpointComparisonStatus,
          },
          {
            label: 'Error Corr.',
            value: String(snapshot.errorCorrectionStats.correctedTotal),
            unit: `${snapshot.errorCorrectionStats.runs} runs`,
            sub: snapshot.errorCorrectionStats.allReverified ? 'Minerva OK' : 'Check',
          },
          {
            label: 'Receipts',
            value: String(snapshot.recentReceipts.length),
            unit: 'sealed',
            sub: snapshot.recentReceipts[0]?.lifecycleState ?? 'IDLE',
          },
          {
            label: 'Clock Jitter',
            value: latestTick ? `${(latestTick.jitterNs / 1_000_000).toFixed(2)}` : '0.00',
            unit: 'ms',
            sub: `T=100µs nominal`,
          },
          {
            label: '8 MiB Fabric',
            value: `${(snapshot.chunkFabric.totalAllocatedBytes / 1048576).toFixed(0)} MiB`,
            unit: `${snapshot.chunkFabric.totalVerifiedBytes}B ver`,
            sub: snapshot.persistenceScope,
          },
        ].map((m) => (
          <div
            key={m.label}
            className="px-3 py-2 border-r border-b xl:border-b-0 border-slate-800/80 last:border-r-0"
          >
            <div className="text-[10px] font-medium text-slate-400 truncate">{m.label}</div>
            <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-sm font-semibold text-white">{m.value}</span>
              <span className="text-[10px] text-cyan-400 truncate">{m.unit}</span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 truncate">{m.sub}</div>
          </div>
        ))}
      </section>

      {/* Sub-navigation Tabs */}
      <nav className="shrink-0 px-4 py-2 bg-[#07090E] border-b border-slate-800 flex items-center justify-between gap-4 overflow-x-auto">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {(
            [
              ['graph', 'Computation Graph'],
              ['lanes', 'Four-Lane DualTrace & 8 MiB'],
              ['prime_math', 'Prime Tree & Math Fabric'],
              ['quantum_manifold', 'Quantum Manifold Ψ(k) & W₁₆'],
              ['error_correction', 'TCCO Error Correction'],
              ['memory_ledger', 'Memory Fabric & Receipts'],
              ['tests_polyglot', 'Acceptance Tests & Polyglot'],
              ['dragon_terminal', 'Dragon Terminal & GitHub Hub'],
            ] as [ObservatoryTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs">
          {snapshotNotice && (
            <span className="font-mono text-emerald-400 text-[11px]">{snapshotNotice}</span>
          )}
          <button
            type="button"
            onClick={() => void handleSaveSnapshot()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <span>Save Snapshot</span>
          </button>
          <button
            type="button"
            onClick={handleExportGraphJson}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Graph JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJsonl}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Event JSONL</span>
          </button>
        </div>
      </nav>

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto p-4">
        {/* ================================================================
            TAB 1: COMPUTATION GRAPH & NODE INSPECTOR
           ================================================================ */}
        {activeTab === 'graph' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-[520px]">
            {/* Interactive Graph Stage */}
            <div className="lg:col-span-8 flex flex-col bg-[#0E1420] border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">Live Kernel Computation Graph</span>
                  <span className="font-mono text-slate-400">
                    {filteredGraphNodes.length} nodes · {filteredGraphEdges.length} edges
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={filterLane}
                    onChange={(e) => setFilterLane(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
                  >
                    <option value="all">All Lanes</option>
                    <option value="L1">Lane L1</option>
                    <option value="L2">Lane L2</option>
                    <option value="L3">Lane L3</option>
                    <option value="L4">Lane L4</option>
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
                  >
                    <option value="all">All Status</option>
                    <option value="verified">Verified</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setGraphZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                    title="Zoom in"
                    className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGraphZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                    title="Zoom out"
                    className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGraphZoom(1);
                      setGraphPan({ x: 0, y: 0 });
                    }}
                    title="Reset view"
                    className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div
                className="flex-1 relative bg-[#07090E] cursor-grab active:cursor-grabbing select-none overflow-hidden min-h-[380px]"
                onMouseDown={(e) => {
                  setIsDraggingGraph(true);
                  dragOriginRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    panX: graphPan.x,
                    panY: graphPan.y,
                  };
                }}
                onMouseMove={(e) => {
                  if (!isDraggingGraph || !dragOriginRef.current) return;
                  setGraphPan({
                    x: dragOriginRef.current.panX + (e.clientX - dragOriginRef.current.x),
                    y: dragOriginRef.current.panY + (e.clientY - dragOriginRef.current.y),
                  });
                }}
                onMouseUp={() => setIsDraggingGraph(false)}
                onMouseLeave={() => setIsDraggingGraph(false)}
              >
                <svg className="w-full h-full" viewBox="0 0 920 400">
                  <defs>
                    <pattern id="crypticGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1e293b" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="920" height="400" fill="url(#crypticGrid)" />

                  <g transform={`translate(${graphPan.x}, ${graphPan.y}) scale(${graphZoom})`}>
                    {/* Edges */}
                    {filteredGraphEdges.map((edge) => {
                      const src = filteredGraphNodes.find((n) => n.id === edge.sourceId);
                      const dst = filteredGraphNodes.find((n) => n.id === edge.targetId);
                      if (!src || !dst) return null;
                      const isShadow = edge.kind === 'shadow_verification';
                      const mx = (src.x + dst.x) / 2;
                      const my = (src.y + dst.y) / 2;
                      return (
                        <g key={edge.id}>
                          <line
                            x1={src.x}
                            y1={src.y}
                            x2={dst.x}
                            y2={dst.y}
                            stroke={isShadow ? '#f59e0b' : '#06b6d4'}
                            strokeOpacity={isShadow ? 0.8 : 0.45}
                            strokeWidth={isShadow ? 2 : 1.4}
                            strokeDasharray={isShadow ? '4 3' : undefined}
                          />
                          {edge.label && (
                            <text
                              x={mx}
                              y={my - 4}
                              textAnchor="middle"
                              fill="#94a3b8"
                              fontSize="9"
                              fontFamily="monospace"
                            >
                              {edge.label}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Nodes */}
                    {filteredGraphNodes.map((node) => {
                      const isSelected = selectedNode?.id === node.id;
                      const strokeColor =
                        node.verificationStatus === 'failed'
                          ? '#f43f5e'
                          : isSelected
                          ? '#06b6d4'
                          : node.kind === 'receipt'
                          ? '#10b981'
                          : node.kind === 'error_correction'
                          ? '#f59e0b'
                          : '#334155';
                      return (
                        <g
                          key={node.id}
                          transform={`translate(${node.x - 86}, ${node.y - 24})`}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNodeId(node.id);
                          }}
                        >
                          <rect
                            width="172"
                            height="48"
                            rx="6"
                            fill="#0f172a"
                            stroke={strokeColor}
                            strokeWidth={isSelected ? 2 : 1}
                          />
                          <text
                            x="10"
                            y="19"
                            fill="#f8fafc"
                            fontSize="10.5"
                            fontWeight="600"
                            fontFamily="monospace"
                          >
                            {node.label.slice(0, 22)}
                          </text>
                          <text
                            x="10"
                            y="35"
                            fill="#94a3b8"
                            fontSize="8.8"
                            fontFamily="monospace"
                          >
                            {node.sublabel.slice(0, 26)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              {/* Statistical Estimate Footer (honestly labeled as statistical, never guaranteed) */}
              <div className="px-3 py-2 border-t border-slate-800 bg-[#0B0F19] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span>
                  Statistical Estimate (non-guaranteed): p={snapshot.throughput.singleAttemptProbability.toExponential(3)} · P(n)={(snapshot.throughput.cumulativeSuccessProbability * 100).toFixed(4)}%
                </span>
                <span>
                  t₅₀={snapshot.throughput.estimatedSecondsTo50Pct !== null ? `${snapshot.throughput.estimatedSecondsTo50Pct.toExponential(2)}s` : 'N/A'} · t₉₀={snapshot.throughput.estimatedSecondsTo90Pct !== null ? `${snapshot.throughput.estimatedSecondsTo90Pct.toExponential(2)}s` : 'N/A'}
                </span>
              </div>
            </div>

            {/* Right Inspector Column */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              {/* Selected Node / Receipt Inspector */}
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-white">Node & Evidence Inspector</h2>
                  <span className="font-mono text-[11px] text-cyan-400">
                    {selectedNode?.kind ?? 'none'}
                  </span>
                </div>
                {selectedNode ? (
                  <>
                    <div className="text-xs font-mono text-slate-200">{selectedNode.label}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Status: {selectedNode.verificationStatus}
                      {selectedNode.lane ? ` · Lane ${selectedNode.lane}` : ''}
                    </div>
                    <pre className="mt-1 p-2.5 bg-[#07090E] border border-slate-800 rounded text-[10.5px] font-mono text-slate-300 overflow-auto max-h-52">
                      {JSON.stringify(selectedNode.payload, null, 2)}
                    </pre>
                  </>
                ) : (
                  <p className="text-xs text-slate-400">Select a graph node to inspect kernel payload.</p>
                )}
              </div>

              {/* Paired-Lane Comparison (L1<->L2, L3<->L4) */}
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5 flex flex-col gap-2.5">
                <h2 className="text-xs font-semibold text-white">Paired-Lane Verification Status</h2>
                {(
                  [
                    ['Pair A (Forward Auto / Reverse Shadow)', snapshot.lanes.L1, snapshot.lanes.L2],
                    ['Pair B (Reverse Auto / Forward Shadow)', snapshot.lanes.L3, snapshot.lanes.L4],
                  ] as const
                ).map(([title, autoLane, shadowLane]) => (
                  <div key={title} className="p-2.5 bg-[#07090E] border border-slate-800 rounded text-[11px] font-mono">
                    <div className="text-slate-300 font-semibold">{title}</div>
                    <div className="mt-1 grid grid-cols-2 gap-2 text-slate-400">
                      <div>
                        {autoLane.laneId} ({autoLane.order}): cur {autoLane.cursor.toLocaleString()} · f={autoLane.fractionalCheckpoint.toFixed(1)}
                      </div>
                      <div>
                        {shadowLane.laneId} ({shadowLane.order}): chk {shadowLane.shadowEvaluations} · Δ={shadowLane.reconstructionResidual}
                      </div>
                    </div>
                    <div className="mt-1 text-[10px] text-cyan-400">
                      Midpoint 0.5 comparison: {shadowLane.midpointComparisonStatus} · Whole cycles: {autoLane.wholeCycleCount}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 2: FOUR-LANE DUALTRACE, 8 MiB CHUNK FABRIC & BELLMAN CLOCK
           ================================================================ */}
        {activeTab === 'lanes' && (
          <div className="flex flex-col gap-4">
            {/* 4-Lane Matrix */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {(['L1', 'L2', 'L3', 'L4'] as const).map((laneId) => {
                const l = snapshot.lanes[laneId];
                const ch = snapshot.chunkFabric.lanes[laneId];
                return (
                  <div
                    key={laneId}
                    className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5 flex flex-col gap-2 font-mono text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {l.laneId} · {l.role === 'automation' ? 'Automation' : 'Shadow Verify'}
                      </span>
                      <span className="text-cyan-400 text-[11px]">Order {l.order}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Paired: {l.pairedLaneId} · Polarity: {l.polarity > 0 ? '+1' : '-1'} · State: {l.completionStatus}
                    </div>
                    <div className="grid grid-cols-2 gap-y-1 text-[11px] tabular-nums pt-1 border-t border-slate-800">
                      <span className="text-slate-400">Cursor</span>
                      <span className="text-right text-slate-100">{l.cursor.toLocaleString()}</span>
                      <span className="text-slate-400">Fractional Ckpt</span>
                      <span className="text-right text-amber-300">{l.fractionalCheckpoint.toFixed(1)}</span>
                      <span className="text-slate-400">Whole Cycles</span>
                      <span className="text-right text-slate-100">{l.wholeCycleCount}</span>
                      <span className="text-slate-400">Residual</span>
                      <span className="text-right text-emerald-400">{l.reconstructionResidual}</span>
                      <span className="text-slate-400">Unique / Shadow</span>
                      <span className="text-right text-slate-100">
                        {l.uniqueEvaluations} / {l.shadowEvaluations}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 space-y-0.5">
                      <div>
                        Chunk [{ch.byteOffsetStart.toLocaleString()}..{ch.byteOffsetEnd.toLocaleString()}) · 2,000,000 + 97,152 B
                      </div>
                      <div>
                        Allocated: {ch.allocatedBytes.toLocaleString()} B · Written: {ch.writtenBytes} B · Verified: {ch.verifiedBytes} B
                      </div>
                      <div className="truncate text-slate-500">
                        SHA-256: {ch.checksumSha256Hex ?? 'unwritten'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Non-Overlapping Leases + Bellman Adaptive Queues */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5">
                <h2 className="text-xs font-semibold text-white mb-2">
                  Non-Overlapping Candidate Leases & 8 MiB Accounting
                </h2>
                <div className="text-[11px] font-mono text-slate-400 mb-3">
                  8 MiB Reserved: {snapshot.chunkFabric.totalReservedBytes.toLocaleString()} B · Allocated: {snapshot.chunkFabric.totalAllocatedBytes.toLocaleString()} B · All Bytes Accounted Once: {String(snapshot.chunkFabric.allBytesAccountedOnce)}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] font-mono tabular-nums text-left">
                    <thead className="text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-1.5 pr-2">Lease</th>
                        <th className="py-1.5 pr-2">Lane</th>
                        <th className="py-1.5 pr-2">Range</th>
                        <th className="py-1.5 pr-2">Done</th>
                        <th className="py-1.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {snapshot.leases.slice(0, 8).map((ls) => (
                        <tr key={ls.leaseId}>
                          <td className="py-1.5 pr-2 text-slate-200">{ls.leaseId}</td>
                          <td className="py-1.5 pr-2 text-cyan-400">{ls.lane}</td>
                          <td className="py-1.5 pr-2 text-slate-300">
                            {ls.rangeStart.toLocaleString()}–{ls.rangeEnd.toLocaleString()}
                          </td>
                          <td className="py-1.5 pr-2 text-slate-200">{ls.completedCount}</td>
                          <td className="py-1.5 text-emerald-400">{ls.completionStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bellman Adaptive I/O & HCCGN Clock */}
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-white">
                    AE.BELLMAN.ADAPTIVE.IO & HCCGN Universal Clock
                  </h2>
                  <span className="font-mono text-[11px] text-amber-300">
                    Phase: {snapshot.adaptiveController.phase}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {snapshot.adaptiveController.lastDecisionReason}
                </div>

                <div className="grid grid-cols-5 gap-2 text-[11px] font-mono tabular-nums">
                  {Object.values(snapshot.adaptiveController.queues).map((q) => (
                    <div key={q.queue} className="p-2 bg-[#07090E] border border-slate-800 rounded">
                      <div className="text-slate-400 uppercase">{q.queue}</div>
                      <div className="text-white font-semibold mt-0.5">
                        {q.depth}/{q.capacity}
                      </div>
                      <div className="text-[10px] text-slate-500">done {q.completed}</div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-800 pt-2">
                  <div className="text-[11px] font-mono text-slate-300 mb-1.5">
                    5-Interval Solver Windows (Nominal T=100,000 ns · S=500,000 ns · Monotonic HRTime)
                  </div>
                  {snapshot.recentSolverWindows.length === 0 ? (
                    <div className="text-xs text-slate-500">Run 5 ticks to emit the first 5-interval solver window snapshot.</div>
                  ) : (
                    <div className="space-y-1 text-[11px] font-mono tabular-nums">
                      {snapshot.recentSolverWindows.slice(0, 4).map((w) => (
                        <div
                          key={w.windowIndex}
                          className="flex items-center justify-between px-2 py-1 bg-[#07090E] border border-slate-800 rounded"
                        >
                          <span className="text-cyan-400">Win #{w.windowIndex}</span>
                          <span>dur {(w.measuredWindowNs / 1e6).toFixed(2)} ms</span>
                          <span>mean jitter {(w.meanJitterNs / 1e6).toFixed(2)} ms</span>
                          <span>unique {w.completedUniqueOps}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 3: PRIME TREE, 8-DIGIT CANDIDATE FABRIC, VOID MATRIX & ARX
           ================================================================ */}
        {activeTab === 'prime_math' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Canonical Prime Anchor & Reversible Traversal */}
            <div className="lg:col-span-6 bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
              <h2 className="text-xs font-semibold text-white">
                Canonical Prime Anchor ({CANONICAL_PRIME_ANCHOR.anchor} {CANONICAL_PRIME_ANCHOR.symbol})
              </h2>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums bg-[#07090E] border border-slate-800 p-3 rounded">
                <div>Primary: 97,152 = 2⁷·3·11·23</div>
                <div>φ(97,152) = 28,160</div>
                <div>Compact: 1,518 = 2·3·11·23</div>
                <div>φ(1,518) = 440</div>
                <div className="col-span-2 text-emerald-400">
                  Verified [10,000,000..99,999,999] coprime count: {candidateVerification.computedQualifyingCount.toLocaleString()} (90 disjoint partitions reconciled)
                </div>
              </div>

              {/* Interactive Reversible Stride Verification */}
              <div className="p-3 bg-[#07090E] border border-slate-800 rounded space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    Reversible Stride s={snapshot.primeConfig.stride} · s⁻¹={snapshot.primeConfig.strideInverse} (mod 28160)
                  </span>
                  <span className="text-emerald-400">
                    s·s⁻¹ ≡ 1: {String(snapshot.primeConfig.strideInverseVerified)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <label htmlFor="prime-step-k" className="text-slate-400">
                    Step k:
                  </label>
                  <input
                    id="prime-step-k"
                    type="number"
                    min={0}
                    max={28159}
                    value={primeStepInput}
                    onChange={(e) => setPrimeStepInput(Math.max(0, Math.min(28159, Number(e.target.value) || 0)))}
                    className="w-28 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
                  />
                  <span className="text-cyan-400">
                    F(k)=U[{primeFwd.index}]={primeFwd.residue}
                  </span>
                  <span className="text-amber-300">
                    R(k)=U[{primeRev.index}]={primeRev.residue}
                  </span>
                  <span className="text-emerald-400">
                    F⁻¹={primeInv} ({primeInv === primeStepInput ? 'EXACT' : 'ERR'})
                  </span>
                </div>
              </div>

              {/* Reversible Prime Registry Sample */}
              <div className="max-h-56 overflow-y-auto border border-slate-800 rounded">
                <table className="w-full text-[11px] font-mono tabular-nums text-left">
                  <thead className="bg-[#0B0F19] text-slate-400 sticky top-0">
                    <tr>
                      <th className="p-1.5">ID</th>
                      <th className="p-1.5">Value</th>
                      <th className="p-1.5">Idx k / Inv</th>
                      <th className="p-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {primeRegistry.slice(0, 16).map((pr) => (
                      <tr key={pr.primeId}>
                        <td className="p-1.5 text-slate-300">{pr.primeId}</td>
                        <td className="p-1.5 text-white">{pr.value}</td>
                        <td className="p-1.5 text-cyan-400">
                          {pr.selectionIndex} / {pr.inverseIndex}
                        </td>
                        <td className="p-1.5 text-slate-400">
                          {pr.status} {pr.omissionReason ? `(${pr.omissionReason.slice(0, 26)})` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ARX-256 Bidirectional, Minerva Inverse, Void Matrix V_5 & Reversible Geometry */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              {/* AE.ARX.256.BIDIRECTIONAL */}
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <h2 className="font-sans font-semibold text-white">
                    AE.ARX.256.BIDIRECTIONAL & AE.MINERVA.UNBOUND.INVERSE
                  </h2>
                  <span className="text-emerald-400">
                    F⁻¹(F(S))=S: {String(arxResult.roundTripExact)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={arxInputText}
                    onChange={(e) => setArxInputText(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={handleRunArxTest}
                    className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-sans font-medium rounded"
                  >
                    Verify Bijection
                  </button>
                </div>
                <div className="bg-[#07090E] border border-slate-800 p-2.5 rounded space-y-1 text-[10.5px] text-slate-300 break-all">
                  <div>In : {arxResult.inputHex}</div>
                  <div>Fwd: {arxResult.forwardHex}</div>
                  <div>Rev: {arxResult.reversedHex}</div>
                  <div className="text-slate-500">{arxResult.disclaimer}</div>
                </div>
              </div>

              {/* Void Matrix V_5 & Reversible Geometric Pipeline */}
              <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs font-mono">
                <h2 className="font-sans font-semibold text-white">
                  Void Matrix V₅ Lattice & Reversible Sphere Inversion
                </h2>
                <div className="grid grid-cols-3 gap-2 bg-[#07090E] border border-slate-800 p-2.5 rounded tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-400">Nodes (5⁴)</div>
                    <div className="text-sm text-white font-semibold">{voidMatrix.nodes.length}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Nearest Edges</div>
                    <div className="text-sm text-white font-semibold">{voidMatrix.edges.length}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Origin ID (0,0,0,0)</div>
                    <div className="text-sm text-cyan-400 font-semibold">{voidMatrix.originId}</div>
                  </div>
                </div>
                <div className="bg-[#07090E] border border-slate-800 p-2.5 rounded text-[11px] space-y-1 text-slate-300">
                  <div>
                    D = diag(2⁻², 3⁻¹, 5⁻¹) · R = {geoReport.inversionRadius} · Valid vertices: {geoReport.validVertexCount}/{geoReport.vertexCount}
                  </div>
                  <div className="text-emerald-400">
                    Max round-trip error: {geoReport.maxRoundTripError.toExponential(3)} · Source immutable: {String(geoReport.immutableSourcePreserved)}
                  </div>
                  <div className="text-slate-400">
                    4D Telemetry (scale {spacetimeSample.spatialScaleMetersPerUnit} m/u): d_space={spacetimeSample.spatialDistanceMeters.toFixed(2)} m · s²={spacetimeSample.minkowskiIntervalSq.toExponential(3)} m² ({spacetimeSample.intervalClass})
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 4: TCCO ERROR CORRECTION (REED-SOLOMON GF(256) & QC-LDPC)
           ================================================================ */}
        {activeTab === 'error_correction' && (
          <div className="flex flex-col gap-4">
            <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-wrap items-end gap-3 text-xs">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-slate-400 mb-1">Source Payload</label>
                <input
                  type="text"
                  value={ecPayloadText}
                  onChange={(e) => setEcPayloadText(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-white"
                />
              </div>
              <div className="w-44">
                <label className="block text-slate-400 mb-1">RS Corrupt Byte Indices</label>
                <input
                  type="text"
                  value={rsCorruptPos}
                  onChange={(e) => setRsCorruptPos(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-white"
                />
              </div>
              <div className="w-44">
                <label className="block text-slate-400 mb-1">QC-LDPC Bit Flip Indices</label>
                <input
                  type="text"
                  value={ldpcCorruptBits}
                  onChange={(e) => setLdpcCorruptBits(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleRunErrorCorrection}
                className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded"
              >
                Encode, Corrupt & Re-Verify
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[rsReport, ldpcReport].map((rep) => (
                <div
                  key={rep.scheme}
                  className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 font-mono text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-sans font-semibold text-white">{rep.scheme}</h2>
                    <span
                      className={
                        rep.originalPreserved && rep.minervaReverified
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }
                    >
                      {rep.originalPreserved && rep.minervaReverified ? 'VERIFIED' : 'CHECK FAILED'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">{rep.note}</div>
                  <div className="grid grid-cols-2 gap-2 bg-[#07090E] border border-slate-800 p-2.5 rounded text-[11px]">
                    <div>Syndrome != 0 before: {String(rep.syndromeNonZeroBefore)}</div>
                    <div>Syndrome == 0 after: {String(rep.syndromeZeroAfter)}</div>
                    <div>Injected: [{rep.injectedErrorPositions.join(', ')}]</div>
                    <div>Corrected: [{rep.detectedErrorPositions.join(', ')}]</div>
                    <div>Original Preserved: {String(rep.originalPreserved)}</div>
                    <div>Minerva Re-verified: {String(rep.minervaReverified)}</div>
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 p-2.5 rounded text-[10.5px] text-slate-300 break-all space-y-1">
                    <div>Orig: {rep.originalHex}</div>
                    <div>Enc : {rep.encodedHex}</div>
                    <div>Corr: {rep.corruptedHex}</div>
                    <div>Fix : {rep.correctedHex}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 5: MEMORY FABRIC, GENESIS FIXTURE & RECEIPT LEDGER
           ================================================================ */}
        {activeTab === 'memory_ledger' && (
          <div className="flex flex-col gap-4">
            {/* Historical Bitcoin Genesis Fixture */}
            <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 text-xs font-mono space-y-1.5">
              <div className="flex items-center justify-between">
                <h2 className="font-sans font-semibold text-white">
                  Historical Test Fixture · Bitcoin Genesis Block #0 (2009-01-03)
                </h2>
                <span className={genesisCheck?.verified ? 'text-emerald-400' : 'text-amber-300'}>
                  {genesisCheck?.verified ? 'SHA-256d MATCH VERIFIED' : 'Checking...'}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 break-all">
                SHA-256d (Display BE): {genesisCheck?.doubleHex ?? '...'}
              </div>
              <div className="text-[11px] text-slate-500 break-all">
                Expected Block #0 ID : {BITCOIN_GENESIS_EXPECTED_HASH}
              </div>
              <div className="text-[11px] text-slate-500 break-all">
                Single SHA-256 (diff): {genesisCheck?.singleHex ?? '...'}
              </div>
            </div>

            {/* Search & Export Toolbar */}
            <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={ledgerQuery}
                  onChange={(e) => setLedgerQuery(e.target.value)}
                  placeholder="Filter event ID, hash, lane, algorithm..."
                  className="w-72 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-white"
                />
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleExportJsonl}
                    className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    Export JSONL
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportManifest}
                    className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300"
                  >
                    Integrity Manifest
                  </button>
                </div>
              </div>

              {ledgerVerifyMsg && (
                <div className="p-2.5 bg-[#07090E] border border-cyan-800/70 rounded text-[11px] font-mono text-cyan-200">
                  {ledgerVerifyMsg}
                </div>
              )}

              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-[11px] font-mono tabular-nums text-left">
                  <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-[#0E1420]">
                    <tr>
                      <th className="py-1.5 pr-2">Event ID</th>
                      <th className="py-1.5 pr-2">Algo / Lane</th>
                      <th className="py-1.5 pr-2">Display Hash</th>
                      <th className="py-1.5 pr-2">Lifecycle / Scope</th>
                      <th className="py-1.5">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredEvents.slice(0, 40).map((ev) => (
                      <tr key={ev.eventId}>
                        <td className="py-1.5 pr-2 text-slate-200">{ev.eventId}</td>
                        <td className="py-1.5 pr-2 text-cyan-400">
                          {ev.algorithmId} · {ev.lane}
                        </td>
                        <td className="py-1.5 pr-2 text-slate-300">{ev.displayHashHex.slice(0, 22)}...</td>
                        <td className="py-1.5 pr-2 text-slate-300">
                          {ev.receiptState} · {ev.persistenceScope}
                        </td>
                        <td className="py-1.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleVerifyEvent(ev, false)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[10px]"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleVerifyEvent(ev, true)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px]"
                          >
                            Test Tamper
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 6: ACCEPTANCE TESTS & AE.AXS.POLYGLOT CAPABILITIES
           ================================================================ */}
        {activeTab === 'tests_polyglot' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Acceptance Test Runner */}
            <div className="lg:col-span-7 bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-semibold text-white">
                    Acceptance Test Suite (Sections 29–33)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Executes live mathematical, cryptographic, four-lane clock, error-correction, and IndexedDB integrity tests.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRunningTests}
                  onClick={() => void handleRunAcceptanceTests()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {isRunningTests ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>{isRunningTests ? 'Running...' : 'Run Acceptance Tests'}</span>
                </button>
              </div>

              {testReport ? (
                <>
                  <div className="p-2.5 bg-[#07090E] border border-slate-800 rounded flex items-center justify-between text-xs font-mono">
                    <span className={testReport.failedTests === 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      Passed: {testReport.passedTests} / {testReport.totalTests} · Failed: {testReport.failedTests}
                    </span>
                    <span className="text-slate-400">
                      Total: {testReport.totalDurationMs.toFixed(2)} ms
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                    {testReport.results.map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 bg-[#07090E] border border-slate-800 rounded text-[11px] font-mono"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-slate-100 font-semibold">
                            {r.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            )}
                            <span>
                              {r.id} · {r.name}
                            </span>
                          </div>
                          <span className="text-slate-500 shrink-0">{r.durationMs} ms</span>
                        </div>
                        <div className="mt-1 text-slate-400">Actual: {r.actual}</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 bg-[#07090E] border border-slate-800 rounded">
                  Click &quot;Run Acceptance Tests&quot; to execute all 16 real verification checks across Mathematics, Mining, Clock/DualTrace, Error Correction, and Storage Receipts.
                </div>
              )}
            </div>

            {/* AE.AXS.POLYGLOT Capability Discovery */}
            <div className="lg:col-span-5 bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
              <div>
                <h2 className="text-xs font-semibold text-white">
                  AE.AXS.POLYGLOT · Runtime Capability Discovery
                </h2>
                <p className="text-[11px] text-slate-400">
                  Read-only capability discovery across browser and host providers. Arbitrary shell command execution is disabled.
                </p>
              </div>
              <div className="space-y-1.5">
                {polyglotCaps.map((cap) => (
                  <div
                    key={cap.providerId}
                    className="p-2.5 bg-[#07090E] border border-slate-800 rounded text-[11px] font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-100 font-semibold">{cap.language}</span>
                      <span className={cap.available ? 'text-emerald-400' : 'text-slate-500'}>
                        {cap.available ? `AVAILABLE (${cap.executionContext})` : 'UNAVAILABLE'}
                      </span>
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      Pkg: {cap.packageManager} · Ver: {cap.version ?? 'none'}
                    </div>
                    <div className="text-slate-500 mt-0.5">{cap.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB: QUANTUM MANIFOLD, GROVER AMPLITUDE ROTATIONS & W16 FRAMING
           ================================================================ */}
        {activeTab === 'quantum_manifold' && <QuantumManifoldInspector />}

        {/* ================================================================
            TAB: DRAGON TERMINAL & GITHUB HUB
           ================================================================ */}
        {activeTab === 'dragon_terminal' && (
          <div className="h-full min-h-[580px]">
            <DragonTerminal
              telemetry={telemetry}
              setTelemetry={setTelemetry}
              cryptState={cryptState}
              setCryptState={setCryptState}
              cryptConfig={cryptConfig}
              rules={rules}
              vaultFiles={vaultFiles}
              onTriggerProtocol={(mode) => {
                setTelemetry((prev) => ({
                  ...prev,
                  isolationStatus: 'SOVEREIGN_ISOLATED',
                  firewallState: 'ENFORCING',
                  cryptStatus: 'MOUNTED_SECURE',
                  blockedTelemetryCount: prev.blockedTelemetryCount + (mode === 'fast' ? 50 : 15),
                }));
              }}
              addLog={(_entry) => {
                // telemetry log
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
};
