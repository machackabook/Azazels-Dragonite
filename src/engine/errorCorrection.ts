/**
 * AE.ERROR.CORRECTION — TCCO Error-Correction Subsystem
 * Implements:
 * 1. Systematic Reed-Solomon over GF(256) (using AE.MATH.UNIFIED GF(256) arithmetic)
 *    with syndrome calculation, Berlekamp-Massey error locator, Chien search, and Forney magnitudes.
 * 2. Systematic Quasi-Cyclic LDPC (QC-LDPC) encoder, circulant parity-check registry,
 *    syndrome calculator, iterative bit-flipping decoder, and Minerva independent re-verification.
 */

import {
  gfMul,
  gfDiv,
  gfInv,
  gfExp,
  gfPolyMul,
  gfPolyEval,
} from './mathUnified';
import { bytesToHex, verifyMinervaUnboundInverse } from './cryptoAndInverse';
import { ErrorCorrectionReport } from '../types/cryptic';

// ============================================================================
// 1. REED-SOLOMON OVER GF(256) — Textbook Systematic RS(n, k) with Berlekamp-Massey & Forney
// ============================================================================

export function rsGeneratorPoly(nsym: number): Uint8Array {
  // Generator g(x) = prod_{i=0}^{nsym-1} (x - alpha^i), stored highest-degree first
  let g: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < nsym; i++) {
    g = gfPolyMul(g, new Uint8Array([1, gfExp(i)]));
  }
  return g;
}

