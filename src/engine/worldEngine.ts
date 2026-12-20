// ============================================================================
// WORLD ENGINE CORE — Crystalline Diamond Dust · Molten Platinum Hardening
// Unified Formula: World Engine = Π_{m ∈ M_7} (intent × context × tools × memory × time)
// Modules: RAVENEYE · ADAM · CRYPTIC · NEXUS · GAIA · HCCGN/TCCO · @dream
// ============================================================================

export type WorldEngineModuleId =
  | 'RAVENEYE'
  | 'ADAM'
  | 'CRYPTIC'
  | 'NEXUS'
  | 'GAIA'
  | 'HCCGN_TCCO'
  | 'DREAM_ENGINE';

export type WorkspaceJumpTarget =
  | 'world_engine'
  | 'crystal'
  | 'void'
  | 'quantum'
  | 'cryptic'
  | 'sovereign'
  | 'globe';

export interface PinnedAnchorRaw {
  fileName: string;
  pastedHash: string;
  slotIndex: number; // 1..5
  half: 'FIRST_HALF' | 'MIDWAY_PIVOT' | 'SECOND_HALF';
  role: string;
}

export interface AuditedPinnedAnchor extends PinnedAnchorRaw {
  hexLength: number;
  isValidHexChars: boolean;
  auditStatus: 'VALID_64_HEX' | 'SHORT_63_HEX_VERIFY_SOURCE' | 'INVALID_FORMAT';
  auditNote: string;
}

export interface ModuleFactorVector {
  intent: number;
  context: number;
  tools: number;
  memory: number;
  time: number;
}

export interface WorldEngineModuleConfig {
  id: WorldEngineModuleId;
  code: string;
  name: string;
  nomenclature: string;
  role: string;
  accentHex: string;
  linkedWorkspace: WorkspaceJumpTarget;
  actionLabel: string;
  factors: ModuleFactorVector;
  anchorOrbitIndex: number;
}

export interface ModuleEvaluation {
  id: WorldEngineModuleId;
  product: number;
  geometricMean: number;
  log10Value: number;
}

export interface WorldEngineFormulaEvaluation {
  moduleResults: ModuleEvaluation[];
  totalProduct: number;
  geometricMean35D: number;
  log10Total: number;
  coherencePercent: number;
}

export interface SideProjectFunctionLink {
  id: string;
  name: string;
  nomenclature: string;
  description: string;
  workspaceTarget: WorkspaceJumpTarget;
  moduleId: WorldEngineModuleId;
  apiEndpoint: string;
  sourceArtifact: string;
  hardeningLayer: string;
}

export interface TDocOrchestraEntry {
  slot: number; // 1..35
  tdocId: string; // TDOC-01 .. TDOC-35
  title: string;
  moduleId: WorldEngineModuleId;
  half: 'PRE_MIDWAY' | 'MIDWAY_BOUNDARY' | 'POST_MIDWAY';
  sourcePath: string;
  sourceExists: boolean;
  sizeBytes: number;
  sha256: string;
  hardeningTier: string;
  linkedWorkspace: WorkspaceJumpTarget;
}

export interface MidwayHashCheckReport {
  checkedAtIso: string;
  protocol: string;
  midwaySlot: number; // 18 of 35
  midwayAnchorPivot: string; // MEMORY_HANDOFF.md (3 of 5)
  anchorAudit: AuditedPinnedAnchor[];
  valid64HexCount: number;
  short63HexCount: number;
  firstHalfCount: number;
  secondHalfCount: number;
  midwayHashSha256: string;
  secondHalfHashSha256: string;
  finalConvergedRootSha256: string;
  crystalRootAnchorSha256: string;
  crystalGenesisSha256: string;
  continuityVerified: boolean;
  verdict: 'CONVERGED_WITH_ANCHOR_LENGTH_ADVISORY' | 'CONVERGED_CLEAN';
  advisorySummary: string;
}

export interface WorldEngineBenchmarkResult {
  engine: 'node_sha256' | 'browser_webcrypto_sha256';
  measuredAtIso: string;
  iterations: number;
  durationMs: number;
  hashesPerSecond: number;
  bestLeadingZeroBits: number;
  bestNonce: number;
  bestDigestSha256: string;
  saltPrefix: string;
  platinumHardeningFactor: number;
}

export interface WorldEngineInvocationResult {
  ok: boolean;
  moduleId: WorldEngineModuleId;
  invokedAtIso: string;
  durationMs: number;
  summary: string;
  evidenceDigestSha256: string;
  metrics: Record<string, string | number | boolean>;
  highlights: string[];
}

