/**
 * Coaxial S1 Holonomy & Dual-Rail Cryptencoding Engine
 * Implements:
 * - GF(2^8) Reed-Solomon / BCH error-correcting stride engine
 * - 16-to-12-bit ZWJ (U+200D) cryptencoding with H_s nonce splitting
 * - Bijective multi-language translatencoding with exact inverse mapping
 */

// GF(2^8) Galois Field with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
export const GF_EXP = new Uint8Array(512);
export const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

export function computeRSParity2B(bytes: Uint8Array): Uint8Array {
  let p = 0;
  let q = 0;
  const g = 0x02;
  for (let i = 0; i < bytes.length; i++) {
    p ^= bytes[i];
    q = gfMul(q, g) ^ bytes[i];
  }
  return new Uint8Array([p, q]);
}

export function repairSingleByteErasure(bytes: Uint8Array, parity: Uint8Array, erasedIdx: number): Uint8Array {
  const repaired = new Uint8Array(bytes);
  repaired[erasedIdx] = 0;
  let pCalc = 0;
  for (let i = 0; i < repaired.length; i++) {
    pCalc ^= repaired[i];
  }
  repaired[erasedIdx] = pCalc ^ parity[0];
  return repaired;
}

export const ZWJ_CHAR = '\u200D'; // U+200D invisible width joiner
export const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export const SCRIPT_TABLES: Record<string, string[]> = {
  LATIN_BASE64: B64_ALPHABET.split(''),
  GREEK_MATH: Array.from({ length: 64 }, (_, i) => String.fromCodePoint(0x0391 + i)),
  CYRILLIC_ISO: Array.from({ length: 64 }, (_, i) => String.fromCodePoint(0x0410 + i)),
  CJK_RADICAL: Array.from({ length: 64 }, (_, i) => String.fromCodePoint(0x2F00 + i)),
};

export interface ZWJEncodedResult {
  zwjStream: string;
  primary6BitSymbols: number[];
  nonceNibbles: number[];
  originalByteLen: number;
}

export function encode16To12BitZWJ(rawBytes: Uint8Array, nonceSeedBytes: Uint8Array): ZWJEncodedResult {
  const padLen = rawBytes.length % 2;
  const padded = new Uint8Array(rawBytes.length + padLen);
  padded.set(rawBytes);

  const primary6BitSymbols: number[] = [];
  const nonceNibbles: number[] = [];
  let zwjStream = '';

  for (let i = 0; i < padded.length; i += 2) {
    const word16 = (padded[i] << 8) | padded[i + 1];
    const seedByte = nonceSeedBytes[(i >> 1) % nonceSeedBytes.length] || 0x5a;
    const whitened = word16 ^ ((seedByte << 8) | (seedByte ^ 0xa5));

    const high12 = (whitened >>> 4) & 0x0fff;
    const nonce4 = whitened & 0x000f;

    const symA = (high12 >>> 6) & 0x3f;
    const symB = high12 & 0x3f;
    primary6BitSymbols.push(symA, symB);
    nonceNibbles.push(nonce4);

    zwjStream +=
      B64_ALPHABET[symA] +
      ZWJ_CHAR +
      B64_ALPHABET[symB] +
      ZWJ_CHAR +
      B64_ALPHABET[nonce4 | ((seedByte & 0x03) << 4)];
  }

  return {
    zwjStream,
    primary6BitSymbols,
    nonceNibbles,
    originalByteLen: rawBytes.length,
  };
}

export function splitHsAndDecode12To16Bit(
  zwjStream: string,
  nonceSeedBytes: Uint8Array,
  originalByteLen: number
): { bytes: Uint8Array; extractedNonces: number[] } {
  const tokens = zwjStream.split(ZWJ_CHAR);
  const recoveredBytes: number[] = [];
  const extractedNonces: number[] = [];

  for (let t = 0; t + 2 < tokens.length; t += 3) {
    const symA = B64_ALPHABET.indexOf(tokens[t]);
    const symB = B64_ALPHABET.indexOf(tokens[t + 1]);
    const nonceToken = B64_ALPHABET.indexOf(tokens[t + 2]);
    if (symA < 0 || symB < 0 || nonceToken < 0) continue;

    const high12 = (symA << 6) | symB;
    const nonce4 = nonceToken & 0x0f;
    extractedNonces.push(nonce4);

    const pairIdx = Math.floor(t / 3);
    const seedByte = nonceSeedBytes[pairIdx % nonceSeedBytes.length] || 0x5a;
    const whitened = (high12 << 4) | nonce4;
    const word16 = whitened ^ ((seedByte << 8) | (seedByte ^ 0xa5));

    recoveredBytes.push((word16 >>> 8) & 0xff, word16 & 0xff);
  }

  return {
    bytes: new Uint8Array(recoveredBytes.slice(0, originalByteLen)),
    extractedNonces,
  };
}