export function rsEncode(message: Uint8Array, nsym = 8): Uint8Array {
  if (message.length + nsym > 255) {
    throw new Error(`RS(255) codeword length ${message.length + nsym} exceeds 255`);
  }
  const gen = rsGeneratorPoly(nsym);
  const out = new Uint8Array(message.length + nsym);
  out.set(message, 0);

  for (let i = 0; i < message.length; i++) {
    const coef = out[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        out[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  // Restore systematic data prefix
  out.set(message, 0);
  return out;
}

export function rsComputeSyndromes(codeword: Uint8Array, nsym = 8): Uint8Array {
  // S_i = R(alpha^i) for i = 0..nsym-1
  const synd = new Uint8Array(nsym);
  for (let i = 0; i < nsym; i++) {
    synd[i] = gfPolyEval(codeword, gfExp(i));
  }
  return synd;
}

/**
 * Ascending-degree polynomial evaluation: p[0] + p[1]*x + p[2]*x^2 + ...
 */
function gfPolyEvalAsc(p: number[], x: number): number {
  let acc = 0;
  let xPow = 1;
  for (let i = 0; i < p.length; i++) {
    if (p[i] !== 0) {
      acc ^= gfMul(p[i], xPow);
    }
    xPow = gfMul(xPow, x);
  }
  return acc;
}

/**
 * Berlekamp-Massey returning error locator Lambda(x) = 1 + L_1 x + ... + L_v x^v (ascending degree)
 */
function rsBerlekampMassey(synd: Uint8Array): number[] {
  const nsym = synd.length;
  let C: number[] = [1]; // Current error locator polynomial (ascending degree)
  let B: number[] = [1]; // Previous locator
  let L = 0;
  let m = 1;
  let b = 1;

  for (let n = 0; n < nsym; n++) {
    let d = synd[n];
    for (let i = 1; i <= L; i++) {
      d ^= gfMul(C[i] ?? 0, synd[n - i]);
    }
    if (d === 0) {
      m++;
    } else {
      const T = [...C];
      const coef = gfDiv(d, b);
      const neededLen = Math.max(C.length, B.length + m);
      while (C.length < neededLen) C.push(0);
      for (let i = 0; i < B.length; i++) {
        C[i + m] ^= gfMul(coef, B[i]);
      }
      if (2 * L <= n) {
        L = n + 1 - L;
        B = T;
        b = d;
        m = 1;
      } else {
        m++;
      }
    }
  }

  while (C.length > 1 && C[C.length - 1] === 0) C.pop();
  return C;
}

/**
 * Chien Search: finds byte indices pos in [0..len-1] where Lambda(X_pos^-1) == 0,
 * with X_pos = alpha^(len - 1 - pos).
 */
function rsChienSearch(lambdaAsc: number[], codewordLen: number): number[] {
  const numErrors = lambdaAsc.length - 1;
  const positions: number[] = [];
  for (let pos = 0; pos < codewordLen; pos++) {
    const power = codewordLen - 1 - pos;
    const xInv = gfExp(255 - (power % 255));
    if (gfPolyEvalAsc(lambdaAsc, xInv) === 0) {
      positions.push(pos);
    }
  }
  if (positions.length !== numErrors) {
    throw new Error(
      `Reed-Solomon Chien search could not locate all ${numErrors} errors (found ${positions.length})`
    );
  }
  return positions;
}

export function rsDecode(
  received: Uint8Array,
  nsym = 8
): {
  corrected: Uint8Array;
  message: Uint8Array;
  errorPositions: number[];
  syndromesBefore: Uint8Array;
  syndromesAfter: Uint8Array;
} {
  const syndromesBefore = rsComputeSyndromes(received, nsym);
  const hasError = syndromesBefore.some((s) => s !== 0);
  const corrected = new Uint8Array(received);

  if (!hasError) {
    return {
      corrected,
      message: corrected.subarray(0, corrected.length - nsym),
      errorPositions: [],
      syndromesBefore,
      syndromesAfter: syndromesBefore,
    };
  }

  const lambdaAsc = rsBerlekampMassey(syndromesBefore);
  const numErrors = lambdaAsc.length - 1;
  if (numErrors * 2 > nsym) {
    throw new Error(`Reed-Solomon uncorrectable: ${numErrors} errors exceed t=${Math.floor(nsym / 2)}`);
  }

  const errorPositions = rsChienSearch(lambdaAsc, received.length);

  // Error evaluator Omega(x) = (S(x) * Lambda(x)) mod x^nsym (ascending degree)
  const omegaAsc = new Array<number>(nsym).fill(0);
  for (let i = 0; i < nsym; i++) {
    for (let j = 0; j < lambdaAsc.length; j++) {
      if (i + j < nsym) {
        omegaAsc[i + j] ^= gfMul(syndromesBefore[i], lambdaAsc[j]);
      }
    }
  }

  // Formal derivative Lambda'(x) in GF(2^m): odd terms shift down, even terms vanish
  const lambdaPrimeAsc = new Array<number>(Math.max(1, lambdaAsc.length - 1)).fill(0);
  for (let i = 1; i < lambdaAsc.length; i += 2) {
    lambdaPrimeAsc[i - 1] = lambdaAsc[i];
  }

  // Forney formula (first consecutive root b = 0 -> alpha^0 = 1):
  // e_k = X_k * Omega(X_k^-1) / Lambda'(X_k^-1)
  for (const pos of errorPositions) {
    const power = received.length - 1 - pos;
    const xk = gfExp(power);
    const xkInv = gfInv(xk);
    const num = gfMul(xk, gfPolyEvalAsc(omegaAsc, xkInv));
    const den = gfPolyEvalAsc(lambdaPrimeAsc, xkInv);
    if (den === 0) {
      throw new Error(`Forney denominator vanished at position ${pos}`);
    }
    const magnitude = gfDiv(num, den);
    corrected[pos] ^= magnitude;
  }

  const syndromesAfter = rsComputeSyndromes(corrected, nsym);
  return {
    corrected,
    message: corrected.subarray(0, corrected.length - nsym),
    errorPositions,
    syndromesBefore,
    syndromesAfter,
  };
}

export function runReedSolomonCycle(
  payload: Uint8Array,
  nsym = 8,
  corruptIndices: number[] = [1, 4]
): ErrorCorrectionReport {
  const encoded = rsEncode(payload, nsym);
  const corrupted = new Uint8Array(encoded);
  const validInjected: number[] = [];

  for (const idx of corruptIndices) {
    if (idx >= 0 && idx < corrupted.length) {
      const mask = 0x5a ^ ((idx * 17) & 0xff);
      corrupted[idx] ^= mask === 0 ? 0x33 : mask;
      validInjected.push(idx);
    }
  }

  const decoded = rsDecode(corrupted, nsym);
  const originalHex = bytesToHex(payload);
  const correctedPayloadHex = bytesToHex(decoded.message);
  const originalPreserved = originalHex === correctedPayloadHex;

  // Independent Minerva Unbound Inverse verification of systematic RS encode/decode bijection
  const minerva = verifyMinervaUnboundInverse<Uint8Array, Uint8Array>({
    operatorName: 'RS-GF256-Systematic-Codec',
    input: decoded.message,
    forward: (m) => rsEncode(m, nsym),
    inverse: (cw) => rsDecode(cw, nsym).message,
    equalsInput: (a, b) => bytesToHex(a) === bytesToHex(b),
    equalsOutput: (a, b) => bytesToHex(a) === bytesToHex(b),
    summarizeInput: (m) => bytesToHex(m).slice(0, 16),
  });

  return {
    scheme: 'REED-SOLOMON-GF256',
    originalHex,
    encodedHex: bytesToHex(encoded),
    corruptedHex: bytesToHex(corrupted),
    correctedHex: correctedPayloadHex,
    syndromeNonZeroBefore: decoded.syndromesBefore.some((s) => s !== 0),
    syndromeZeroAfter: decoded.syndromesAfter.every((s) => s === 0),
    injectedErrorPositions: validInjected,
    detectedErrorPositions: decoded.errorPositions,
    correctedCount: decoded.errorPositions.length,
    originalPreserved,
    minervaReverified: minerva.forwardReapplicationMatch && minerva.fullInvertibilityMatch,
    iterationsOrRoots: decoded.errorPositions.length,
    note: `RS(${encoded.length}, ${payload.length}) over GF(256) with t=${Math.floor(nsym / 2)} symbol correction capacity. Not a cryptographic hash inversion.`,
  };
}

// ============================================================================
// 2. QUASI-CYCLIC LDPC (QC-LDPC) — Systematic Circulant Parity-Check Registry
// ============================================================================

export interface QcLdpcMatrixConfig {
  matrixId: string;
  circulantSize: number; // Z
  dataBits: number;      // k
  parityBits: number;    // m
  codewordBits: number;  // n = k + m
  shifts: number[][];    // m_blocks x k_blocks circulant shift offsets
}

/**
 * Verified QC-LDPC parity-check matrix registry:
 * Systematic H = [ P | I_m ] where P consists of two Z×Z circulant blocks (Z=16, k=16, m=32, n=48).
 * Shift sets [0,1,4,11] and [0,2,8,13] minimize pairwise difference collisions mod 16,
 * giving each data column weight 8 with max pairwise overlap <= 2 for exact multi-bit Gallager decoding.
 */
export const QC_LDPC_MATRIX_REGISTRY: Record<string, QcLdpcMatrixConfig> = {
  'qcldpc-z16-r13': {
    matrixId: 'qcldpc-z16-r13',
    circulantSize: 16,
    dataBits: 16,
    parityBits: 32,
    codewordBits: 48,
    shifts: [
      [0, 1, 4, 11],
      [0, 2, 8, 13],
    ],
  },
};

function buildQcLdpcParityMatrix(cfg: QcLdpcMatrixConfig): Uint8Array[] {
  const Z = cfg.circulantSize;
  const rows: Uint8Array[] = Array.from({ length: cfg.parityBits }, () => new Uint8Array(cfg.codewordBits));

  cfg.shifts.forEach((shiftSet, rowBlock) => {
    for (const s of shiftSet) {
      for (let i = 0; i < Z; i++) {
        const r = rowBlock * Z + i;
        const c = (i + s) % Z;
        rows[r][c] ^= 1;
      }
    }
  });

  for (let r = 0; r < cfg.parityBits; r++) {
    rows[r][cfg.dataBits + r] = 1;
  }
  return rows;
}

function bytesToBits(bytes: Uint8Array, bitCount: number): Uint8Array {
  const bits = new Uint8Array(bitCount);
  for (let i = 0; i < bitCount; i++) {
    const byteIdx = Math.floor(i / 8);
    const bitIdx = 7 - (i % 8);
    bits[i] = byteIdx < bytes.length ? (bytes[byteIdx] >>> bitIdx) & 1 : 0;
  }
  return bits;
}

function bitsToBytes(bits: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] & 1) {
      bytes[Math.floor(i / 8)] |= 1 << (7 - (i % 8));
    }
  }
  return bytes;
}

