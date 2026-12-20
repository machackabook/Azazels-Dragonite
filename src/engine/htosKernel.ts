// ============================================================================
// HT-OS 0.2 KERNEL — HAMILTONIAN / GAIA / OMNI / Æ MASTER SYNTHESIS
// Operating Principle: Unified State · Multiple Representations · Verified Evolution
// ============================================================================

import { LatticeEdge, Vec3 } from './worldEngine';

export const HTOS_VERSION = 'HT-OS 0.2';

export type OperatingCycleStage =
  | 'OBSERVE'
  | 'MODEL'
  | 'GENERATE'
  | 'SIMULATE'
  | 'MEASURE'
  | 'VERIFY'
  | 'APPROVE'
  | 'CHECKPOINT'
  | 'LEARN';

export const OPERATING_CYCLE_STAGES: readonly OperatingCycleStage[] = [
  'OBSERVE',
  'MODEL',
  'GENERATE',
  'SIMULATE',
  'MEASURE',
  'VERIFY',
  'APPROVE',
  'CHECKPOINT',
  'LEARN',
] as const;

export interface CanonicalStateTransition {
  transitionId: string;
  htosVersion: string;
  timestampIso: string;
  cycleStage: OperatingCycleStage;
  inputStateHash: string;
  operator: string;
  parameters: Record<string, string | number | boolean>;
  outputStateHash: string;
  verificationResult: 'VERIFIED' | 'REJECTED' | 'EXPERIMENTAL_RECORD';
}

// ============================================================================
// V. OMNI DATA — VERSIONED LEXICON + VARIABLE-LENGTH ULEB128 + LITERAL FRAMING
// Exact byte-for-byte reversible encoding (unknown tokens preserved losslessly)
// ============================================================================

export const OMNI_LEXICON_REVISION = 'omni.lexicon.uleb128.v0.2.0';

// Tag byte 0x00 => literal UTF-8 segment followed by ULEB128 byte length + raw bytes
// Tag byte 0x01 => lexicon token reference followed by ULEB128 token ID (>= 1)
const TAG_LITERAL_FRAME = 0x00;
const TAG_LEXICON_TOKEN = 0x01;

export const OMNI_PINNED_LEXICON: ReadonlyArray<{ id: number; token: string }> = [
  { id: 1, token: 'ARTIFACT_MANIFEST.md' },
  { id: 2, token: 'DECISION_LOG.md' },
  { id: 3, token: 'MEMORY_HANDOFF.md' },
  { id: 4, token: 'OPEN_WORK.md' },
  { id: 5, token: 'PROJECT_STATE.md' },
  { id: 6, token: 'AE.WORLD.MIDWAY.v1' },
  { id: 7, token: 'AE.CRYSTAL.ROOT' },
  { id: 8, token: 'AE.SL6.DUALTRACE.4P' },
  { id: 9, token: 'RAVENEYE' },
  { id: 10, token: 'CRYPTIC' },
  { id: 11, token: 'NEXUS' },
  { id: 12, token: 'GAIA' },
  { id: 13, token: 'HCCGN_TCCO' },
  { id: 14, token: 'DREAM_ENGINE' },
  { id: 15, token: 'TDOC-' },
  { id: 16, token: 'sha256' },
  { id: 17, token: 'public/assets/aistudio/' },
  { id: 18, token: 'VALID_64_HEX' },
  { id: 19, token: 'HT-OS 0.2' },
  { id: 20, token: 'HAMILTONIAN' },
  { id: 128, token: 'SOURCE_MANIFEST_2__caf06c10.json' }, // Exercises multi-byte ULEB128!
  { id: 257, token: 'PLATINUM_DIAMOND' }, // Exercises 2-byte ULEB128!
  { id: 16385, token: 'SYMPLECTIC_PHASE_SPACE' }, // Exercises 3-byte ULEB128!
];

export function encodeUleb128(value: number): number[] {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`ULEB128 requires non-negative integer, got ${value}`);
  }
  const out: number[] = [];
  let v = value;
  do {
    let byte = v & 0x7f;
    v = Math.floor(v / 128);
    if (v !== 0) {
      byte |= 0x80;
    }
    out.push(byte);
  } while (v !== 0);
  return out;
}

