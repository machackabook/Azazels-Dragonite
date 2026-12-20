// ============================================================================
// NEXUS I/O-KOMPRESS v1.0 — REVERSIBLE ARX (8×32-BIT) & TRANSPORT FRAME SPEC
// Note: ReversibleARX is an experimental reversible state transform.
// It is NOT a cryptographic hash or encryption algorithm.
// ============================================================================

const MASK = 0xffffffff;
const EVEN = 0x55555555;
const ODD = 0xaaaaaaaa;

export const DEFAULT_IOKOMPRESS_PAYLOAD =
  'Bijective digit interlacing and probabilistic potential optimization chains.';

export const DEFAULT_ARX_INITIAL_STATE: readonly number[] = [
  0x12345678,
  0x87654321,
  0xabcdef01,
  0x10fedcba,
  0x5555aaaa,
  0xaaaa5555,
  0x11112222,
  0x33334444,
];

export const DEFAULT_ARX_SEED_HEX =
  '55AA55AAFF00FF00EEDDEECCBBAA99887766554433221100F0E0D0C0B0A09080';

export const DEFAULT_ARX_CONSTANTS: readonly number[] = [
  0x11111111,
  0x22222222,
  0x33333333,
  0x44444444,
];

export interface DigestFormatValidation {
  format: 'MD5_CANDIDATE' | 'SHA256_CANDIDATE' | 'UNKNOWN';
  valid_hex_format: boolean;
  characters: number;
}

export interface ArxRoundTraceStep {
  direction: 'INITIAL' | 'FORWARD' | 'BACKWARD';
  step: number;
  constantHex: string;
  stateHex: string;
}

export interface NexusIoKompressAuditResult {
  system: 'NEXUS_IO_KOMPRESS';
  version: '1.0';
  executedAtIso: string;
  runtime: {
    executor: 'python3_subprocess' | 'node_ts_fallback';
    pythonDetected: boolean;
    bunDetected: boolean;
    uvDetected: boolean;
    dualRuntimeCrossCheck: boolean;
    note: string;
  };
  transport: {
    encoding: 'C' | 'R';
    original_bytes: number;
    transferred_bytes: number;
    saved_bytes: number;
    compression_ratio: number;
    frame_header_hex: string;
    zlib_level: number;
  };
  cryptography: {
    sha256: string;
    sha256_verified: boolean;
    sha256_format: DigestFormatValidation;
    md5_legacy: string;
    md5_format: DigestFormatValidation;
  };
  reversible_arx: {
    roundtrip_verified: boolean;
    state_words: 8;
    word_size: 32;
    is_cryptographic_hash: false;
    initial_hex: string;
    peak_forward_hex: string;
    recovered_hex: string;
    round_trace: ArxRoundTraceStep[];
  };
  performance: {
    processing_seconds: number;
    total_pipeline_ms: number;
  };
  status: 'PASS' | 'FAIL';
}

function u32(x: number): number {
  return x >>> 0;
}

function rotateLeft32(x: number, n: number): number {
  const v = x >>> 0;
  return (((v << n) | (v >>> (32 - n))) >>> 0);
}

function rotateRight32(x: number, n: number): number {
  const v = x >>> 0;
  return (((v >>> n) | (v << (32 - n))) >>> 0);
}

function interlace32(x: number, y: number): [number, number] {
  return [
    (((x & EVEN) | (y & ODD)) >>> 0),
    (((y & EVEN) | (x & ODD)) >>> 0),
  ];
}

function deinterlace32(x: number, y: number): [number, number] {
  return [
    (((x & EVEN) | (y & ODD)) >>> 0),
    (((y & EVEN) | (x & ODD)) >>> 0),
  ];
}

export function validateDigestFormat(value: string): DigestFormatValidation {
  const trimmed = value.trim();
  const isHex = /^[0-9a-fA-F]+$/.test(trimmed);
  if (trimmed.length === 32) {
    return {
      format: 'MD5_CANDIDATE',
      valid_hex_format: isHex,
      characters: trimmed.length,
    };
  }
  if (trimmed.length === 64) {
    return {
      format: 'SHA256_CANDIDATE',
      valid_hex_format: isHex,
      characters: trimmed.length,
    };
  }
  return {
    format: 'UNKNOWN',
    valid_hex_format: false,
    characters: trimmed.length,
  };
}

/**
 * Bit-identical TypeScript implementation of NEXUS I/O-KOMPRESS ReversibleARX.
 * Experimental reversible state transform — NOT a cryptographic hash or cipher.
 */
export class ReversibleARX {
  public state: number[];
  private r: number[];

