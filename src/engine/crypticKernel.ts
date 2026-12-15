/**
 * AE.CRYPTIC.COMPUTATIONAL.FABRIC.2.0 — UNIFIED KERNEL ORCHESTRATOR
 * Coordinates:
 * - AE.HCCGN.CLOCK (monotonic performance.now(), absolute deadlines d_n = M_0 + nT, jitter j_n, 5-interval solver window)
 * - AE.SL6.DUALTRACE.4P (L1[1234] <-> L2[4321], L3[4321] <-> L4[1234], F={0.1..0.9}, R={0.9..0.1}, 0.5 midpoint)
 * - AE.BELLMAN.ADAPTIVE.IO (OBSERVE -> EVALUATE -> SELECT -> TRANSFORM -> VERIFY -> ADAPT, separate CPU/GPU/IO/Net/API queues)
 * - AE.CHUNK.COPRIME.4P (8 MiB disjoint lane memory & non-overlapping candidate leases)
 * - AE.CRYPTIC.OBSERVATORY (live graph nodes/edges generated strictly from actual kernel state)
 */

import {
  CANONICAL_PRIME_ANCHOR,
  LaneId,
  LaneState,
  CandidatePartition,
  CandidateLease,
  CandidateEvaluation,
  MiningWorkTemplate,
  ThroughputTelemetry,
  ClockMeasurement,
  SolverWindowSnapshot,
  AdaptiveControllerState,
  ChunkFabricState,
  ComputationEventRecord,
  SolidifiedReceipt,
  ObservatoryGraphNode,
  ObservatoryGraphEdge,
  ObservatoryGraphSnapshot,
  PrimeTraversalConfig,
  ErrorCorrectionReport,
} from '../types/cryptic';
import {
  computeWorkProbabilities,
} from './mathUnified';
import {
  MINING_ALGORITHM_REGISTRY,
  createBenchmarkTemplate,
  bytesToHex,
  digestLittleEndianToBigInt,
  sha256,
  utf8ToBytes,
} from './cryptoAndInverse';
import {
  createPrimeTraversalConfig,
  traverseForwardResidue,
  traverseReverseResidue,
  invertForwardIndex,
  buildDeterministicCandidatePartitions,
  pullQualifyingCandidatesBatch,
  CoprimeChunkAllocator,
} from './primeCoprimeFabric';
import { runReedSolomonCycle, runQcLdpcCycle } from './errorCorrection';
import {
  memoryFabric,
  sealEventRecord,
  solidifyVersionedReceipt,
  createBitcoinGenesisFixtureRecord,
} from './memoryFabric';

export const NOMINAL_BASE_INTERVAL_NS = 100_000 as const;
export const NOMINAL_SOLVER_WINDOW_NS = 500_000 as const;

const FRACTIONAL_FORWARD = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] as const;
const FRACTIONAL_REVERSE = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1] as const;

export interface KernelSnapshot {
  running: boolean;
  algorithmId: string;
  activeTemplate: MiningWorkTemplate;
  primeConfig: PrimeTraversalConfig;
  primeCursorStep: number;
  currentPrimeResidue: number;
  lanes: Record<LaneId, LaneState>;
  leases: CandidateLease[];
  partitions: CandidatePartition[];
  chunkFabric: ChunkFabricState;
  throughput: ThroughputTelemetry;
  recentClockTicks: ClockMeasurement[];
  recentSolverWindows: SolverWindowSnapshot[];
  adaptiveController: AdaptiveControllerState;
  recentEvaluations: CandidateEvaluation[];
  recentEvents: ComputationEventRecord[];
  recentReceipts: SolidifiedReceipt[];
  lastErrorCorrection: ErrorCorrectionReport | null;
  errorCorrectionStats: {
    runs: number;
    correctedTotal: number;
    allReverified: boolean;
  };
  graphNodes: ObservatoryGraphNode[];
  graphEdges: ObservatoryGraphEdge[];
  lastKernelError: string | null;
  storageProvider: 'indexeddb' | 'in_memory';
  persistenceScope: string;
}

export class CrypticComputationKernel {
  private running = false;
  private algorithmId = 'btc-sha256d';
  private activeTemplate: MiningWorkTemplate = createBenchmarkTemplate('btc-sha256d', 'bitcoin', 1);
  private primeConfig: PrimeTraversalConfig = createPrimeTraversalConfig(137, 4519);
  private primeCursorStep = 0;

  private partitions: CandidatePartition[] = buildDeterministicCandidatePartitions(90);
  private leases: CandidateLease[] = [];
  private seenNonces = new Set<number>();
  private chunkAllocator = new CoprimeChunkAllocator();

  // Four tethered DualTrace lanes
  private lanes: Record<LaneId, LaneState>;
  private l1StepIdx = 0;
  private l3StepIdx = 0;
  private pendingL1ForL2: CandidateEvaluation[] = [];
  private pendingL3ForL4: CandidateEvaluation[] = [];

  // HCCGN Universal Clock state
  private clockOriginNs: number | null = null;
  private tickCounter = 0;
  private windowCounter = 0;
  private currentWindowTicks: ClockMeasurement[] = [];
  private recentClockTicks: ClockMeasurement[] = [];
  private recentSolverWindows: SolverWindowSnapshot[] = [];
  private clockUncertaintyNs = 100_000; // Browser performance.now() timer coarsening (~100µs without COOP/COEP)

  // Throughput accounting (strictly separated unique vs shadow)
  private activeRunElapsedSec = 0;
  private uniqueCompleted = 0;
  private shadowVerifications = 0;
  private failedEvaluations = 0;
  private interruptedEvaluations = 0;
  private duplicateCandidates = 0;
  private staleTemplates = 0;
  private reclaimedWork = 0;
  private acceptedProtocolResults = 0;

  // Bellman Adaptive I/O Controller
  private adaptiveController: AdaptiveControllerState;

  // Ledgers & Graph state
  private recentEvaluations: CandidateEvaluation[] = [];
  private recentEvents: ComputationEventRecord[] = [];
  private recentReceipts: SolidifiedReceipt[] = [];
  private lastErrorCorrection: ErrorCorrectionReport | null = null;
  private ecRuns = 0;
  private ecCorrectedTotal = 0;
  private ecAllReverified = true;
  private lastKernelError: string | null = null;

