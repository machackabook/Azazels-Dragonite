/**
 * AE.MATH.UNIFIED
 * Shared mathematical service used across Prime Tree, Mining Core, HCCGN Clock,
 * Error Correction (GF(256)), Void Matrix V_5, Reversible Geometry, and Telemetry.
 */

import {
  FactorizationTerm,
  VoidMatrixNode,
  VoidMatrixEdge,
  GeometricRoundTripReport,
  SpacetimeDisplacement,
} from '../types/cryptic';

// ============================================================================
// 1. EXACT ARITHMETIC & NUMBER THEORY
// ============================================================================

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.trunc(a / gcd(a, b)) * b);
}

export function extendedGcd(a: number, b: number): { g: number; x: number; y: number } {
  let oldR = Math.trunc(a);
  let r = Math.trunc(b);
  let oldS = 1;
  let s = 0;
  let oldT = 0;
  let t = 1;

  while (r !== 0) {
    const q = Math.trunc(oldR / r);
    const nextR = oldR - q * r;
    oldR = r;
    r = nextR;

    const nextS = oldS - q * s;
    oldS = s;
    s = nextS;

    const nextT = oldT - q * t;
    oldT = t;
    t = nextT;
  }

  if (oldR < 0) {
    return { g: -oldR, x: -oldS, y: -oldT };
  }
  return { g: oldR, x: oldS, y: oldT };
}

export function modPositive(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function modInverse(a: number, m: number): number | null {
  if (m <= 0) return null;
  const { g, x } = extendedGcd(modPositive(a, m), m);
  if (g !== 1) return null;
  return modPositive(x, m);
}

export function isPrime(n: number): boolean {
  const v = Math.trunc(n);
  if (v < 2) return false;
  if (v === 2 || v === 3) return true;
  if (v % 2 === 0 || v % 3 === 0) return false;
  for (let i = 5; i * i <= v; i += 6) {
    if (v % i === 0 || v % (i + 2) === 0) return false;
  }
  return true;
}

export function primeFactorization(n: number): FactorizationTerm[] {
  let rem = Math.abs(Math.trunc(n));
  if (rem < 2) return [];
  const terms: FactorizationTerm[] = [];

  let count2 = 0;
  while (rem % 2 === 0) {
    rem = Math.trunc(rem / 2);
    count2++;
  }
  if (count2 > 0) terms.push({ prime: 2, exponent: count2 });

  let f = 3;
  while (f * f <= rem) {
    let exp = 0;
    while (rem % f === 0) {
      rem = Math.trunc(rem / f);
      exp++;
    }
    if (exp > 0) terms.push({ prime: f, exponent: exp });
    f += 2;
  }
  if (rem > 1) {
    terms.push({ prime: rem, exponent: 1 });
  }
  return terms;
}

export function eulerTotient(n: number): number {
  const v = Math.trunc(n);
  if (v <= 0) return 0;
  if (v === 1) return 1;
  const factors = primeFactorization(v);
  let result = v;
  for (const { prime } of factors) {
    result = Math.trunc(result / prime) * (prime - 1);
  }
  return result;
}

/**
 * Generates the exact reduced residue system U(m) = { r in [1..m-1] | gcd(r, m) = 1 }
 */
export function computeReducedResidues(modulus: number): Uint32Array {
  const expectedPhi = eulerTotient(modulus);
  const out = new Uint32Array(expectedPhi);
  let idx = 0;
  for (let r = 1; r < modulus; r++) {
    if (gcd(r, modulus) === 1) {
      out[idx++] = r;
    }
  }
  return out;
}

/**
 * Computes exact count of integers x in [start, end] (inclusive) coprime to `modulus`
 * by exact residue-cycle decomposition (zero hardcoding, O(modulus) time).
 */
export function countCoprimeInRangeExact(start: number, end: number, modulus: number): number {
  if (end < start || modulus <= 0) return 0;

  const countUpTo = (n: number): number => {
    if (n <= 0) return 0;
    const residues = computeReducedResidues(modulus);
    const fullCycles = Math.floor(n / modulus);
    const remainder = n % modulus;
    let remCount = 0;
    for (let i = 0; i < residues.length; i++) {
      if (residues[i] <= remainder) remCount++;
      else break;
    }
    return fullCycles * residues.length + remCount;
  };

  return countUpTo(end) - countUpTo(start - 1);
}

// ============================================================================
// 2. FINITE FIELD GF(256) — Primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
// ============================================================================

const GF256_POLY = 0x11d;
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGf256Tables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= GF256_POLY;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfAdd(a: number, b: number): number {
  return (a ^ b) & 0xff;
}

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a & 0xff] + GF_LOG[b & 0xff]];
}