export function decodeUleb128(
  bytes: Uint8Array,
  offset: number
): { value: number; nextOffset: number } {
  let result = 0;
  let multiplier = 1;
  let idx = offset;
  while (idx < bytes.length) {
    const byte = bytes[idx++];
    result += (byte & 0x7f) * multiplier;
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: idx };
    }
    multiplier *= 128;
    if (multiplier > Number.MAX_SAFE_INTEGER) {
      throw new Error('ULEB128 integer overflow');
    }
  }
  throw new Error('Truncated ULEB128 sequence');
}

export interface OmniEncodeStats {
  lexiconRevision: string;
  originalByteLength: number;
  encodedByteLength: number;
  compressionRatio: number;
  lexiconHits: number;
  literalFramesPreserved: number;
  maxUleb128ByteWidth: number;
  encodedHexPreview: string;
}

export interface OmniRoundtripReport extends OmniEncodeStats {
  inputSha256: string;
  reconstructedSha256: string;
  exactByteMatch: boolean;
  reconstructedSample: string;
}

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: false });

export function omniEncodeWithLexicon(inputText: string): {
  encoded: Uint8Array;
  stats: OmniEncodeStats;
} {
  const originalBytes = utf8Encoder.encode(inputText);
  // Sort longest tokens first for greedy deterministic matching
  const sortedTokens = [...OMNI_PINNED_LEXICON].sort((a, b) => b.token.length - a.token.length);

  const out: number[] = [];
  let cursor = 0;
  let literalStart = 0;
  let lexiconHits = 0;
  let literalFramesPreserved = 0;
  let maxUlebWidth = 1;

  const flushLiteral = (endIdx: number) => {
    if (endIdx <= literalStart) return;
    const sliceBytes = utf8Encoder.encode(inputText.slice(literalStart, endIdx));
    out.push(TAG_LITERAL_FRAME);
    const lenBytes = encodeUleb128(sliceBytes.length);
    if (lenBytes.length > maxUlebWidth) maxUlebWidth = lenBytes.length;
    for (const b of lenBytes) out.push(b);
    for (let i = 0; i < sliceBytes.length; i++) out.push(sliceBytes[i]);
    literalFramesPreserved += 1;
  };

  while (cursor < inputText.length) {
    let matched: { id: number; token: string } | null = null;
    for (const entry of sortedTokens) {
      if (inputText.startsWith(entry.token, cursor)) {
        matched = entry;
        break;
      }
    }
    if (matched) {
      flushLiteral(cursor);
      out.push(TAG_LEXICON_TOKEN);
      const idBytes = encodeUleb128(matched.id);
      if (idBytes.length > maxUlebWidth) maxUlebWidth = idBytes.length;
      for (const b of idBytes) out.push(b);
      lexiconHits += 1;
      cursor += matched.token.length;
      literalStart = cursor;
    } else {
      cursor += 1;
    }
  }
  flushLiteral(inputText.length);

  const encoded = new Uint8Array(out);
  const previewLen = Math.min(32, encoded.length);
  let hexPreview = '';
  for (let i = 0; i < previewLen; i++) {
    hexPreview += encoded[i].toString(16).padStart(2, '0');
  }

  return {
    encoded,
    stats: {
      lexiconRevision: OMNI_LEXICON_REVISION,
      originalByteLength: originalBytes.length,
      encodedByteLength: encoded.length,
      compressionRatio:
        originalBytes.length > 0
          ? Number((encoded.length / originalBytes.length).toFixed(4))
          : 1,
      lexiconHits,
      literalFramesPreserved,
      maxUleb128ByteWidth: maxUlebWidth,
      encodedHexPreview: hexPreview,
    },
  };
}