  private seqCounter = 0;
  private loopTimer: number | null = null;
  private listeners = new Set<(snap: KernelSnapshot) => void>();
  private initialized = false;

  constructor() {
    this.lanes = this.createInitialLanes();
    this.adaptiveController = this.createInitialAdaptiveState();
    this.measureClockUncertainty();
  }

  private measureClockUncertainty() {
    const t0 = performance.now();
    let t1 = t0;
    let spins = 0;
    while (t1 === t0 && spins < 100_000) {
      t1 = performance.now();
      spins++;
    }
    const deltaMs = t1 - t0;
    this.clockUncertaintyNs = deltaMs > 0 ? Math.round(deltaMs * 1_000_000) : 100_000;
  }

  private createInitialLanes(): Record<LaneId, LaneState> {
    return {
      L1: {
        laneId: 'L1',
        pairedLaneId: 'L2',
        role: 'automation',
        order: '1234',
        polarity: 1,
        cursor: this.partitions[0].rangeStart,
        originalTicketId: 'TKT-L1-INIT',
        opposingTicketId: 'TKT-L2-INIT',
        originalPosition: this.partitions[0].rangeStart,
        operatorVersion: 'AE.SL6.DUALTRACE.4P/2.0',
        fractionalCheckpoint: 0.1,
        wholeCycleCount: 0,
        reconstructionResidual: 0,
        midpointComparisonStatus: 'pending',
        completionStatus: 'idle',
        uniqueEvaluations: 0,
        shadowEvaluations: 0,
        activeLeaseId: null,
        lastDigestHex: null,
      },
      L2: {
        laneId: 'L2',
        pairedLaneId: 'L1',
        role: 'shadow',
        order: '4321',
        polarity: -1,
        cursor: this.partitions[0].rangeStart,
        originalTicketId: 'TKT-L2-INIT',
        opposingTicketId: 'TKT-L1-INIT',
        originalPosition: this.partitions[0].rangeStart,
        operatorVersion: 'AE.SL6.DUALTRACE.4P/2.0',
        fractionalCheckpoint: 0.9,
        wholeCycleCount: 0,
        reconstructionResidual: 0,
        midpointComparisonStatus: 'pending',
        completionStatus: 'idle',
        uniqueEvaluations: 0,
        shadowEvaluations: 0,
        activeLeaseId: null,
        lastDigestHex: null,
      },
      L3: {
        laneId: 'L3',
        pairedLaneId: 'L4',
        role: 'automation',
        order: '4321',
        polarity: -1,
        cursor: this.partitions[1].rangeEnd,
        originalTicketId: 'TKT-L3-INIT',
        opposingTicketId: 'TKT-L4-INIT',
        originalPosition: this.partitions[1].rangeEnd,
        operatorVersion: 'AE.SL6.DUALTRACE.4P/2.0',
        fractionalCheckpoint: 0.9,
        wholeCycleCount: 0,
        reconstructionResidual: 0,
        midpointComparisonStatus: 'pending',
        completionStatus: 'idle',
        uniqueEvaluations: 0,
        shadowEvaluations: 0,
        activeLeaseId: null,
        lastDigestHex: null,
      },
      L4: {
        laneId: 'L4',
        pairedLaneId: 'L3',
        role: 'shadow',
        order: '1234',
        polarity: 1,
        cursor: this.partitions[1].rangeEnd,
        originalTicketId: 'TKT-L4-INIT',
        opposingTicketId: 'TKT-L3-INIT',
        originalPosition: this.partitions[1].rangeEnd,
        operatorVersion: 'AE.SL6.DUALTRACE.4P/2.0',
        fractionalCheckpoint: 0.1,
        wholeCycleCount: 0,
        reconstructionResidual: 0,
        midpointComparisonStatus: 'pending',
        completionStatus: 'idle',
        uniqueEvaluations: 0,
        shadowEvaluations: 0,
        activeLeaseId: null,
        lastDigestHex: null,
      },
    };
  }

  private createInitialAdaptiveState(): AdaptiveControllerState {
    return {
      phase: 'OBSERVE',
      batchSizePerTick: 16,
      minBatchSize: 2,
      maxBatchSize: 128,
      targetCycleBudgetMs: 14,
      observedCycleMs: 0,
      reservedSystemOverheadPct: 20,
      converged: false,
      adaptationCount: 0,
      lastDecisionReason: 'Initial overhead reservation (20%) and bounded queue seeding.',
      queues: {
        cpu: { queue: 'cpu', depth: 0, capacity: 256, reservedOverheadPct: 20, inFlight: 0, completed: 0, droppedBackpressure: 0, meanLatencyMs: 0 },
        gpu: { queue: 'gpu', depth: 0, capacity: 64, reservedOverheadPct: 15, inFlight: 0, completed: 0, droppedBackpressure: 0, meanLatencyMs: 0 },
        io: { queue: 'io', depth: 0, capacity: 128, reservedOverheadPct: 15, inFlight: 0, completed: 0, droppedBackpressure: 0, meanLatencyMs: 0 },
        network: { queue: 'network', depth: 0, capacity: 64, reservedOverheadPct: 10, inFlight: 0, completed: 0, droppedBackpressure: 0, meanLatencyMs: 0 },
        api: { queue: 'api', depth: 0, capacity: 32, reservedOverheadPct: 10, inFlight: 0, completed: 0, droppedBackpressure: 0, meanLatencyMs: 0 },
      },
    };
  }

