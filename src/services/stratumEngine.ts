/**
 * Stratum V1 Block Header Reconstruction & Double-SHA256 Digest Verifier
 * Implements deterministic ASIC pipeline:
 * 1. Rolling extranonce2 to build coinbase tx and Merkle root
 * 2. Word-swapped endianness handling for Stratum V1 protocol
 * 3. 76-byte prefix (prefix76) assembly
 * 4. 64-byte Chunk 1 SHA-256 midstate calculation
 * 5. 16-byte Chunk 2 tail attachment + double-SHA256 block hash verification against difficulty target
 */

import { sha256Hex } from './merkleEngine';

export interface StratumJobTemplate {
  job_id: string;
  version_hex: string;
  prevhash_hex: string;
  coinb1_hex: string;
  extranonce1_hex: string;
  extranonce2_size: number;
  coinb2_hex: string;
  merkle_branch_hex: string[];
  nbits_hex: string;
}

export interface VerificationResult {
  coinbase_txid_display: string;
  merkle_root_display: string;
  prefix76_hex: string;
  midstate_hex: string;
  chunk1_hex: string;
  chunk2_tail_hex: string;
  header80_hex: string;
  block_hash_display: string;
  meets_target: boolean;
  target_hex: string;
}

// Convert hex string to Uint8Array
export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.substring(i, i + 2), 16);
  }
  return bytes;
}

// Convert Uint8Array to hex string
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Reverse byte order of a Uint8Array
export function reverseBytes(bytes: Uint8Array): Uint8Array {
  const reversed = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    reversed[i] = bytes[bytes.length - 1 - i];
  }
  return reversed;
}

// Swap endianness of each 4-byte (32-bit) word in a hex string (Stratum V1 convention)
export function swapEndianWords(hexStr: string): Uint8Array {
  const raw = hexToBytes(hexStr);
  if (raw.length % 4 !== 0) {
    throw new Error('Input byte length must be a multiple of 4.');
  }
  const swapped = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 4) {
    swapped[i] = raw[i + 3];
    swapped[i + 1] = raw[i + 2];
    swapped[i + 2] = raw[i + 1];
    swapped[i + 3] = raw[i];
  }
  return swapped;
}

// Double SHA-256 hash using Web Crypto API
export async function sha256d(data: Uint8Array): Promise<Uint8Array> {
  const hash1 = await crypto.subtle.digest('SHA-256', data as unknown as BufferSource);
  const hash2 = await crypto.subtle.digest('SHA-256', hash1);
  return new Uint8Array(hash2);
}

// Pure JS SHA-256 chunk 1 midstate calculation (First 64 bytes of 80-byte header)
export function sha256Chunk1Midstate(chunk1: Uint8Array): Uint8Array {
  if (chunk1.length !== 64) {
    throw new Error('Chunk 1 must be exactly 64 bytes.');
  }

  // Initial SHA-256 state constants (H0..H7)
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  // SHA-256 round constants (K0..K63)
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0;

  // Read 64 bytes as sixteen 32-bit big-endian words
  const w = new Uint32Array(64);
  const view = new DataView(chunk1.buffer, chunk1.byteOffset, 64);
  for (let i = 0; i < 16; i++) {
    w[i] = view.getUint32(i * 4, false);
  }

  // Extend to 64 words
  for (let i = 16; i < 64; i++) {
    const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
    const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }

  let [a, b, c, d, e, f, g, hh] = h;

  for (let i = 0; i < 64; i++) {
    const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
    const ch = ((e & f) ^ (~e & g)) >>> 0;
    const temp1 = (hh + S1 + ch + k[i] + w[i]) >>> 0;
    const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
    const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
    const temp2 = (S0 + maj) >>> 0;

    hh = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }

  const midstateWords = [
    (h[0] + a) >>> 0,
    (h[1] + b) >>> 0,
    (h[2] + c) >>> 0,
    (h[3] + d) >>> 0,
    (h[4] + e) >>> 0,
    (h[5] + f) >>> 0,
    (h[6] + g) >>> 0,
    (h[7] + hh) >>> 0,
  ];

  const midstateBytes = new Uint8Array(32);
  const midView = new DataView(midstateBytes.buffer);
  for (let i = 0; i < 8; i++) {
    midView.setUint32(i * 4, midstateWords[i], false);
  }

  return midstateBytes;
}

export class HeaderDigestReconstructor {
  job: StratumJobTemplate;

  constructor(job: StratumJobTemplate) {
    this.job = job;
  }

  buildCoinbaseTx(extranonce2Hex: string): Uint8Array {
    const en2Bytes = hexToBytes(extranonce2Hex);
    if (en2Bytes.length !== this.job.extranonce2_size) {
      throw new Error(
        `Invalid extranonce2 length: expected ${this.job.extranonce2_size} bytes, got ${en2Bytes.length} bytes.`
      );
    }

    const c1 = hexToBytes(this.job.coinb1_hex);
    const en1 = hexToBytes(this.job.extranonce1_hex);
    const c2 = hexToBytes(this.job.coinb2_hex);

    const totalLen = c1.length + en1.length + en2Bytes.length + c2.length;
    const coinbase = new Uint8Array(totalLen);
    let offset = 0;
    coinbase.set(c1, offset); offset += c1.length;
    coinbase.set(en1, offset); offset += en1.length;
    coinbase.set(en2Bytes, offset); offset += en2Bytes.length;
    coinbase.set(c2, offset);

    return coinbase;
  }