export function omniDecodeWithLexicon(encoded: Uint8Array): string {
  const byId = new Map<number, string>(OMNI_PINNED_LEXICON.map((e) => [e.id, e.token]));
  const chunks: string[] = [];
  let offset = 0;

  while (offset < encoded.length) {
    const tag = encoded[offset++];
    if (tag === TAG_LITERAL_FRAME) {
      const { value: byteLen, nextOffset } = decodeUleb128(encoded, offset);
      offset = nextOffset;
      if (offset + byteLen > encoded.length) {
        throw new Error('Corrupt OMNI literal frame: length exceeds buffer');
      }
      const slice = encoded.subarray(offset, offset + byteLen);
      chunks.push(utf8Decoder.decode(slice));
      offset += byteLen;
    } else if (tag === TAG_LEXICON_TOKEN) {
      const { value: tokenId, nextOffset } = decodeUleb128(encoded, offset);
      offset = nextOffset;
      const token = byId.get(tokenId);
      if (token === undefined) {
        throw new Error(`Unknown OMNI lexicon ULEB128 token ID: ${tokenId}`);
      }
      chunks.push(token);
    } else {
      throw new Error(`Invalid OMNI frame tag byte: 0x${tag.toString(16)}`);
    }
  }

  return chunks.join('');
}

// ============================================================================
// VI. Æ PAIRED PROCESSING — AE.SL6.DUALTRACE.4P (4-LANE INVERTIBLE OPERATORS)
// Lane 1: Automation Forward  1 → 2 → 3 → 4  (polarity +1)
// Lane 2: Shadow Inverse      4 → 3 → 2 → 1  (inverse of Lane 1)
// Lane 3: Automation Reverse  4 → 3 → 2 → 1  (polarity -1, reverse orientation)
// Lane 4: Shadow Inverse      1 → 2 → 3 → 4  (inverse of Lane 3)
// ============================================================================

export type Vec4 = [number, number, number, number];

export interface DualTraceLaneResult {
  laneId: 'LANE_1_AUTO_FWD' | 'LANE_2_SHADOW_INV' | 'LANE_3_AUTO_REV' | 'LANE_4_SHADOW_INV';
  sequence: '1234' | '4321';
  orientation: 'FORWARD' | 'REVERSE';
  polarity: 1 | -1;
  inputVector: Vec4;
  outputVector: Vec4;
  residualL2: number;
  passed: boolean;
}

export interface DualTrace4PReport {
  protocol: 'AE.SL6.DUALTRACE.4P';
  evaluatedAtIso: string;
  seedHex: string;
  thetaRad: number;
  shearAlpha: number;
  scaleBeta: number;
  lanes: DualTraceLaneResult[];
  forwardPairResidualL2: number;
  reversePairResidualL2: number;
  maxResidualL2: number;
  residualBound: number;
  polarityPreserved: boolean;
  allLanesVerified: boolean;
}

// Four strictly invertible elementary symplectic / affine-orthogonal operators:
// Op 1: Planar rotation in (x0, x1) by polarity * theta
// Op 2: Symplectic shear in (x1, x2): x2' = x2 + polarity * alpha * x1
// Op 3: Volume-preserving squeeze in (x0, x3): x0' = beta * x0, x3' = x3 / beta
// Op 4: Planar rotation in (x2, x3) by polarity * (theta * 0.75)

function applyOp(
  opNum: 1 | 2 | 3 | 4,
  v: Vec4,
  theta: number,
  alpha: number,
  beta: number,
  polarity: 1 | -1,
  inverse: boolean
): Vec4 {
  const s = inverse ? -1 : 1;
  const p = polarity * s;
  const [x0, x1, x2, x3] = v;

  if (opNum === 1) {
    const a = p * theta;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return [c * x0 - sn * x1, sn * x0 + c * x1, x2, x3];
  }
  if (opNum === 2) {
    return [x0, x1, x2 + p * alpha * x1, x3];
  }
  if (opNum === 3) {
    const effBeta = p > 0 ? beta : 1 / beta;
    return [x0 * effBeta, x1, x2, x3 / effBeta];
  }
  // Op 4
  const a = p * (theta * 0.75);
  const c = Math.cos(a);
  const sn = Math.sin(a);
  return [x0, x1, c * x2 - sn * x3, sn * x2 + c * x3];
}

function l2Distance4(a: Vec4, b: Vec4): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function roundVec4(v: Vec4): Vec4 {
  return [
    Number(v[0].toFixed(8)),
    Number(v[1].toFixed(8)),
    Number(v[2].toFixed(8)),
    Number(v[3].toFixed(8)),
  ];
}

