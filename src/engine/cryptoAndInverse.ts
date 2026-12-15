/**
 * AE.CRYPTIC.CORE + AE.ARX.256.BIDIRECTIONAL + AE.MINERVA.UNBOUND.INVERSE.1.0.0 + AE.BLAKE2B.SEAL
 * Real FIPS 180-4 SHA-256 / SHA-256d, RFC 7693 BLAKE2b, RFC 7914 Scrypt,
 * HMAC-SHA256 authenticated receipts, reversible ARX-256 engine, and
 * protocol-aware MiningAlgorithmAdapter registry.
 */

import {
  MiningAlgorithmAdapter,
  MiningWorkTemplate,
  ArxTransformResult,
  MinervaInverseReport,
} from '../types/cryptic';

// ============================================================================
// BYTE / HEX UTILITIES
// ============================================================================

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '');
  if (clean.length % 2 !== 0) {
    throw new Error(`Invalid hex string length: ${clean.length}`);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function reverseBytes(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[bytes.length - 1 - i];
  }
  return out;
}

export function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

/**
 * Converts a little-endian 32-byte PoW digest (Bitcoin/Litecoin convention) into a BigInt
 * for exact target comparison: digestValue <= target.
 */
export function digestLittleEndianToBigInt(digest: Uint8Array): bigint {
  let value = 0n;
  for (let i = digest.length - 1; i >= 0; i--) {
    value = (value << 8n) | BigInt(digest[i]);
  }
  return value;
}

/**
 * Decodes Bitcoin compact "bits" field (e.g. 0x1d00ffff) into exact 256-bit target BigInt.
 */
export function compactBitsToTarget(bitsHex: string): bigint {
  const bits = parseInt(bitsHex.replace(/^0x/i, ''), 16) >>> 0;
  const exponent = (bits >>> 24) & 0xff;
  const mantissa = BigInt(bits & 0x007fffff);
  if (exponent <= 3) {
    return mantissa >> BigInt(8 * (3 - exponent));
  }
  return mantissa << BigInt(8 * (exponent - 3));
}

// ============================================================================
// 1. REAL FIPS 180-4 SHA-256 & DOUBLE SHA-256d
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_W = new Uint32Array(64);

