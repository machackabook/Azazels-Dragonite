/**
 * AE.CRYPTIC.COMPUTATIONAL.FABRIC.2.0
 * Core type contracts for Prime Tree, Four-Lane DualTrace, Mining Adapters,
 * HCCGN Universal Clock, Bellman Adaptive I/O, Error Correction, and Memory Fabric.
 */

export interface PrimeAnchorConfig {
  anchor: 'GRAND_SEED_POD';
  symbol: '🌱';
  primes: readonly [2, 3, 11, 23];
  primary_modulus: 97152;
  primary_phi: 28160;
  compact_modulus: 1518;
  compact_phi: 440;
}

export const CANONICAL_PRIME_ANCHOR: PrimeAnchorConfig = {
  anchor: 'GRAND_SEED_POD',
  symbol: '🌱',
  primes: [2, 3, 11, 23],
  primary_modulus: 97152,
  primary_phi: 28160,
  compact_modulus: 1518,
  compact_phi: 440,
};

export interface FactorizationTerm {
  prime: number;
  exponent: number;
}

export interface ReversiblePrimeRecord {
  primeId: string;
  value: number;
  isPrimeVerified: boolean;
  factorization: FactorizationTerm[];
  parentPrimeId: string | null;
  selectionIndex: number;
  forwardPosition: number;
  reversePosition: number;
  inverseIndex: number;
  status: 'included' | 'omitted';
  omissionReason: string | null;
}

export interface PrimeTraversalConfig {
  modulus: number;
  phi: number;
  startIndex: number;
  stride: number;
  strideInverse: number;
  strideInverseVerified: boolean;
}

export interface CandidatePartition {
  partitionId: string;
  rangeStart: number;
  rangeEnd: number; // inclusive
  estimatedQualifyingCount: number;
  verifiedQualifyingCount: number | null;
  fingerprint: string;
  assignedLane: LaneId | null;
  cursor: number;
  completedCount: number;
  status: 'unassigned' | 'leased' | 'completed' | 'reclaimed';
}

export interface CandidateLease {
  leaseId: string;
  partitionId: string;
  rangeStart: number;
  rangeEnd: number;
  algorithmId: string;
  templateEpoch: number;
  lane: LaneId;
  allocatedAtMs: number;
  expiresAtMs: number;
  checkpointNonce: number;
  completedCount: number;
  completionStatus: 'active' | 'completed' | 'expired' | 'stale';
  reclamationStatus: 'none' | 'reclaimed';
}

export type ConsensusType = 'pow' | 'pow_merged' | 'pos_observer';

export type AlgorithmImplementationStatus =
  | 'implemented_verified'
  | 'observer_only'
  | 'not_implemented_in_browser';

export interface MiningWorkTemplate {
  templateId: string;
  epoch: number;
  networkId: string;
  algorithmId: string;
  version: number;
  prevBlockHashHex: string;
  merkleRootHex: string;
  timestamp: number;
  bitsHex: string;
  target: bigint;
  extraNonceHex?: string;
  auxPowChainId?: number;
  note?: string;
}

export interface MiningAlgorithmAdapter {
  algorithmId: string;
  networkId: string;
  displayName: string;
  consensusType: ConsensusType;
  implementationStatus: AlgorithmImplementationStatus;
  statusNote: string;
  digestBits: number;
  nonceWidthBits: number;
  validateConfiguration(config: unknown): boolean;
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array;
  executeWork(input: Uint8Array, parameters?: Record<string, unknown>): Promise<Uint8Array>;
  verifyResult(input: Uint8Array, result: Uint8Array, target: bigint): Promise<boolean>;
  formatDisplayHash(digest: Uint8Array): string;
}

export interface CandidateEvaluation {
  evaluationId: string;
  templateId: string;
  templateEpoch: number;
  algorithmId: string;
  inputHex: string;
  inputFingerprint: string;
  candidateNonce: number;
  parameters: Record<string, unknown>;
  computedDigestHex: string;
  displayHashHex: string;
  targetHex: string;
  meetsTarget: boolean;
  lane: LaneId;
  classification: 'unique_search' | 'shadow_verification';
  timestampMs: number;
  durationNs: number;
  verified: boolean;
}

export interface ThroughputTelemetry {
  uniqueCompleted: number;
  shadowVerifications: number;
  failedEvaluations: number;
  interruptedEvaluations: number;
  duplicateCandidates: number;
  staleTemplates: number;
  reclaimedWork: number;
  acceptedProtocolResults: number;
  elapsedSeconds: number;
  uniqueHashRatePerSec: number;
  singleAttemptProbability: number;
  cumulativeSuccessProbability: number;
  estimatedSecondsTo50Pct: number | null;
  estimatedSecondsTo90Pct: number | null;
}

export type LaneId = 'L1' | 'L2' | 'L3' | 'L4';
export type LaneRole = 'automation' | 'shadow';
export type LaneOrder = '1234' | '4321';