export function seedVectorFromHex(hex: string): Vec4 {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '').padEnd(32, 'a');
  const out: number[] = [];
  for (let i = 0; i < 4; i++) {
    const word = parseInt(clean.slice(i * 8, i * 8 + 8), 16);
    out.push(((word % 20000) / 10000) - 1); // [-1, 1)
  }
  return [out[0], out[1], out[2], out[3]];
}

export function executeDualTrace4P(
  seedHex: string,
  thetaRad = 0.7853981633974483, // pi/4
  shearAlpha = 0.6180339887498949, // 1/phi
  scaleBeta = 1.25
): DualTrace4PReport {
  const safeBeta = Math.max(0.25, Math.min(4.0, Number.isFinite(scaleBeta) ? scaleBeta : 1.25));
  const residualBound = 1e-11;
  const x0 = seedVectorFromHex(seedHex);

  // Lane 1: Automation Forward (1 -> 2 -> 3 -> 4), polarity +1
  let l1: Vec4 = x0;
  for (const op of [1, 2, 3, 4] as const) {
    l1 = applyOp(op, l1, thetaRad, shearAlpha, safeBeta, 1, false);
  }

  // Lane 2: Shadow Inverse (4 -> 3 -> 2 -> 1), exact mathematical inverse of Lane 1
  let l2: Vec4 = l1;
  for (const op of [4, 3, 2, 1] as const) {
    l2 = applyOp(op, l2, thetaRad, shearAlpha, safeBeta, 1, true);
  }
  const forwardPairResidualL2 = l2Distance4(x0, l2);

  // Lane 3: Automation Reverse (4 -> 3 -> 2 -> 1), polarity -1 (explicit reverse orientation)
  let l3: Vec4 = x0;
  for (const op of [4, 3, 2, 1] as const) {
    l3 = applyOp(op, l3, thetaRad, shearAlpha, safeBeta, -1, false);
  }

  // Lane 4: Shadow Inverse (1 -> 2 -> 3 -> 4), exact mathematical inverse of Lane 3
  let l4: Vec4 = l3;
  for (const op of [1, 2, 3, 4] as const) {
    l4 = applyOp(op, l4, thetaRad, shearAlpha, safeBeta, -1, true);
  }
  const reversePairResidualL2 = l2Distance4(x0, l4);

  const maxResidualL2 = Math.max(forwardPairResidualL2, reversePairResidualL2);
  // Polarity distinction check: forward state l1 and reverse state l3 must be distinct under non-trivial params
  const polaritySeparation = l2Distance4(l1, l3);
  const polarityPreserved = polaritySeparation > 1e-6;
  const allLanesVerified = maxResidualL2 < residualBound && polarityPreserved;

  const lanes: DualTraceLaneResult[] = [
    {
      laneId: 'LANE_1_AUTO_FWD',
      sequence: '1234',
      orientation: 'FORWARD',
      polarity: 1,
      inputVector: roundVec4(x0),
      outputVector: roundVec4(l1),
      residualL2: 0,
      passed: true,
    },
    {
      laneId: 'LANE_2_SHADOW_INV',
      sequence: '4321',
      orientation: 'FORWARD',
      polarity: 1,
      inputVector: roundVec4(l1),
      outputVector: roundVec4(l2),
      residualL2: forwardPairResidualL2,
      passed: forwardPairResidualL2 < residualBound,
    },
    {
      laneId: 'LANE_3_AUTO_REV',
      sequence: '4321',
      orientation: 'REVERSE',
      polarity: -1,
      inputVector: roundVec4(x0),
      outputVector: roundVec4(l3),
      residualL2: 0,
      passed: polarityPreserved,
    },
    {
      laneId: 'LANE_4_SHADOW_INV',
      sequence: '1234',
      orientation: 'REVERSE',
      polarity: -1,
      inputVector: roundVec4(l3),
      outputVector: roundVec4(l4),
      residualL2: reversePairResidualL2,
      passed: reversePairResidualL2 < residualBound,
    },
  ];

  return {
    protocol: 'AE.SL6.DUALTRACE.4P',
    evaluatedAtIso: new Date().toISOString(),
    seedHex: seedHex.slice(0, 32),
    thetaRad,
    shearAlpha,
    scaleBeta: safeBeta,
    lanes,
    forwardPairResidualL2,
    reversePairResidualL2,
    maxResidualL2,
    residualBound,
    polarityPreserved,
    allLanesVerified,
  };
}