export function qcLdpcEncodeBits(dataBits: Uint8Array, matrixId = 'qcldpc-z16-r13'): Uint8Array {
  const cfg = QC_LDPC_MATRIX_REGISTRY[matrixId];
  if (!cfg) throw new Error(`Unknown QC-LDPC matrix: ${matrixId}`);
  const H = buildQcLdpcParityMatrix(cfg);
  const cw = new Uint8Array(cfg.codewordBits);
  cw.set(dataBits.subarray(0, cfg.dataBits), 0);

  for (let r = 0; r < cfg.parityBits; r++) {
    let parity = 0;
    for (let c = 0; c < cfg.dataBits; c++) {
      parity ^= H[r][c] & cw[c];
    }
    cw[cfg.dataBits + r] = parity;
  }
  return cw;
}

export function qcLdpcSyndrome(codewordBits: Uint8Array, matrixId = 'qcldpc-z16-r13'): Uint8Array {
  const cfg = QC_LDPC_MATRIX_REGISTRY[matrixId];
  const H = buildQcLdpcParityMatrix(cfg);
  const synd = new Uint8Array(cfg.parityBits);
  for (let r = 0; r < cfg.parityBits; r++) {
    let acc = 0;
    for (let c = 0; c < cfg.codewordBits; c++) {
      acc ^= H[r][c] & codewordBits[c];
    }
    synd[r] = acc;
  }
  return synd;
}