export interface WorldEngineStateSnapshot {
  schema: string;
  generatedAtIso: string;
  hardeningProfile: {
    name: string;
    primaryMaterial: string;
    overweightLayer: string;
    securityLayers: string[];
  };
  modules: WorldEngineModuleConfig[];
  sideProjects: SideProjectFunctionLink[];
  tdocs: TDocOrchestraEntry[];
  midwayCheck: MidwayHashCheckReport;
  crystalRootSummary: {
    genesisDigestSha256: string;
    latestAcceptedMerkleRoot: string;
    latestCheckpointVersion: number;
    adamReceiptsCount: number;
    totalWorkspaceLeaves: number;
  };
  latestServerBenchmark: WorldEngineBenchmarkResult | null;
}

// ============================================================================
// 5 PINNED HANDOFF ANCHORS (Preserved verbatim + honest SHA-256 length audit)
// ============================================================================

export const PINNED_HANDOFF_ANCHORS: PinnedAnchorRaw[] = [
  {
    slotIndex: 1,
    fileName: 'ARTIFACT_MANIFEST.md',
    pastedHash: '1e945b583ed6daaf1aef4602fc26e7335bb035f3f46849682420a71628e8a1c8',
    half: 'FIRST_HALF',
    role: 'Canonical artifact inventory & provenance index',
  },
  {
    slotIndex: 2,
    fileName: 'DECISION_LOG.md',
    pastedHash: 'f0c83200fd92f0c6b5364aea2f44d2dab3ea0bd2f4b099fd748ac45e2cea7fc7',
    half: 'FIRST_HALF',
    role: 'Architectural ADRs & Crystalline tier commitments',
  },
  {
    slotIndex: 3,
    fileName: 'MEMORY_HANDOFF.md',
    pastedHash: '0ff988494f82fb05e0f66e3b8d501f5c1229ed98ea04cadb8cf883c34f873bcb',
    half: 'MIDWAY_PIVOT',
    role: 'Midway continuity anchor (3/5) · Living memory handoff',
  },
  {
    slotIndex: 4,
    fileName: 'OPEN_WORK.md',
    pastedHash: '1adcc307dd472aa0b7e6498a7b2cbd4b20eaa44f23d9ed823bfc475573b0e703',
    half: 'SECOND_HALF',
    role: 'Active workstreams & unresolved hardening items',
  },
  {
    slotIndex: 5,
    fileName: 'PROJECT_STATE.md',
    pastedHash: 'dd4c80a079e068d89aa6524249cdbfc0b5b95648ead9971e5e43ff76f7f40036',
    half: 'SECOND_HALF',
    role: 'Converged workspace state & release ledger snapshot',
  },
];

export function auditPinnedAnchorHash(anchor: PinnedAnchorRaw): AuditedPinnedAnchor {
  const trimmed = anchor.pastedHash.trim();
  const isValidHexChars = /^[0-9a-fA-F]+$/.test(trimmed);
  const hexLength = trimmed.length;

  if (isValidHexChars && hexLength === 64) {
    return {
      ...anchor,
      hexLength,
      isValidHexChars,
      auditStatus: 'VALID_64_HEX',
      auditNote: 'Valid 256-bit (64-hex) SHA-256 digest format.',
    };
  }

  if (isValidHexChars && hexLength === 63) {
    return {
      ...anchor,
      hexLength,
      isValidHexChars,
      auditStatus: 'SHORT_63_HEX_VERIFY_SOURCE',
      auditNote:
        'Preserved verbatim as pasted (63 hex chars; missing 1 nibble from full 64-hex SHA-256). Re-verify original checksum output.',
    };
  }

  return {
    ...anchor,
    hexLength,
    isValidHexChars,
    auditStatus: 'INVALID_FORMAT',
    auditNote: `Unexpected digest format (${hexLength} chars).`,
  };
}

// ============================================================================
// SEVEN NAMED WORLD ENGINE MODULES
// ============================================================================