  constructor(initialState: readonly number[], seedHex = DEFAULT_ARX_SEED_HEX) {
    if (initialState.length !== 8) {
      throw new Error('Exactly eight 32-bit words required.');
    }
    this.state = initialState.map((x) => u32(x));
    const seedBig = BigInt(`0x${seedHex.replace(/[^0-9a-fA-F]/g, '').padStart(64, '0')}`);
    this.r = [];
    for (let i = 0; i < 8; i++) {
      this.r.push(Number((seedBig >> BigInt(32 * i)) & BigInt(MASK)));
    }
  }

  private potential(word: number, i: number): number {
    const x = u32((u32(word ^ this.r[i]) + i) & MASK);
    return u32((Math.imul(x, 1103515245) + 12345) & MASK);
  }

  public cleanForward(): void {
    let [a, b, c, d, e, f, g, h] = this.state;
    a = u32(a + this.potential(b, 0));
    b = u32(b ^ this.potential(c, 1));
    c = u32(c + this.potential(d, 2));
    d = u32(d ^ this.potential(e, 3));
    e = u32(e + this.potential(f, 4));
    f = u32(f ^ this.potential(g, 5));
    g = u32(g + this.potential(h, 6));
    h = u32(h ^ this.potential(a, 7));
    this.state = [a, b, c, d, e, f, g, h];
  }

  public cleanReverse(): void {
    let [a, b, c, d, e, f, g, h] = this.state;
    h = u32(h ^ this.potential(a, 7));
    g = u32(g - this.potential(h, 6));
    f = u32(f ^ this.potential(g, 5));
    e = u32(e - this.potential(f, 4));
    d = u32(d ^ this.potential(e, 3));
    c = u32(c - this.potential(d, 2));
    b = u32(b ^ this.potential(c, 1));
    a = u32(a - this.potential(b, 0));
    this.state = [a, b, c, d, e, f, g, h];
  }

  public forward(constant: number): void {
    let [a, b, c, d, e, f, g, h] = this.state;
    a = u32(a + u32(constant) + this.r[0]);
    b = u32(b ^ rotateLeft32(a, 7));
    c = u32(c + b + this.r[2]);
    d = u32(d ^ rotateRight32(c, 11));
    e = u32(e + d + this.r[4]);
    f = u32(f ^ rotateLeft32(e, 13));
    g = u32(g + f + this.r[6]);
    h = u32(h ^ rotateRight32(g, 17));

    [a, b] = interlace32(a, b);
    [c, d] = interlace32(c, d);
    [e, f] = interlace32(e, f);
    [g, h] = interlace32(g, h);

    this.state = [a, b, c, d, e, f, g, h];
    this.cleanForward();
  }

  public backward(constant: number): void {
    this.cleanReverse();
    let [a, b, c, d, e, f, g, h] = this.state;

    [a, b] = deinterlace32(a, b);
    [c, d] = deinterlace32(c, d);
    [e, f] = deinterlace32(e, f);
    [g, h] = deinterlace32(g, h);

    h = u32(h ^ rotateRight32(g, 17));
    g = u32(g - f - this.r[6]);
    f = u32(f ^ rotateLeft32(e, 13));
    e = u32(e - d - this.r[4]);
    d = u32(d ^ rotateRight32(c, 11));
    c = u32(c - b - this.r[2]);
    b = u32(b ^ rotateLeft32(a, 7));
    a = u32(a - u32(constant) - this.r[0]);

    this.state = [a, b, c, d, e, f, g, h];
  }

  public hex(): string {
    return this.state.map((w) => u32(w).toString(16).padStart(8, '0')).join('');
  }
}

export function runReversibleArxTrace(
  seedHex = DEFAULT_ARX_SEED_HEX,
  constants: readonly number[] = DEFAULT_ARX_CONSTANTS
): {
  roundtripVerified: boolean;
  initialHex: string;
  peakForwardHex: string;
  recoveredHex: string;
  trace: ArxRoundTraceStep[];
} {
  const engine = new ReversibleARX(DEFAULT_ARX_INITIAL_STATE, seedHex);
  const initialHex = engine.hex();
  const trace: ArxRoundTraceStep[] = [
    {
      direction: 'INITIAL',
      step: 0,
      constantHex: '00000000',
      stateHex: initialHex,
    },
  ];

  constants.forEach((c, idx) => {
    engine.forward(c);
    trace.push({
      direction: 'FORWARD',
      step: idx + 1,
      constantHex: u32(c).toString(16).padStart(8, '0'),
      stateHex: engine.hex(),
    });
  });

  const peakForwardHex = engine.hex();

  [...constants].reverse().forEach((c, idx) => {
    engine.backward(c);
    trace.push({
      direction: 'BACKWARD',
      step: idx + 1,
      constantHex: u32(c).toString(16).padStart(8, '0'),
      stateHex: engine.hex(),
    });
  });

  const recoveredHex = engine.hex();
  return {
    roundtripVerified: recoveredHex === initialHex,
    initialHex,
    peakForwardHex,
    recoveredHex,
    trace,
  };
}