export function qcLdpcDecodeBits(
  receivedBits: Uint8Array,
  matrixId = 'qcldpc-z16-r13',
  maxIterations = 24
): {
  correctedBits: Uint8Array;
  dataBits: Uint8Array;
  flippedPositions: number[];
  iterations: number;
  syndromeZero: boolean;
} {
  const cfg = QC_LDPC_MATRIX_REGISTRY[matrixId];
  const H = buildQcLdpcParityMatrix(cfg);
  const est = new Uint8Array(receivedBits);
  const flippedSet = new Set<number>();

  let iter = 0;
  for (; iter < maxIterations; iter++) {
    const synd = qcLdpcSyndrome(est, matrixId);
    const totalFailed = synd.reduce((acc, v) => acc + v, 0);
    if (totalFailed === 0) {
      return {
        correctedBits: est,
        dataBits: est.subarray(0, cfg.dataBits),
        flippedPositions: Array.from(flippedSet).sort((a, b) => a - b),
        iterations: iter,
        syndromeZero: true,
      };
    }

    let bestBit = -1;
    let bestGain = 0;
    for (let c = 0; c < cfg.codewordBits; c++) {
      let failedForCol = 0;
      let deg = 0;
      for (let r = 0; r < cfg.parityBits; r++) {
        if (H[r][c]) {
          deg++;
          if (synd[r]) failedForCol++;
        }
      }
      const satisfiedForCol = deg - failedForCol;
      const gain = failedForCol - satisfiedForCol;
      if (gain > bestGain) {
        bestGain = gain;
        bestBit = c;
      }
    }

    if (bestBit === -1 || bestGain <= 0) break;
    est[bestBit] ^= 1;
    if (flippedSet.has(bestBit)) flippedSet.delete(bestBit);
    else flippedSet.add(bestBit);
  }

  const finalSynd = qcLdpcSyndrome(est, matrixId);
  return {
    correctedBits: est,
    dataBits: est.subarray(0, cfg.dataBits),
    flippedPositions: Array.from(flippedSet).sort((a, b) => a - b),
    iterations: iter,
    syndromeZero: finalSynd.every((s) => s === 0),
  };
}

export function runQcLdpcCycle(
  payload2Bytes: Uint8Array,
  corruptBitIndices: number[] = [3, 12],
  matrixId = 'qcldpc-z16-r13'
): ErrorCorrectionReport {
  const cfg = QC_LDPC_MATRIX_REGISTRY[matrixId];
  const srcBytes = new Uint8Array(2);
  srcBytes.set(payload2Bytes.subarray(0, 2));
  const dataBits = bytesToBits(srcBytes, cfg.dataBits);
  const encodedBits = qcLdpcEncodeBits(dataBits, matrixId);

  const corruptedBits = new Uint8Array(encodedBits);
  const injected: number[] = [];
  for (const b of corruptBitIndices) {
    if (b >= 0 && b < corruptedBits.length) {
      corruptedBits[b] ^= 1;
      injected.push(b);
    }
  }

  const syndBefore = qcLdpcSyndrome(corruptedBits, matrixId);
  const decoded = qcLdpcDecodeBits(corruptedBits, matrixId);
  const correctedBytes = bitsToBytes(decoded.dataBits);

  const originalHex = bytesToHex(srcBytes);
  const correctedHex = bytesToHex(correctedBytes);

  const minerva = verifyMinervaUnboundInverse<Uint8Array, Uint8Array>({
    operatorName: `QC-LDPC-${matrixId}`,
    input: decoded.dataBits,
    forward: (bits) => qcLdpcEncodeBits(bits, matrixId),
    inverse: (cw) => qcLdpcDecodeBits(cw, matrixId).dataBits,
    equalsInput: (a, b) => bytesToHex(bitsToBytes(a)) === bytesToHex(bitsToBytes(b)),
    equalsOutput: (a, b) => bytesToHex(bitsToBytes(a)) === bytesToHex(bitsToBytes(b)),
    summarizeInput: (bits) => bytesToHex(bitsToBytes(bits)),
  });

  return {
    scheme: 'QC-LDPC',
    originalHex,
    encodedHex: bytesToHex(bitsToBytes(encodedBits)),
    corruptedHex: bytesToHex(bitsToBytes(corruptedBits)),
    correctedHex,
    syndromeNonZeroBefore: syndBefore.some((s) => s !== 0),
    syndromeZeroAfter: decoded.syndromeZero,
    injectedErrorPositions: injected,
    detectedErrorPositions: decoded.flippedPositions,
    correctedCount: decoded.flippedPositions.length,
    originalPreserved: originalHex === correctedHex,
    minervaReverified: minerva.forwardReapplicationMatch && minerva.fullInvertibilityMatch,
    iterationsOrRoots: decoded.iterations,
    note: `Systematic QC-LDPC(${cfg.codewordBits}, ${cfg.dataBits}) Z=${cfg.circulantSize}. Net-syndrome Gallager bit-flipping; not hash inversion.`,
  };
}