export function gfDiv(a: number, b: number): number {
  if (b === 0) throw new Error('GF(256) division by zero');
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a & 0xff] + 255 - GF_LOG[b & 0xff]) % 255];
}

export function gfPow(a: number, power: number): number {
  if (power === 0) return 1;
  if (a === 0) return 0;
  const p = ((power % 255) + 255) % 255;
  return GF_EXP[(GF_LOG[a & 0xff] * p) % 255];
}

export function gfInv(a: number): number {
  if (a === 0) throw new Error('GF(256) inverse of zero is undefined');
  return GF_EXP[255 - GF_LOG[a & 0xff]];
}

export function gfExp(power: number): number {
  return GF_EXP[((power % 255) + 255) % 255];
}

export function gfLog(a: number): number {
  if (a === 0) throw new Error('GF(256) log(0) is undefined');
  return GF_LOG[a & 0xff];
}

export function gfPolyScale(p: Uint8Array, scalar: number): Uint8Array {
  const out = new Uint8Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = gfMul(p[i], scalar);
  return out;
}

export function gfPolyAdd(p: Uint8Array, q: Uint8Array): Uint8Array {
  const len = Math.max(p.length, q.length);
  const out = new Uint8Array(len);
  for (let i = 0; i < p.length; i++) out[i + len - p.length] ^= p[i];
  for (let i = 0; i < q.length; i++) out[i + len - q.length] ^= q[i];
  return out;
}

export function gfPolyMul(p: Uint8Array, q: Uint8Array): Uint8Array {
  const out = new Uint8Array(p.length + q.length - 1);
  for (let j = 0; j < q.length; j++) {
    for (let i = 0; i < p.length; i++) {
      out[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return out;
}

export function gfPolyEval(poly: Uint8Array, x: number): number {
  let y = poly[0];
  for (let i = 1; i < poly.length; i++) {
    y = gfMul(y, x) ^ poly[i];
  }
  return y;
}

// ============================================================================
// 3. LINEAR ALGEBRA, CALCULUS, STATISTICS & INFORMATION THEORY
// ============================================================================

export function matMul(a: number[][], b: number[][]): number[][] {
  const rows = a.length;
  const cols = b[0].length;
  const inner = b.length;
  const out: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < inner; k++) {
      const aik = a[i][k];
      for (let j = 0; j < cols; j++) {
        out[i][j] += aik * b[k][j];
      }
    }
  }
  return out;
}

export function numericalDerivative(fn: (x: number) => number, x: number, h = 1e-6): number {
  return (fn(x + h) - fn(x - h)) / (2 * h);
}

export function simpsonIntegral(fn: (x: number) => number, a: number, b: number, steps = 64): number {
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (b - a) / n;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
  }
  return (sum * h) / 3;
}

export function shannonEntropyBytes(data: Uint8Array): number {
  if (data.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < data.length; i++) counts[data[i]]++;
  let entropy = 0;
  const invLen = 1 / data.length;
  for (let b = 0; b < 256; b++) {
    if (counts[b] > 0) {
      const p = counts[b] * invLen;
      entropy -= p * Math.log2(p);
    }
  }
  return entropy;
}