export const DEFAULT_WORLD_ENGINE_MODULES: WorldEngineModuleConfig[] = [
  {
    id: 'RAVENEYE',
    code: 'M1 · RAVENEYE',
    name: 'RAVENEYE Threat & Forensics',
    nomenclature: 'RAVENEYE · Azazel MITRE ATT&CK · Telemetry Watch',
    role: 'Adversarial detection, MITRE Navigator mapping, and air-gap egress auditing.',
    accentHex: '#38bdf8',
    linkedWorkspace: 'crystal',
    actionLabel: 'Scan MITRE & Security Posture',
    factors: { intent: 0.94, context: 0.91, tools: 0.95, memory: 0.89, time: 0.92 },
    anchorOrbitIndex: 0,
  },
  {
    id: 'ADAM',
    code: 'M2 · ADAM',
    name: 'ADAM Independent Verification Gate',
    nomenclature: 'ADAM · Tier VI Ed25519 Verifier · Quarantine Authority',
    role: 'Separated cryptographic signature verification and automated quarantine receipts.',
    accentHex: '#e2e8f0',
    linkedWorkspace: 'crystal',
    actionLabel: 'Audit Tier VI Gate Receipts',
    factors: { intent: 0.98, context: 0.95, tools: 0.97, memory: 0.94, time: 0.93 },
    anchorOrbitIndex: 1,
  },
  {
    id: 'CRYPTIC',
    code: 'M3 · CRYPTIC',
    name: 'CRYPTIC Classical Hash & Work Fabric',
    nomenclature: 'CRYPTIC · SHA-256d Proof-of-Work · Molten Platinum Hardening',
    role: 'Measured classical SHA-256 throughput, hardware capability matrix, and work receipts.',
    accentHex: '#22d3ee',
    linkedWorkspace: 'cryptic',
    actionLabel: 'Run Classical Hash Verification',
    factors: { intent: 0.92, context: 0.90, tools: 0.96, memory: 0.91, time: 0.94 },
    anchorOrbitIndex: 2,
  },
  {
    id: 'NEXUS',
    code: 'M4 · NEXUS',
    name: 'NEXUS Sovereign Convergence Bus',
    nomenclature: 'NEXUS · Aurora Masterwork · Quantum-Granite Convergence',
    role: 'Cross-engine routing, OpenQASM statevector simulation, and Granite code analysis.',
    accentHex: '#818cf8',
    linkedWorkspace: 'quantum',
    actionLabel: 'Inspect Convergence Bus',
    factors: { intent: 0.95, context: 0.93, tools: 0.94, memory: 0.92, time: 0.91 },
    anchorOrbitIndex: 3,
  },
  {
    id: 'GAIA',
    code: 'M5 · GAIA',
    name: 'GAIA Root Provenance & DIID Core',
    nomenclature: 'GAIA · AE.CRYSTAL.ROOT · TDOC-11005 · Sovereign Seal',
    role: 'Immutable Merkle genesis seed, 1:1 DIID HiiS vault, and WebAuthn Pandora crypt.',
    accentHex: '#34d399',
    linkedWorkspace: 'sovereign',
    actionLabel: 'Verify Genesis & DIID Anchor',
    factors: { intent: 0.97, context: 0.94, tools: 0.93, memory: 0.96, time: 0.95 },
    anchorOrbitIndex: 4,
  },
  {
    id: 'HCCGN_TCCO',
    code: 'M6 · HCCGN/TCCO',
    name: 'HCCGN / TCCO Symplectic Lattice',
    nomenclature: 'HCCGN/TCCO · Cubic Fractal Lattice · Symplectic Diamond ◉',
    role: 'Störmer-Verlet Hamiltonian integration, Sierpinski 6-axis hypercube, and phase conservation.',
    accentHex: '#f8fafc',
    linkedWorkspace: 'globe',
    actionLabel: 'Verify Symplectic Conservation',
    factors: { intent: 0.93, context: 0.92, tools: 0.95, memory: 0.90, time: 0.96 },
    anchorOrbitIndex: 5,
  },
  {
    id: 'DREAM_ENGINE',
    code: 'M7 · @dream',
    name: '@dream Cosmic Web Synthesis Engine',
    nomenclature: '@dream · Æ VOID AE-M3 · Cosmic Web Sandbox · 35-TDoc Field',
    role: 'Non-destructive ideation synthesis, Æ VOID filesystem galaxy, and 35-TDoc field linking.',
    accentHex: '#bae6fd',
    linkedWorkspace: 'void',
    actionLabel: 'Synthesize @dream Field Pulse',
    factors: { intent: 0.91, context: 0.94, tools: 0.92, memory: 0.95, time: 0.93 },
    anchorOrbitIndex: 6,
  },
];