export interface LaneState {
  laneId: LaneId;
  pairedLaneId: LaneId;
  role: LaneRole;
  order: LaneOrder;
  polarity: 1 | -1;
  cursor: number;
  originalTicketId: string;
  opposingTicketId: string;
  originalPosition: number;
  operatorVersion: string;
  fractionalCheckpoint: number; // F={0.1..0.9} or R={0.9..0.1}
  wholeCycleCount: number;
  reconstructionResidual: number;
  midpointComparisonStatus: 'pending' | 'matched' | 'mismatch';
  completionStatus: 'idle' | 'running' | 'paused' | 'completed' | 'mismatch_halted';
  uniqueEvaluations: number;
  shadowEvaluations: number;
  activeLeaseId: string | null;
  lastDigestHex: string | null;
}

export interface ChunkLaneAllocation {
  laneId: LaneId;
  byteOffsetStart: number;
  byteOffsetEnd: number; // exclusive
  totalBytes: 2097152;
  payloadBytes: 2000000;
  tailBytes: 97152;
  tailOffsetStart: number;
  reservedBytes: number;
  allocatedBytes: number;
  writtenBytes: number;
  verifiedBytes: number;
  checksumSha256Hex: string | null;
  tailTraversalStride: number;
  tailSamplesVerified: number;
  disjointVerified: boolean;
}

export interface ChunkFabricState {
  totalReservedBytes: 8388608;
  totalAllocatedBytes: number;
  totalWrittenBytes: number;
  totalVerifiedBytes: number;
  lanes: Record<LaneId, ChunkLaneAllocation>;
  allBytesAccountedOnce: boolean;
}

export interface ClockMeasurement {
  tickIndex: number;
  scheduledDeadlineNs: number;
  actualDispatchNs: number;
  completionNs: number;
  jitterNs: number;
  durationNs: number;
  clockSource: string;
  clockUncertaintyNs: number;
  completedOps: number;
  failedOps: number;
  queueDepth: number;
  cpuUtilizationPct: number;
  gpuUtilizationPct: number | null;
  memoryPressurePct: number | null;
}

export interface SolverWindowSnapshot {
  windowIndex: number;
  nominalBaseIntervalNs: 100000;
  nominalWindowNs: 500000;
  measuredWindowNs: number;
  meanJitterNs: number;
  maxJitterNs: number;
  completedUniqueOps: number;
  completedShadowOps: number;
  excludedFailedOps: number;
  ticks: ClockMeasurement[];
}

export type ResourceQueueName = 'cpu' | 'gpu' | 'io' | 'network' | 'api';

export interface ResourceQueueMetrics {
  queue: ResourceQueueName;
  depth: number;
  capacity: number;
  reservedOverheadPct: number;
  inFlight: number;
  completed: number;
  droppedBackpressure: number;
  meanLatencyMs: number;
}

export interface AdaptiveControllerState {
  phase: 'OBSERVE' | 'EVALUATE' | 'SELECT' | 'TRANSFORM' | 'VERIFY' | 'ADAPT';
  batchSizePerTick: number;
  minBatchSize: number;
  maxBatchSize: number;
  targetCycleBudgetMs: number;
  observedCycleMs: number;
  reservedSystemOverheadPct: number;
  converged: boolean;
  queues: Record<ResourceQueueName, ResourceQueueMetrics>;
  adaptationCount: number;
  lastDecisionReason: string;
}

export interface ArxTransformResult {
  rounds: number;
  inputHex: string;
  forwardHex: string;
  reversedHex: string;
  roundTripExact: boolean;
  forwardAfterInverseExact: boolean;
  disclaimer: string;
}

export interface MinervaInverseReport {
  operatorName: string;
  rejectedAsNonInvertible: boolean;
  rejectionReason?: string;
  forwardReapplicationMatch: boolean;
  fullInvertibilityMatch: boolean;
  residual: number;
  inputSummary: string;
  reconstructedSummary: string;
  verifiedAtMs: number;
}

export interface ErrorCorrectionReport {
  scheme: 'QC-LDPC' | 'REED-SOLOMON-GF256';
  originalHex: string;
  encodedHex: string;
  corruptedHex: string;
  correctedHex: string;
  syndromeNonZeroBefore: boolean;
  syndromeZeroAfter: boolean;
  injectedErrorPositions: number[];
  detectedErrorPositions: number[];
  correctedCount: number;
  originalPreserved: boolean;
  minervaReverified: boolean;
  iterationsOrRoots: number;
  note: string;
}

export interface VoidMatrixNode {
  id: number; // 0..624, origin = 312
  x: number;
  y: number;
  z: number;
  t: number;
  timestampMs: number;
  computationId: string | null;
  fieldSample: number;
  metricNorm: number;
  provenanceFingerprint: string;
  uncertainty: number;
}

export interface VoidMatrixEdge {
  fromId: number;
  toId: number;
  axis: 'X' | 'Y' | 'Z' | 'T';
  direction: 1 | -1;
  transitionMetric: number;
}

export interface GeometricRoundTripReport {
  exponents: [number, number, number];
  inversionRadius: number;
  vertexCount: number;
  validVertexCount: number;
  invalidVertexCount: number;
  maxRoundTripError: number;
  allFinite: boolean;
  immutableSourcePreserved: boolean;
}