export function computeStatistics(values: number[]): {
  count: number;
  mean: number;
  stddev: number;
  min: number;
  max: number;
} {
  if (values.length === 0) {
    return { count: 0, mean: 0, stddev: 0, min: 0, max: 0 };
  }
  let sum = 0;
  let min = values[0];
  let max = values[0];
  for (const v of values) {
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const mean = sum / values.length;
  let sqDiff = 0;
  for (const v of values) {
    const d = v - mean;
    sqDiff += d * d;
  }
  return {
    count: values.length,
    mean,
    stddev: Math.sqrt(sqDiff / values.length),
    min,
    max,
  };
}

/**
 * Statistical Proof-of-Work probability model:
 * p = (T + 1) / 2^b
 * P = 1 - (1 - p)^n
 * t_q = -ln(1 - q) / (R * p)
 */
export function computeWorkProbabilities(
  target: bigint,
  digestBits: number,
  attempts: number,
  measuredUniqueRatePerSec: number
): {
  p: number;
  cumulativeP: number;
  t50Seconds: number | null;
  t90Seconds: number | null;
} {
  const space = 2 ** digestBits;
  // Convert target + 1 safely to floating point ratio even for 256-bit targets
  const numeratorStr = (target + 1n).toString(10);
  const numerator = Number(numeratorStr);
  const p = Math.min(1, Math.max(0, numerator / space));

  let cumulativeP = 0;
  if (attempts > 0 && p > 0) {
    // Use expm1 for small p accuracy: 1 - (1 - p)^n = 1 - exp(n * ln(1 - p))
    cumulativeP = p < 1e-6 ? 1 - Math.exp(-attempts * p) : 1 - Math.pow(1 - p, attempts);
  }

  const rp = measuredUniqueRatePerSec * p;
  const t50Seconds = rp > 0 && Number.isFinite(rp) ? -Math.log(1 - 0.5) / rp : null;
  const t90Seconds = rp > 0 && Number.isFinite(rp) ? -Math.log(1 - 0.9) / rp : null;

  return { p, cumulativeP, t50Seconds, t90Seconds };
}

// ============================================================================
// 4. VOID MATRIX SOLVER V_5 = {-2, -1, 0, 1, 2}^4 (625 nodes, 2,000 edges, origin = 312)
// ============================================================================

export function voidMatrixIndex(x: number, y: number, z: number, t: number): number {
  return 125 * (x + 2) + 25 * (y + 2) + 5 * (z + 2) + (t + 2);
}

export function voidMatrixCoords(id: number): [number, number, number, number] {
  const t = (id % 5) - 2;
  const r1 = Math.trunc(id / 5);
  const z = (r1 % 5) - 2;
  const r2 = Math.trunc(r1 / 5);
  const y = (r2 % 5) - 2;
  const x = Math.trunc(r2 / 5) - 2;
  return [x, y, z, t];
}

export function buildVoidMatrixLattice(): {
  nodes: VoidMatrixNode[];
  edges: VoidMatrixEdge[];
  originId: number;
} {
  const now = Date.now();
  const nodes: VoidMatrixNode[] = new Array(625);
  const edges: VoidMatrixEdge[] = [];

  for (let x = -2; x <= 2; x++) {
    for (let y = -2; y <= 2; y++) {
      for (let z = -2; z <= 2; z++) {
        for (let t = -2; t <= 2; t++) {
          const id = voidMatrixIndex(x, y, z, t);
          const norm = Math.sqrt(x * x + y * y + z * z + t * t);
          nodes[id] = {
            id,
            x,
            y,
            z,
            t,
            timestampMs: now,
            computationId: null,
            fieldSample: Math.cos(norm * 0.65),
            metricNorm: norm,
            provenanceFingerprint: `V5:${x},${y},${z},${t}#${id}`,
            uncertainty: 1e-9,
          };

          // Nearest-neighbor undirected edges (500 per axis × 4 axes = 2,000 edges)
          if (x < 2) {
            edges.push({ fromId: id, toId: voidMatrixIndex(x + 1, y, z, t), axis: 'X', direction: 1, transitionMetric: 1 });
          }
          if (y < 2) {
            edges.push({ fromId: id, toId: voidMatrixIndex(x, y + 1, z, t), axis: 'Y', direction: 1, transitionMetric: 1 });
          }
          if (z < 2) {
            edges.push({ fromId: id, toId: voidMatrixIndex(x, y, z + 1, t), axis: 'Z', direction: 1, transitionMetric: 1 });
          }
          if (t < 2) {
            edges.push({ fromId: id, toId: voidMatrixIndex(x, y, z, t + 1), axis: 'T', direction: 1, transitionMetric: 1 });
          }
        }
      }
    }
  }

  return {
    nodes,
    edges,
    originId: voidMatrixIndex(0, 0, 0, 0), // 312
  };
}

// ============================================================================
// 5. REVERSIBLE GEOMETRIC PIPELINE (D = diag(2^-a, 3^-b, 5^-c), Sphere Inversion)
// ============================================================================

export function forwardGeometricTransform(
  point: readonly [number, number, number],
  exponents: readonly [number, number, number],
  radius: number
): [number, number, number] | null {
  const [a, b, c] = exponents;
  const qx = point[0] * Math.pow(2, -a);
  const qy = point[1] * Math.pow(3, -b);
  const qz = point[2] * Math.pow(5, -c);
  const qNormSq = qx * qx + qy * qy + qz * qz;
  if (!Number.isFinite(qNormSq) || qNormSq === 0) return null;
  const scale = (radius * radius) / qNormSq;
  const tx = scale * qx;
  const ty = scale * qy;
  const tz = scale * qz;
  if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return null;
  return [tx, ty, tz];
}

export function reverseGeometricTransform(
  inverted: readonly [number, number, number],
  exponents: readonly [number, number, number],
  radius: number
): [number, number, number] | null {
  const [a, b, c] = exponents;
  const tNormSq =
    inverted[0] * inverted[0] + inverted[1] * inverted[1] + inverted[2] * inverted[2];
  if (!Number.isFinite(tNormSq) || tNormSq === 0) return null;
  const scale = (radius * radius) / tNormSq;
  const qx = scale * inverted[0];
  const qy = scale * inverted[1];
  const qz = scale * inverted[2];
  const px = qx * Math.pow(2, a);
  const py = qy * Math.pow(3, b);
  const pz = qz * Math.pow(5, c);
  if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) return null;
  return [px, py, pz];
}