export function evaluateWorldEngineFormula(
  modules: WorldEngineModuleConfig[]
): WorldEngineFormulaEvaluation {
  const moduleResults: ModuleEvaluation[] = [];
  let totalProduct = 1;
  let totalLog10 = 0;

  for (const mod of modules) {
    const f = mod.factors;
    const clamped = [f.intent, f.context, f.tools, f.memory, f.time].map((v) =>
      Math.max(0.05, Math.min(1, Number.isFinite(v) ? v : 0.5))
    );
    const prod = clamped[0] * clamped[1] * clamped[2] * clamped[3] * clamped[4];
    const log10Val = Math.log10(prod);
    moduleResults.push({
      id: mod.id,
      product: prod,
      geometricMean: Math.pow(prod, 1 / 5),
      log10Value: log10Val,
    });
    totalProduct *= prod;
    totalLog10 += log10Val;
  }

  const totalDims = Math.max(1, modules.length * 5);
  const geometricMean35D = Math.pow(Math.max(1e-30, totalProduct), 1 / totalDims);

  return {
    moduleResults,
    totalProduct,
    geometricMean35D,
    log10Total: totalLog10,
    coherencePercent: geometricMean35D * 100,
  };
}

// ============================================================================
// SYMPLECTIC PHASE-SPACE INTEGRATOR (Störmer-Verlet / Diamond ◉ Oscillator)
// Preserves Hamiltonian H(q,p) = 0.5*|p|^2 + 0.5*ω^2*|q|^2 + 0.25*λ*(|q|^2)^2
// ============================================================================

export interface SymplecticPhaseState {
  qx: number;
  qy: number;
  qz: number;
  px: number;
  py: number;
  pz: number;
  omega: number;
  lambda: number;
  h0: number;
  currentH: number;
  energyDrift: number;
  stepCount: number;
  time: number;
  trail: Array<{ x: number; y: number; z: number }>;
}

export function computeHamiltonian(
  qx: number,
  qy: number,
  qz: number,
  px: number,
  py: number,
  pz: number,
  omega: number,
  lambda: number
): number {
  const p2 = px * px + py * py + pz * pz;
  const q2 = qx * qx + qy * qy + qz * qz;
  return 0.5 * p2 + 0.5 * omega * omega * q2 + 0.25 * lambda * q2 * q2;
}

export function createInitialSymplecticState(omega = 1.45, lambda = 0.38): SymplecticPhaseState {
  const qx = 0.86;
  const qy = 0.34;
  const qz = -0.28;
  const px = -0.32;
  const py = 0.91;
  const pz = 0.44;
  const h0 = computeHamiltonian(qx, qy, qz, px, py, pz, omega, lambda);
  return {
    qx,
    qy,
    qz,
    px,
    py,
    pz,
    omega,
    lambda,
    h0,
    currentH: h0,
    energyDrift: 0,
    stepCount: 0,
    time: 0,
    trail: [{ x: qx, y: qy, z: qz }],
  };
}

function forceAt(
  qx: number,
  qy: number,
  qz: number,
  omega: number,
  lambda: number
): [number, number, number] {
  const q2 = qx * qx + qy * qy + qz * qz;
  const k = omega * omega + lambda * q2;
  return [-k * qx, -k * qy, -k * qz];
}

export function stepSymplecticDiamond(
  state: SymplecticPhaseState,
  dt = 0.016,
  maxTrail = 140
): SymplecticPhaseState {
  const [fx0, fy0, fz0] = forceAt(state.qx, state.qy, state.qz, state.omega, state.lambda);
  const halfDt = 0.5 * dt;

  // Kick (half step)
  const pxHalf = state.px + halfDt * fx0;
  const pyHalf = state.py + halfDt * fy0;
  const pzHalf = state.pz + halfDt * fz0;

  // Drift (full step)
  const qxNext = state.qx + dt * pxHalf;
  const qyNext = state.qy + dt * pyHalf;
  const qzNext = state.qz + dt * pzHalf;

  // Kick (half step)
  const [fx1, fy1, fz1] = forceAt(qxNext, qyNext, qzNext, state.omega, state.lambda);
  const pxNext = pxHalf + halfDt * fx1;
  const pyNext = pyHalf + halfDt * fy1;
  const pzNext = pzHalf + halfDt * fz1;

  const currentH = computeHamiltonian(
    qxNext,
    qyNext,
    qzNext,
    pxNext,
    pyNext,
    pzNext,
    state.omega,
    state.lambda
  );

  const nextTrail =
    state.trail.length >= maxTrail
      ? [...state.trail.slice(state.trail.length - maxTrail + 1), { x: qxNext, y: qyNext, z: qzNext }]
      : [...state.trail, { x: qxNext, y: qyNext, z: qzNext }];

  return {
    ...state,
    qx: qxNext,
    qy: qyNext,
    qz: qzNext,
    px: pxNext,
    py: pyNext,
    pz: pzNext,
    currentH,
    energyDrift: Math.abs(currentH - state.h0),
    stepCount: state.stepCount + 1,
    time: state.time + dt,
    trail: nextTrail,
  };
}