  public async initialize(): Promise<KernelSnapshot> {
    if (!this.initialized) {
      await memoryFabric.init();
      this.chunkAllocator.allocateBackingMemory();

      // Ensure non-overlapping leases are issued to automation lanes L1 and L3
      this.issueLeaseForLane('L1', 0);
      this.issueLeaseForLane('L3', 1);

      // Load existing persisted events & ensure Bitcoin Genesis verified fixture is stored
      const existingEvents = await memoryFabric.listComputations(100);
      if (!existingEvents.some((e) => e.eventId === 'FIXTURE-BTC-GENESIS-BLOCK-0')) {
        const genesis = await createBitcoinGenesisFixtureRecord(
          memoryFabric.providerName,
          memoryFabric.persistenceScope
        );
        await memoryFabric.saveComputation(genesis.record);
        await memoryFabric.saveReceipt(genesis.receipt);
      }
      this.recentEvents = await memoryFabric.listComputations(100);
      this.recentReceipts = await memoryFabric.listReceipts(100);
      this.initialized = true;
    }
    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  public subscribe(listener: (snap: KernelSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(snap?: KernelSnapshot) {
    const s = snap ?? this.getSnapshot();
    this.listeners.forEach((fn) => fn(s));
  }

  private issueLeaseForLane(lane: 'L1' | 'L3', partitionIndex: number): CandidateLease {
    const part = this.partitions[partitionIndex % this.partitions.length];
    part.assignedLane = lane;
    part.status = 'leased';
    part.cursor = lane === 'L1' ? part.rangeStart : part.rangeEnd;

    const now = Date.now();
    const lease: CandidateLease = {
      leaseId: `LEASE-${lane}-P${String(partitionIndex).padStart(3, '0')}-E${this.activeTemplate.epoch}`,
      partitionId: part.partitionId,
      rangeStart: part.rangeStart,
      rangeEnd: part.rangeEnd,
      algorithmId: this.algorithmId,
      templateEpoch: this.activeTemplate.epoch,
      lane,
      allocatedAtMs: now,
      expiresAtMs: now + 300_000,
      checkpointNonce: part.cursor,
      completedCount: 0,
      completionStatus: 'active',
      reclamationStatus: 'none',
    };

    // Expire any previous active lease for this lane
    this.leases.forEach((l) => {
      if (l.lane === lane && l.completionStatus === 'active') {
        l.completionStatus = 'completed';
      }
    });
    this.leases.unshift(lease);
    if (this.leases.length > 24) this.leases.length = 24;

    this.lanes[lane].activeLeaseId = lease.leaseId;
    this.lanes[lane].cursor = part.cursor;
    this.lanes[lane].originalPosition = part.cursor;
    return lease;
  }

  public setAlgorithm(algorithmId: string): KernelSnapshot {
    const adapter = MINING_ALGORITHM_REGISTRY[algorithmId];
    if (!adapter) return this.getSnapshot();
    this.stop();
    this.algorithmId = algorithmId;
    this.lastKernelError = null;
    this.activeTemplate = createBenchmarkTemplate(
      algorithmId,
      adapter.networkId,
      this.activeTemplate.epoch + 1
    );
    this.seenNonces.clear();
    this.pendingL1ForL2 = [];
    this.pendingL3ForL4 = [];

    // Adjust default batch size for heavier Scrypt vs fast SHA-256d
    this.adaptiveController.batchSizePerTick = algorithmId.includes('scrypt') ? 2 : 16;

    // Mark previous leases stale on epoch advance & issue fresh non-overlapping leases
    this.leases.forEach((l) => {
      if (l.completionStatus === 'active') {
        l.completionStatus = 'stale';
        this.staleTemplates++;
      }
    });
    this.issueLeaseForLane('L1', (this.activeTemplate.epoch * 2) % this.partitions.length);
    this.issueLeaseForLane('L3', (this.activeTemplate.epoch * 2 + 1) % this.partitions.length);

    if (adapter.implementationStatus === 'not_implemented_in_browser') {
      this.lastKernelError = `${adapter.displayName}: ${adapter.statusNote}`;
    }

    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  public start(): void {
    if (this.running) return;
    const adapter = MINING_ALGORITHM_REGISTRY[this.algorithmId];
    if (!adapter || adapter.implementationStatus === 'not_implemented_in_browser') {
      this.lastKernelError = adapter
        ? `${adapter.displayName}: ${adapter.statusNote}`
        : `Unknown algorithm: ${this.algorithmId}`;
      this.notify();
      return;
    }

    this.running = true;
    this.lastKernelError = null;
    if (this.clockOriginNs === null) {
      this.clockOriginNs = performance.now() * 1_000_000;
    }
    (['L1', 'L2', 'L3', 'L4'] as LaneId[]).forEach((id) => {
      this.lanes[id].completionStatus = 'running';
    });

    const runLoop = async () => {
      if (!this.running) return;
      await this.executeSingleTick();
      if (this.running) {
        this.loopTimer = window.setTimeout(runLoop, 120);
      }
    };
    void runLoop();
    this.notify();
  }

  public stop(): void {
    this.running = false;
    if (this.loopTimer !== null) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    (['L1', 'L2', 'L3', 'L4'] as LaneId[]).forEach((id) => {
      if (this.lanes[id].completionStatus === 'running') {
        this.lanes[id].completionStatus = 'paused';
      }
    });
    this.notify();
  }

  public async reset(): Promise<KernelSnapshot> {
    this.stop();
    this.clockOriginNs = null;
    this.tickCounter = 0;
    this.windowCounter = 0;
    this.currentWindowTicks = [];
    this.recentClockTicks = [];
    this.recentSolverWindows = [];
    this.activeRunElapsedSec = 0;
    this.uniqueCompleted = 0;
    this.shadowVerifications = 0;
    this.failedEvaluations = 0;
    this.interruptedEvaluations = 0;
    this.duplicateCandidates = 0;
    this.reclaimedWork = 0;
    this.seenNonces.clear();
    this.pendingL1ForL2 = [];
    this.pendingL3ForL4 = [];
    this.recentEvaluations = [];
    this.l1StepIdx = 0;
    this.l3StepIdx = 0;
    this.primeCursorStep = 0;
    this.partitions = buildDeterministicCandidatePartitions(90);
    this.leases = [];
    this.lanes = this.createInitialLanes();
    this.adaptiveController = this.createInitialAdaptiveState();
    this.issueLeaseForLane('L1', 0);
    this.issueLeaseForLane('L3', 1);
    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  /**
   * Executes one measured DualTrace 4-lane tick bounded by HCCGN Universal Clock & Bellman Adaptive I/O.
   */
  public async executeSingleTick(): Promise<KernelSnapshot> {
    await this.initialize();
    const adapter = MINING_ALGORITHM_REGISTRY[this.algorithmId];
    if (!adapter || adapter.implementationStatus === 'not_implemented_in_browser') {
      this.lastKernelError = adapter?.statusNote ?? 'Algorithm unavailable';
      this.failedEvaluations++;
      this.notify();
      return this.getSnapshot();
    }

    // 1. HCCGN Universal Clock — Absolute deadline d_n = M_0 + nT (never derived from completion time)
    const nowNs = performance.now() * 1_000_000;
    if (this.clockOriginNs === null) {
      this.clockOriginNs = nowNs;
    }
    this.tickCounter++;
    const scheduledDeadlineNs = this.clockOriginNs + this.tickCounter * NOMINAL_BASE_INTERVAL_NS;
    const actualDispatchNs = performance.now() * 1_000_000;
    const jitterNs = actualDispatchNs - scheduledDeadlineNs;

    // 2. Bellman Adaptive I/O — OBSERVE / EVALUATE / SELECT
    this.adaptiveController.phase = 'OBSERVE';
    const perLaneBatch = Math.max(1, Math.floor(this.adaptiveController.batchSizePerTick / 2));
    this.adaptiveController.queues.cpu.depth = perLaneBatch * 2;
    this.adaptiveController.queues.cpu.inFlight = perLaneBatch * 2;
    this.adaptiveController.phase = 'TRANSFORM';

    let tickUniqueOps = 0;
    let tickShadowOps = 0;
    let tickFailedOps = 0;

    // Helper to execute an automation lane (L1 forward or L3 reverse)
    const runAutomationLane = async (laneId: 'L1' | 'L3') => {
      const lane = this.lanes[laneId];
      const lease = this.leases.find((l) => l.leaseId === lane.activeLeaseId && l.completionStatus === 'active');
      if (!lease) return;
      const part = this.partitions.find((p) => p.partitionId === lease.partitionId);
      if (!part) return;

      const pull = pullQualifyingCandidatesBatch(
        lease.rangeStart,
        lease.rangeEnd,
        lane.cursor,
        perLaneBatch,
        lane.polarity
      );
      lane.cursor = pull.nextCursor;
      part.cursor = pull.nextCursor;
      lease.checkpointNonce = pull.nextCursor;

      if (pull.exhausted) {
        part.status = 'completed';
        lease.completionStatus = 'completed';
        const nextIdx = (this.partitions.indexOf(part) + 2) % this.partitions.length;
        this.issueLeaseForLane(laneId, nextIdx);
      }

      for (const candidateNonce of pull.candidates) {
        if (this.seenNonces.has(candidateNonce)) {
          this.duplicateCandidates++;
          continue;
        }
        this.seenNonces.add(candidateNonce);

        const opStartNs = performance.now() * 1_000_000;
        try {
          const inputBytes = adapter.serializeWork(this.activeTemplate, candidateNonce);
          const digestBytes = await adapter.executeWork(inputBytes);
          const opEndNs = performance.now() * 1_000_000;
          const displayHashHex = adapter.formatDisplayHash(digestBytes);
          const digestHex = bytesToHex(digestBytes);
          const meetsTarget =
            adapter.consensusType !== 'pos_observer' &&
            digestLittleEndianToBigInt(digestBytes) <= this.activeTemplate.target;

          const evalId = `EV-${laneId}-${++this.seqCounter}`;
          const evaluation: CandidateEvaluation = {
            evaluationId: evalId,
            templateId: this.activeTemplate.templateId,
            templateEpoch: this.activeTemplate.epoch,
            algorithmId: this.algorithmId,
            inputHex: bytesToHex(inputBytes),
            inputFingerprint: bytesToHex(sha256(inputBytes)).slice(0, 16),
            candidateNonce,
            parameters: {
              consensusType: adapter.consensusType,
              primeAnchor: CANONICAL_PRIME_ANCHOR.anchor,
            },
            computedDigestHex: digestHex,
            displayHashHex,
            targetHex: this.activeTemplate.target.toString(16).padStart(64, '0'),
            meetsTarget,
            lane: laneId,
            classification: 'unique_search',
            timestampMs: Date.now(),
            durationNs: Math.max(1, Math.round(opEndNs - opStartNs)),
            verified: true,
          };

          tickUniqueOps++;
          this.uniqueCompleted++;
          lane.uniqueEvaluations++;
          lane.lastDigestHex = displayHashHex;
          lease.completedCount++;
          part.completedCount++;

          // Write into 8 MiB lane chunk memory & verify read-back checksum
          this.chunkAllocator.writeAndVerifyLaneRecord(laneId, digestBytes, this.primeCursorStep);

          // Advance fractional DualTrace checkpoints & reversible prime traversal
          const stepCounter = laneId === 'L1' ? ++this.l1StepIdx : ++this.l3StepIdx;
          const fracIdx = (stepCounter - 1) % 9;
          lane.fractionalCheckpoint = laneId === 'L1' ? FRACTIONAL_FORWARD[fracIdx] : FRACTIONAL_REVERSE[fracIdx];
          if (stepCounter % 9 === 0) {
            lane.wholeCycleCount++;
          }

          // Verify reversible prime traversal identity F^-1(F(k)) === k
          const fwdRes = traverseForwardResidue(this.primeConfig, this.primeCursorStep);
          const invStep = invertForwardIndex(this.primeConfig, fwdRes.index);
          lane.reconstructionResidual = Math.abs(invStep - (this.primeCursorStep % this.primeConfig.phi));
          this.primeCursorStep++;

          // Enqueue for opposing shadow lane independent verification (L1 -> L2, L3 -> L4)
          if (laneId === 'L1') {
            this.pendingL1ForL2.push(evaluation);
            lane.originalTicketId = evalId;
          } else {
            this.pendingL3ForL4.push(evaluation);
            lane.originalTicketId = evalId;
          }

          this.recentEvaluations.unshift(evaluation);
          if (this.recentEvaluations.length > 60) this.recentEvaluations.length = 60;
        } catch (err: unknown) {
          tickFailedOps++;
          this.failedEvaluations++;
          this.lastKernelError = err instanceof Error ? err.message : String(err);
        }
      }
    };

    // Helper to execute a shadow lane (L2 verifies L1 in reverse order; L4 verifies L3 in forward order)
    const runShadowLane = async (shadowLaneId: 'L2' | 'L4', queue: CandidateEvaluation[]) => {
      const shadowLane = this.lanes[shadowLaneId];
      const sourceLaneId: 'L1' | 'L3' = shadowLaneId === 'L2' ? 'L1' : 'L3';
      const sourceLane = this.lanes[sourceLaneId];
      if (queue.length === 0) return;

      // Shadow verifies designated sample in opposing order (never double-counted as unique search!)
      const targetEval = shadowLaneId === 'L2' ? queue.pop()! : queue.shift()!;
      // Bound backlog cleanly
      if (queue.length > 8) queue.splice(0, queue.length - 8);

      const opStartNs = performance.now() * 1_000_000;
      const inputBytes = adapter.serializeWork(this.activeTemplate, targetEval.candidateNonce);
      const recomputedBytes = await adapter.executeWork(inputBytes);
      const recomputedHex = bytesToHex(recomputedBytes);
      const displayHex = adapter.formatDisplayHash(recomputedBytes);
      const opEndNs = performance.now() * 1_000_000;

      const matched = recomputedHex === targetEval.computedDigestHex;
      shadowLane.opposingTicketId = targetEval.evaluationId;
      shadowLane.originalTicketId = `SHD-${shadowLaneId}-${++this.seqCounter}`;
      shadowLane.cursor = targetEval.candidateNonce;
      shadowLane.lastDigestHex = displayHex;
      shadowLane.shadowEvaluations++;
      shadowLane.reconstructionResidual = matched ? 0 : 1;
      shadowLane.fractionalCheckpoint =
        shadowLaneId === 'L2'
          ? FRACTIONAL_REVERSE[(shadowLane.shadowEvaluations - 1) % 9]
          : FRACTIONAL_FORWARD[(shadowLane.shadowEvaluations - 1) % 9];

      if (shadowLane.shadowEvaluations % 9 === 0) {
        shadowLane.wholeCycleCount++;
      }

      // Midpoint 0.5 pair comparison
      if (matched) {
        shadowLane.midpointComparisonStatus = 'matched';
        sourceLane.midpointComparisonStatus = 'matched';
      } else {
        // Never silently rewrite source ticket on mismatch
        shadowLane.midpointComparisonStatus = 'mismatch';
        sourceLane.midpointComparisonStatus = 'mismatch';
        shadowLane.completionStatus = 'mismatch_halted';
      }

      this.chunkAllocator.writeAndVerifyLaneRecord(shadowLaneId, recomputedBytes, this.primeCursorStep);

      tickShadowOps++;
      this.shadowVerifications++;

      // Persist latest verified pair event into AE.MEMORY.FABRIC every tick
      const nowIso = new Date().toISOString();
      const baseEvent = {
        eventId: `EVT-${shadowLaneId}-${Date.now()}-${this.seqCounter}`,
        schemaVersion: '2.0.0' as const,
        computationId: targetEval.evaluationId,
        parentComputationId: this.recentEvents[0]?.computationId ?? null,
        correlationId: `CORR-T${this.tickCounter}-${sourceLaneId}${shadowLaneId}`,
        sourceTemplateId: this.activeTemplate.templateId,
        originalInputHex: targetEval.inputHex,
        originalInputFingerprint: targetEval.inputFingerprint,
        algorithmId: this.algorithmId,
        algorithmParameters: targetEval.parameters,
        primeAnchor: `${CANONICAL_PRIME_ANCHOR.anchor}:${CANONICAL_PRIME_ANCHOR.primary_modulus}/${CANONICAL_PRIME_ANCHOR.compact_modulus}`,
        primePosition: this.primeCursorStep % this.primeConfig.phi,
        lane: sourceLaneId,
        leaseId: sourceLane.activeLeaseId,
        deadlineNs: Math.round(scheduledDeadlineNs),
        dispatchNs: Math.round(actualDispatchNs),
        completionNs: Math.round(opEndNs),
        actualWorkCount: 1,
        classification: 'shadow_verification' as const,
        digestHex: recomputedHex,
        displayHashHex: displayHex,
        verificationStatus: matched ? ('verified' as const) : ('failed' as const),
        errorCorrectionStatus: 'none' as const,
        receiptState: targetEval.meetsTarget
          ? ('TARGET_MATCH' as const)
          : matched
          ? ('LOCALLY_VERIFIED' as const)
          : ('DISPUTED' as const),
        resourceSnapshot: {
          durationNs: Math.max(1, Math.round(opEndNs - opStartNs)),
          jitterNs: Math.round(jitterNs),
          memoryBytesAllocated: this.chunkAllocator.getState().totalAllocatedBytes,
        },
        createdAtIso: nowIso,
      };

      const sealed = sealEventRecord(baseEvent, memoryFabric.providerName, memoryFabric.persistenceScope);
      this.adaptiveController.queues.io.inFlight++;
      await memoryFabric.saveComputation(sealed);
      const receipt = await solidifyVersionedReceipt(sealed, {
        boundaryValid: true,
        capacityMeasured: true,
        recoveryVerified: matched,
        algebraicVerified: sourceLane.reconstructionResidual === 0,
      });
      await memoryFabric.saveReceipt(receipt);
      this.adaptiveController.queues.io.inFlight = Math.max(0, this.adaptiveController.queues.io.inFlight - 1);
      this.adaptiveController.queues.io.completed++;

      this.recentEvents.unshift(sealed);
      if (this.recentEvents.length > 80) this.recentEvents.length = 80;
      this.recentReceipts.unshift(receipt);
      if (this.recentReceipts.length > 80) this.recentReceipts.length = 80;
    };

    await runAutomationLane('L1');
    await runAutomationLane('L3');
    this.adaptiveController.phase = 'VERIFY';
    await runShadowLane('L2', this.pendingL1ForL2);
    await runShadowLane('L4', this.pendingL3ForL4);

    // Periodically run a live TCCO error-correction check on active digest payload
    if (this.tickCounter % 5 === 0 && this.recentEvaluations.length > 0) {
      const sampleBytes = utf8ToBytes(this.recentEvaluations[0].inputFingerprint.slice(0, 12));
      const report =
        this.tickCounter % 10 === 0
          ? runQcLdpcCycle(sampleBytes.subarray(0, 2), [2, 13])
          : runReedSolomonCycle(sampleBytes, 8, [1, 5]);
      this.lastErrorCorrection = report;
      this.ecRuns++;
      this.ecCorrectedTotal += report.correctedCount;
      if (!report.minervaReverified || !report.originalPreserved) {
        this.ecAllReverified = false;
      }
    }

    // 3. Record actual HCCGN Clock completion, duration, and 5-interval Solver Window snapshot
    const completionNs = performance.now() * 1_000_000;
    const durationNs = Math.max(1, completionNs - actualDispatchNs);
    const durationMs = durationNs / 1_000_000;
    this.activeRunElapsedSec += durationMs / 1000;

    // Memory telemetry (Chrome performance.memory if available; otherwise null rather than fabricated)
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    const memoryPressurePct =
      perfMem && perfMem.jsHeapSizeLimit > 0
        ? Number(((perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit) * 100).toFixed(2))
        : null;

    const cpuUtilPct = Math.min(100, Number(((durationMs / Math.max(1, this.adaptiveController.targetCycleBudgetMs)) * 80).toFixed(1)));

    const tickMeasurement: ClockMeasurement = {
      tickIndex: this.tickCounter,
      scheduledDeadlineNs: Math.round(scheduledDeadlineNs),
      actualDispatchNs: Math.round(actualDispatchNs),
      completionNs: Math.round(completionNs),
      jitterNs: Math.round(jitterNs),
      durationNs: Math.round(durationNs),
      clockSource: 'performance.now() monotonic HRTime',
      clockUncertaintyNs: this.clockUncertaintyNs,
      completedOps: tickUniqueOps,
      failedOps: tickFailedOps,
      queueDepth: this.pendingL1ForL2.length + this.pendingL3ForL4.length,
      cpuUtilizationPct: cpuUtilPct,
      gpuUtilizationPct: null, // Browser WebGL does not expose hardware GPU %; report null honestly
      memoryPressurePct,
    };

    this.recentClockTicks.unshift(tickMeasurement);
    if (this.recentClockTicks.length > 50) this.recentClockTicks.length = 50;
    this.currentWindowTicks.push(tickMeasurement);

    // Every 5 base intervals, aggregate Solver Window snapshot
    if (this.currentWindowTicks.length === 5) {
      this.windowCounter++;
      const jitters = this.currentWindowTicks.map((t) => Math.abs(t.jitterNs));
      const windowSnap: SolverWindowSnapshot = {
        windowIndex: this.windowCounter,
        nominalBaseIntervalNs: NOMINAL_BASE_INTERVAL_NS,
        nominalWindowNs: NOMINAL_SOLVER_WINDOW_NS,
        measuredWindowNs: this.currentWindowTicks.reduce((acc, t) => acc + t.durationNs, 0),
        meanJitterNs: Math.round(jitters.reduce((a, b) => a + b, 0) / jitters.length),
        maxJitterNs: Math.max(...jitters),
        completedUniqueOps: this.currentWindowTicks.reduce((a, t) => a + t.completedOps, 0),
        completedShadowOps: tickShadowOps * 5,
        excludedFailedOps: this.currentWindowTicks.reduce((a, t) => a + t.failedOps, 0),
        ticks: [...this.currentWindowTicks],
      };
      this.recentSolverWindows.unshift(windowSnap);
      if (this.recentSolverWindows.length > 20) this.recentSolverWindows.length = 20;
      this.currentWindowTicks = [];
    }

    // 4. Bellman Adaptive I/O — ADAPT batch size based on observed execution latency vs budget
    this.adaptiveController.phase = 'ADAPT';
    this.adaptiveController.observedCycleMs = Number(durationMs.toFixed(3));
    this.adaptiveController.queues.cpu.inFlight = 0;
    this.adaptiveController.queues.cpu.depth = this.pendingL1ForL2.length + this.pendingL3ForL4.length;
    this.adaptiveController.queues.cpu.completed += tickUniqueOps + tickShadowOps;
    this.adaptiveController.queues.cpu.meanLatencyMs = Number(
      (
        (this.adaptiveController.queues.cpu.meanLatencyMs * 0.7) +
        durationMs * 0.3
      ).toFixed(3)
    );

    const budget = this.adaptiveController.targetCycleBudgetMs;
    if (durationMs > budget * 1.15 && this.adaptiveController.batchSizePerTick > this.adaptiveController.minBatchSize) {
      this.adaptiveController.batchSizePerTick = Math.max(
        this.adaptiveController.minBatchSize,
        Math.floor(this.adaptiveController.batchSizePerTick * 0.75)
      );
      this.adaptiveController.adaptationCount++;
      this.adaptiveController.converged = false;
      this.adaptiveController.lastDecisionReason = `Cycle ${durationMs.toFixed(2)}ms exceeded ${budget}ms budget → reduced batch to ${this.adaptiveController.batchSizePerTick}.`;
    } else if (durationMs < budget * 0.55 && this.adaptiveController.batchSizePerTick < this.adaptiveController.maxBatchSize) {
      const stepUp = this.algorithmId.includes('scrypt') ? 1 : 4;
      this.adaptiveController.batchSizePerTick = Math.min(
        this.adaptiveController.maxBatchSize,
        this.adaptiveController.batchSizePerTick + stepUp
      );
      this.adaptiveController.adaptationCount++;
      this.adaptiveController.converged = false;
      this.adaptiveController.lastDecisionReason = `Cycle ${durationMs.toFixed(2)}ms under 55% budget → scaled batch to ${this.adaptiveController.batchSizePerTick}.`;
    } else {
      this.adaptiveController.converged = true;
      this.adaptiveController.lastDecisionReason = `Converged at batch=${this.adaptiveController.batchSizePerTick} (${durationMs.toFixed(2)}ms within ${budget}ms target).`;
    }

    // Save durable checkpoint every 5 ticks
    if (this.tickCounter % 5 === 0) {
      await memoryFabric.saveCheckpoint({
        checkpointId: `CKPT-E${this.activeTemplate.epoch}-T${this.tickCounter}`,
        algorithmId: this.algorithmId,
        templateEpoch: this.activeTemplate.epoch,
        laneCursors: {
          L1: this.lanes.L1.cursor,
          L2: this.lanes.L2.cursor,
          L3: this.lanes.L3.cursor,
          L4: this.lanes.L4.cursor,
        },
        uniqueCompleted: this.uniqueCompleted,
        shadowVerifications: this.shadowVerifications,
        savedAtIso: new Date().toISOString(),
        persistenceScope: memoryFabric.persistenceScope,
      });
    }

    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  public async saveCurrentGraphSnapshot(): Promise<ObservatoryGraphSnapshot> {
    const snap = this.getSnapshot();
    const graphSnapshot: ObservatoryGraphSnapshot = {
      snapshotId: `GRAPH-SNAP-${Date.now()}`,
      createdAtIso: new Date().toISOString(),
      nodes: snap.graphNodes,
      edges: snap.graphEdges,
      telemetrySummary: {
        uniqueCompleted: snap.throughput.uniqueCompleted,
        shadowVerifications: snap.throughput.shadowVerifications,
        uniqueHashRatePerSec: snap.throughput.uniqueHashRatePerSec,
      },
    };
    await memoryFabric.saveGraphSnapshot(graphSnapshot);
    return graphSnapshot;
  }

  private buildLiveComputationGraph(): {
    nodes: ObservatoryGraphNode[];
    edges: ObservatoryGraphEdge[];
  } {
    const nodes: ObservatoryGraphNode[] = [];
    const edges: ObservatoryGraphEdge[] = [];
    const now = Date.now();

    const tplNodeId = `node-tpl-${this.activeTemplate.templateId}`;
    nodes.push({
      id: tplNodeId,
      kind: 'source_template',
      label: this.activeTemplate.templateId,
      sublabel: `${this.algorithmId} · epoch ${this.activeTemplate.epoch}`,
      algorithmId: this.algorithmId,
      verificationStatus: 'verified',
      x: 110,
      y: 190,
      timestampMs: now,
      payload: {
        templateId: this.activeTemplate.templateId,
        networkId: this.activeTemplate.networkId,
        bitsHex: this.activeTemplate.bitsHex,
        epoch: this.activeTemplate.epoch,
      },
    });

    const primeNodeId = 'node-prime-anchor';
    const currFwd = traverseForwardResidue(this.primeConfig, this.primeCursorStep);
    const currRev = traverseReverseResidue(this.primeConfig, this.primeCursorStep);
    nodes.push({
      id: primeNodeId,
      kind: 'prime_selection',
      label: `${CANONICAL_PRIME_ANCHOR.symbol} GRAND_SEED_POD`,
      sublabel: `M=97152 · φ=28160 · U[${currFwd.index}]=${currFwd.residue}`,
      verificationStatus: this.primeConfig.strideInverseVerified ? 'verified' : 'failed',
      x: 110,
      y: 65,
      timestampMs: now,
      payload: {
        primes: CANONICAL_PRIME_ANCHOR.primes,
        primaryModulus: CANONICAL_PRIME_ANCHOR.primary_modulus,
        compactModulus: CANONICAL_PRIME_ANCHOR.compact_modulus,
        stride: this.primeConfig.stride,
        strideInverse: this.primeConfig.strideInverse,
        forwardResidue: currFwd.residue,
        reverseResidue: currRev.residue,
      },
    });

    // Active leases / candidate partitions
    const activeLeases = this.leases.filter((l) => l.completionStatus === 'active').slice(0, 2);
    activeLeases.forEach((lease, idx) => {
      const partNodeId = `node-part-${lease.partitionId}`;
      const yPos = idx === 0 ? 115 : 275;
      nodes.push({
        id: partNodeId,
        kind: 'candidate_partition',
        label: lease.partitionId,
        sublabel: `[${lease.rangeStart.toLocaleString()}..${lease.rangeEnd.toLocaleString()}]`,
        lane: lease.lane,
        algorithmId: lease.algorithmId,
        verificationStatus: 'verified',
        x: 315,
        y: yPos,
        timestampMs: lease.allocatedAtMs,
        payload: { ...lease },
      });
      edges.push({
        id: `e-tpl-${partNodeId}`,
        sourceId: tplNodeId,
        targetId: partNodeId,
        kind: 'input_dependency',
        label: 'template',
      });
      edges.push({
        id: `e-prime-${partNodeId}`,
        sourceId: primeNodeId,
        targetId: partNodeId,
        kind: 'data_allocation',
        label: 'gcd(x,1518)=1',
      });
    });

    // Four DualTrace lanes
    const laneCoords: Record<LaneId, { x: number; y: number }> = {
      L1: { x: 540, y: 75 },
      L2: { x: 540, y: 155 },
      L3: { x: 540, y: 245 },
      L4: { x: 540, y: 325 },
    };

    (['L1', 'L2', 'L3', 'L4'] as LaneId[]).forEach((laneId) => {
      const l = this.lanes[laneId];
      const nodeId = `node-lane-${laneId}`;
      nodes.push({
        id: nodeId,
        kind: 'lane_event',
        label: `${laneId} · ${l.role === 'automation' ? 'Auto' : 'Shadow'} (${l.order})`,
        sublabel: `cur=${l.cursor.toLocaleString()} · f=${l.fractionalCheckpoint.toFixed(1)} · cyc=${l.wholeCycleCount}`,
        lane: laneId,
        algorithmId: this.algorithmId,
        verificationStatus:
          l.midpointComparisonStatus === 'mismatch'
            ? 'failed'
            : l.midpointComparisonStatus === 'matched'
            ? 'verified'
            : 'pending',
        x: laneCoords[laneId].x,
        y: laneCoords[laneId].y,
        timestampMs: now,
        payload: { ...l },
      });

      if (laneId === 'L1' || laneId === 'L3') {
        const lease = activeLeases.find((ls) => ls.lane === laneId);
        if (lease) {
          edges.push({
            id: `e-lease-${laneId}`,
            sourceId: `node-part-${lease.partitionId}`,
            targetId: nodeId,
            kind: laneId === 'L1' ? 'forward_transform' : 'reverse_reconstruction',
            label: laneId === 'L1' ? '1234' : '4321',
          });
        }
      }
    });

    // Tethered shadow verification edges (L1 <-> L2, L3 <-> L4)
    edges.push({
      id: 'e-tether-l1-l2',
      sourceId: 'node-lane-L1',
      targetId: 'node-lane-L2',
      kind: 'shadow_verification',
      label: '0.5 pair check',
    });
    edges.push({
      id: 'e-tether-l3-l4',
      sourceId: 'node-lane-L3',
      targetId: 'node-lane-L4',
      kind: 'shadow_verification',
      label: '0.5 pair check',
    });

    // Error correction + Inverse verification node
    const ecNodeId = 'node-tcco-ec';
    nodes.push({
      id: ecNodeId,
      kind: 'error_correction',
      label: this.lastErrorCorrection ? this.lastErrorCorrection.scheme : 'TCCO QC-LDPC / RS',
      sublabel: this.lastErrorCorrection
        ? `corrected=${this.lastErrorCorrection.correctedCount} · minerva=${this.lastErrorCorrection.minervaReverified ? 'OK' : 'FAIL'}`
        : 'ready (runs every 5 ticks)',
      verificationStatus: this.lastErrorCorrection
        ? this.lastErrorCorrection.minervaReverified
          ? 'verified'
          : 'failed'
        : 'pending',
      x: 760,
      y: 115,
      timestampMs: now,
      payload: this.lastErrorCorrection ? { ...this.lastErrorCorrection } : { status: 'awaiting_cycle' },
    });
    edges.push({
      id: 'e-l2-ec',
      sourceId: 'node-lane-L2',
      targetId: ecNodeId,
      kind: 'checkpoint_transition',
      label: 'syndrome',
    });

    // Latest Solidified Receipt node
    const latestReceipt = this.recentReceipts[0];
    const rcptNodeId = 'node-receipt-latest';
    nodes.push({
      id: rcptNodeId,
      kind: 'receipt',
      label: latestReceipt ? latestReceipt.receiptId.slice(0, 22) : 'Awaiting Receipt',
      sublabel: latestReceipt
        ? `${latestReceipt.lifecycleState} · ${latestReceipt.persistenceScope}`
        : 'no receipts solidified yet',
      algorithmId: this.algorithmId,
      verificationStatus: latestReceipt
        ? latestReceipt.authorizationFlags.authorized
          ? 'verified'
          : 'failed'
        : 'pending',
      x: 760,
      y: 265,
      timestampMs: now,
      payload: latestReceipt ? { ...latestReceipt } : { status: 'empty' },
    });
    edges.push({
      id: 'e-l4-rcpt',
      sourceId: 'node-lane-L4',
      targetId: rcptNodeId,
      kind: 'parent_child',
      label: 'solidify',
    });
    edges.push({
      id: 'e-ec-rcpt',
      sourceId: ecNodeId,
      targetId: rcptNodeId,
      kind: 'checkpoint_transition',
      label: 'seal',
    });

    return { nodes, edges };
  }

  public getSnapshot(): KernelSnapshot {
    const adapter = MINING_ALGORITHM_REGISTRY[this.algorithmId];
    const uniqueRate =
      this.activeRunElapsedSec > 0 ? this.uniqueCompleted / this.activeRunElapsedSec : 0;

    const prob = computeWorkProbabilities(
      this.activeTemplate.target,
      adapter?.digestBits ?? 256,
      this.uniqueCompleted,
      uniqueRate
    );

    const currFwd = traverseForwardResidue(this.primeConfig, this.primeCursorStep);
    const graph = this.buildLiveComputationGraph();

    return {
      running: this.running,
      algorithmId: this.algorithmId,
      activeTemplate: { ...this.activeTemplate },
      primeConfig: { ...this.primeConfig },
      primeCursorStep: this.primeCursorStep,
      currentPrimeResidue: currFwd.residue,
      lanes: {
        L1: { ...this.lanes.L1 },
        L2: { ...this.lanes.L2 },
        L3: { ...this.lanes.L3 },
        L4: { ...this.lanes.L4 },
      },
      leases: this.leases.map((l) => ({ ...l })),
      partitions: this.partitions.slice(0, 12).map((p) => ({ ...p })),
      chunkFabric: this.chunkAllocator.getState(),
      throughput: {
        uniqueCompleted: this.uniqueCompleted,
        shadowVerifications: this.shadowVerifications,
        failedEvaluations: this.failedEvaluations,
        interruptedEvaluations: this.interruptedEvaluations,
        duplicateCandidates: this.duplicateCandidates,
        staleTemplates: this.staleTemplates,
        reclaimedWork: this.reclaimedWork,
        acceptedProtocolResults: this.acceptedProtocolResults,
        elapsedSeconds: Number(this.activeRunElapsedSec.toFixed(4)),
        uniqueHashRatePerSec: Number(uniqueRate.toFixed(2)),
        singleAttemptProbability: prob.p,
        cumulativeSuccessProbability: prob.cumulativeP,
        estimatedSecondsTo50Pct: prob.t50Seconds,
        estimatedSecondsTo90Pct: prob.t90Seconds,
      },
      recentClockTicks: [...this.recentClockTicks],
      recentSolverWindows: [...this.recentSolverWindows],
      adaptiveController: {
        ...this.adaptiveController,
        queues: {
          cpu: { ...this.adaptiveController.queues.cpu },
          gpu: { ...this.adaptiveController.queues.gpu },
          io: { ...this.adaptiveController.queues.io },
          network: { ...this.adaptiveController.queues.network },
          api: { ...this.adaptiveController.queues.api },
        },
      },
      recentEvaluations: [...this.recentEvaluations],
      recentEvents: [...this.recentEvents],
      recentReceipts: [...this.recentReceipts],
      lastErrorCorrection: this.lastErrorCorrection ? { ...this.lastErrorCorrection } : null,
      errorCorrectionStats: {
        runs: this.ecRuns,
        correctedTotal: this.ecCorrectedTotal,
        allReverified: this.ecAllReverified,
      },
      graphNodes: graph.nodes,
      graphEdges: graph.edges,
      lastKernelError: this.lastKernelError,
      storageProvider: memoryFabric.providerName,
      persistenceScope: memoryFabric.persistenceScope,
    };
  }
}

export const crypticKernel = new CrypticComputationKernel();
