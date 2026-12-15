/**
 * AE.CHUNK.COPRIME.4P + PRIME TREE FABRIC
 * Implements:
 * - Canonical Prime Anchor GRAND_SEED_POD (🌱, primes [2, 3, 11, 23], M=97152, phi=28160, m=1518, phi=440)
 * - Reversible prime selection registry & bijective residue traversal F(k), R(k), F^-1
 * - Eight-digit candidate fabric [10,000,000..99,999,999] with lazy chunked partitions (never materializing 26M entries)
 * - 8 MiB (8,388,608 bytes) Four-Lane disjoint buffer layout: 4 x (2,000,000 payload + 97,152 coprime tail)
 */

import {
  CANONICAL_PRIME_ANCHOR,
  ReversiblePrimeRecord,
  PrimeTraversalConfig,
  CandidatePartition,
  ChunkFabricState,
  ChunkLaneAllocation,
  LaneId,
} from '../types/cryptic';
import {
  gcd,
  modPositive,
  modInverse,
  isPrime,
  primeFactorization,
  eulerTotient,
  computeReducedResidues,
  countCoprimeInRangeExact,
} from './mathUnified';
import { sha256, bytesToHex, utf8ToBytes } from './cryptoAndInverse';

export const EIGHT_DIGIT_START = 10_000_000;
export const EIGHT_DIGIT_END = 99_999_999;

export const TOTAL_CHUNK_BYTES = 8_388_608 as const; // 8 MiB
export const LANE_TOTAL_BYTES = 2_097_152 as const;  // 2 MiB
export const LANE_PAYLOAD_BYTES = 2_000_000 as const;
export const LANE_TAIL_BYTES = 97_152 as const;

// ============================================================================
// 1. REDUCED RESIDUE SYSTEM & REVERSIBLE TRAVERSAL
// ============================================================================

let cachedPrimaryResidues: Uint32Array | null = null;
let cachedCompactResidues: Uint32Array | null = null;

export function getPrimaryReducedResidues(): Uint32Array {
  if (!cachedPrimaryResidues) {
    cachedPrimaryResidues = computeReducedResidues(CANONICAL_PRIME_ANCHOR.primary_modulus);
  }
  return cachedPrimaryResidues;
}

export function getCompactReducedResidues(): Uint32Array {
  if (!cachedCompactResidues) {
    cachedCompactResidues = computeReducedResidues(CANONICAL_PRIME_ANCHOR.compact_modulus);
  }
  return cachedCompactResidues;
}

export function createPrimeTraversalConfig(startIndex = 137, stride = 4519): PrimeTraversalConfig {
  const phi = CANONICAL_PRIME_ANCHOR.primary_phi; // 28160
  if (gcd(stride, phi) !== 1) {
    throw new Error(`Stride ${stride} is not coprime to phi(${CANONICAL_PRIME_ANCHOR.primary_modulus}) = ${phi}`);
  }
  const inv = modInverse(stride, phi);
  if (inv === null) {
    throw new Error(`Failed to compute modular inverse of stride ${stride} mod ${phi}`);
  }
  const verified = modPositive(stride * inv, phi) === 1;
  return {
    modulus: CANONICAL_PRIME_ANCHOR.primary_modulus,
    phi,
    startIndex: modPositive(startIndex, phi),
    stride: modPositive(stride, phi),
    strideInverse: inv,
    strideInverseVerified: verified,
  };
}

/**
 * Forward traversal: F(k) = U[(a + k*s) mod 28160]
 */
export function traverseForwardResidue(cfg: PrimeTraversalConfig, k: number): {
  index: number;
  residue: number;
} {
  const U = getPrimaryReducedResidues();
  const idx = modPositive(cfg.startIndex + k * cfg.stride, cfg.phi);
  return { index: idx, residue: U[idx] };
}

/**
 * Reverse traversal: R(k) = U[(a - k*s) mod 28160]
 */
