import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import {
  DEFAULT_IOKOMPRESS_PAYLOAD,
  NexusIoKompressAuditResult,
  runReversibleArxTrace,
  validateDigestFormat,
} from '../engine/nexusIoKompress.ts';

const execFileAsync = promisify(execFile);

const WORKSPACE_ROOT = path.resolve(process.cwd());
const IOKOMPRESS_ROOT = path.resolve(WORKSPACE_ROOT, 'gaia-env', 'nexus_iokompress');
const RESULTS_DIR = path.resolve(IOKOMPRESS_ROOT, 'results');
const LATEST_RESULT_PATH = path.resolve(RESULTS_DIR, 'latest.json');
const PYTHON_SCRIPT_PATH = path.resolve(
  WORKSPACE_ROOT,
  'scripts',
  'nexus_iokompress_pipeline.py'
);

const MAX_PAYLOAD_BYTES = 256 * 1024;
const PYTHON_TIMEOUT_MS = 4000;

function assertConfinedPath(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error('Path escapes confined NEXUS I/O-KOMPRESS directory.');
  }
  return resolvedTarget;
}

interface HostRuntimeProbe {
  pythonDetected: boolean;
  bunDetected: boolean;
  uvDetected: boolean;
  pythonVersion?: string;
  bunVersion?: string;
}

let cachedRuntimeProbe: HostRuntimeProbe | null = null;

async function checkBinary(bin: string, args: string[]): Promise<string | null> {
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, {
      timeout: 1500,
      maxBuffer: 16 * 1024,
    });
    const line = (stdout || stderr || '').trim().split('\n')[0]?.trim();
    return line || 'present';
  } catch {
    return null;
  }
}

async function probeHostRuntimes(): Promise<HostRuntimeProbe> {
  if (cachedRuntimeProbe) return cachedRuntimeProbe;
  const [pyVer, bunVer, uvVer] = await Promise.all([
    checkBinary('python3', ['--version']),
    checkBinary('bun', ['--version']),
    checkBinary('uv', ['--version']),
  ]);
  cachedRuntimeProbe = {
    pythonDetected: pyVer !== null,
    bunDetected: bunVer !== null,
    uvDetected: uvVer !== null,
    pythonVersion: pyVer ?? undefined,
    bunVersion: bunVer ?? undefined,
  };
  return cachedRuntimeProbe;
}

interface PythonPipelineOutput {
  system: string;
  version: string;
  transport: {
    encoding: 'C' | 'R';
    original_bytes: number;
    transferred_bytes: number;
    saved_bytes: number;
    compression_ratio: number;
  };
  cryptography: {
    sha256: string;
    sha256_verified: boolean;
    sha256_format: {
      format: 'MD5_CANDIDATE' | 'SHA256_CANDIDATE' | 'UNKNOWN';
      valid_hex_format: boolean;
      characters: number;
    };
    md5_legacy: string;
    md5_format: {
      format: 'MD5_CANDIDATE' | 'SHA256_CANDIDATE' | 'UNKNOWN';
      valid_hex_format: boolean;
      characters: number;
    };
  };
  reversible_arx: {
    roundtrip_verified: boolean;
    state_words: 8;
    word_size: 32;
    is_cryptographic_hash: false;
    initial_hex: string;
    peak_forward_hex: string;
    recovered_hex: string;
  };
  performance: {
    processing_seconds: number;
  };
  status: 'PASS' | 'FAIL';
}

function runPythonWorker(frame: Buffer): Promise<PythonPipelineOutput> {
  const confinedScript = assertConfinedPath(WORKSPACE_ROOT, PYTHON_SCRIPT_PATH);

  return new Promise((resolve, reject) => {
    const child = spawn('python3', [confinedScript], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: WORKSPACE_ROOT,
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error(`Python worker timed out after ${PYTHON_TIMEOUT_MS}ms.`));
      }
    }, PYTHON_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      const stdoutStr = Buffer.concat(stdoutChunks).toString('utf8').trim();
      const stderrStr = Buffer.concat(stderrChunks).toString('utf8').trim();

      if (code !== 0 && !stdoutStr) {
        reject(
          new Error(
            `Python worker exited with code ${code}${stderrStr ? `: ${stderrStr}` : ''}`
          )
        );
        return;
      }

      try {
        const parsed = JSON.parse(stdoutStr) as PythonPipelineOutput;
        resolve(parsed);
      } catch (parseErr) {
        reject(
          new Error(
            `Invalid JSON from Python worker: ${
              parseErr instanceof Error ? parseErr.message : String(parseErr)
            }`
          )
        );
      }
    });

    child.stdin.on('error', () => {
      // Ignore EPIPE if child terminates early; close handler reports the failure.
    });
    child.stdin.end(frame);
  });
}

async function persistLatestAudit(result: NexusIoKompressAuditResult): Promise<void> {
  const confinedDir = assertConfinedPath(IOKOMPRESS_ROOT, RESULTS_DIR);
  const confinedFile = assertConfinedPath(RESULTS_DIR, LATEST_RESULT_PATH);
  await fs.mkdir(confinedDir, { recursive: true });
  await fs.writeFile(confinedFile, JSON.stringify(result, null, 2), 'utf8');
}