  async computeMerkleRoot(coinbaseTxidLe: Uint8Array): Promise<Uint8Array> {
    let currentHash = coinbaseTxidLe;
    for (const branchHex of this.job.merkle_branch_hex) {
      const branchBytes = hexToBytes(branchHex);
      if (branchBytes.length !== 32) {
        throw new Error('Each Merkle branch hash must be 32 bytes.');
      }
      const combined = new Uint8Array(64);
      combined.set(currentHash, 0);
      combined.set(branchBytes, 32);
      currentHash = await sha256d(combined);
    }
    return currentHash;
  }

  async reconstructPrefix76(
    extranonce2Hex: string,
    ntimeHex: string
  ): Promise<{ prefix76: Uint8Array; coinbaseTxidLe: Uint8Array; merkleRootLe: Uint8Array }> {
    const rawCoinbase = this.buildCoinbaseTx(extranonce2Hex);
    const coinbaseTxidLe = await sha256d(rawCoinbase);
    const merkleRootLe = await this.computeMerkleRoot(coinbaseTxidLe);

    const versionLe = reverseBytes(hexToBytes(this.job.version_hex));
    const prevhashLe = swapEndianWords(this.job.prevhash_hex);
    const ntimeLe = reverseBytes(hexToBytes(ntimeHex));
    const nbitsLe = reverseBytes(hexToBytes(this.job.nbits_hex));

    const prefix76 = new Uint8Array(76);
    let offset = 0;
    prefix76.set(versionLe, offset); offset += 4;
    prefix76.set(prevhashLe, offset); offset += 32;
    prefix76.set(merkleRootLe, offset); offset += 32;
    prefix76.set(ntimeLe, offset); offset += 4;
    prefix76.set(nbitsLe, offset);

    return { prefix76, coinbaseTxidLe, merkleRootLe };
  }

  async verifySubmission(
    extranonce2Hex: string,
    ntimeHex: string,
    nonceHex: string,
    targetBigInt: bigint
  ): Promise<VerificationResult> {
    const { prefix76, coinbaseTxidLe, merkleRootLe } = await this.reconstructPrefix76(
      extranonce2Hex,
      ntimeHex
    );

    const nonceLe = reverseBytes(hexToBytes(nonceHex));
    if (nonceLe.length !== 4) {
      throw new Error('Nonce must be 4 bytes.');
    }

    const header80 = new Uint8Array(80);
    header80.set(prefix76, 0);
    header80.set(nonceLe, 76);

    const chunk1 = header80.slice(0, 64);
    const chunk2Tail = header80.slice(64, 80);
    const midstate = sha256Chunk1Midstate(chunk1);

    const digestLe = await sha256d(header80);
    const blockHashBe = reverseBytes(digestLe);
    const digestInt = BigInt('0x' + bytesToHex(blockHashBe));

    return {
      coinbase_txid_display: bytesToHex(reverseBytes(coinbaseTxidLe)),
      merkle_root_display: bytesToHex(reverseBytes(merkleRootLe)),
      prefix76_hex: bytesToHex(prefix76),
      midstate_hex: bytesToHex(midstate),
      chunk1_hex: bytesToHex(chunk1),
      chunk2_tail_hex: bytesToHex(chunk2Tail),
      header80_hex: bytesToHex(header80),
      block_hash_display: bytesToHex(blockHashBe),
      meets_target: digestInt <= targetBigInt,
      target_hex: targetBigInt.toString(16).padStart(64, '0'),
    };
  }
}

// Canonical Sample Job from Stratum V1 document
export const SAMPLE_STRATUM_JOB: StratumJobTemplate = {
  job_id: 'bf01',
  version_hex: '20000000',
  prevhash_hex: '000000000000000000024bead8df69990852c202db0e0097c1a12ea637d7e96d',
  coinb1_hex: '01000000010000000000000000000000000000000000000000000000000000000000000000ffffffff200362830c04',
  extranonce1_hex: 'deadbeef',
  extranonce2_size: 4,
  coinb2_hex: '0d2f6e6f64655374726174756d2f000000000100f2052a010000001976a914000000000000000000000000000000000000000088ac00000000',
  merkle_branch_hex: [
    '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
    '0e3e2357e806b6cdb1f70b54c3a3a17b6714ee1f0e68bebb44a74b1efd512098',
  ],
  nbits_hex: '17034219',
};

// Target Difficulty 1
export const DIFFICULTY_1_TARGET: bigint = BigInt('0x00000000FFFF0000000000000000000000000000000000000000000000000000');