// ============================================================================
// IV. GAIA PROCEDURAL GEOMETRY — 3D VICSEK CROSS FRACTAL GENERATOR
// ============================================================================

export function generateVicsekFractalEdges(
  depth: 1 | 2 = 2
): { vertices: Vec3[]; edges: LatticeEdge[] } {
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

  // Outer containment cube
  addCube(0, 0, 0, 1.0, 'outer_cube');

  // 3D Vicsek Cross offsets: center (0,0,0) + 6 face-axis arms (±1,0,0), (0,±1,0), (0,0,±1)
  const vicsekOffsets: Array<[number, number, number]> = [
    [0, 0, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

  const step1 = 2 / 3;
  const half1 = 1 / 3;

  for (const [ix, iy, iz] of vicsekOffsets) {
    const cx = ix * step1;
    const cy = iy * step1;
    const cz = iz * step1;
    const isCenter = ix === 0 && iy === 0 && iz === 0;
    addCube(cx, cy, cz, half1 * 0.92, isCenter ? 'diamond_core' : 'menger_sub');

    if (depth === 2) {
      const step2 = step1 / 3;
      const half2 = half1 / 3;
      for (const [jx, jy, jz] of vicsekOffsets) {
        if (jx === 0 && jy === 0 && jz === 0) continue;
        addCube(
          cx + jx * step2,
          cy + jy * step2,
          cz + jz * step2,
          half2 * 0.84,
          isCenter ? 'diamond_core' : 'menger_sub'
        );
      }
    }
  }

  return { vertices, edges };
}

// ============================================================================
// STRICT MIDWAY VERIFICATION & EVOLUTION CANDIDATE TYPES
// ============================================================================

export interface StrictVerificationGate {
  gateId: string;
  name: string;
  category: 'INTEGRITY' | 'MIDWAY' | 'OMNI' | 'AE_4P' | 'AUTHENTICITY';
  passed: boolean;
  durationMs: number;
  detail: string;
  digestPreview?: string;
}

export interface StrictMidwayVerificationReport {
  verificationId: string;
  htosVersion: string;
  executedAtIso: string;
  totalDurationMs: number;
  overallPassed: boolean;
  passedGates: number;
  totalGates: number;
  // Explicit separation of Content Integrity vs Authenticity & Authorization (Directive VIII)
  contentIntegrityPassed: boolean;
  authenticityVerified: boolean;
  authorizationStatus: 'AUTHORIZED_SEPARATED_KEYS' | 'REVIEW_REQUIRED';
  // Exact midway cryptographic anchors
  midwaySlot: number;
  midwayAnchorFile: string;
  midwayAnchorSha256: string;
  midwayHashSha256: string;
  recomputedMidwayHashSha256: string;
  midwayBitExactMatch: boolean;
  secondHalfHashSha256: string;
  finalConvergedRootSha256: string;
  sourceManifestEntriesCount: number;
  tdocsVerifiedOnDisk: number;
  pinnedAnchorsValid64Hex: number;
  // Sub-system proofs
  omniRoundtrip: OmniRoundtripReport;
  dualTrace4P: DualTrace4PReport;
  // Ed25519 receipt & canonical transition
  ed25519Receipt: {
    signerFingerprintSha256: string;
    adamVerifierFingerprintSha256: string;
    keySeparationVerified: boolean;
    receiptDigestSha256: string;
    signatureBase64: string;
    signatureVerified: boolean;
  };
  stateTransition: CanonicalStateTransition;
  gates: StrictVerificationGate[];
}

export interface EvolutionCandidateRecord {
  candidateId: string;
  createdAtIso: string;
  targetComponent: 'GAIA_LATTICE_LOD' | 'OMNI_LEXICON_FRAME' | 'SYMPLECTIC_DT' | 'HASH_BATCH_TUNING';
  hypothesis: string;
  baselineMetric: number;
  candidateMetric: number;
  metricUnit: string;
  deltaPercent: number;
  stabilityCheckPassed: boolean;
  regressionDetected: boolean;
  status: 'APPROVED_CHECKPOINT' | 'PRESERVED_FAILED_CANDIDATE';
  cycleStagesCompleted: OperatingCycleStage[];
  stateTransition: CanonicalStateTransition;
}