// ============================================================================
// CUBIC FRACTAL LATTICE (MENGER SPONGE + 6-AXIS SIERPINSKI DIAMOND CORE ◉)
// ============================================================================

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface LatticeEdge {
  a: number;
  b: number;
  layer: 'outer_cube' | 'menger_sub' | 'diamond_core' | 'cosmic_filament';
}

export interface CubicFractalLatticeData {
  vertices: Vec3[];
  edges: LatticeEdge[];
  diamondDustPoints: Array<{ x: number; y: number; z: number; brightness: number; phase: number }>;
  moduleAnchors: Array<{ moduleId: WorldEngineModuleId; x: number; y: number; z: number }>;
  tdocNodes: Array<{ slot: number; x: number; y: number; z: number; isMidway: boolean }>;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateCubicFractalLattice(depth: 1 | 2 = 2): CubicFractalLatticeData {
  const vertices: Vec3[] = [];
  const edges: LatticeEdge[] = [];

  const addCube = (cx: number, cy: number, cz: number, half: number, layer: LatticeEdge['layer']) => {
    const base = vertices.length;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          vertices.push({ x: cx + sx * half, y: cy + sy * half, z: cz + sz * half });
        }
      }
    }
    const pairs: Array<[number, number]> = [
      [0, 1], [2, 3], [4, 5], [6, 7],
      [0, 2], [1, 3], [4, 6], [5, 7],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    for (const [u, v] of pairs) {
      edges.push({ a: base + u, b: base + v, layer });
    }
  };

  // Outer molten-platinum boundary cube
  addCube(0, 0, 0, 1.0, 'outer_cube');

  // Level-1 Menger sponge (20 solid subcubes where at most 1 coordinate is 0)
  const step1 = 2 / 3;
  const half1 = 1 / 3;
  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      for (let iz = -1; iz <= 1; iz++) {
        const zeroCount = (ix === 0 ? 1 : 0) + (iy === 0 ? 1 : 0) + (iz === 0 ? 1 : 0);
        if (zeroCount >= 2) continue;
        const cx = ix * step1;
        const cy = iy * step1;
        const cz = iz * step1;
        // Render corner & key edge subcubes cleanly without saturating the frame
        if (depth === 1 || Math.abs(ix) + Math.abs(iy) + Math.abs(iz) === 3) {
          addCube(cx, cy, cz, half1 * 0.94, 'menger_sub');
        }
        if (depth === 2 && Math.abs(ix) + Math.abs(iy) + Math.abs(iz) === 3) {
          // Level-2 fractal recursion at the 8 outer corners
          const step2 = step1 / 3;
          const half2 = half1 / 3;
          for (const jx of [-1, 1]) {
            for (const jy of [-1, 1]) {
              for (const jz of [-1, 1]) {
                addCube(
                  cx + jx * step2,
                  cy + jy * step2,
                  cz + jz * step2,
                  half2 * 0.88,
                  'menger_sub'
                );
              }
            }
          }
        }
      }
    }
  }

  // 6-Axis Sierpinski Diamond Core (◉ Octahedron + nested inner diamond)
  const addOctahedron = (r: number) => {
    const base = vertices.length;
    vertices.push(
      { x: r, y: 0, z: 0 },
      { x: -r, y: 0, z: 0 },
      { x: 0, y: r, z: 0 },
      { x: 0, y: -r, z: 0 },
      { x: 0, y: 0, z: r },
      { x: 0, y: 0, z: -r }
    );
    const octaPairs: Array<[number, number]> = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
      [0, 1], [2, 3], [4, 5],
    ];
    for (const [u, v] of octaPairs) {
      edges.push({ a: base + u, b: base + v, layer: 'diamond_core' });
    }
  };
  addOctahedron(0.62);
  addOctahedron(0.32);

  // 7 Module Anchors positioned on a balanced 3D orbital shell around the diamond core
  const moduleIds: WorldEngineModuleId[] = [
    'RAVENEYE',
    'ADAM',
    'CRYPTIC',
    'NEXUS',
    'GAIA',
    'HCCGN_TCCO',
    'DREAM_ENGINE',
  ];
  const moduleAnchors = moduleIds.map((moduleId, idx) => {
    const angle = (idx / moduleIds.length) * Math.PI * 2;
    const elev = ((idx % 3) - 1) * 0.42;
    const r = 1.28;
    return {
      moduleId,
      x: Math.cos(angle) * r,
      y: elev,
      z: Math.sin(angle) * r,
    };
  });

  // 35 TDoc nodes arranged on a golden-spiral Cosmic Web shell (slot 18 = Midway ◉ boundary)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const tdocNodes = Array.from({ length: 35 }, (_, idx) => {
    const slot = idx + 1;
    const y = 1 - (idx / 34) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * idx;
    const shellRadius = slot === 18 ? 0.78 : 1.48 + (idx % 3) * 0.08;
    return {
      slot,
      x: Math.cos(theta) * radiusAtY * shellRadius,
      y: y * shellRadius * 0.85,
      z: Math.sin(theta) * radiusAtY * shellRadius,
      isMidway: slot === 18,
    };
  });

  // Crystalline Diamond Dust particle field (180 deterministic micro-facets)
  const diamondDustPoints = Array.from({ length: 180 }, (_, idx) => {
    const u = seededUnit(idx * 3.1 + 1) * 2 - 1;
    const theta = seededUnit(idx * 7.3 + 2) * Math.PI * 2;
    const r = 0.35 + seededUnit(idx * 11.7 + 3) * 1.45;
    const root = Math.sqrt(Math.max(0, 1 - u * u));
    return {
      x: r * root * Math.cos(theta),
      y: r * u,
      z: r * root * Math.sin(theta),
      brightness: 0.35 + seededUnit(idx * 17.9 + 5) * 0.65,
      phase: seededUnit(idx * 23.3 + 9) * Math.PI * 2,
    };
  });

  return {
    vertices,
    edges,
    diamondDustPoints,
    moduleAnchors,
    tdocNodes,
  };
}

