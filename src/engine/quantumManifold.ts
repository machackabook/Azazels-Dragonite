/**
 * AE.QUANTUM.MANIFOLD
 * Unified Mathematical Engine for:
 * 1. Continuous Rotational Evolution on so(2) Coaxial Manifold:
 *    Ψ(k) = exp((±2πp·u_k + Φ_W·u_k) J) · e₀
 * 2. Grover Quantum Amplitude Amplification:
 *    P(k) = sin²((2k + 1)θ), where sin(θ) = 1/√N, 2θ rotation per step
 *    Complexity bound 2¹²⁸ for N = 2²⁵⁶, multi-worker partitioning (M workers)
 * 3. Exact Statevector & Bell-State Simulator:
 *    |Φ⁺⟩, |Φ⁻⟩, |Ψ⁺⟩, |Ψ⁻⟩, H gates, Oracle U_ω, Diffusion U_s
 * 4. Algebraic Coding over GF(2⁸) with primitive polynomial:
 *    P(x) = x⁸ + x⁴ + x³ + x² + 1 (0x11D, binary 100011101) with generator α = 0x02
 * 5. Bitwise 16-Bit Transport Word Framing:
 *    W₁₆ = (H₁₂ ≪ 4) ⊕ N₄, with unpacking inverses:
 *    H₁₂ = (W₁₆ ≫ 4) & 0x0FFF, N₄ = W₁₆ & 0x000F
 */

import { gfMul, gfAdd } from './mathUnified';

// ============================================================================
// 1. CONTINUOUS ROTATIONAL EVOLUTION ON so(2) COAXIAL MANIFOLD
// ============================================================================

export interface So2ManifoldState {
  k: number;
  p: number;
  uk: number;
  phiW: number;
  sign: 1 | -1;
  theta: number; // in radians
  thetaDegrees: number;
  psi: [number, number]; // [cos(theta), sin(theta)] = exp(theta J) · e0
  velocity: [number, number]; // [-sin(theta), cos(theta)] · dtheta
  magnitude: number; // sqrt(velX² + velY²)
}

/**
 * Generator J of so(2) Lie algebra:
 * J = [[0, -1], [1, 0]]
 * Matrix exponential: exp(θ J) = [[cos θ, -sin θ], [sin θ, cos θ]]
 * Acting on reference vector e₀ = [1, 0]ᵀ yields [cos θ, sin θ]ᵀ.
 */