export interface SpacetimeDisplacement {
  dx: number;
  dy: number;
  dz: number;
  dtSeconds: number;
  spatialScaleMetersPerUnit: number;
  spatialDistanceMeters: number;
  minkowskiIntervalSq: number;
  intervalClass: 'timelike' | 'lightlike' | 'spacelike';
}

export type ReceiptLifecycleState =
  | 'CREATED'
  | 'COMPUTATION_COMPLETE'
  | 'LOCALLY_VERIFIED'
  | 'TARGET_MATCH'
  | 'SUBMITTED'
  | 'PROTOCOL_ACKNOWLEDGED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'DISPUTED'
  | 'REVERSED';

export type PersistenceScope =
  | 'in_memory'
  | 'browser_local'
  | 'server_persisted'
  | 'externally_anchored';

export interface ComputationEventRecord {
  eventId: string;
  schemaVersion: '2.0.0';
  computationId: string;
  parentComputationId: string | null;
  correlationId: string;
  sourceTemplateId: string;
  originalInputHex: string;
  originalInputFingerprint: string;
  algorithmId: string;
  algorithmParameters: Record<string, unknown>;
  primeAnchor: string;
  primePosition: number;
  lane: LaneId;
  leaseId: string | null;
  deadlineNs: number;
  dispatchNs: number;
  completionNs: number;
  actualWorkCount: number;
  classification: 'unique_search' | 'shadow_verification' | 'historical_fixture' | 'error_correction';
  digestHex: string;
  displayHashHex: string;
  blake2bSealHex: string;
  hmacAuthHex: string;
  verificationStatus: 'verified' | 'failed' | 'unverified' | 'tampered';
  errorCorrectionStatus: 'none' | 'verified' | 'failed';
  receiptState: ReceiptLifecycleState;
  resourceSnapshot: {
    durationNs: number;
    jitterNs: number;
    memoryBytesAllocated: number;
  };
  storageProvider: 'indexeddb' | 'in_memory';
  persistenceScope: PersistenceScope;
  createdAtIso: string;
}

export interface SolidifiedReceipt {
  receiptId: string;
  version: number;
  eventId: string;
  computationId: string;
  d0OriginalHash: string;
  hIntermediateHash: string;
  d3TransformedHash: string;
  authorizationFlags: {
    boundaryValid: boolean;
    capacityMeasured: boolean;
    recoveryVerified: boolean;
    algebraicVerified: boolean;
    cryptographicVerified: boolean;
    authorized: boolean;
  };
  lifecycleState: ReceiptLifecycleState;
  blake2bSealHex: string;
  hmacAuthHex: string;
  persistenceScope: PersistenceScope;
  solidifiedAtIso: string;
}

export interface IntegrityManifest {
  manifestId: string;
  generatedAtIso: string;
  schemaVersion: '2.0.0';
  storageProvider: 'indexeddb' | 'in_memory';
  persistenceScope: PersistenceScope;
  recordCount: number;
  merkleRootSha256Hex: string;
  blake2bSealHex: string;
}

export type GraphNodeKind =
  | 'source_template'
  | 'candidate_partition'
  | 'prime_selection'
  | 'residue_index'
  | 'hash_operation'
  | 'lane_event'
  | 'error_correction'
  | 'inverse_verification'
  | 'checkpoint'
  | 'receipt';

export type GraphEdgeKind =
  | 'input_dependency'
  | 'parent_child'
  | 'forward_transform'
  | 'reverse_reconstruction'
  | 'shadow_verification'
  | 'data_allocation'
  | 'checkpoint_transition';

export interface ObservatoryGraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  sublabel: string;
  lane?: LaneId;
  algorithmId?: string;
  verificationStatus: 'verified' | 'pending' | 'failed' | 'unverified';
  x: number;
  y: number;
  timestampMs: number;
  payload: Record<string, unknown>;
}

export interface ObservatoryGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  kind: GraphEdgeKind;
  label?: string;
}

export interface ObservatoryGraphSnapshot {
  snapshotId: string;
  createdAtIso: string;
  nodes: ObservatoryGraphNode[];
  edges: ObservatoryGraphEdge[];
  telemetrySummary: {
    uniqueCompleted: number;
    shadowVerifications: number;
    uniqueHashRatePerSec: number;
  };
}

export interface PolyglotProviderCapability {
  language: 'TypeScript/JavaScript' | 'Python' | 'Rust' | 'Go' | 'Bash' | 'PowerShell' | 'Wolfram' | 'SQL';
  providerId: string;
  available: boolean;
  executionContext: 'browser_native' | 'node_host' | 'unavailable';
  version: string | null;
  packageManager: string;
  note: string;
}

export interface AcceptanceTestResult {
  id: string;
  suite: 'mathematics' | 'mining' | 'clock_scheduler' | 'error_correction' | 'storage_receipts';
  name: string;
  passed: boolean;
  durationMs: number;
  expected: string;
  actual: string;
  details?: string;
}

export interface AcceptanceSuiteReport {
  runId: string;
  ranAtIso: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  totalDurationMs: number;
  results: AcceptanceTestResult[];
}