export function translatencode(b64Str: string, targetScriptKey: string): string {
  const targetTable = SCRIPT_TABLES[targetScriptKey] || SCRIPT_TABLES.LATIN_BASE64;
  let out = '';
  for (let i = 0; i < b64Str.length; i++) {
    const idx = B64_ALPHABET.indexOf(b64Str[i]);
    out += idx >= 0 ? targetTable[idx] : b64Str[i];
  }
  return out;
}

export function inverseTranslatencode(translatedStr: string, sourceScriptKey: string): string {
  const sourceTable = SCRIPT_TABLES[sourceScriptKey] || SCRIPT_TABLES.LATIN_BASE64;
  const reverseMap = new Map<string, string>();
  sourceTable.forEach((ch, idx) => reverseMap.set(ch, B64_ALPHABET[idx]));

  let restoredB64 = '';
  for (const ch of translatedStr) {
    restoredB64 += reverseMap.has(ch) ? reverseMap.get(ch)! : ch;
  }
  return restoredB64;
}

export interface TrajectoryNode {
  step: number;
  z: number;
  thetaFwd: number;
  thetaRev: number;
  posA: [number, number, number];
  posB: [number, number, number];
  isIntersection: boolean;
  formatMode: string;
  erased: boolean;
  coreBytes: Uint8Array;
  rsParity: Uint8Array;
}

export function generateCoaxialTrajectory(
  nSteps: number = 32,
  twistPitch: number = 1.5,
  laneSwapped: boolean = false,
  erasedSteps: Set<number> = new Set()
): TrajectoryNode[] {
  const nodes: TrajectoryNode[] = [];
  const holonomyPhi = Math.PI / 4; // Octant Wilson loop holonomy

  for (let k = 0; k < nSteps; k++) {
    const u = k / nSteps;
    const z = -1.0 + 2.0 * u;
    const thetaFwd = u * Math.PI * 2 * twistPitch + holonomyPhi * u;
    const thetaRev = -u * Math.PI * 2 * twistPitch - holonomyPhi * u + Math.PI;

    const posA: [number, number, number] = laneSwapped
      ? [Math.cos(thetaRev), Math.sin(thetaRev), z]
      : [Math.cos(thetaFwd), Math.sin(thetaFwd), z];

    const posB: [number, number, number] = laneSwapped
      ? [Math.cos(thetaFwd), Math.sin(thetaFwd), z]
      : [Math.cos(thetaRev), Math.sin(thetaRev), z];

    const dist = Math.hypot(posA[0] - posB[0], posA[1] - posB[1]);
    const isIntersection = dist < 0.28;

    const core = new Uint8Array(30);
    const view = new DataView(core.buffer);
    view.setUint16(0, 0x0100 + k, false);
    view.setFloat32(2, thetaFwd, false);
    view.setFloat32(6, posA[0], false);
    view.setFloat32(10, posA[1], false);
    view.setFloat32(14, posB[0], false);
    view.setFloat32(18, posB[1], false);
    view.setFloat32(22, z, false);
    view.setFloat32(26, holonomyPhi, false);

    const rsParity = computeRSParity2B(core);

    nodes.push({
      step: k,
      z,
      thetaFwd,
      thetaRev,
      posA,
      posB,
      isIntersection,
      formatMode: isIntersection ? 'FORMAT_SWITCH_ZWJ_12B' : 'STRIDE_44B_STD',
      erased: erasedSteps.has(k),
      coreBytes: core,
      rsParity,
    });
  }

  return nodes;
}