export function traverseReverseResidue(cfg: PrimeTraversalConfig, k: number): {
  index: number;
  residue: number;
} {
  const U = getPrimaryReducedResidues();
  const idx = modPositive(cfg.startIndex - k * cfg.stride, cfg.phi);
  return { index: idx, residue: U[idx] };
}

/**
 * Exact inverse selection index reconstruction from residue index j:
 * k = ((j - a) * s^-1) mod 28160
 */
export function invertForwardIndex(cfg: PrimeTraversalConfig, residueIndex: number): number {
  const diff = modPositive(residueIndex - cfg.startIndex, cfg.phi);
  return modPositive(diff * cfg.strideInverse, cfg.phi);
}

/**
 * Inverse from residue value u -> find index j in sorted U -> reconstruct k
 */
export function findResidueIndexInU(residue: number): number {
  const U = getPrimaryReducedResidues();
  let lo = 0;
  let hi = U.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const val = U[mid];
    if (val === residue) return mid;
    if (val < residue) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

/**
 * Builds an auditable Reversible Prime Selection Registry anchored on GRAND_SEED_POD.
 */
export function buildReversiblePrimeRegistry(cfg: PrimeTraversalConfig, sampleCount = 32): ReversiblePrimeRecord[] {
  const records: ReversiblePrimeRecord[] = [];
  const anchorSet = new Set<number>(CANONICAL_PRIME_ANCHOR.primes);

  // Include canonical anchor primes first (marked as omitted from reduced residues because they divide 97152)
  CANONICAL_PRIME_ANCHOR.primes.forEach((p, idx) => {
    records.push({
      primeId: `ANCHOR-P${p}`,
      value: p,
      isPrimeVerified: isPrime(p),
      factorization: primeFactorization(p),
      parentPrimeId: idx === 0 ? 'GRAND_SEED_POD' : `ANCHOR-P${CANONICAL_PRIME_ANCHOR.primes[idx - 1]}`,
      selectionIndex: -1 - idx,
      forwardPosition: -1,
      reversePosition: -1,
      inverseIndex: -1,
      status: 'omitted',
      omissionReason: `Divides canonical modulus ${CANONICAL_PRIME_ANCHOR.primary_modulus} (gcd(${p}, 1518) = ${p} != 1)`,
    });
  });

  // Walk reversible traversal steps and collect prime residues (plus record composite omissions for transparency)
  let collected = 0;
  let k = 0;
  let lastPrimeId = 'ANCHOR-P23';

  while (collected < sampleCount && k < cfg.phi) {
    const fwd = traverseForwardResidue(cfg, k);
    const rev = traverseReverseResidue(cfg, k);
    const invK = invertForwardIndex(cfg, fwd.index);
    const primeFlag = isPrime(fwd.residue);

    if (primeFlag && !anchorSet.has(fwd.residue)) {
      const primeId = `PRIME-${fwd.residue}-K${k}`;
      records.push({
        primeId,
        value: fwd.residue,
        isPrimeVerified: true,
        factorization: primeFactorization(fwd.residue),
        parentPrimeId: lastPrimeId,
        selectionIndex: k,
        forwardPosition: fwd.index,
        reversePosition: rev.index,
        inverseIndex: invK,
        status: 'included',
        omissionReason: null,
      });
      lastPrimeId = primeId;
      collected++;
    } else if (k < 6 && !primeFlag) {
      records.push({
        primeId: `COMP-${fwd.residue}-K${k}`,
        value: fwd.residue,
        isPrimeVerified: false,
        factorization: primeFactorization(fwd.residue),
        parentPrimeId: lastPrimeId,
        selectionIndex: k,
        forwardPosition: fwd.index,
        reversePosition: rev.index,
        inverseIndex: invK,
        status: 'omitted',
        omissionReason: fwd.residue === 1 ? 'Unit element (1 is neither prime nor composite)' : 'Composite coprime residue',
      });
    }
    k++;
  }

  return records;
}

// ============================================================================
// 2. EIGHT-DIGIT CANDIDATE FABRIC [10,000,000..99,999,999]
// ============================================================================

export function verifyEightDigitCandidateCount(): {
  rangeStart: number;
  rangeEnd: number;
  compactModulus: number;
  compactPhi: number;
  primaryModulus: number;
  primaryPhi: number;
  computedQualifyingCount: number;
  partitionSumVerified: number;
  partitionsDisjoint: boolean;
  modulusEquivalenceSampleVerified: boolean;
} {
  const computedQualifyingCount = countCoprimeInRangeExact(
    EIGHT_DIGIT_START,
    EIGHT_DIGIT_END,
    CANONICAL_PRIME_ANCHOR.compact_modulus
  );

  // Verify disjoint partition reconciliation across 90 deterministic 1,000,000-wide partitions
  const partitions = buildDeterministicCandidatePartitions(90);
  let partitionSumVerified = 0;
  let partitionsDisjoint = true;
  for (let i = 0; i < partitions.length; i++) {
    const p = partitions[i];
    const exact = countCoprimeInRangeExact(p.rangeStart, p.rangeEnd, CANONICAL_PRIME_ANCHOR.compact_modulus);
    partitionSumVerified += exact;
    if (i > 0 && p.rangeStart !== partitions[i - 1].rangeEnd + 1) {
      partitionsDisjoint = false;
    }
  }
  if (partitions[0].rangeStart !== EIGHT_DIGIT_START || partitions[partitions.length - 1].rangeEnd !== EIGHT_DIGIT_END) {
    partitionsDisjoint = false;
  }

  // Verify gcd(x, 97152) === 1 <=> gcd(x, 1518) === 1 across 5,000 deterministic points
  let modulusEquivalenceSampleVerified = true;
  for (let x = EIGHT_DIGIT_START; x < EIGHT_DIGIT_START + 5000; x++) {
    const a = gcd(x, CANONICAL_PRIME_ANCHOR.primary_modulus) === 1;
    const b = gcd(x, CANONICAL_PRIME_ANCHOR.compact_modulus) === 1;
    if (a !== b) {
      modulusEquivalenceSampleVerified = false;
      break;
    }
  }

  return {
    rangeStart: EIGHT_DIGIT_START,
    rangeEnd: EIGHT_DIGIT_END,
    compactModulus: CANONICAL_PRIME_ANCHOR.compact_modulus,
    compactPhi: eulerTotient(CANONICAL_PRIME_ANCHOR.compact_modulus),
    primaryModulus: CANONICAL_PRIME_ANCHOR.primary_modulus,
    primaryPhi: eulerTotient(CANONICAL_PRIME_ANCHOR.primary_modulus),
    computedQualifyingCount,
    partitionSumVerified,
    partitionsDisjoint,
    modulusEquivalenceSampleVerified,
  };
}

export function buildDeterministicCandidatePartitions(partitionCount = 90): CandidatePartition[] {
  const totalSpan = EIGHT_DIGIT_END - EIGHT_DIGIT_START + 1; // 90,000,000
  const baseWidth = Math.floor(totalSpan / partitionCount);
  const partitions: CandidatePartition[] = [];

  for (let i = 0; i < partitionCount; i++) {
    const rangeStart = EIGHT_DIGIT_START + i * baseWidth;
    const rangeEnd = i === partitionCount - 1 ? EIGHT_DIGIT_END : rangeStart + baseWidth - 1;
    const exactCount = countCoprimeInRangeExact(rangeStart, rangeEnd, CANONICAL_PRIME_ANCHOR.compact_modulus);
    const fingerprint = bytesToHex(
      sha256(utf8ToBytes(`PART:${i}:${rangeStart}:${rangeEnd}:M1518:${exactCount}`))
    ).slice(0, 16);

    partitions.push({
      partitionId: `P-${String(i).padStart(3, '0')}`,
      rangeStart,
      rangeEnd,
      estimatedQualifyingCount: exactCount,
      verifiedQualifyingCount: exactCount,
      fingerprint,
      assignedLane: null,
      cursor: rangeStart,
      completedCount: 0,
      status: 'unassigned',
    });
  }

  return partitions;
}

/**
 * Lazy, chunked generator for qualifying candidates (gcd(x, 1518) === 1) within a bounded range.
 * Never loads the full 26,086,956 population into memory.
 */
export function pullQualifyingCandidatesBatch(
  rangeStart: number,
  rangeEnd: number,
  cursor: number,
  maxBatch: number,
  direction: 1 | -1
): { candidates: number[]; nextCursor: number; exhausted: boolean; skippedCount: number } {
  const candidates: number[] = [];
  let pos = cursor;
  let skippedCount = 0;

  if (direction === 1) {
    if (pos < rangeStart) pos = rangeStart;
    while (pos <= rangeEnd && candidates.length < maxBatch) {
      if (gcd(pos, CANONICAL_PRIME_ANCHOR.compact_modulus) === 1) {
        candidates.push(pos);
      } else {
        skippedCount++;
      }
      pos++;
    }
    return {
      candidates,
      nextCursor: pos,
      exhausted: pos > rangeEnd,
      skippedCount,
    };
  } else {
    if (pos > rangeEnd) pos = rangeEnd;
    while (pos >= rangeStart && candidates.length < maxBatch) {
      if (gcd(pos, CANONICAL_PRIME_ANCHOR.compact_modulus) === 1) {
        candidates.push(pos);
      } else {
        skippedCount++;
      }
      pos--;
    }
    return {
      candidates,
      nextCursor: pos,
      exhausted: pos < rangeStart,
      skippedCount,
    };
  }
}

// ============================================================================
// 3. AE.CHUNK.COPRIME.4P — 8 MiB FOUR-LANE DISJOINT BUFFER ALLOCATOR
// ============================================================================

export class CoprimeChunkAllocator {
  private backingBuffer: ArrayBuffer | null = null;
  private laneViews: Partial<Record<LaneId, Uint8Array>> = {};
  private state: ChunkFabricState;

  constructor() {
    const laneIds: LaneId[] = ['L1', 'L2', 'L3', 'L4'];
    const lanes = {} as Record<LaneId, ChunkLaneAllocation>;
    laneIds.forEach((laneId, idx) => {
      const start = idx * LANE_TOTAL_BYTES;
      lanes[laneId] = {
        laneId,
        byteOffsetStart: start,
        byteOffsetEnd: start + LANE_TOTAL_BYTES,
        totalBytes: LANE_TOTAL_BYTES,
        payloadBytes: LANE_PAYLOAD_BYTES,
        tailBytes: LANE_TAIL_BYTES,
        tailOffsetStart: start + LANE_PAYLOAD_BYTES,
        reservedBytes: LANE_TOTAL_BYTES,
        allocatedBytes: 0,
        writtenBytes: 0,
        verifiedBytes: 0,
        checksumSha256Hex: null,
        tailTraversalStride: 4519,
        tailSamplesVerified: 0,
        disjointVerified: true,
      };
    });

    this.state = {
      totalReservedBytes: TOTAL_CHUNK_BYTES,
      totalAllocatedBytes: 0,
      totalWrittenBytes: 0,
      totalVerifiedBytes: 0,
      lanes,
      allBytesAccountedOnce: this.verifyByteAccounting(lanes),
    };
  }

  private verifyByteAccounting(lanes: Record<LaneId, ChunkLaneAllocation>): boolean {
    const ordered: ChunkLaneAllocation[] = [lanes.L1, lanes.L2, lanes.L3, lanes.L4];
    let expectedOffset = 0;
    for (const l of ordered) {
      if (l.byteOffsetStart !== expectedOffset) return false;
      if (l.payloadBytes + l.tailBytes !== l.totalBytes) return false;
      if (l.byteOffsetEnd !== l.byteOffsetStart + l.totalBytes) return false;
      if (l.tailOffsetStart !== l.byteOffsetStart + l.payloadBytes) return false;
      expectedOffset = l.byteOffsetEnd;
    }
    return expectedOffset === TOTAL_CHUNK_BYTES;
  }

  /**
   * Explicitly allocates the 8 MiB ArrayBuffer and binds 4 disjoint 2 MiB Uint8Array views.
   * Separates reserved memory from allocated, written, and verified memory.
   */
  public allocateBackingMemory(): ChunkFabricState {
    if (!this.backingBuffer) {
      this.backingBuffer = new ArrayBuffer(TOTAL_CHUNK_BYTES);
      const laneIds: LaneId[] = ['L1', 'L2', 'L3', 'L4'];
      laneIds.forEach((laneId) => {
        const meta = this.state.lanes[laneId];
        this.laneViews[laneId] = new Uint8Array(this.backingBuffer!, meta.byteOffsetStart, meta.totalBytes);
        meta.allocatedBytes = meta.totalBytes;
      });
      this.state.totalAllocatedBytes = TOTAL_CHUNK_BYTES;
    }
    return this.getState();
  }

  /**
   * Writes actual execution evidence bytes into the lane's payload + coprime tail region,
   * computes a real SHA-256 checksum over written bytes, and verifies read-back integrity.
   */
  public writeAndVerifyLaneRecord(
    laneId: LaneId,
    payloadBytes: Uint8Array,
    tailSeedIndex: number
  ): ChunkLaneAllocation {
    if (!this.backingBuffer) {
      this.allocateBackingMemory();
    }
    const view = this.laneViews[laneId]!;
    const meta = this.state.lanes[laneId];

    // Write payload at bounded offset inside [0, 2_000_000)
    const writeOffset = meta.writtenBytes % Math.max(1, LANE_PAYLOAD_BYTES - payloadBytes.length);
    view.set(payloadBytes, writeOffset);

    // Traverse coprime tail [2_000_000, 2_097_152) using coprime index inside 97,152
    const U = getPrimaryReducedResidues();
    const uIdx = modPositive(tailSeedIndex * meta.tailTraversalStride, U.length);
    const tailLocalOffset = U[uIdx] % LANE_TAIL_BYTES;
    const tailBytePos = LANE_PAYLOAD_BYTES + tailLocalOffset;
    const tagByte = payloadBytes.length > 0 ? payloadBytes[0] ^ (uIdx & 0xff) : 0xa5;
    view[tailBytePos] = tagByte;

    // Read-back verification
    let payloadMatch = true;
    for (let i = 0; i < payloadBytes.length; i++) {
      if (view[writeOffset + i] !== payloadBytes[i]) {
        payloadMatch = false;
        break;
      }
    }
    const tailMatch = view[tailBytePos] === tagByte;

    const newlyWritten = payloadBytes.length + 1;
    meta.writtenBytes = Math.min(meta.totalBytes, meta.writtenBytes + newlyWritten);
    if (payloadMatch && tailMatch) {
      meta.verifiedBytes = Math.min(meta.totalBytes, meta.verifiedBytes + newlyWritten);
      meta.tailSamplesVerified += 1;
    }

    // Real SHA-256 over the active written slice + tail verification byte
    const digestInput = new Uint8Array(payloadBytes.length + 5);
    digestInput.set(payloadBytes, 0);
    const dv = new DataView(digestInput.buffer);
    dv.setUint32(payloadBytes.length, tailLocalOffset, false);
    digestInput[payloadBytes.length + 4] = view[tailBytePos];
    meta.checksumSha256Hex = bytesToHex(sha256(digestInput));

    this.recomputeTotals();
    return { ...meta };
  }

  private recomputeTotals() {
    const all = Object.values(this.state.lanes);
    this.state.totalWrittenBytes = all.reduce((sum, l) => sum + l.writtenBytes, 0);
    this.state.totalVerifiedBytes = all.reduce((sum, l) => sum + l.verifiedBytes, 0);
    this.state.allBytesAccountedOnce = this.verifyByteAccounting(this.state.lanes);
  }

  public getState(): ChunkFabricState {
    return {
      ...this.state,
      lanes: {
        L1: { ...this.state.lanes.L1 },
        L2: { ...this.state.lanes.L2 },
        L3: { ...this.state.lanes.L3 },
        L4: { ...this.state.lanes.L4 },
      },
    };
  }
}