// ============================================================================
// REAL BROWSER WEB CRYPTO SHA-256 HASH-RATE BENCHMARK (ZERO FABRICATION)
// ============================================================================

export function countLeadingZeroBitsHex(hex: string): number {
  let bits = 0;
  for (let i = 0; i < hex.length; i++) {
    const nibble = parseInt(hex[i], 16);
    if (Number.isNaN(nibble)) break;
    if (nibble === 0) {
      bits += 4;
    } else {
      if (nibble < 2) bits += 3;
      else if (nibble < 4) bits += 2;
      else if (nibble < 8) bits += 1;
      break;
    }
  }
  return bits;
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function runBrowserSha256Batch(
  iterations = 1500,
  saltPrefix = 'AE.WORLD.PLATINUM.DIAMOND'
): Promise<WorldEngineBenchmarkResult> {
  const safeIters = Math.max(100, Math.min(20000, Math.floor(iterations)));
  const encoder = new TextEncoder();
  const start = performance.now();

  let bestLeadingZeroBits = -1;
  let bestNonce = 0;
  let bestDigest = '';

  const chunkSize = 64;
  for (let offset = 0; offset < safeIters; offset += chunkSize) {
    const end = Math.min(safeIters, offset + chunkSize);
    const promises: Array<Promise<ArrayBuffer>> = [];
    for (let nonce = offset; nonce < end; nonce++) {
      promises.push(
        crypto.subtle.digest('SHA-256', encoder.encode(`${saltPrefix}|${nonce}`))
      );
    }
    const digests = await Promise.all(promises);
    for (let i = 0; i < digests.length; i++) {
      const hex = bufferToHex(digests[i]);
      const zeros = countLeadingZeroBitsHex(hex);
      if (zeros > bestLeadingZeroBits) {
        bestLeadingZeroBits = zeros;
        bestNonce = offset + i;
        bestDigest = hex;
      }
    }
  }

  const durationMs = Math.max(0.5, performance.now() - start);
  const hashesPerSecond = Math.round((safeIters / durationMs) * 1000);

  return {
    engine: 'browser_webcrypto_sha256',
    measuredAtIso: new Date().toISOString(),
    iterations: safeIters,
    durationMs: Number(durationMs.toFixed(2)),
    hashesPerSecond,
    bestLeadingZeroBits: Math.max(0, bestLeadingZeroBits),
    bestNonce,
    bestDigestSha256: bestDigest,
    saltPrefix,
    platinumHardeningFactor: Number(Math.min(1, 0.72 + bestLeadingZeroBits * 0.025).toFixed(4)),
  };
}