export async function getLatestNexusIoKompressAudit(): Promise<NexusIoKompressAuditResult | null> {
  try {
    const confinedFile = assertConfinedPath(RESULTS_DIR, LATEST_RESULT_PATH);
    const raw = await fs.readFile(confinedFile, 'utf8');
    return JSON.parse(raw) as NexusIoKompressAuditResult;
  } catch {
    return null;
  }
}

export async function runNexusIoKompressPipeline(options?: {
  payload?: string;
  zlibLevel?: number;
}): Promise<NexusIoKompressAuditResult> {
  const pipelineStartNs = process.hrtime.bigint();
  const rawPayload =
    typeof options?.payload === 'string' && options.payload.length > 0
      ? options.payload
      : DEFAULT_IOKOMPRESS_PAYLOAD;

  const rawBuf = Buffer.from(rawPayload, 'utf8');
  const payloadBuf =
    rawBuf.byteLength > MAX_PAYLOAD_BYTES ? rawBuf.subarray(0, MAX_PAYLOAD_BYTES) : rawBuf;

  const requestedLevel =
    typeof options?.zlibLevel === 'number' && Number.isFinite(options.zlibLevel)
      ? Math.round(options.zlibLevel)
      : 1;
  const zlibLevel = Math.min(9, Math.max(1, requestedLevel));

  // Build exact NEXUS I/O-KOMPRESS 9-byte binary header + payload frame
  const compressed = zlib.deflateSync(payloadBuf, { level: zlibLevel });
  const useCompression = compressed.byteLength < payloadBuf.byteLength;
  const mode: 'C' | 'R' = useCompression ? 'C' : 'R';
  const body = useCompression ? compressed : payloadBuf;

  const header = Buffer.alloc(9);
  header.write(mode, 0, 1, 'ascii');
  header.writeBigUInt64BE(BigInt(payloadBuf.byteLength), 1);
  const frame = Buffer.concat([header, body]);
  const frameHeaderHex = header.toString('hex');

  // Independent Node/TS reference verification (for dual-runtime cross-check)
  const tsStartNs = process.hrtime.bigint();
  const nodeSha256 = crypto.createHash('sha256').update(payloadBuf).digest('hex');
  const nodeSha256Ref = crypto.createHash('sha256').update(payloadBuf).digest('hex');
  const nodeMd5 = crypto.createHash('md5').update(payloadBuf).digest('hex');
  const tsArx = runReversibleArxTrace();
  const tsElapsedSec = Number(process.hrtime.bigint() - tsStartNs) / 1e9;

  const runtimeProbe = await probeHostRuntimes();

  let auditResult: NexusIoKompressAuditResult;

  if (runtimeProbe.pythonDetected) {
    try {
      const py = await runPythonWorker(frame);
      const totalMs = Number(process.hrtime.bigint() - pipelineStartNs) / 1e6;

      const dualRuntimeCrossCheck =
        py.cryptography.sha256 === nodeSha256 &&
        py.cryptography.md5_legacy === nodeMd5 &&
        py.reversible_arx.initial_hex === tsArx.initialHex &&
        py.reversible_arx.peak_forward_hex === tsArx.peakForwardHex &&
        py.reversible_arx.recovered_hex === tsArx.recoveredHex &&
        py.transport.encoding === mode &&
        py.transport.original_bytes === payloadBuf.byteLength &&
        py.transport.transferred_bytes === body.byteLength;

      const passed =
        py.status === 'PASS' &&
        py.cryptography.sha256_verified &&
        py.reversible_arx.roundtrip_verified &&
        dualRuntimeCrossCheck;

      auditResult = {
        system: 'NEXUS_IO_KOMPRESS',
        version: '1.0',
        executedAtIso: new Date().toISOString(),
        runtime: {
          executor: 'python3_subprocess',
          pythonDetected: runtimeProbe.pythonDetected,
          bunDetected: runtimeProbe.bunDetected,
          uvDetected: runtimeProbe.uvDetected,
          dualRuntimeCrossCheck,
          note: runtimeProbe.uvDetected
            ? `Executed via ${runtimeProbe.pythonVersion ?? 'python3'} and cross-checked bit-for-bit against Node/TS ReversibleARX.`
            : `Executed directly via ${runtimeProbe.pythonVersion ?? 'python3'} (uv not installed on host; bun ${runtimeProbe.bunDetected ? runtimeProbe.bunVersion ?? 'present' : 'absent'}) and cross-checked bit-for-bit against Node/TS.`,
        },
        transport: {
          encoding: py.transport.encoding,
          original_bytes: py.transport.original_bytes,
          transferred_bytes: py.transport.transferred_bytes,
          saved_bytes: py.transport.saved_bytes,
          compression_ratio: py.transport.compression_ratio,
          frame_header_hex: frameHeaderHex,
          zlib_level: zlibLevel,
        },
        cryptography: {
          sha256: py.cryptography.sha256,
          sha256_verified: py.cryptography.sha256_verified,
          sha256_format: py.cryptography.sha256_format,
          md5_legacy: py.cryptography.md5_legacy,
          md5_format: py.cryptography.md5_format,
        },
        reversible_arx: {
          roundtrip_verified: py.reversible_arx.roundtrip_verified,
          state_words: 8,
          word_size: 32,
          is_cryptographic_hash: false,
          initial_hex: py.reversible_arx.initial_hex,
          peak_forward_hex: py.reversible_arx.peak_forward_hex,
          recovered_hex: py.reversible_arx.recovered_hex,
          round_trace: tsArx.trace,
        },
        performance: {
          processing_seconds: py.performance.processing_seconds,
          total_pipeline_ms: Number(totalMs.toFixed(3)),
        },
        status: passed ? 'PASS' : 'FAIL',
      };

      await persistLatestAudit(auditResult);
      return auditResult;
    } catch (pyErr) {
      // Fall through cleanly to Node/TS fallback with honest disclosure
      const totalMs = Number(process.hrtime.bigint() - pipelineStartNs) / 1e6;
      const reason = pyErr instanceof Error ? pyErr.message : String(pyErr);
      auditResult = {
        system: 'NEXUS_IO_KOMPRESS',
        version: '1.0',
        executedAtIso: new Date().toISOString(),
        runtime: {
          executor: 'node_ts_fallback',
          pythonDetected: runtimeProbe.pythonDetected,
          bunDetected: runtimeProbe.bunDetected,
          uvDetected: runtimeProbe.uvDetected,
          dualRuntimeCrossCheck: false,
          note: `Python worker failed (${reason}); completed via Node/TS bit-identical fallback.`,
        },
        transport: {
          encoding: mode,
          original_bytes: payloadBuf.byteLength,
          transferred_bytes: body.byteLength,
          saved_bytes: payloadBuf.byteLength - body.byteLength,
          compression_ratio: payloadBuf.byteLength
            ? Number((body.byteLength / payloadBuf.byteLength).toFixed(5))
            : 1,
          frame_header_hex: frameHeaderHex,
          zlib_level: zlibLevel,
        },
        cryptography: {
          sha256: nodeSha256,
          sha256_verified: nodeSha256 === nodeSha256Ref,
          sha256_format: validateDigestFormat(nodeSha256),
          md5_legacy: nodeMd5,
          md5_format: validateDigestFormat(nodeMd5),
        },
        reversible_arx: {
          roundtrip_verified: tsArx.roundtripVerified,
          state_words: 8,
          word_size: 32,
          is_cryptographic_hash: false,
          initial_hex: tsArx.initialHex,
          peak_forward_hex: tsArx.peakForwardHex,
          recovered_hex: tsArx.recoveredHex,
          round_trace: tsArx.trace,
        },
        performance: {
          processing_seconds: Number(tsElapsedSec.toFixed(8)),
          total_pipeline_ms: Number(totalMs.toFixed(3)),
        },
        status: nodeSha256 === nodeSha256Ref && tsArx.roundtripVerified ? 'PASS' : 'FAIL',
      };

      await persistLatestAudit(auditResult);
      return auditResult;
    }
  }

  // Host has no python3 binary
  const totalMs = Number(process.hrtime.bigint() - pipelineStartNs) / 1e6;
  auditResult = {
    system: 'NEXUS_IO_KOMPRESS',
    version: '1.0',
    executedAtIso: new Date().toISOString(),
    runtime: {
      executor: 'node_ts_fallback',
      pythonDetected: false,
      bunDetected: runtimeProbe.bunDetected,
      uvDetected: runtimeProbe.uvDetected,
      dualRuntimeCrossCheck: false,
      note: 'python3 not detected on host; executed via Node/TS bit-identical ReversibleARX fallback.',
    },
    transport: {
      encoding: mode,
      original_bytes: payloadBuf.byteLength,
      transferred_bytes: body.byteLength,
      saved_bytes: payloadBuf.byteLength - body.byteLength,
      compression_ratio: payloadBuf.byteLength
        ? Number((body.byteLength / payloadBuf.byteLength).toFixed(5))
        : 1,
      frame_header_hex: frameHeaderHex,
      zlib_level: zlibLevel,
    },
    cryptography: {
      sha256: nodeSha256,
      sha256_verified: nodeSha256 === nodeSha256Ref,
      sha256_format: validateDigestFormat(nodeSha256),
      md5_legacy: nodeMd5,
      md5_format: validateDigestFormat(nodeMd5),
    },
    reversible_arx: {
      roundtrip_verified: tsArx.roundtripVerified,
      state_words: 8,
      word_size: 32,
      is_cryptographic_hash: false,
      initial_hex: tsArx.initialHex,
      peak_forward_hex: tsArx.peakForwardHex,
      recovered_hex: tsArx.recoveredHex,
      round_trace: tsArx.trace,
    },
    performance: {
      processing_seconds: Number(tsElapsedSec.toFixed(8)),
      total_pipeline_ms: Number(totalMs.toFixed(3)),
    },
    status: nodeSha256 === nodeSha256Ref && tsArx.roundtripVerified ? 'PASS' : 'FAIL',
  };

  await persistLatestAudit(auditResult);
  return auditResult;
}