export function computeSo2ManifoldEvolution(
  k: number,
  p: number,
  uk: number,
  phiW: number,
  sign: 1 | -1 = 1
): So2ManifoldState {
  // Phase angle: θ = (± 2π p · u_k + Φ_W · u_k)
  const angularPhase = sign * 2 * Math.PI * p * uk + phiW * uk;
  const cosT = Math.cos(angularPhase);
  const sinT = Math.sin(angularPhase);

  // Tangent velocity vector on S¹ manifold
  const velX = -sinT;
  const velY = cosT;
  const magnitude = Math.sqrt(velX * velX + velY * velY);

  const thetaNorm = ((angularPhase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

  return {
    k,
    p,
    uk,
    phiW,
    sign,
    theta: angularPhase,
    thetaDegrees: (thetaNorm * 180) / Math.PI,
    psi: [cosT, sinT],
    velocity: [velX, velY],
    magnitude,
  };
}

// ============================================================================
// 2. GROVER AMPLITUDE AMPLIFICATION & 2¹²⁸ COMPLEXITY BOUNDS
// ============================================================================

export interface GroverTheoreticalModel {
  bitWidth: number; // e.g. 256 or 4
  nItems: number; // N = 2^bitWidth (or 2^256 represented in notation)
  nItemsDisplay: string;
  theta: number; // sin(θ) = 1/√N
  optimalK: number; // k* ≈ (π/4)·√N
  optimalKDisplay: string;
  singleAttemptProb: number; // 1/N
  peakProbability: number; // ≈ 1.0
  rotationPerIteration: number; // 2θ
}

export interface GroverStepEvaluation {
  k: number;
  angleRad: number;
  angleDeg: number;
  targetProb: number;
  nonTargetProb: number;
  barAscii: string;
}

export interface MultiWorkerPartitionResult {
  totalItems: number;
  workerCount: number; // M
  itemsPerWorker: number; // N / M
  stepsPerWorker: number; // ≈ (π/4)·√(N/M)
  totalWorkSum: number; // M · stepsPerWorker = √M · √N · (π/4)
  overheadFactor: number; // √M factor
  speedupFactor: number; // √M reduction in wall-clock sequential steps
}

/**
 * Computes exact theoretical Grover metrics for any bit width (up to 256).
 */
export function getGroverTheoreticalModel(bitWidth = 256): GroverTheoreticalModel {
  if (bitWidth === 256) {
    // 2^256: √N = 2^128 ≈ 3.402823669209385e+38
    const sqrtN = Math.pow(2, 128);
    const theta = 1 / sqrtN;
    const optimalK = (Math.PI / 4) * sqrtN;
    return {
      bitWidth: 256,
      nItems: Infinity,
      nItemsDisplay: '2²⁵⁶ ≈ 1.1579 × 10⁷⁷',
      theta,
      optimalK,
      optimalKDisplay: '≈ (π/4) · 2¹²⁸ ≈ 2.6726 × 10³⁸',
      singleAttemptProb: Math.pow(2, -256),
      peakProbability: 1.0,
      rotationPerIteration: 2 * theta,
    };
  }

  const nItems = Math.pow(2, bitWidth);
  const sqrtN = Math.sqrt(nItems);
  const theta = Math.asin(1 / sqrtN);
  const optimalK = Math.round((Math.PI / 4) * sqrtN - 0.5);

  return {
    bitWidth,
    nItems,
    nItemsDisplay: `2^${bitWidth} = ${nItems.toLocaleString()}`,
    theta,
    optimalK,
    optimalKDisplay: `${optimalK.toLocaleString()}`,
    singleAttemptProb: 1 / nItems,
    peakProbability: Math.pow(Math.sin((2 * optimalK + 1) * theta), 2),
    rotationPerIteration: 2 * theta,
  };
}

/**
 * Calculates P(k) = sin²((2k + 1)θ) for a range of k iterations.
 */
export function evaluateGroverTrajectory(
  bitWidth: number,
  maxIterations: number
): GroverStepEvaluation[] {
  const model = getGroverTheoreticalModel(bitWidth);
  const results: GroverStepEvaluation[] = [];

  for (let k = 0; k <= maxIterations; k++) {
    const angle = (2 * k + 1) * model.theta;
    const targetProb = Math.pow(Math.sin(angle), 2);
    const nonTargetProb = 1 - targetProb;
    const barLen = Math.min(32, Math.max(0, Math.floor(targetProb * 32)));
    const barAscii = '#'.repeat(barLen) + '-'.repeat(32 - barLen);

    results.push({
      k,
      angleRad: angle,
      angleDeg: ((angle * 180) / Math.PI) % 360,
      targetProb,
      nonTargetProb,
      barAscii,
    });
  }

  return results;
}

/**
 * Multi-worker quantum partition analysis:
 * M workers partition search space of size N into N/M pieces.
 * Each worker takes (π/4)·√(N/M) sequential steps.
 * Total work across workers = M · (π/4)·√(N/M) = √M · (π/4)·√N.
 */
export function evaluateMultiWorkerPartition(
  bitWidth: number,
  workerCount: number
): MultiWorkerPartitionResult {
  const totalItems = Math.pow(2, bitWidth);
  const M = Math.max(1, workerCount);
  const itemsPerWorker = totalItems / M;
  const stepsPerWorker = (Math.PI / 4) * Math.sqrt(itemsPerWorker);
  const totalWorkSum = M * stepsPerWorker;
  const speedupFactor = Math.sqrt(M);
  const overheadFactor = Math.sqrt(M);

  return {
    totalItems,
    workerCount: M,
    itemsPerWorker,
    stepsPerWorker,
    totalWorkSum,
    overheadFactor,
    speedupFactor,
  };
}

// ============================================================================
// 3. EXACT STATEVECTOR & BELL-STATE SIMULATION
// ============================================================================

export interface Complex {
  re: number;
  im: number;
}

export interface StatevectorSnapshot {
  numQubits: number;
  dimension: number;
  amplitudes: Complex[];
  probabilities: Record<string, number>;
  targetIndex: number;
  targetProb: number;
  angleRad: number;
  stepK: number;
  barAscii: string;
}

export interface BellStateSnapshot {
  name: '|Φ⁺⟩' | '|Φ⁻⟩' | '|Ψ⁺⟩' | '|Ψ⁻⟩';
  definition: string;
  probabilities: Record<string, number>;
  entangled: boolean;
  densityMatrixTrace: number;
}

/**
 * Creates Bell state statevectors:
 * |Φ⁺⟩ = (|00⟩ + |11⟩) / √2
 * |Φ⁻⟩ = (|00⟩ - |11⟩) / √2
 * |Ψ⁺⟩ = (|01⟩ + |10⟩) / √2
 * |Ψ⁻⟩ = (|01⟩ - |10⟩) / √2
 */
export function generateBellState(type: '|Φ⁺⟩' | '|Φ⁻⟩' | '|Ψ⁺⟩' | '|Ψ⁻⟩'): BellStateSnapshot {
  const invSqrt2 = 1 / Math.SQRT2;
  const probs: Record<string, number> = {
    '00': 0,
    '01': 0,
    '10': 0,
    '11': 0,
  };

  let def = '';
  if (type === '|Φ⁺⟩') {
    probs['00'] = 0.5;
    probs['11'] = 0.5;
    def = '(|00⟩ + |11⟩) / √2';
  } else if (type === '|Φ⁻⟩') {
    probs['00'] = 0.5;
    probs['11'] = 0.5;
    def = '(|00⟩ - |11⟩) / √2';
  } else if (type === '|Ψ⁺⟩') {
    probs['01'] = 0.5;
    probs['10'] = 0.5;
    def = '(|01⟩ + |10⟩) / √2';
  } else {
    probs['01'] = 0.5;
    probs['10'] = 0.5;
    def = '(|01⟩ - |10⟩) / √2';
  }

  return {
    name: type,
    definition: def,
    probabilities: probs,
    entangled: true,
    densityMatrixTrace: 1.0,
  };
}

/**
 * Simulates Grover's algorithm step-by-step on an exact n-qubit statevector (n in [2..6]).
 * Applies Hadamard transform H^⊗n, Phase Oracle U_ω, and Diffusion U_s = 2|s⟩⟨s| - I.
 */
export function simulateGroverStatevector(
  numQubits: number,
  targetIndex: number,
  iterationsK: number
): StatevectorSnapshot {
  const n = Math.min(6, Math.max(2, numQubits));
  const dim = 1 << n;
  const target = Math.max(0, Math.min(dim - 1, targetIndex));

  // Initialize uniform superposition: |s⟩ = (1/√N) ∑ |x⟩
  const initAmp = 1 / Math.sqrt(dim);
  let amps: Complex[] = Array.from({ length: dim }, () => ({ re: initAmp, im: 0 }));

  const theta = Math.asin(1 / Math.sqrt(dim));

  for (let k = 0; k < iterationsK; k++) {
    // 1. Oracle U_ω: flip sign of target state |ω⟩
    amps[target] = { re: -amps[target].re, im: -amps[target].im };

    // 2. Diffusion U_s = 2|s⟩⟨s| - I: Inversion about the average amplitude
    let meanRe = 0;
    let meanIm = 0;
    for (let i = 0; i < dim; i++) {
      meanRe += amps[i].re;
      meanIm += amps[i].im;
    }
    meanRe /= dim;
    meanIm /= dim;

    // amp'_i = 2·mean - amp_i
    for (let i = 0; i < dim; i++) {
      amps[i] = {
        re: 2 * meanRe - amps[i].re,
        im: 2 * meanIm - amps[i].im,
      };
    }
  }

  // Exact probabilities dictionary
  const probabilities: Record<string, number> = {};
  for (let i = 0; i < dim; i++) {
    const bin = i.toString(2).padStart(n, '0');
    const p = amps[i].re * amps[i].re + amps[i].im * amps[i].im;
    probabilities[bin] = Number(p.toFixed(6));
  }

  const targetProb = probabilities[target.toString(2).padStart(n, '0')] ?? 0;
  const angleRad = (2 * iterationsK + 1) * theta;
  const barLen = Math.min(32, Math.max(0, Math.floor(targetProb * 32)));
  const barAscii = '#'.repeat(barLen) + '-'.repeat(32 - barLen);

  return {
    numQubits: n,
    dimension: dim,
    amplitudes: amps,
    probabilities,
    targetIndex: target,
    targetProb,
    angleRad,
    stepK: iterationsK,
    barAscii,
  };
}

// ============================================================================
// 4. FINITE FIELD GF(2⁸) PRIMITIVE POLYNOMIAL 0x11D VERIFICATION
// ============================================================================

export interface Gf256PrimitiveReport {
  modulusPolynomial: string;
  polyHex: string;
  generatorAlpha: number;
  isPrimitive: boolean;
  cycleLength: number;
  distinctElementsCount: number;
  enumeratesAllNonZero: boolean;
  alphaPow255: number;
  samplePowers: { power: number; valHex: string; valDec: number }[];
}

/**
 * Validates that P(x) = x⁸ + x⁴ + x³ + x² + 1 (0x11D) is primitive and that
 * α = 0x02 is a generator of GF(2⁸) with cycle length 255.
 */
export function verifyGf256PrimitivePolynomial(): Gf256PrimitiveReport {
  const seen = new Set<number>();
  let cur = 1;
  const samplePowers: { power: number; valHex: string; valDec: number }[] = [];

  for (let i = 0; i < 255; i++) {
    seen.add(cur);
    if (i < 8 || i === 254) {
      samplePowers.push({
        power: i,
        valHex: '0x' + cur.toString(16).padStart(2, '0').toUpperCase(),
        valDec: cur,
      });
    }
    cur = gfMul(cur, 0x02);
  }

  const alphaPow255 = cur;

  return {
    modulusPolynomial: 'x⁸ + x⁴ + x³ + x² + 1',
    polyHex: '0x11D (binary 100011101)',
    generatorAlpha: 0x02,
    isPrimitive: seen.size === 255 && alphaPow255 === 1,
    cycleLength: 255,
    distinctElementsCount: seen.size,
    enumeratesAllNonZero: seen.size === 255,
    alphaPow255,
    samplePowers,
  };
}

// ============================================================================
// 5. BITWISE TRANSPORT WORD FRAMING: W₁₆ = (H₁₂ ≪ 4) ⊕ N₄
// ============================================================================

export interface BitwiseWord16Frame {
  h12: number; // 0x000 .. 0xFFF (12 bits)
  n4: number; // 0x0 .. 0xF (4 bits)
  w16: number; // 0x0000 .. 0xFFFF (16 bits)
  w16Hex: string;
  w16Binary: string;
  unpackedH12: number;
  unpackedN4: number;
  xorOrEquivalenceVerified: boolean; // (H12 << 4) ^ N4 === (H12 << 4) | N4
  roundTripExact: boolean;
}

/**
 * Packs a 12-bit high payload H₁₂ and a 4-bit nibble N₄ into 16-bit word W₁₆:
 * W₁₆ = (H₁₂ ≪ 4) ⊕ N₄
 *
 * Unpacking inverse:
 * H₁₂ = (W₁₆ ≫ 4) & 0x0FFF
 * N₄ = W₁₆ & 0x000F
 */
export function packWord16(h12: number, n4: number): BitwiseWord16Frame {
  const cleanH12 = h12 & 0x0fff;
  const cleanN4 = n4 & 0x000f;

  const shifted = cleanH12 << 4;
  const w16Xor = (shifted ^ cleanN4) & 0xffff;
  const w16Or = (shifted | cleanN4) & 0xffff;

  const unpackedH12 = (w16Xor >> 4) & 0x0fff;
  const unpackedN4 = w16Xor & 0x000f;

  return {
    h12: cleanH12,
    n4: cleanN4,
    w16: w16Xor,
    w16Hex: '0x' + w16Xor.toString(16).padStart(4, '0').toUpperCase(),
    w16Binary: w16Xor.toString(2).padStart(16, '0'),
    unpackedH12,
    unpackedN4,
    xorOrEquivalenceVerified: w16Xor === w16Or,
    roundTripExact: unpackedH12 === cleanH12 && unpackedN4 === cleanN4,
  };
}

/**
 * Unpacks a 16-bit word W₁₆ into 12-bit payload H₁₂ and 4-bit nibble N₄.
 */
export function unpackWord16(w16: number): { h12: number; n4: number } {
  const w = w16 & 0xffff;
  return {
    h12: (w >> 4) & 0x0fff,
    n4: w & 0x000f,
  };
}

/**
 * Encodes a 2D manifold coordinate Ψ(k) into a framed W₁₆ transport word:
 * 1. Quantizes the phase angle θ_k ∈ [0, 2π) into 12-bit field H₁₂ = ⌊(θ mod 2π)/(2π) · 4096⌋.
 * 2. Derives 4-bit GF(2⁸) parity syndrome nibble N₄ using reduction modulo P(x).
 * 3. Packs via (H₁₂ ≪ 4) ⊕ N₄.
 */
export function quantizeManifoldCoordinateToWord16(manifold: So2ManifoldState): BitwiseWord16Frame {
  const twoPi = 2 * Math.PI;
  const normTheta = ((manifold.theta % twoPi) + twoPi) % twoPi;
  const h12 = Math.floor((normTheta / twoPi) * 4096) % 4096;

  // Derive 4-bit GF(256) syndrome: upper 8 bits and lower 4 bits mixed over GF(256)
  const byteHigh = (h12 >> 4) & 0xff;
  const byteLow = (h12 & 0x0f) << 4;
  const gfMixed = gfAdd(gfMul(byteHigh, 0x02), byteLow);
  const n4 = (gfMixed ^ (gfMixed >> 4)) & 0x0f;

  return packWord16(h12, n4);
}