export function verifyGeometricPipeline(
  vertices: readonly (readonly [number, number, number])[],
  exponents: [number, number, number] = [2, 1, 1],
  inversionRadius = 12
): GeometricRoundTripReport {
  const snapshotBefore = vertices.map((v) => `${v[0]},${v[1]},${v[2]}`).join('|');
  let validVertexCount = 0;
  let invalidVertexCount = 0;
  let maxRoundTripError = 0;
  let allFinite = true;

  for (const p of vertices) {
    const t = forwardGeometricTransform(p, exponents, inversionRadius);
    if (!t) {
      invalidVertexCount++;
      continue;
    }
    const reconstructed = reverseGeometricTransform(t, exponents, inversionRadius);
    if (!reconstructed) {
      invalidVertexCount++;
      allFinite = false;
      continue;
    }
    validVertexCount++;
    const err = Math.hypot(
      reconstructed[0] - p[0],
      reconstructed[1] - p[1],
      reconstructed[2] - p[2]
    );
    if (!Number.isFinite(err)) {
      allFinite = false;
    } else if (err > maxRoundTripError) {
      maxRoundTripError = err;
    }
  }

  const snapshotAfter = vertices.map((v) => `${v[0]},${v[1]},${v[2]}`).join('|');

  return {
    exponents,
    inversionRadius,
    vertexCount: vertices.length,
    validVertexCount,
    invalidVertexCount,
    maxRoundTripError,
    allFinite,
    immutableSourcePreserved: snapshotBefore === snapshotAfter,
  };
}

// ============================================================================
// 6. FOUR-DIMENSIONAL EVENT TELEMETRY (Spatial Distance vs Minkowski Interval)
// ============================================================================

const SPEED_OF_LIGHT_M_PER_S = 299_792_458;

export function computeSpacetimeDisplacement(
  p1: [number, number, number],
  p2: [number, number, number],
  dtSeconds: number,
  spatialScaleMetersPerUnit: number
): SpacetimeDisplacement {
  const dx = (p2[0] - p1[0]) * spatialScaleMetersPerUnit;
  const dy = (p2[1] - p1[1]) * spatialScaleMetersPerUnit;
  const dz = (p2[2] - p1[2]) * spatialScaleMetersPerUnit;
  const dSpaceSq = dx * dx + dy * dy + dz * dz;
  const spatialDistanceMeters = Math.sqrt(dSpaceSq);
  const cDt = SPEED_OF_LIGHT_M_PER_S * dtSeconds;
  const minkowskiIntervalSq = cDt * cDt - dSpaceSq;
  const intervalClass =
    Math.abs(minkowskiIntervalSq) < 1e-9
      ? 'lightlike'
      : minkowskiIntervalSq > 0
      ? 'timelike'
      : 'spacelike';

  return {
    dx,
    dy,
    dz,
    dtSeconds,
    spatialScaleMetersPerUnit,
    spatialDistanceMeters,
    minkowskiIntervalSq,
    intervalClass,
  };
}