function rotr32(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function rotl32(x: number, n: number): number {
  return (x << n) | (x >>> (32 - n));
}

export function sha256(message: Uint8Array): Uint8Array {
  const msgLen = message.length;
  const bitLenHi = Math.floor((msgLen * 8) / 0x100000000);
  const bitLenLo = (msgLen * 8) >>> 0;

  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[msgLen] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      SHA256_W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr32(SHA256_W[i - 15], 7) ^ rotr32(SHA256_W[i - 15], 18) ^ (SHA256_W[i - 15] >>> 3);
      const s1 = rotr32(SHA256_W[i - 2], 17) ^ rotr32(SHA256_W[i - 2], 19) ^ (SHA256_W[i - 2] >>> 10);
      SHA256_W[i] = (SHA256_W[i - 16] + s0 + SHA256_W[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + SHA256_W[i]) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

/**
 * True Bitcoin SHA-256d: SHA256(SHA256(input))
 */
export function sha256d(message: Uint8Array): Uint8Array {
  return sha256(sha256(message));
}

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const blockSize = 64;
  let k = key.length > blockSize ? sha256(key) : key;
  const oPad = new Uint8Array(blockSize);
  const iPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    const kb = i < k.length ? k[i] : 0;
    oPad[i] = kb ^ 0x5c;
    iPad[i] = kb ^ 0x36;
  }
  const inner = new Uint8Array(blockSize + data.length);
  inner.set(iPad, 0);
  inner.set(data, blockSize);
  const innerHash = sha256(inner);

  const outer = new Uint8Array(blockSize + 32);
  outer.set(oPad, 0);
  outer.set(innerHash, blockSize);
  return sha256(outer);
}

// ============================================================================
// 2. REAL RFC 7693 BLAKE2b (AE.BLAKE2B.SEAL)
// ============================================================================

const MASK64 = 0xffffffffffffffffn;

const BLAKE2B_IV: readonly bigint[] = [
  0x6a09e667f3bcc908n,
  0xbb67ae8584caa73bn,
  0x3c6ef372fe94f82bn,
  0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n,
  0x9b05688c2b3e6c1fn,
  0x1f83d9abfb41bd6bn,
  0x5be0cd19137e2179n,
];

const BLAKE2B_SIGMA: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
  [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
  [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
  [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
  [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
  [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
  [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
  [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
];

function rotr64(x: bigint, n: bigint): bigint {
  return ((x >> n) | ((x << (64n - n)) & MASK64)) & MASK64;
}

export function blake2b(input: Uint8Array, outLen = 32, key?: Uint8Array): Uint8Array {
  if (outLen < 1 || outLen > 64) {
    throw new Error(`BLAKE2b outLen must be 1..64, got ${outLen}`);
  }
  const keyLen = key ? key.length : 0;
  if (keyLen > 64) throw new Error('BLAKE2b key length cannot exceed 64 bytes');

  const h = [...BLAKE2B_IV];
  h[0] ^= 0x01010000n ^ (BigInt(keyLen) << 8n) ^ BigInt(outLen);

  let data: Uint8Array;
  if (key && keyLen > 0) {
    data = new Uint8Array(128 + input.length);
    data.set(key, 0);
    data.set(input, 128);
  } else {
    data = input;
  }

  const compress = (block: Uint8Array, tBytes: bigint, isLast: boolean) => {
    const m: bigint[] = new Array(16);
    for (let i = 0; i < 16; i++) {
      let word = 0n;
      for (let b = 7; b >= 0; b--) {
        word = (word << 8n) | BigInt(block[i * 8 + b]);
      }
      m[i] = word;
    }

    const v: bigint[] = [...h, ...BLAKE2B_IV];
    v[12] ^= tBytes & MASK64;
    v[13] ^= (tBytes >> 64n) & MASK64;
    if (isLast) v[14] ^= MASK64;

    const G = (a: number, b: number, c: number, d: number, x: bigint, y: bigint) => {
      v[a] = (v[a] + v[b] + x) & MASK64;
      v[d] = rotr64(v[d] ^ v[a], 32n);
      v[c] = (v[c] + v[d]) & MASK64;
      v[b] = rotr64(v[b] ^ v[c], 24n);
      v[a] = (v[a] + v[b] + y) & MASK64;
      v[d] = rotr64(v[d] ^ v[a], 16n);
      v[c] = (v[c] + v[d]) & MASK64;
      v[b] = rotr64(v[b] ^ v[c], 63n);
    };

    for (let r = 0; r < 12; r++) {
      const s = BLAKE2B_SIGMA[r];
      G(0, 4, 8, 12, m[s[0]], m[s[1]]);
      G(1, 5, 9, 13, m[s[2]], m[s[3]]);
      G(2, 6, 10, 14, m[s[4]], m[s[5]]);
      G(3, 7, 11, 15, m[s[6]], m[s[7]]);
      G(0, 5, 10, 15, m[s[8]], m[s[9]]);
      G(1, 6, 11, 12, m[s[10]], m[s[11]]);
      G(2, 7, 8, 13, m[s[12]], m[s[13]]);
      G(3, 4, 9, 14, m[s[14]], m[s[15]]);
    }

    for (let i = 0; i < 8; i++) {
      h[i] ^= v[i] ^ v[i + 8];
    }
  };

  if (data.length === 0) {
    compress(new Uint8Array(128), 0n, true);
  } else {
    let offset = 0;
    while (offset + 128 < data.length) {
      compress(data.subarray(offset, offset + 128), BigInt(offset + 128), false);
      offset += 128;
    }
    const lastBlock = new Uint8Array(128);
    lastBlock.set(data.subarray(offset));
    compress(lastBlock, BigInt(data.length), true);
  }

  const out = new Uint8Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const word = h[Math.floor(i / 8)];
    out[i] = Number((word >> BigInt((i % 8) * 8)) & 0xffn);
  }
  return out;
}

// ============================================================================
// 3. REAL RFC 7914 SCRYPT (Litecoin / Dogecoin Proof-of-Work)
// ============================================================================

function pbkdf2HmacSha256SingleIter(password: Uint8Array, salt: Uint8Array, dkLen: number): Uint8Array {
  const blocks = Math.ceil(dkLen / 32);
  const out = new Uint8Array(blocks * 32);
  const saltPlusIdx = new Uint8Array(salt.length + 4);
  saltPlusIdx.set(salt, 0);
  const view = new DataView(saltPlusIdx.buffer);

  for (let i = 1; i <= blocks; i++) {
    view.setUint32(salt.length, i, false);
    const u1 = hmacSha256(password, saltPlusIdx);
    out.set(u1, (i - 1) * 32);
  }
  return out.subarray(0, dkLen);
}

function salsa208Core(b: Uint32Array): void {
  const x = new Uint32Array(16);
  x.set(b);
  for (let i = 8; i > 0; i -= 2) {
    x[4] ^= rotl32((x[0] + x[12]) >>> 0, 7);
    x[8] ^= rotl32((x[4] + x[0]) >>> 0, 9);
    x[12] ^= rotl32((x[8] + x[4]) >>> 0, 13);
    x[0] ^= rotl32((x[12] + x[8]) >>> 0, 18);

    x[9] ^= rotl32((x[5] + x[1]) >>> 0, 7);
    x[13] ^= rotl32((x[9] + x[5]) >>> 0, 9);
    x[1] ^= rotl32((x[13] + x[9]) >>> 0, 13);
    x[5] ^= rotl32((x[1] + x[13]) >>> 0, 18);

    x[14] ^= rotl32((x[10] + x[6]) >>> 0, 7);
    x[2] ^= rotl32((x[14] + x[10]) >>> 0, 9);
    x[6] ^= rotl32((x[2] + x[14]) >>> 0, 13);
    x[10] ^= rotl32((x[6] + x[2]) >>> 0, 18);

    x[3] ^= rotl32((x[15] + x[11]) >>> 0, 7);
    x[7] ^= rotl32((x[3] + x[15]) >>> 0, 9);
    x[11] ^= rotl32((x[7] + x[3]) >>> 0, 13);
    x[15] ^= rotl32((x[11] + x[7]) >>> 0, 18);

    x[1] ^= rotl32((x[0] + x[3]) >>> 0, 7);
    x[2] ^= rotl32((x[1] + x[0]) >>> 0, 9);
    x[3] ^= rotl32((x[2] + x[1]) >>> 0, 13);
    x[0] ^= rotl32((x[3] + x[2]) >>> 0, 18);

    x[6] ^= rotl32((x[5] + x[4]) >>> 0, 7);
    x[7] ^= rotl32((x[6] + x[5]) >>> 0, 9);
    x[4] ^= rotl32((x[7] + x[6]) >>> 0, 13);
    x[5] ^= rotl32((x[4] + x[7]) >>> 0, 18);

    x[11] ^= rotl32((x[10] + x[9]) >>> 0, 7);
    x[8] ^= rotl32((x[11] + x[10]) >>> 0, 9);
    x[9] ^= rotl32((x[8] + x[11]) >>> 0, 13);
    x[10] ^= rotl32((x[9] + x[8]) >>> 0, 18);

    x[12] ^= rotl32((x[15] + x[14]) >>> 0, 7);
    x[13] ^= rotl32((x[12] + x[15]) >>> 0, 9);
    x[14] ^= rotl32((x[13] + x[12]) >>> 0, 13);
    x[15] ^= rotl32((x[14] + x[13]) >>> 0, 18);
  }
  for (let i = 0; i < 16; i++) {
    b[i] = (b[i] + x[i]) >>> 0;
  }
}

function scryptBlockMix(B: Uint32Array, r: number): Uint32Array {
  const X = new Uint32Array(16);
  const Y = new Uint32Array(32 * r);
  X.set(B.subarray((2 * r - 1) * 16, 2 * r * 16));

  for (let i = 0; i < 2 * r; i++) {
    const offset = i * 16;
    for (let j = 0; j < 16; j++) X[j] ^= B[offset + j];
    salsa208Core(X);
    const dest = (i % 2 === 0 ? Math.floor(i / 2) : r + Math.floor(i / 2)) * 16;
    Y.set(X, dest);
  }
  return Y;
}

export function scryptSync(
  password: Uint8Array,
  salt: Uint8Array,
  N = 1024,
  r = 1,
  p = 1,
  dkLen = 32
): Uint8Array {
  const B = pbkdf2HmacSha256SingleIter(password, salt, p * 128 * r);
  const blockWords = 32 * r;
  const V = new Uint32Array(N * blockWords);

  const bView = new DataView(B.buffer, B.byteOffset, B.byteLength);
  for (let pi = 0; pi < p; pi++) {
    let X: Uint32Array = new Uint32Array(blockWords);
    const baseByte = pi * 128 * r;
    for (let w = 0; w < blockWords; w++) {
      X[w] = bView.getUint32(baseByte + w * 4, true);
    }

    for (let i = 0; i < N; i++) {
      V.set(X, i * blockWords);
      X = scryptBlockMix(X, r);
    }

    for (let i = 0; i < N; i++) {
      const j = X[(2 * r - 1) * 16] & (N - 1);
      const vOffset = j * blockWords;
      for (let w = 0; w < blockWords; w++) {
        X[w] ^= V[vOffset + w];
      }
      X = scryptBlockMix(X, r);
    }

    for (let w = 0; w < blockWords; w++) {
      bView.setUint32(baseByte + w * 4, X[w], true);
    }
  }

  return pbkdf2HmacSha256SingleIter(password, B, dkLen);
}

// ============================================================================
// 4. BITCOIN-FAMILY 80-BYTE HEADER SERIALIZATION & GENESIS FIXTURE
// ============================================================================

export function serializeBitcoinHeader80(template: MiningWorkTemplate, nonce: number): Uint8Array {
  const buf = new Uint8Array(80);
  const view = new DataView(buf.buffer);
  view.setUint32(0, template.version >>> 0, true);

  // Bitcoin protocol serializes prevBlockHash and merkleRoot in internal little-endian byte order
  const prevBytes = reverseBytes(hexToBytes(template.prevBlockHashHex.padStart(64, '0')));
  const merkleBytes = reverseBytes(hexToBytes(template.merkleRootHex.padStart(64, '0')));
  buf.set(prevBytes.subarray(0, 32), 4);
  buf.set(merkleBytes.subarray(0, 32), 36);

  view.setUint32(68, template.timestamp >>> 0, true);
  view.setUint32(72, parseInt(template.bitsHex.replace(/^0x/i, ''), 16) >>> 0, true);
  view.setUint32(76, nonce >>> 0, true);
  return buf;
}

/**
 * Historical Bitcoin Genesis Block (Block 0, 2009-01-03 18:15:05 UTC)
 * Nonce = 2083236893 (0x7c2bac1d)
 * Expected SHA-256d block hash (big-endian display):
 * 000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
 */
export const BITCOIN_GENESIS_TEMPLATE: MiningWorkTemplate = {
  templateId: 'btc-genesis-block-0',
  epoch: 0,
  networkId: 'bitcoin',
  algorithmId: 'btc-sha256d',
  version: 1,
  prevBlockHashHex: '0000000000000000000000000000000000000000000000000000000000000000',
  merkleRootHex: '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
  timestamp: 1231006505,
  bitsHex: '1d00ffff',
  target: compactBitsToTarget('1d00ffff'),
  note: 'Historical Bitcoin Block #0 (2009-01-03) verified test fixture',
};

export const BITCOIN_GENESIS_NONCE = 2083236893;
export const BITCOIN_GENESIS_EXPECTED_HASH =
  '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f';

/**
 * Educational benchmark template with relaxed target for live browser target-match observation.
 * Clearly labeled as isolated offline benchmark, never mainnet settlement.
 */
export function createBenchmarkTemplate(algorithmId: string, networkId: string, epoch = 1): MiningWorkTemplate {
  const isScrypt = algorithmId.includes('scrypt');
  const bitsHex = isScrypt ? '1f7fffff' : '1f0fffff';
  return {
    templateId: `${algorithmId}-bench-epoch-${epoch}`,
    epoch,
    networkId,
    algorithmId,
    version: algorithmId === 'doge-scrypt-auxpow' ? 0x00620102 : 0x20000000,
    prevBlockHashHex: '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f',
    merkleRootHex: bytesToHex(sha256(utf8ToBytes(`AE.CRYPTIC.BENCH:${algorithmId}:E${epoch}`))),
    timestamp: Math.floor(Date.now() / 1000),
    bitsHex,
    target: compactBitsToTarget(bitsHex),
    auxPowChainId: algorithmId === 'doge-scrypt-auxpow' ? 98 : undefined,
    note: 'Offline isolated benchmark template (educational verification only)',
  };
}

// ============================================================================
// 5. PROTOCOL-AWARE MINING ALGORITHM REGISTRY
// ============================================================================

const btcSha256dAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'btc-sha256d',
  networkId: 'bitcoin',
  displayName: 'Bitcoin · SHA-256d',
  consensusType: 'pow',
  implementationStatus: 'implemented_verified',
  statusNote: 'Full FIPS 180-4 double SHA-256d with 80-byte little-endian header & Genesis Block verification.',
  digestBits: 256,
  nonceWidthBits: 32,
  validateConfiguration(config: unknown): boolean {
    if (!config || typeof config !== 'object') return false;
    const t = config as Partial<MiningWorkTemplate>;
    return Boolean(t.prevBlockHashHex?.length === 64 && t.merkleRootHex?.length === 64 && typeof t.bitsHex === 'string');
  },
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array {
    return serializeBitcoinHeader80(template, nonce);
  },
  async executeWork(input: Uint8Array): Promise<Uint8Array> {
    return sha256d(input);
  },
  async verifyResult(input: Uint8Array, result: Uint8Array, target: bigint): Promise<boolean> {
    const recomputed = sha256d(input);
    if (bytesToHex(recomputed) !== bytesToHex(result)) return false;
    return digestLittleEndianToBigInt(result) <= target;
  },
  formatDisplayHash(digest: Uint8Array): string {
    return bytesToHex(reverseBytes(digest));
  },
};

const bchSha256dAdapter: MiningAlgorithmAdapter = {
  ...btcSha256dAdapter,
  algorithmId: 'bch-sha256d',
  networkId: 'bitcoin-cash',
  displayName: 'Bitcoin Cash · SHA-256d',
  statusNote: 'Full SHA-256d 80-byte header serialization & target verification (ASERT-compatible target BigInt).',
};

const ltcScryptAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'ltc-scrypt',
  networkId: 'litecoin',
  displayName: 'Litecoin · Scrypt (N=1024, r=1, p=1)',
  consensusType: 'pow',
  implementationStatus: 'implemented_verified',
  statusNote: 'RFC 7914 Scrypt(N=1024, r=1, p=1, dkLen=32) over 80-byte block header (password = salt = header).',
  digestBits: 256,
  nonceWidthBits: 32,
  validateConfiguration(config: unknown): boolean {
    return btcSha256dAdapter.validateConfiguration(config);
  },
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array {
    return serializeBitcoinHeader80(template, nonce);
  },
  async executeWork(input: Uint8Array, parameters?: Record<string, unknown>): Promise<Uint8Array> {
    const N = typeof parameters?.N === 'number' ? parameters.N : 1024;
    const r = typeof parameters?.r === 'number' ? parameters.r : 1;
    const p = typeof parameters?.p === 'number' ? parameters.p : 1;
    return scryptSync(input, input, N, r, p, 32);
  },
  async verifyResult(input: Uint8Array, result: Uint8Array, target: bigint): Promise<boolean> {
    const recomputed = scryptSync(input, input, 1024, 1, 1, 32);
    if (bytesToHex(recomputed) !== bytesToHex(result)) return false;
    return digestLittleEndianToBigInt(result) <= target;
  },
  formatDisplayHash(digest: Uint8Array): string {
    return bytesToHex(reverseBytes(digest));
  },
};

const dogeScryptAuxPowAdapter: MiningAlgorithmAdapter = {
  ...ltcScryptAdapter,
  algorithmId: 'doge-scrypt-auxpow',
  networkId: 'dogecoin',
  displayName: 'Dogecoin · Scrypt AuxPoW (Chain 98)',
  consensusType: 'pow_merged',
  statusNote: 'Scrypt(N=1024, r=1, p=1) with AuxPoW version flag (0x00620102) & Chain ID 98 header encoding.',
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array {
    const auxTemplate: MiningWorkTemplate = {
      ...template,
      version: (template.version & 0xffff) | ((template.auxPowChainId ?? 98) << 16) | 0x00000100,
    };
    return serializeBitcoinHeader80(auxTemplate, nonce);
  },
};

const moneroRandomXAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'xmr-randomx',
  networkId: 'monero',
  displayName: 'Monero · RandomX (Native Runtime Required)',
  consensusType: 'pow',
  implementationStatus: 'not_implemented_in_browser',
  statusNote: 'RandomX requires a 2 GiB dataset & native Argon2d/AES-NI/JIT VM. Explicitly not faked with SHA-256.',
  digestBits: 256,
  nonceWidthBits: 32,
  validateConfiguration: () => false,
  serializeWork(): Uint8Array {
    throw new Error('RandomX adapter is not implemented in browser JS; native WASM/C++ RandomX provider required.');
  },
  async executeWork(): Promise<Uint8Array> {
    throw new Error('RandomX execution unavailable in browser runtime (no simulated substitution permitted).');
  },
  async verifyResult(): Promise<boolean> {
    return false;
  },
  formatDisplayHash: (d) => bytesToHex(d),
};

const kaspaKHeavyHashAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'kas-kheavyhash',
  networkId: 'kaspa',
  displayName: 'Kaspa · kHeavyHash (Native Provider Pending)',
  consensusType: 'pow',
  implementationStatus: 'not_implemented_in_browser',
  statusNote: 'kHeavyHash requires cSHAKE256 + 64×64 GF(2) matrix rank-verified multiplication. Not yet implemented.',
  digestBits: 256,
  nonceWidthBits: 64,
  validateConfiguration: () => false,
  serializeWork(): Uint8Array {
    throw new Error('kHeavyHash adapter is not yet implemented; no substitute hash allowed.');
  },
  async executeWork(): Promise<Uint8Array> {
    throw new Error('kHeavyHash execution unavailable (adapter pending implementation).');
  },
  async verifyResult(): Promise<boolean> {
    return false;
  },
  formatDisplayHash: (d) => bytesToHex(d),
};

const ethereumPosObserverAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'eth-pos-observer',
  networkId: 'ethereum',
  displayName: 'Ethereum · Proof-of-Stake Observer',
  consensusType: 'pos_observer',
  implementationStatus: 'observer_only',
  statusNote: 'Consensus observation only (Gasper PoS since The Merge); conventional PoW mining is inapplicable.',
  digestBits: 256,
  nonceWidthBits: 64,
  validateConfiguration: () => true,
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array {
    return utf8ToBytes(`ETH-POS-SLOT:${template.epoch}:OBS:${nonce}`);
  },
  async executeWork(input: Uint8Array): Promise<Uint8Array> {
    // Observation telemetry fingerprint using BLAKE2b (never represented as PoW mining)
    return blake2b(input, 32);
  },
  async verifyResult(): Promise<boolean> {
    return false; // PoS does not use PoW target matching
  },
  formatDisplayHash: (d) => `0x${bytesToHex(d)}`,
};

const solanaPosObserverAdapter: MiningAlgorithmAdapter = {
  algorithmId: 'sol-pos-observer',
  networkId: 'solana',
  displayName: 'Solana · Proof-of-Stake / PoH Observer',
  consensusType: 'pos_observer',
  implementationStatus: 'observer_only',
  statusNote: 'Consensus observation only (PoS + sequential SHA-256 PoH tick verification); not PoW mining.',
  digestBits: 256,
  nonceWidthBits: 64,
  validateConfiguration: () => true,
  serializeWork(template: MiningWorkTemplate, nonce: number): Uint8Array {
    return utf8ToBytes(`SOL-POH-EPOCH:${template.epoch}:TICK:${nonce}`);
  },
  async executeWork(input: Uint8Array): Promise<Uint8Array> {
    return sha256(input);
  },
  async verifyResult(): Promise<boolean> {
    return false;
  },
  formatDisplayHash: (d) => bytesToHex(d),
};

export const MINING_ALGORITHM_REGISTRY: Record<string, MiningAlgorithmAdapter> = {
  'btc-sha256d': btcSha256dAdapter,
  'bch-sha256d': bchSha256dAdapter,
  'ltc-scrypt': ltcScryptAdapter,
  'doge-scrypt-auxpow': dogeScryptAuxPowAdapter,
  'xmr-randomx': moneroRandomXAdapter,
  'kas-kheavyhash': kaspaKHeavyHashAdapter,
  'eth-pos-observer': ethereumPosObserverAdapter,
  'sol-pos-observer': solanaPosObserverAdapter,
};

// ============================================================================
// 6. AE.ARX.256.BIDIRECTIONAL (Reversible 256-bit State Engine — NOT a Hash)
// ============================================================================

const ARX_ROTATIONS = [7, 11, 13, 19] as const;

function interlaceBits32(x: number): number {
  // Reversible bit permutation (even/odd bit separation via Morton-style butterfly)
  let v = x >>> 0;
  let even = 0;
  let odd = 0;
  for (let i = 0; i < 16; i++) {
    even |= ((v >>> (2 * i)) & 1) << i;
    odd |= ((v >>> (2 * i + 1)) & 1) << i;
  }
  return ((even & 0xffff) | ((odd & 0xffff) << 16)) >>> 0;
}

function deinterlaceBits32(y: number): number {
  const even = y & 0xffff;
  const odd = (y >>> 16) & 0xffff;
  let v = 0;
  for (let i = 0; i < 16; i++) {
    v |= ((even >>> i) & 1) << (2 * i);
    v |= ((odd >>> i) & 1) << (2 * i + 1);
  }
  return v >>> 0;
}

export function arx256Forward(stateBytes: Uint8Array, rounds = 4): Uint8Array {
  if (stateBytes.length !== 32) {
    throw new Error(`AE.ARX.256 requires exactly 32 bytes, received ${stateBytes.length}`);
  }
  const words = new Uint32Array(8);
  const inView = new DataView(stateBytes.buffer, stateBytes.byteOffset, 32);
  for (let i = 0; i < 8; i++) words[i] = inView.getUint32(i * 4, false);

  for (let r = 0; r < rounds; r++) {
    const rc = (0x9e3779b9 * (r + 1)) >>> 0;
    for (let i = 0; i < 8; i += 2) {
      let a = words[i];
      let b = words[i + 1];
      a = (a + b + rc) >>> 0;
      b = rotl32(b, ARX_ROTATIONS[(r + i) % 4]) ^ a;
      a = interlaceBits32(a);
      words[i] = a;
      words[i + 1] = b;
    }
    // Reversible cyclic word shift left by 1
    const first = words[0];
    for (let i = 0; i < 7; i++) words[i] = words[i + 1];
    words[7] = first;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, words[i], false);
  return out;
}

export function arx256Inverse(stateBytes: Uint8Array, rounds = 4): Uint8Array {
  if (stateBytes.length !== 32) {
    throw new Error(`AE.ARX.256 inverse requires exactly 32 bytes, received ${stateBytes.length}`);
  }
  const words = new Uint32Array(8);
  const inView = new DataView(stateBytes.buffer, stateBytes.byteOffset, 32);
  for (let i = 0; i < 8; i++) words[i] = inView.getUint32(i * 4, false);

  for (let r = rounds - 1; r >= 0; r--) {
    // Inverse cyclic word shift right by 1
    const last = words[7];
    for (let i = 7; i > 0; i--) words[i] = words[i - 1];
    words[0] = last;

    const rc = (0x9e3779b9 * (r + 1)) >>> 0;
    for (let i = 0; i < 8; i += 2) {
      let a = words[i];
      let b = words[i + 1];
      a = deinterlaceBits32(a);
      b = rotr32(b ^ a, ARX_ROTATIONS[(r + i) % 4]);
      a = (a - b - rc) >>> 0;
      words[i] = a;
      words[i + 1] = b;
    }
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, words[i], false);
  return out;
}

export function verifyArx256Bidirectional(inputBytes: Uint8Array, rounds = 4): ArxTransformResult {
  const padded = new Uint8Array(32);
  padded.set(inputBytes.subarray(0, 32));
  const forward = arx256Forward(padded, rounds);
  const reversed = arx256Inverse(forward, rounds);
  const reapplied = arx256Forward(reversed, rounds);

  const inputHex = bytesToHex(padded);
  const forwardHex = bytesToHex(forward);
  const reversedHex = bytesToHex(reversed);

  return {
    rounds,
    inputHex,
    forwardHex,
    reversedHex,
    roundTripExact: inputHex === reversedHex,
    forwardAfterInverseExact: forwardHex === bytesToHex(reapplied),
    disclaimer: 'Reversible 256-bit ARX state bijection; not a cryptographic hash or SHA-256 substitute.',
  };
}

// ============================================================================
// 7. AE.MINERVA.UNBOUND.INVERSE.1.0.0
// ============================================================================

const NON_INVERTIBLE_CRYPTO_NAMES = ['sha256', 'sha-256', 'sha256d', 'blake2b', 'scrypt', 'randomx', 'kheavyhash'];

export function verifyMinervaUnboundInverse<TInput, TOutput>(options: {
  operatorName: string;
  input: TInput;
  forward: (x: TInput) => TOutput;
  inverse: (y: TOutput) => TInput;
  equalsInput: (a: TInput, b: TInput) => boolean;
  equalsOutput: (a: TOutput, b: TOutput) => boolean;
  residualFn?: (a: TOutput, b: TOutput) => number;
  summarizeInput?: (x: TInput) => string;
}): MinervaInverseReport {
  const normalizedName = options.operatorName.toLowerCase();
  if (NON_INVERTIBLE_CRYPTO_NAMES.some((banned) => normalizedName.includes(banned))) {
    return {
      operatorName: options.operatorName,
      rejectedAsNonInvertible: true,
      rejectionReason: 'Cryptographic one-way hash functions have no defined inverse operator in AE.MINERVA.UNBOUND.INVERSE.',
      forwardReapplicationMatch: false,
      fullInvertibilityMatch: false,
      residual: Number.POSITIVE_INFINITY,
      inputSummary: options.summarizeInput ? options.summarizeInput(options.input) : String(options.input),
      reconstructedSummary: 'REJECTED_NON_INVERTIBLE',
      verifiedAtMs: Date.now(),
    };
  }

  // Contract: Y -> F^-1 -> X_hat -> F -> Y_hat (must satisfy Y_hat == Y and X_hat == X)
  const y = options.forward(options.input);
  const xHat = options.inverse(y);
  const yHat = options.forward(xHat);

  const forwardReapplicationMatch = options.equalsOutput(yHat, y);
  const fullInvertibilityMatch = options.equalsInput(xHat, options.input);
  const residual = options.residualFn
    ? options.residualFn(yHat, y)
    : forwardReapplicationMatch && fullInvertibilityMatch
    ? 0
    : 1;

  return {
    operatorName: options.operatorName,
    rejectedAsNonInvertible: false,
    forwardReapplicationMatch,
    fullInvertibilityMatch,
    residual,
    inputSummary: options.summarizeInput ? options.summarizeInput(options.input) : String(options.input),
    reconstructedSummary: options.summarizeInput ? options.summarizeInput(xHat) : String(xHat),
    verifiedAtMs: Date.now(),
  };
}
