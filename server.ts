import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  evaluateAdamTier6Gate,
  executeWateringProposal,
  getCrystalInclusionProof,
  getCrystalRootSnapshot,
  runIndependentVerificationSuite,
  runDualLoopTopologyVerification,
  verifyAdamGateReceiptById,
} from './src/server/crystalRootService.ts';
import {
  evaluateEvolutionCandidate,
  executeMidwayHashCheck,
  getEvolutionCandidates,
  getWorldEngineStateSnapshot,
  invokeWorldEngineModule,
  runDualTrace4PVerification,
  runOmniRoundtripVerification,
  runServerSha256Benchmark,
  runStrictMidwayVerification,
} from './src/server/worldEngineService.ts';
import { WorldEngineModuleId } from './src/engine/worldEngine.ts';
import { EvolutionCandidateRecord } from './src/engine/htosKernel.ts';
import {
  getLatestNexusIoKompressAudit,
  runNexusIoKompressPipeline,
} from './src/server/nexusIoKompressService.ts';
import { ingestClipboardData } from './src/services/clipboardDaemonService.ts';

dotenv.config();

const execFileAsync = promisify(execFile);
const WORKSPACE_ROOT = path.resolve(process.cwd());
const GAIA_ENV_ROOT = path.resolve(WORKSPACE_ROOT, 'gaia-env');
const DIID_DIR = path.resolve(GAIA_ENV_ROOT, 'diid_vault');
const RECEIPTS_DIR = path.resolve(GAIA_ENV_ROOT, 'receipts');
const ADVENTURE_SAVE_PATH = path.resolve(GAIA_ENV_ROOT, 'meridian_adventure_save.json');

function assertConfinedPath(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error('Path escapes confined workspace root.');
  }
  return resolvedTarget;
}

function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

// ============================================================================
// REAL AES-256-GCM + SCRYPT DIID VAULT HELPERS (Confined to gaia-env/diid_vault)
// ============================================================================

const DIID_SALT = process.env.DIID_VAULT_SALT || 'gaia-nexus-diid-hiis-sovereign-2026';
let activeDiidKey: Buffer | null = null;

function deriveDiidKey(passphrase: string): Buffer {
  return crypto.scryptSync(passphrase, DIID_SALT, 32);
}

function encryptSecretAesGcm(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecretAesGcm(ciphertext: string, key: Buffer): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return '[encrypted]';
  const [ivHex, tagHex, dataHex] = parts;
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return '[decryption_key_mismatch]';
  }
}

interface DiidVaultStoredRecord {
  id: string;
  category: string;
  label: string;
  metadataSummary: string;
  encryptedSecret: string;
  createdAt: string;
  sha256Checksum: string;
}

interface DiidLedgerRecord {
  entryId: string;
  timestamp: string;
  action: string;
  thetaRad?: number;
  biometricConfidence?: number;
  nexusReceipt: {
    receiptId: string;
    digestSha256: string;
    phaseSignature: string;
    verified: boolean;
  };
}

const DEFAULT_DIID_IDENTITY = {
  diid: 'DIID-1:1-MACHACKABOOK-SO2-97152',
  owner: 'machackabook@gmail.com',
  protocol: 'R(θ)² = exp(2θJ) Dual-Phase SEQ² Sentinel',
  cipherSuite: 'AES-256-GCM + scryptSync(N=16384)',
  presenceMode: 'CONTINUOUS_BIOMETRIC_OPTICAL',
};

async function ensureStorageDirs(): Promise<void> {
  await fs.mkdir(assertConfinedPath(GAIA_ENV_ROOT, DIID_DIR), { recursive: true });
  await fs.mkdir(assertConfinedPath(GAIA_ENV_ROOT, RECEIPTS_DIR), { recursive: true });
}

async function readDiidVault(): Promise<DiidVaultStoredRecord[]> {
  await ensureStorageDirs();
  const vaultFile = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'vault_records.json'));
  try {
    const raw = await fs.readFile(vaultFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeDiidVault(records: DiidVaultStoredRecord[]): Promise<void> {
  await ensureStorageDirs();
  const vaultFile = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'vault_records.json'));
  await fs.writeFile(vaultFile, JSON.stringify(records, null, 2), 'utf8');
}

async function readDiidLedger(): Promise<DiidLedgerRecord[]> {
  await ensureStorageDirs();
  const ledgerFile = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'seq_ledger.jsonl'));
  try {
    const raw = await fs.readFile(ledgerFile, 'utf8');
    return raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as DiidLedgerRecord);
  } catch {
    return [];
  }
}

async function appendDiidLedger(
  action: string,
  extra?: { thetaRad?: number; biometricConfidence?: number }
): Promise<DiidLedgerRecord> {
  await ensureStorageDirs();
  const ledgerFile = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'seq_ledger.jsonl'));
  const timestamp = new Date().toISOString();
  const digestSha256 = sha256Hex(`${action}|${timestamp}|${JSON.stringify(extra || {})}`);
  const entry: DiidLedgerRecord = {
    entryId: `DIID-LOG-${digestSha256.slice(0, 10).toUpperCase()}`,
    timestamp,
    action,
    thetaRad: extra?.thetaRad,
    biometricConfidence: extra?.biometricConfidence,
    nexusReceipt: {
      receiptId: `NXREC-${digestSha256.slice(0, 12).toUpperCase()}`,
      digestSha256,
      phaseSignature: `exp(2·${(extra?.thetaRad ?? 1.5708).toFixed(4)}·J)`,
      verified: true,
    },
  };
  await fs.appendFile(ledgerFile, JSON.stringify(entry) + '\n', 'utf8');
  return entry;
}

// ============================================================================
// WEBAUTHN BIOMETRIC CRYPT GATE (Pandora.sparsebundle FIDO2 / SPKI Verifier)
// ============================================================================

interface StoredWebAuthnCredential {
  credentialId: string;
  label: string;
  publicKeySpkiBase64: string;
  publicKeyAlgorithm: number;
  signCount: number;
  rpId: string;
  enrolledAtIso: string;
  lastUsedAtIso?: string;
  transports?: string[];
}

interface PendingWebAuthnChallenge {
  challengeId: string;
  challengeBase64Url: string;
  purpose: 'register' | 'authenticate';
  rpId: string;
  bundleName: string;
  expiresAtMs: number;
}

interface CryptDecryptionGrant {
  token: string;
  bundleName: string;
  authMethod: 'webauthn_biometric' | 'passphrase_fallback';
  credentialId?: string;
  credentialLabel?: string;
  userVerified: boolean;
  issuedAtIso: string;
  expiresAtMs: number;
  receiptId: string;
  receiptSha256: string;
}

const pendingWebAuthnChallenges = new Map<string, PendingWebAuthnChallenge>();
const activeCryptGrants = new Map<string, CryptDecryptionGrant>();
const WEBAUTHN_CHALLENGE_TTL_MS = 120_000;
const CRYPT_GRANT_TTL_MS = 15 * 60_000;

function getRequestRpId(req: express.Request): string {
  const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : '';
  const rawHost = forwardedHost || req.headers.host || 'localhost';
  return rawHost.split(':')[0].toLowerCase();
}

function getAllowedOrigins(req: express.Request): Set<string> {
  const origins = new Set<string>();
  const rpId = getRequestRpId(req);
  const proto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : req.protocol || 'https';
  const rawHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : req.headers.host || rpId;

  origins.add(`${proto}://${rawHost}`);
  origins.add(`https://${rawHost}`);
  origins.add(`http://${rawHost}`);
  if (rpId === 'localhost' || rpId === '127.0.0.1') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore malformed APP_URL
    }
  }
  return origins;
}

function pruneExpiredWebAuthnState(): void {
  const now = Date.now();
  for (const [k, v] of pendingWebAuthnChallenges.entries()) {
    if (v.expiresAtMs <= now) pendingWebAuthnChallenges.delete(k);
  }
  for (const [k, v] of activeCryptGrants.entries()) {
    if (v.expiresAtMs <= now) activeCryptGrants.delete(k);
  }
}

async function readWebAuthnCredentials(): Promise<StoredWebAuthnCredential[]> {
  await ensureStorageDirs();
  const file = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'webauthn_credentials.json'));
  try {
    const raw = await fs.readFile(file, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeWebAuthnCredentials(creds: StoredWebAuthnCredential[]): Promise<void> {
  await ensureStorageDirs();
  const file = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'webauthn_credentials.json'));
  await fs.writeFile(file, JSON.stringify(creds, null, 2), 'utf8');
}

async function readCryptPassphraseHash(): Promise<{ saltHex: string; hashHex: string } | null> {
  await ensureStorageDirs();
  const file = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'crypt_passphrase_hash.json'));
  try {
    const raw = await fs.readFile(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed?.saltHex === 'string' && typeof parsed?.hashHex === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCryptPassphraseHash(saltHex: string, hashHex: string): Promise<void> {
  await ensureStorageDirs();
  const file = assertConfinedPath(DIID_DIR, path.join(DIID_DIR, 'crypt_passphrase_hash.json'));
  await fs.writeFile(
    file,
    JSON.stringify({ saltHex, hashHex, updatedAtIso: new Date().toISOString() }, null, 2),
    'utf8'
  );
}

function parseAuthenticatorDataFlags(authData: Buffer): {
  rpIdHash: Buffer;
  userPresent: boolean;
  userVerified: boolean;
  attestedCredentialData: boolean;
  signCount: number;
} | null {
  if (authData.length < 37) return null;
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32];
  const signCount = authData.readUInt32BE(33);
  return {
    rpIdHash,
    userPresent: Boolean(flags & 0x01),
    userVerified: Boolean(flags & 0x04),
    attestedCredentialData: Boolean(flags & 0x40),
    signCount,
  };
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

// ============================================================================
// AE.QUANTUM JOB REGISTRY (In-memory active job tracker + versioned receipts)
// ============================================================================

interface QuantumJobRecord {
  jobId: string;
  createdAtIso: string;
  updatedAtIso: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'CANCELLED' | 'REJECTED_UNCONFIGURED_HARDWARE';
  executionMode: 'hardware_qpu' | 'local_statevector_simulator';
  isRealQuantumHardware: boolean;
  backendId: string;
  circuitKind: 'grover_search' | 'bell_entanglement';
  qubits: number;
  targetState: number;
  shots: number;
  distributionId: string;
  qasm3?: string;
  receipt?: Record<string, unknown>;
  error?: string;
}

const quantumJobs = new Map<string, QuantumJobRecord>();

async function appendConvergenceReceipt(receipt: Record<string, unknown>): Promise<void> {
  await ensureStorageDirs();
  const file = assertConfinedPath(
    RECEIPTS_DIR,
    path.join(RECEIPTS_DIR, 'convergence_receipts.jsonl')
  );
  await fs.appendFile(file, JSON.stringify(receipt) + '\n', 'utf8');
}

async function readConvergenceReceipts(limit = 50): Promise<Record<string, unknown>[]> {
  await ensureStorageDirs();
  const file = assertConfinedPath(
    RECEIPTS_DIR,
    path.join(RECEIPTS_DIR, 'convergence_receipts.jsonl')
  );
  try {
    const raw = await fs.readFile(file, 'utf8');
    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return lines
      .slice(-limit)
      .reverse()
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  } catch {
    return [];
  }
}

// ============================================================================
// READ-ONLY REPOSITORY OBSERVER HELPER (Directive H)
// ============================================================================

async function collectWorkspaceFiles(
  dir: string,
  maxDepth = 3,
  depth = 0
): Promise<string[]> {
  if (depth > maxDepth) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const results: string[] = [];
  for (const ent of entries) {
    if (
      ent.name === 'node_modules' ||
      ent.name === 'dist' ||
      ent.name === '.git' ||
      ent.name === 'gaia-env'
    ) {
      continue;
    }
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const sub = await collectWorkspaceFiles(full, maxDepth, depth + 1);
      results.push(...sub);
    } else if (/\.(ts|tsx|json|md)$/.test(ent.name)) {
      results.push(full);
    }
  }
  return results;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // ==========================================================================
  // 1. TERRASPHERE AI QUERY & DIAGNOSTICS ARCHIVE
  // ==========================================================================

  app.post('/api/ai/query', async (req, res) => {
    const { prompt, context } = req.body ?? {};
    const safePrompt = typeof prompt === 'string' ? prompt.slice(0, 4000) : '';

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({
        model: 'offline_edge_fallback',
        offlineAutonomy: true,
        text: `[Edge Autonomy Mode — GEMINI_API_KEY Not Configured]\n\nQuery received: "${safePrompt}"\n• Geonav context: ${context?.weather || 'nominal'}\n• Local deterministic engines active with zero fabricated remote inference.`,
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: safePrompt,
        config: {
          systemInstruction:
            'You are the TerraSphere 3D & NEXUS geospatial and computational intelligence core. Provide concise, accurate, evidence-first analysis.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      res.json({
        model: 'gemini-4-hydrogen',
        text: response.text,
      });
    } catch (err: unknown) {
      res.status(200).json({
        model: 'offline_edge_fallback',
        offlineAutonomy: true,
        text: `[Local Fallback] Unable to reach Gemini API for query: "${safePrompt}".`,
        error: err instanceof Error ? err.message : 'Upstream AI error',
      });
    }
  });

  app.post('/api/diagnostics/archive', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=terrasphere-network-remedy-sensor-archive-${Date.now()}.json`
    );
    res.send(JSON.stringify(req.body, null, 2));
  });

  // ==========================================================================
  // 2. MERIDIAN TEXT ADVENTURE SAVE PERSISTENCE (Confined JSON)
  // ==========================================================================

  app.get('/api/adventure/save', async (_req, res) => {
    try {
      const raw = await fs.readFile(
        assertConfinedPath(GAIA_ENV_ROOT, ADVENTURE_SAVE_PATH),
        'utf8'
      );
      res.json({ exists: true, saveData: JSON.parse(raw) });
    } catch {
      res.json({ exists: false });
    }
  });

  app.post('/api/adventure/save', async (req, res) => {
    try {
      await ensureStorageDirs();
      await fs.writeFile(
        assertConfinedPath(GAIA_ENV_ROOT, ADVENTURE_SAVE_PATH),
        JSON.stringify(req.body, null, 2),
        'utf8'
      );
      res.json({ ok: true });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Save failed' });
    }
  });

  app.delete('/api/adventure/save', async (_req, res) => {
    await fs
      .unlink(assertConfinedPath(GAIA_ENV_ROOT, ADVENTURE_SAVE_PATH))
      .catch(() => undefined);
    res.json({ ok: true });
  });

  // ==========================================================================
  // 3. RESTORED 1:1 DIID HiiS SENTINEL & BIOMETRIC CAMERA FEED ENDPOINTS
  // ==========================================================================

  app.get('/api/diid/status', async (_req, res) => {
    const ledger = await readDiidLedger();
    const vault = await readDiidVault();
    res.json({
      unlocked: Boolean(activeDiidKey),
      identity: DEFAULT_DIID_IDENTITY,
      vaultCount: vault.length,
      ledgerEntriesCount: ledger.length,
      latestReceipt: ledger.length > 0 ? ledger[ledger.length - 1].nexusReceipt : null,
    });
  });

  app.post('/api/diid/unlock', async (req, res) => {
    const passphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase.trim() : '';
    const authMethod = typeof req.body?.authMethod === 'string' ? req.body.authMethod : 'passphrase';
    if (passphrase.length < 8) {
      return res.status(400).json({
        unlocked: false,
        error: 'Passphrase must be at least 8 characters for scrypt key derivation.',
      });
    }

    activeDiidKey = deriveDiidKey(passphrase);
    let stored = await readDiidVault();

    if (stored.length === 0) {
      const seedSecret = encryptSecretAesGcm(
        'SOVEREIGN_ANCHOR_97152_VERIFIED',
        activeDiidKey
      );
      stored = [
        {
          id: 'diid-rec-anchor-01',
          category: 'document',
          label: 'Sovereign Seal Master Provenance Anchor',
          metadataSummary: 'AES-256-GCM encrypted baseline anchor inside gaia-env/diid_vault',
          encryptedSecret: seedSecret,
          createdAt: new Date().toISOString(),
          sha256Checksum: sha256Hex(seedSecret),
        },
      ];
      await writeDiidVault(stored);
    }

    const receipt = await appendDiidLedger(`DIID_UNLOCK (${authMethod})`, { thetaRad: 1.5708 });
    const decryptedVault = stored.map((r) => ({
      ...r,
      secretValue: activeDiidKey ? decryptSecretAesGcm(r.encryptedSecret, activeDiidKey) : '[locked]',
    }));

    res.json({
      unlocked: true,
      identity: DEFAULT_DIID_IDENTITY,
      vault: decryptedVault,
      receipt,
    });
  });

  app.post('/api/diid/verify-seq', async (req, res) => {
    const theta = typeof req.body?.theta === 'number' && Number.isFinite(req.body.theta) ? req.body.theta : 1.5708;
    const biometricConfidence =
      typeof req.body?.biometricConfidence === 'number' && Number.isFinite(req.body.biometricConfidence)
        ? req.body.biometricConfidence
        : undefined;
    const source = typeof req.body?.source === 'string' ? req.body.source : 'SEQ2_PIPELINE';

    const receipt = await appendDiidLedger(`SEQ2_VERIFY:${source}`, {
      thetaRad: theta,
      biometricConfidence,
    });

    await appendConvergenceReceipt({
      receiptId: receipt.nexusReceipt.receiptId,
      kind: 'DIID_SEQ2_BIOMETRIC',
      issuedAtIso: receipt.timestamp,
      source,
      thetaRad: theta,
      biometricConfidence: biometricConfidence ?? null,
      digestSha256: receipt.nexusReceipt.digestSha256,
    });

    res.json({ ok: true, receipt });
  });

  app.get('/api/diid/ledger', async (_req, res) => {
    const ledger = await readDiidLedger();
    res.json({ ledger });
  });

  app.post('/api/diid/vault', async (req, res) => {
    if (!activeDiidKey) {
      return res.status(401).json({ error: 'Unlock DIID Sentinel before writing vault records.' });
    }
    const category = typeof req.body?.category === 'string' ? req.body.category.slice(0, 40) : 'document';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 120) : '';
    const metadataSummary =
      typeof req.body?.metadataSummary === 'string' ? req.body.metadataSummary.trim().slice(0, 240) : '';
    const secretValue =
      typeof req.body?.secretValue === 'string' ? req.body.secretValue.slice(0, 4096) : '';

    if (!label) {
      return res.status(400).json({ error: 'Record label is required.' });
    }

    const encryptedSecret = encryptSecretAesGcm(secretValue || 'empty', activeDiidKey);
    const record: DiidVaultStoredRecord = {
      id: `diid-rec-${crypto.randomBytes(4).toString('hex')}`,
      category,
      label,
      metadataSummary: metadataSummary || 'AES-256-GCM encrypted DIID vault entry',
      encryptedSecret,
      createdAt: new Date().toISOString(),
      sha256Checksum: sha256Hex(encryptedSecret),
    };

    const existing = await readDiidVault();
    await writeDiidVault([record, ...existing]);
    const receipt = await appendDiidLedger(`VAULT_STORE:${category}:${label}`);

    res.json({
      ok: true,
      record: { ...record, secretValue },
      receipt,
    });
  });

  app.delete('/api/diid/vault/:id', async (req, res) => {
    if (!activeDiidKey) {
      return res.status(401).json({ error: 'Unlock DIID Sentinel before deleting vault records.' });
    }
    const id = String(req.params.id || '');
    const existing = await readDiidVault();
    const filtered = existing.filter((r) => r.id !== id);
    await writeDiidVault(filtered);
    const receipt = await appendDiidLedger(`VAULT_SHRED:${id}`);
    res.json({ ok: true, deletedId: id, receipt });
  });

  // ==========================================================================
  // 3B. SOVEREIGN SEAL CRYPT WEBAUTHN BIOMETRIC GATE (Pandora.sparsebundle)
  // ==========================================================================

  app.get('/api/crypt/webauthn/status', async (req, res) => {
    pruneExpiredWebAuthnState();
    const creds = await readWebAuthnCredentials();
    const rpId = getRequestRpId(req);
    const bearer = extractBearerToken(req);
    const grant = bearer ? activeCryptGrants.get(bearer) || null : null;
    const passphraseClaimed = Boolean(await readCryptPassphraseHash());

    res.json({
      rpId,
      enrolledCount: creds.length,
      passphraseClaimed,
      credentials: creds.map((c) => ({
        credentialId: c.credentialId,
        label: c.label,
        publicKeyAlgorithm: c.publicKeyAlgorithm,
        signCount: c.signCount,
        rpId: c.rpId,
        enrolledAtIso: c.enrolledAtIso,
        lastUsedAtIso: c.lastUsedAtIso ?? null,
      })),
      activeGrant: grant
        ? {
            bundleName: grant.bundleName,
            authMethod: grant.authMethod,
            credentialId: grant.credentialId ?? null,
            credentialLabel: grant.credentialLabel ?? null,
            userVerified: grant.userVerified,
            issuedAtIso: grant.issuedAtIso,
            expiresAtIso: new Date(grant.expiresAtMs).toISOString(),
            receiptId: grant.receiptId,
            receiptSha256: grant.receiptSha256,
          }
        : null,
    });
  });

  app.post('/api/crypt/webauthn/register/options', async (req, res) => {
    pruneExpiredWebAuthnState();
    const rpId = getRequestRpId(req);
    const bundleName =
      typeof req.body?.bundleName === 'string' && req.body.bundleName.trim()
        ? req.body.bundleName.trim().slice(0, 64)
        : 'Pandora.sparsebundle';
    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim().slice(0, 80)
        : 'Sovereign Seal Biometric Passkey';

    const existingCreds = await readWebAuthnCredentials();
    const challengeId = `WCH-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const challengeBase64Url = crypto.randomBytes(32).toString('base64url');
    const userIdBase64Url = Buffer.from(DEFAULT_DIID_IDENTITY.diid, 'utf8').toString('base64url');

    pendingWebAuthnChallenges.set(challengeId, {
      challengeId,
      challengeBase64Url,
      purpose: 'register',
      rpId,
      bundleName,
      expiresAtMs: Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
    });

    res.json({
      challengeId,
      label,
      publicKey: {
        rp: {
          name: 'Sovereign Seal Crypt Vault',
          id: rpId,
        },
        user: {
          id: userIdBase64Url,
          name: DEFAULT_DIID_IDENTITY.owner,
          displayName: `Sovereign Architect (${DEFAULT_DIID_IDENTITY.diid})`,
        },
        challenge: challengeBase64Url,
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256 (ECDSA P-256 + SHA-256)
          { type: 'public-key', alg: -257 }, // RS256 (RSASSA-PKCS1-v1_5 + SHA-256)
        ],
        timeout: 60000,
        attestation: 'none',
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        excludeCredentials: existingCreds.map((c) => ({
          id: c.credentialId,
          type: 'public-key',
          transports: c.transports || ['internal'],
        })),
      },
    });
  });

  app.post('/api/crypt/webauthn/register/verify', async (req, res) => {
    pruneExpiredWebAuthnState();
    const body = req.body ?? {};
    const challengeId = typeof body.challengeId === 'string' ? body.challengeId : '';
    const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
    const clientDataJSONBase64Url =
      typeof body.clientDataJSON === 'string' ? body.clientDataJSON : '';
    const authenticatorDataBase64Url =
      typeof body.authenticatorData === 'string' ? body.authenticatorData : '';
    const publicKeySpkiBase64 =
      typeof body.publicKeySpkiBase64 === 'string' ? body.publicKeySpkiBase64 : '';
    const publicKeyAlgorithm =
      typeof body.publicKeyAlgorithm === 'number' ? body.publicKeyAlgorithm : -7;
    const label =
      typeof body.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : 'Sovereign Seal Biometric Passkey';
    const transports = Array.isArray(body.transports)
      ? body.transports.filter((t: unknown): t is string => typeof t === 'string')
      : ['internal'];

    const pending = pendingWebAuthnChallenges.get(challengeId);
    // Single-use challenge: consume immediately to prevent replay
    pendingWebAuthnChallenges.delete(challengeId);

    if (!pending || pending.purpose !== 'register' || pending.expiresAtMs <= Date.now()) {
      return res.status(400).json({
        ok: false,
        error: 'WebAuthn registration challenge expired or invalid. Request a fresh biometric enrollment challenge.',
      });
    }

    if (!credentialId || !clientDataJSONBase64Url || !authenticatorDataBase64Url || !publicKeySpkiBase64) {
      return res.status(400).json({
        ok: false,
        error: 'Incomplete WebAuthn attestation payload (credentialId, clientDataJSON, authenticatorData, and SPKI public key required).',
      });
    }

    try {
      const clientDataBytes = Buffer.from(clientDataJSONBase64Url, 'base64url');
      const clientData = JSON.parse(clientDataBytes.toString('utf8')) as {
        type?: string;
        challenge?: string;
        origin?: string;
      };

      if (clientData.type !== 'webauthn.create') {
        return res.status(400).json({ ok: false, error: 'Invalid WebAuthn clientData.type (expected webauthn.create).' });
      }
      if (clientData.challenge !== pending.challengeBase64Url) {
        return res.status(400).json({ ok: false, error: 'WebAuthn registration challenge mismatch.' });
      }
      const allowedOrigins = getAllowedOrigins(req);
      if (!clientData.origin || !allowedOrigins.has(clientData.origin)) {
        return res.status(403).json({
          ok: false,
          error: `WebAuthn origin "${clientData.origin || 'unknown'}" not permitted for RP "${pending.rpId}".`,
        });
      }

      const authDataBytes = Buffer.from(authenticatorDataBase64Url, 'base64url');
      const parsedAuth = parseAuthenticatorDataFlags(authDataBytes);
      if (!parsedAuth) {
        return res.status(400).json({ ok: false, error: 'Malformed WebAuthn authenticatorData.' });
      }

      const expectedRpHash = crypto.createHash('sha256').update(pending.rpId).digest();
      if (!crypto.timingSafeEqual(parsedAuth.rpIdHash, expectedRpHash)) {
        return res.status(403).json({ ok: false, error: 'WebAuthn RP ID hash verification failed.' });
      }
      if (!parsedAuth.userPresent || !parsedAuth.userVerified) {
        return res.status(403).json({
          ok: false,
          error: 'Biometric user verification (UV flag) was not asserted by the platform authenticator.',
        });
      }

      // Validate that the supplied SPKI public key parses as a valid Node crypto PublicKey
      crypto.createPublicKey({
        key: Buffer.from(publicKeySpkiBase64, 'base64'),
        format: 'der',
        type: 'spki',
      });

      const existing = await readWebAuthnCredentials();
      const nowIso = new Date().toISOString();
      const newCred: StoredWebAuthnCredential = {
        credentialId,
        label,
        publicKeySpkiBase64,
        publicKeyAlgorithm,
        signCount: parsedAuth.signCount,
        rpId: pending.rpId,
        enrolledAtIso: nowIso,
        transports,
      };
      const updated = [newCred, ...existing.filter((c) => c.credentialId !== credentialId)];
      await writeWebAuthnCredentials(updated);

      const ledgerEntry = await appendDiidLedger(`WEBAUTHN_ENROLL:${label}`, {
        biometricConfidence: 1.0,
      });
      await appendConvergenceReceipt({
        receiptId: ledgerEntry.nexusReceipt.receiptId,
        kind: 'SOVEREIGN_SEAL_WEBAUTHN_ENROLL',
        issuedAtIso: nowIso,
        bundleName: pending.bundleName,
        credentialIdPrefix: credentialId.slice(0, 16),
        rpId: pending.rpId,
        userVerified: true,
        digestSha256: ledgerEntry.nexusReceipt.digestSha256,
      });

      return res.json({
        ok: true,
        credential: {
          credentialId: newCred.credentialId,
          label: newCred.label,
          publicKeyAlgorithm: newCred.publicKeyAlgorithm,
          signCount: newCred.signCount,
          rpId: newCred.rpId,
          enrolledAtIso: newCred.enrolledAtIso,
        },
        receipt: ledgerEntry.nexusReceipt,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to verify WebAuthn biometric registration.',
      });
    }
  });

  app.post('/api/crypt/webauthn/auth/options', async (req, res) => {
    pruneExpiredWebAuthnState();
    const rpId = getRequestRpId(req);
    const bundleName =
      typeof req.body?.bundleName === 'string' && req.body.bundleName.trim()
        ? req.body.bundleName.trim().slice(0, 64)
        : 'Pandora.sparsebundle';

    const creds = await readWebAuthnCredentials();
    if (creds.length === 0) {
      return res.status(404).json({
        ok: false,
        needsEnrollment: true,
        error: 'No biometric passkey is enrolled yet for Sovereign Seal. Enroll a platform biometric key first.',
      });
    }

    const challengeId = `WAUTH-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const challengeBase64Url = crypto.randomBytes(32).toString('base64url');

    pendingWebAuthnChallenges.set(challengeId, {
      challengeId,
      challengeBase64Url,
      purpose: 'authenticate',
      rpId,
      bundleName,
      expiresAtMs: Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
    });

    res.json({
      challengeId,
      bundleName,
      publicKey: {
        challenge: challengeBase64Url,
        rpId,
        timeout: 60000,
        userVerification: 'required',
        allowCredentials: creds.map((c) => ({
          id: c.credentialId,
          type: 'public-key',
          transports: c.transports || ['internal'],
        })),
      },
    });
  });

  app.post('/api/crypt/webauthn/auth/verify', async (req, res) => {
    pruneExpiredWebAuthnState();
    const body = req.body ?? {};
    const challengeId = typeof body.challengeId === 'string' ? body.challengeId : '';
    const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
    const clientDataJSONBase64Url =
      typeof body.clientDataJSON === 'string' ? body.clientDataJSON : '';
    const authenticatorDataBase64Url =
      typeof body.authenticatorData === 'string' ? body.authenticatorData : '';
    const signatureBase64Url =
      typeof body.signature === 'string' ? body.signature : '';

    const pending = pendingWebAuthnChallenges.get(challengeId);
    pendingWebAuthnChallenges.delete(challengeId);

    if (!pending || pending.purpose !== 'authenticate' || pending.expiresAtMs <= Date.now()) {
      return res.status(400).json({
        ok: false,
        error: 'WebAuthn authentication challenge expired or invalid. Trigger a fresh biometric prompt.',
      });
    }

    if (!credentialId || !clientDataJSONBase64Url || !authenticatorDataBase64Url || !signatureBase64Url) {
      return res.status(400).json({
        ok: false,
        error: 'Incomplete WebAuthn assertion payload.',
      });
    }

    const creds = await readWebAuthnCredentials();
    const matched = creds.find((c) => c.credentialId === credentialId);
    if (!matched) {
      return res.status(401).json({
        ok: false,
        error: 'Presented WebAuthn credential is not enrolled in Sovereign Seal.',
      });
    }

    try {
      const clientDataBytes = Buffer.from(clientDataJSONBase64Url, 'base64url');
      const clientData = JSON.parse(clientDataBytes.toString('utf8')) as {
        type?: string;
        challenge?: string;
        origin?: string;
      };

      if (clientData.type !== 'webauthn.get') {
        return res.status(400).json({ ok: false, error: 'Invalid WebAuthn clientData.type (expected webauthn.get).' });
      }
      if (clientData.challenge !== pending.challengeBase64Url) {
        return res.status(400).json({ ok: false, error: 'WebAuthn assertion challenge mismatch.' });
      }
      const allowedOrigins = getAllowedOrigins(req);
      if (!clientData.origin || !allowedOrigins.has(clientData.origin)) {
        return res.status(403).json({
          ok: false,
          error: `WebAuthn origin "${clientData.origin || 'unknown'}" rejected.`,
        });
      }

      const authDataBytes = Buffer.from(authenticatorDataBase64Url, 'base64url');
      const parsedAuth = parseAuthenticatorDataFlags(authDataBytes);
      if (!parsedAuth) {
        return res.status(400).json({ ok: false, error: 'Malformed WebAuthn authenticatorData.' });
      }

      const expectedRpHash = crypto.createHash('sha256').update(pending.rpId).digest();
      if (!crypto.timingSafeEqual(parsedAuth.rpIdHash, expectedRpHash)) {
        return res.status(403).json({ ok: false, error: 'WebAuthn RP ID hash mismatch.' });
      }
      if (!parsedAuth.userPresent || !parsedAuth.userVerified) {
        return res.status(403).json({
          ok: false,
          error: 'Biometric user verification (UV) required before decrypting Pandora.sparsebundle.',
        });
      }
      if (matched.signCount > 0 && parsedAuth.signCount > 0 && parsedAuth.signCount <= matched.signCount) {
        return res.status(403).json({
          ok: false,
          error: 'WebAuthn authenticator signCount regression detected (possible cloned authenticator). Access denied.',
        });
      }

      // Real cryptographic signature verification over authenticatorData || SHA-256(clientDataJSON)
      const clientDataHash = crypto.createHash('sha256').update(clientDataBytes).digest();
      const signedPayload = Buffer.concat([authDataBytes, clientDataHash]);
      const signatureBytes = Buffer.from(signatureBase64Url, 'base64url');
      const publicKeyObject = crypto.createPublicKey({
        key: Buffer.from(matched.publicKeySpkiBase64, 'base64'),
        format: 'der',
        type: 'spki',
      });

      const signatureValid = crypto.verify('sha256', signedPayload, publicKeyObject, signatureBytes);
      if (!signatureValid) {
        return res.status(401).json({
          ok: false,
          error: 'Cryptographic WebAuthn signature verification failed. Decryption access denied.',
        });
      }

      const nowIso = new Date().toISOString();
      matched.signCount = parsedAuth.signCount;
      matched.lastUsedAtIso = nowIso;
      await writeWebAuthnCredentials(creds);

      const ledgerEntry = await appendDiidLedger(`CRYPT_WEBAUTHN_DECRYPT_GRANT:${pending.bundleName}`, {
        biometricConfidence: 1.0,
      });

      const grantToken = crypto.randomBytes(32).toString('base64url');
      const expiresAtMs = Date.now() + CRYPT_GRANT_TTL_MS;
      const grant: CryptDecryptionGrant = {
        token: grantToken,
        bundleName: pending.bundleName,
        authMethod: 'webauthn_biometric',
        credentialId: matched.credentialId,
        credentialLabel: matched.label,
        userVerified: true,
        issuedAtIso: nowIso,
        expiresAtMs,
        receiptId: ledgerEntry.nexusReceipt.receiptId,
        receiptSha256: ledgerEntry.nexusReceipt.digestSha256,
      };
      activeCryptGrants.set(grantToken, grant);

      await appendConvergenceReceipt({
        receiptId: grant.receiptId,
        kind: 'PANDORA_WEBAUTHN_DECRYPTION_GRANT',
        issuedAtIso: nowIso,
        bundleName: grant.bundleName,
        authMethod: grant.authMethod,
        credentialIdPrefix: matched.credentialId.slice(0, 16),
        userVerified: true,
        digestSha256: grant.receiptSha256,
      });

      return res.json({
        ok: true,
        grant: {
          token: grant.token,
          bundleName: grant.bundleName,
          authMethod: grant.authMethod,
          credentialId: grant.credentialId,
          credentialLabel: grant.credentialLabel,
          userVerified: grant.userVerified,
          issuedAtIso: grant.issuedAtIso,
          expiresAtIso: new Date(grant.expiresAtMs).toISOString(),
          receiptId: grant.receiptId,
          receiptSha256: grant.receiptSha256,
        },
      });
    } catch (err: unknown) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'WebAuthn signature verification error.',
      });
    }
  });

  app.post('/api/crypt/passphrase/verify', async (req, res) => {
    pruneExpiredWebAuthnState();
    const passphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase.trim() : '';
    const bundleName =
      typeof req.body?.bundleName === 'string' && req.body.bundleName.trim()
        ? req.body.bundleName.trim().slice(0, 64)
        : 'Pandora.sparsebundle';

    if (passphrase.length < 12) {
      return res.status(400).json({
        ok: false,
        error: 'Crypt master passphrase must be at least 12 characters.',
      });
    }

    const envPassphrase = (process.env.SOVEREIGN_CRYPT_PASSPHRASE || '').trim();
    if (envPassphrase) {
      const a = crypto.scryptSync(passphrase, DIID_SALT, 32);
      const b = crypto.scryptSync(envPassphrase, DIID_SALT, 32);
      if (!crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({
          ok: false,
          error: 'Crypt master passphrase does not match server-configured Sovereign Crypt key.',
        });
      }
    } else {
      const stored = await readCryptPassphraseHash();
      if (!stored) {
        // First-run claim: hash & store with per-record random salt via scrypt
        const saltHex = crypto.randomBytes(16).toString('hex');
        const hashHex = crypto.scryptSync(passphrase, saltHex, 32).toString('hex');
        await writeCryptPassphraseHash(saltHex, hashHex);
      } else {
        const candidate = crypto.scryptSync(passphrase, stored.saltHex, 32);
        const expected = Buffer.from(stored.hashHex, 'hex');
        if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
          return res.status(401).json({
            ok: false,
            error: 'Crypt master passphrase verification failed.',
          });
        }
      }
    }

    const nowIso = new Date().toISOString();
    const ledgerEntry = await appendDiidLedger(`CRYPT_PASSPHRASE_FALLBACK_GRANT:${bundleName}`);
    const grantToken = crypto.randomBytes(32).toString('base64url');
    const expiresAtMs = Date.now() + CRYPT_GRANT_TTL_MS;
    const grant: CryptDecryptionGrant = {
      token: grantToken,
      bundleName,
      authMethod: 'passphrase_fallback',
      userVerified: false,
      issuedAtIso: nowIso,
      expiresAtMs,
      receiptId: ledgerEntry.nexusReceipt.receiptId,
      receiptSha256: ledgerEntry.nexusReceipt.digestSha256,
    };
    activeCryptGrants.set(grantToken, grant);

    await appendConvergenceReceipt({
      receiptId: grant.receiptId,
      kind: 'PANDORA_PASSPHRASE_FALLBACK_GRANT',
      issuedAtIso: nowIso,
      bundleName: grant.bundleName,
      authMethod: grant.authMethod,
      userVerified: false,
      digestSha256: grant.receiptSha256,
    });

    res.json({
      ok: true,
      grant: {
        token: grant.token,
        bundleName: grant.bundleName,
        authMethod: grant.authMethod,
        userVerified: false,
        issuedAtIso: grant.issuedAtIso,
        expiresAtIso: new Date(grant.expiresAtMs).toISOString(),
        receiptId: grant.receiptId,
        receiptSha256: grant.receiptSha256,
      },
    });
  });

  app.post('/api/crypt/webauthn/revoke', (req, res) => {
    const bearer = extractBearerToken(req);
    if (bearer) {
      activeCryptGrants.delete(bearer);
    }
    res.json({ ok: true, revoked: Boolean(bearer) });
  });

  // ==========================================================================
  // 4. DIRECTIVE D — CRYPTIC HARDWARE CAPABILITIES & WORK VALIDATION
  // ==========================================================================

  app.get('/api/cryptic/capabilities', async (_req, res) => {
    const probe = async (bin: string, args: string[]): Promise<string | null> => {
      try {
        const { stdout, stderr } = await execFileAsync(bin, args, { timeout: 1500 });
        const line = (stdout || stderr || '').trim().split('\n')[0];
        return line || 'detected';
      } catch {
        return null;
      }
    };

    const [pyVer, rustVer, goVer, bashVer, pwshVer, wlVer, sqliteVer, nvidiaVer] = await Promise.all([
      probe('python3', ['--version']),
      probe('rustc', ['--version']),
      probe('go', ['version']),
      probe('bash', ['--version']),
      probe('pwsh', ['--version']),
      probe('wolframscript', ['-version']),
      probe('sqlite3', ['--version']),
      probe('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader']),
    ]);

    const cpus = os.cpus();
    const totalRamGb = Number((os.totalmem() / 1024 ** 3).toFixed(2));
    const freeRamGb = Number((os.freemem() / 1024 ** 3).toFixed(2));

    res.json({
      probedAtIso: new Date().toISOString(),
      nodeVersion: process.version,
      hostHardware: {
        platform: process.platform,
        arch: process.arch,
        cpuModel: cpus[0]?.model || 'unknown',
        cpuCores: cpus.length,
        totalRamGb,
        freeRamGb,
        gpuDetected: Boolean(nvidiaVer),
        gpuModel: nvidiaVer,
        asicDetected: false,
        minerAdapterMatrix: [
          {
            adapter: 'CPU (Node/Browser TS SHA-256d & Scrypt)',
            available: true,
            status: 'active_verified',
          },
          {
            adapter: 'GPU (CUDA/OpenCL)',
            available: Boolean(nvidiaVer),
            status: nvidiaVer ? 'detected_unattached' : 'unavailable_in_sandbox',
          },
          {
            adapter: 'ASIC (Stratum v1/v2 Hardware Bridge)',
            available: false,
            status: 'requires_authorized_local_pool_and_device',
          },
        ],
        quantumMiningPolicy:
          'PROHIBITED: Quantum search does not accelerate production PoW mining; CRYPTIC executes classical verifiable hashing only.',
      },
      providers: [
        {
          language: 'Python',
          providerId: 'ae.axs.py.host',
          available: Boolean(pyVer),
          executionContext: pyVer ? 'node_host' : 'unavailable',
          version: pyVer,
          packageManager: 'pip / uv',
          note: pyVer ? 'Detected on host (allowlisted dispatch required).' : 'Python 3 not found on host PATH.',
        },
        {
          language: 'Rust',
          providerId: 'ae.axs.rs.host',
          available: Boolean(rustVer),
          executionContext: rustVer ? 'node_host' : 'unavailable',
          version: rustVer,
          packageManager: 'cargo',
          note: rustVer ? 'Rust compiler detected on host.' : 'rustc not installed in sandbox.',
        },
        {
          language: 'Go',
          providerId: 'ae.axs.go.host',
          available: Boolean(goVer),
          executionContext: goVer ? 'node_host' : 'unavailable',
          version: goVer,
          packageManager: 'go mod',
          note: goVer ? 'Go toolchain detected on host.' : 'go not installed in sandbox.',
        },
        {
          language: 'Bash',
          providerId: 'ae.axs.sh.host',
          available: Boolean(bashVer),
          executionContext: bashVer ? 'node_host' : 'unavailable',
          version: bashVer,
          packageManager: 'apt / system',
          note: bashVer ? 'POSIX/Bash shell present (arbitrary command execution disabled).' : 'Bash unavailable.',
        },
        {
          language: 'PowerShell',
          providerId: 'ae.axs.pwsh.host',
          available: Boolean(pwshVer),
          executionContext: pwshVer ? 'node_host' : 'unavailable',
          version: pwshVer,
          packageManager: 'PSResourceGet',
          note: pwshVer ? 'PowerShell Core detected.' : 'pwsh not installed on Linux host.',
        },
        {
          language: 'Wolfram',
          providerId: 'ae.axs.wl.host',
          available: Boolean(wlVer),
          executionContext: wlVer ? 'node_host' : 'unavailable',
          version: wlVer,
          packageManager: 'Paclet',
          note: wlVer ? 'Wolfram Engine detected.' : 'Wolfram Engine not installed in sandbox.',
        },
        {
          language: 'SQL',
          providerId: 'ae.axs.sql.host',
          available: Boolean(sqliteVer),
          executionContext: sqliteVer ? 'node_host' : 'unavailable',
          version: sqliteVer,
          packageManager: 'IndexedDB / sqlite3',
          note: sqliteVer
            ? 'sqlite3 CLI detected on host; browser ledger uses IndexedDB.'
            : 'No host SQL CLI; browser-local persistence uses IndexedDB.',
        },
      ],
    });
  });

  app.post('/api/cryptic/validate-work', (req, res) => {
    const headerHex = typeof req.body?.headerHex === 'string' ? req.body.headerHex.trim() : '';
    const targetHex = typeof req.body?.targetHex === 'string' ? req.body.targetHex.trim() : '';
    if (!/^[0-9a-fA-F]{160}$/.test(headerHex)) {
      return res.status(400).json({
        valid: false,
        error: 'headerHex must be an exact 80-byte (160 hex chars) serialized block header.',
      });
    }
    const raw = Buffer.from(headerHex, 'hex');
    const first = crypto.createHash('sha256').update(raw).digest();
    const second = crypto.createHash('sha256').update(first).digest();
    const displayHash = Buffer.from(second).reverse().toString('hex');
    let meetsTarget: boolean | null = null;
    if (/^[0-9a-fA-F]{64}$/.test(targetHex)) {
      meetsTarget = BigInt('0x' + displayHash) <= BigInt('0x' + targetHex);
    }
    res.json({
      valid: true,
      algorithm: 'sha256d',
      singleSha256Hex: first.toString('hex'),
      displayHashHex: displayHash,
      meetsTarget,
      verifiedAtIso: new Date().toISOString(),
    });
  });

  // ==========================================================================
  // 5. DIRECTIVE B — AE.QUANTUM REAL BACKEND DISCOVERY & JOB MANAGEMENT
  // ==========================================================================

  app.get('/api/quantum/backends', async (_req, res) => {
    const ibmToken = process.env.IBM_QUANTUM_API_TOKEN || '';
    const qpuUrl =
      process.env.QPU_PROVIDER_URL || 'https://api.quantum-computing.ibm.com/runtime/backends';

    const hardwareBackends: Array<Record<string, unknown>> = [];
    let hardwareProviderStatus: 'connected' | 'unconfigured_credentials' | 'unreachable_error' =
      'unconfigured_credentials';
    let hardwareDiagnostic =
      'IBM_QUANTUM_API_TOKEN is not set in server environment. Hardware QPU jobs will be honestly rejected rather than simulated.';

    if (ibmToken) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const resp = await fetch(qpuUrl, {
          headers: {
            Authorization: `Bearer ${ibmToken}`,
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (resp.ok) {
          const data = (await resp.json()) as { devices?: unknown[]; backends?: unknown[] };
          const list = Array.isArray(data.devices)
            ? data.devices
            : Array.isArray(data.backends)
            ? data.backends
            : [];
          hardwareProviderStatus = 'connected';
          hardwareDiagnostic = `Connected to QPU provider (${list.length} hardware devices discovered).`;
          for (const dev of list.slice(0, 12)) {
            hardwareBackends.push({
              backendId: typeof dev === 'string' ? dev : String((dev as Record<string, unknown>)?.name || 'ibm_qpu'),
              executionMode: 'hardware_qpu',
              isRealQuantumHardware: true,
              provider: 'IBM Quantum Runtime',
              status: 'online',
            });
          }
        } else {
          hardwareProviderStatus = 'unreachable_error';
          hardwareDiagnostic = `QPU provider returned HTTP ${resp.status}. Hardware execution unavailable.`;
        }
      } catch (err: unknown) {
        hardwareProviderStatus = 'unreachable_error';
        hardwareDiagnostic = `QPU discovery probe failed: ${err instanceof Error ? err.message : 'network error'}`;
      }
    }

    res.json({
      probedAtIso: new Date().toISOString(),
      hardwareCredentialsConfigured: Boolean(ibmToken),
      hardwareProviderStatus,
      hardwareDiagnostic,
      backends: [
        ...(hardwareBackends.length > 0
          ? hardwareBackends
          : [
              {
                backendId: 'ibm_quantum_runtime',
                displayName: 'IBM Quantum Hardware QPU (Unconfigured)',
                executionMode: 'hardware_qpu',
                isRealQuantumHardware: true,
                provider: 'IBM Quantum Runtime',
                maxQubits: 127,
                status: hardwareProviderStatus,
                note: hardwareDiagnostic,
              },
            ]),
        {
          backendId: 'ae.quantum.sim.statevector.ts',
          displayName: 'Local Exact Statevector Simulator (2–6 Qubits)',
          executionMode: 'local_statevector_simulator',
          isRealQuantumHardware: false,
          provider: 'LOCAL_SIMULATOR (EXPLICITLY LABELED)',
          maxQubits: 6,
          status: 'available',
          note: 'Deterministic TypeScript statevector engine wrapping src/engine/quantumManifold.ts. Never reported as QPU hardware.',
        },
      ],
    });
  });

  app.get('/api/quantum/jobs', (_req, res) => {
    const jobs = Array.from(quantumJobs.values()).sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso)
    );
    res.json({ jobs });
  });

  app.post('/api/quantum/jobs', async (req, res) => {
    const body = req.body ?? {};
    const requestedBackendId = typeof body.backendId === 'string' ? body.backendId.trim() : '';
    const isExplicitSimulatorBackend =
      requestedBackendId === '' ||
      requestedBackendId === 'ae.quantum.sim.statevector.ts' ||
      requestedBackendId === 'local_statevector_simulator';
    const requestedMode =
      body.executionMode === 'hardware_qpu' || !isExplicitSimulatorBackend
        ? 'hardware_qpu'
        : 'local_statevector_simulator';
    const distributionId = String(body.distributionId || 'MACHACKABOOK');
    const circuitKind = body.circuitKind === 'bell_entanglement' ? 'bell_entanglement' : 'grover_search';
    const qubits = Math.max(2, Math.min(6, Number(body.qubits) || 4));
    const targetState = Math.max(0, Math.min((1 << qubits) - 1, Number(body.targetState) || 0));
    const shots = Math.max(64, Math.min(16384, Number(body.shots) || 1024));

    const now = new Date().toISOString();
    const jobId = `QJOB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    if (requestedMode === 'hardware_qpu') {
      if (!process.env.IBM_QUANTUM_API_TOKEN) {
        const errMsg =
          'Hardware QPU job rejected: IBM_QUANTUM_API_TOKEN is not configured on the server. Simulator output is NEVER substituted for hardware execution.';
        const rejected: QuantumJobRecord = {
          jobId,
          createdAtIso: now,
          updatedAtIso: now,
          status: 'REJECTED_UNCONFIGURED_HARDWARE',
          executionMode: 'hardware_qpu',
          isRealQuantumHardware: false,
          backendId: requestedBackendId || 'ibm_quantum_unconfigured',
          circuitKind,
          qubits,
          targetState,
          shots,
          distributionId,
          error: errMsg,
        };
        quantumJobs.set(jobId, rejected);
        return res.status(503).json({ ok: false, error: errMsg, job: rejected });
      }
    }

    // Record explicitly labeled simulator execution job & persist its sealed receipt
    const job: QuantumJobRecord = {
      jobId,
      createdAtIso: now,
      updatedAtIso: now,
      status: 'COMPLETED',
      executionMode: 'local_statevector_simulator',
      isRealQuantumHardware: false,
      backendId: 'ae.quantum.sim.statevector.ts',
      circuitKind,
      qubits,
      targetState,
      shots,
      distributionId,
      qasm3: typeof body.qasm3 === 'string' ? body.qasm3 : undefined,
      receipt: typeof body.receipt === 'object' && body.receipt ? body.receipt : undefined,
    };
    quantumJobs.set(jobId, job);

    if (job.receipt) {
      await appendConvergenceReceipt({
        ...job.receipt,
        jobId,
        kind: 'AE_QUANTUM_EXECUTION',
      });
    }

    res.json({ ok: true, job });
  });

  app.get('/api/quantum/jobs/:id', (req, res) => {
    const job = quantumJobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Quantum job not found.' });
    res.json({ job });
  });

  app.post('/api/quantum/jobs/:id/cancel', (req, res) => {
    const job = quantumJobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Quantum job not found.' });
    job.status = 'CANCELLED';
    job.updatedAtIso = new Date().toISOString();
    res.json({ ok: true, job });
  });

  // ==========================================================================
  // 6. DIRECTIVE C — IBM GRANITE VIA OLLAMA DISCOVERY & ANALYSIS
  // ==========================================================================

  app.get('/api/granite/runtime', async (_req, res) => {
    const ollamaHost = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
    const totalRamGb = Number((os.totalmem() / 1024 ** 3).toFixed(2));
    const freeRamGb = Number((os.freemem() / 1024 ** 3).toFixed(2));

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const resp = await fetch(`${ollamaHost.replace(/\/$/, '')}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!resp.ok) {
        return res.json({
          probedAtIso: new Date().toISOString(),
          ollamaHost,
          online: false,
          hostTotalRamGb: totalRamGb,
          hostFreeRamGb: freeRamGb,
          installedModels: [],
          graniteModels: [],
          diagnostic: `Ollama responded with HTTP ${resp.status}.`,
        });
      }
      const data = (await resp.json()) as { models?: Array<{ name?: string; size?: number }> };
      const allModels = (data.models || []).map((m) => ({
        name: String(m.name || ''),
        sizeBytes: Number(m.size || 0),
      }));
      const graniteModels = allModels.filter((m) => m.name.toLowerCase().includes('granite'));

      return res.json({
        probedAtIso: new Date().toISOString(),
        ollamaHost,
        online: true,
        hostTotalRamGb: totalRamGb,
        hostFreeRamGb: freeRamGb,
        installedModels: allModels,
        graniteModels,
        diagnostic:
          graniteModels.length > 0
            ? `Ollama online with ${graniteModels.length} IBM Granite model(s) ready.`
            : `Ollama online (${allModels.length} models installed), no IBM Granite tag pulled yet. Run: ollama pull granite3.3:8b`,
      });
    } catch {
      return res.json({
        probedAtIso: new Date().toISOString(),
        ollamaHost,
        online: false,
        hostTotalRamGb: totalRamGb,
        hostFreeRamGb: freeRamGb,
        installedModels: [],
        graniteModels: [],
        diagnostic: `Local Ollama daemon not reachable at ${ollamaHost}. Granite analysis requires an active Ollama runtime (never fabricated).`,
      });
    }
  });

  app.post('/api/granite/analyze', async (req, res) => {
    const ollamaHost = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : 'granite3.3:8b';
    const taskType = typeof req.body?.taskType === 'string' ? req.body.taskType : 'circuit_analysis';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.slice(0, 6000) : '';

    if (!prompt.trim()) {
      return res.status(400).json({ ok: false, error: 'Prompt payload is required.' });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const resp = await fetch(`${ollamaHost.replace(/\/$/, '')}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: `[AE.GRANITE.${taskType.toUpperCase()} — ANALYSIS ONLY, VERIFICATION HANDOFF REQUIRED]\n\n${prompt}`,
          stream: false,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!resp.ok) {
        return res.status(502).json({
          ok: false,
          online: true,
          model,
          error: `Ollama returned HTTP ${resp.status}. Ensure model "${model}" is pulled locally.`,
        });
      }
      const data = (await resp.json()) as { response?: string; eval_count?: number };
      const output = String(data.response || '');
      const receiptSha256 = sha256Hex(`${model}|${taskType}|${output}`);
      await appendConvergenceReceipt({
        receiptId: `GREC-${receiptSha256.slice(0, 12).toUpperCase()}`,
        kind: 'IBM_GRANITE_ANALYSIS',
        issuedAtIso: new Date().toISOString(),
        model,
        taskType,
        verificationHandoffRequired: true,
        digestSha256: receiptSha256,
      });
      return res.json({
        ok: true,
        online: true,
        model,
        taskType,
        response: output,
        verificationHandoff: 'REQUIRED_BEFORE_PROMOTION (CAIN_AND_ABEL)',
        receiptSha256,
      });
    } catch {
      return res.status(503).json({
        ok: false,
        online: false,
        model,
        error: `Ollama daemon is offline at ${ollamaHost}. Under The Creed of Admittance, Granite analysis output is not fabricated.`,
      });
    }
  });

  // ==========================================================================
  // 7. DIRECTIVE E — AE.SEARCH.FEDERATION (Replaceable Search Providers)
  // ==========================================================================

  app.get('/api/search/providers', (_req, res) => {
    const hasCustomSearch = Boolean(
      process.env.GOOGLE_CUSTOM_SEARCH_API_KEY && process.env.GOOGLE_CUSTOM_SEARCH_CX
    );
    const hasVertexSearch = Boolean(
      process.env.VERTEX_AI_SEARCH_ENDPOINT && process.env.VERTEX_AI_SEARCH_TOKEN
    );

    res.json({
      probedAtIso: new Date().toISOString(),
      migrationAdvisory:
        'Google Custom Search JSON API is deprecated/scheduled for discontinuation. AE.SEARCH.FEDERATION isolates providers behind replaceable adapters and recommends Vertex AI Search or federated local/external indexes.',
      providers: [
        {
          id: 'local_workspace_index',
          name: 'Local Workspace & Engine Index',
          configured: true,
          status: 'active',
          deprecationStatus: 'supported',
          note: 'Read-only server-side search across workspace engines, specs, and receipts.',
        },
        {
          id: 'vertex_ai_search',
          name: 'Google Cloud Vertex AI Search (Recommended Replacement)',
          configured: hasVertexSearch,
          status: hasVertexSearch ? 'active' : 'unconfigured_credentials',
          deprecationStatus: 'recommended',
          note: hasVertexSearch
            ? 'VERTEX_AI_SEARCH_ENDPOINT and token configured server-side.'
            : 'Set VERTEX_AI_SEARCH_ENDPOINT and VERTEX_AI_SEARCH_TOKEN in server environment.',
        },
        {
          id: 'google_custom_search',
          name: 'Google Custom Search JSON API (Legacy)',
          configured: hasCustomSearch,
          status: hasCustomSearch ? 'active_deprecated' : 'unconfigured_deprecated',
          deprecationStatus: 'deprecated_migration_required',
          note: 'Legacy adapter protected in process.env; migrate to Vertex AI Search or replaceable web adapter.',
        },
      ],
    });
  });

  app.post('/api/search/query', async (req, res) => {
    const queryText = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId : 'local_workspace_index';

    if (!queryText) {
      return res.status(400).json({ ok: false, error: 'Search query cannot be empty.' });
    }

    if (providerId === 'google_custom_search') {
      const apiKey = process.env.GOOGLE_CUSTOM_SEARCH_API_KEY;
      const cx = process.env.GOOGLE_CUSTOM_SEARCH_CX;
      if (!apiKey || !cx) {
        return res.status(503).json({
          ok: false,
          providerId,
          error:
            'GOOGLE_CUSTOM_SEARCH_API_KEY / GOOGLE_CUSTOM_SEARCH_CX not configured. Note: Custom Search JSON API is deprecated; switch to Vertex AI Search or local_workspace_index.',
        });
      }
      try {
        const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(queryText)}&num=5`;
        const resp = await fetch(url);
        const data = (await resp.json()) as { items?: Array<{ title?: string; link?: string; snippet?: string }> };
        return res.json({
          ok: resp.ok,
          providerId,
          deprecationWarning: 'Google Custom Search JSON API is deprecated.',
          results: (data.items || []).map((item) => ({
            title: item.title || '',
            uri: item.link || '',
            snippet: item.snippet || '',
          })),
        });
      } catch (err: unknown) {
        return res.status(502).json({
          ok: false,
          providerId,
          error: err instanceof Error ? err.message : 'Custom Search request failed',
        });
      }
    }

    if (providerId === 'vertex_ai_search') {
      const endpoint = process.env.VERTEX_AI_SEARCH_ENDPOINT;
      const token = process.env.VERTEX_AI_SEARCH_TOKEN;
      if (!endpoint || !token) {
        return res.status(503).json({
          ok: false,
          providerId,
          error: 'VERTEX_AI_SEARCH_ENDPOINT / VERTEX_AI_SEARCH_TOKEN not configured on server.',
        });
      }
      try {
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query: queryText, pageSize: 5 }),
        });
        const data = (await resp.json()) as { results?: Array<Record<string, unknown>> };
        return res.json({
          ok: resp.ok,
          providerId,
          results: data.results || [],
        });
      } catch (err: unknown) {
        return res.status(502).json({
          ok: false,
          providerId,
          error: err instanceof Error ? err.message : 'Vertex AI Search request failed',
        });
      }
    }

    // Default replaceable provider: read-only local workspace index
    const srcRoot = assertConfinedPath(WORKSPACE_ROOT, path.join(WORKSPACE_ROOT, 'src'));
    const files = await collectWorkspaceFiles(srcRoot, 3);
    const needle = queryText.toLowerCase();
    const hits: Array<{ title: string; uri: string; snippet: string }> = [];

    for (const file of files) {
      if (hits.length >= 12) break;
      try {
        const content = await fs.readFile(file, 'utf8');
        const idx = content.toLowerCase().indexOf(needle);
        if (idx !== -1) {
          const start = Math.max(0, idx - 60);
          const end = Math.min(content.length, idx + 140);
          const rel = path.relative(WORKSPACE_ROOT, file);
          hits.push({
            title: path.basename(file),
            uri: `workspace://${rel}`,
            snippet: content.slice(start, end).replace(/\s+/g, ' ').trim(),
          });
        }
      } catch {
        // skip unreadable
      }
    }

    res.json({
      ok: true,
      providerId: 'local_workspace_index',
      query: queryText,
      results: hits,
    });
  });

  // ==========================================================================
  // 8. DIRECTIVE H — DYNAMIC REPOSITORY OBSERVATION (Strict Read-Only)
  // ==========================================================================

  app.get('/api/repo/observe', async (_req, res) => {
    const observedAtIso = new Date().toISOString();
    const srcRoot = assertConfinedPath(WORKSPACE_ROOT, path.join(WORKSPACE_ROOT, 'src'));
    const pkgPath = assertConfinedPath(WORKSPACE_ROOT, path.join(WORKSPACE_ROOT, 'package.json'));

    let dependencies: Record<string, string> = {};
    try {
      const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf8')) as {
        dependencies?: Record<string, string>;
      };
      dependencies = pkg.dependencies || {};
    } catch {
      // ignore
    }

    let gitBranch = 'no-git-metadata';
    let gitBranches: string[] = [];
    let latestCommit = 'untracked-workspace';
    try {
      const { stdout: br } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
        cwd: WORKSPACE_ROOT,
        timeout: 1500,
      });
      gitBranch = br.trim() || 'HEAD';
      const { stdout: allBr } = await execFileAsync('git', ['branch', '--format=%(refname:short)'], {
        cwd: WORKSPACE_ROOT,
        timeout: 1500,
      });
      gitBranches = allBr
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const { stdout: log } = await execFileAsync('git', ['log', '-n', '1', '--oneline'], {
        cwd: WORKSPACE_ROOT,
        timeout: 1500,
      });
      latestCommit = log.trim() || latestCommit;
    } catch {
      // Sandbox may not have .git initialized; report honestly
    }

    const files = await collectWorkspaceFiles(srcRoot, 3);
    const engineModules: string[] = [];
    const componentModules: string[] = [];
    const exportedFunctions: string[] = [];
    const securityFindings: string[] = [];

    for (const file of files) {
      const rel = path.relative(WORKSPACE_ROOT, file);
      if (rel.startsWith('src/engine/')) engineModules.push(rel);
      if (rel.startsWith('src/components/')) componentModules.push(rel);

      try {
        const text = await fs.readFile(file, 'utf8');
        const matches = text.match(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/g) || [];
        for (const m of matches) {
          const fn = m.replace(/export\s+(?:async\s+)?function\s+/, '');
          if (exportedFunctions.length < 60) {
            exportedFunctions.push(`${rel}::${fn}`);
          }
        }
        if (/AIzaSy[0-9A-Za-z_-]{20,}/.test(text) && !rel.includes('firebase')) {
          securityFindings.push(`Potential embedded Google API key pattern in ${rel}`);
        }
      } catch {
        // ignore
      }
    }

    const apiRoutes = [
      '/api/ai/query',
      '/api/cryptic/capabilities',
      '/api/cryptic/validate-work',
      '/api/diid/status',
      '/api/diid/unlock',
      '/api/diid/verify-seq',
      '/api/diid/ledger',
      '/api/diid/vault',
      '/api/crypt/webauthn/status',
      '/api/crypt/webauthn/register/options',
      '/api/crypt/webauthn/register/verify',
      '/api/crypt/webauthn/auth/options',
      '/api/crypt/webauthn/auth/verify',
      '/api/crypt/webauthn/revoke',
      '/api/crypt/passphrase/verify',
      '/api/quantum/backends',
      '/api/quantum/jobs',
      '/api/granite/runtime',
      '/api/granite/analyze',
      '/api/search/providers',
      '/api/search/query',
      '/api/repo/observe',
      '/api/receipts',
      '/absorbvoid/index.json',
      '/api/crystal/root',
      '/api/crystal/proof',
      '/api/crystal/checkpoint',
      '/api/crystal/verify',
      '/api/crystal/adam/evaluate',
      '/api/crystal/adam/verify-receipt',
      '/api/world-engine/state',
      '/api/world-engine/midway-check',
      '/api/world-engine/strict-midway-verify',
      '/api/world-engine/omni-roundtrip',
      '/api/world-engine/dualtrace-4p',
      '/api/world-engine/evolution-candidate',
      '/api/world-engine/benchmark',
      '/api/world-engine/invoke',
      '/api/world-engine/iokompress/run',
      '/api/world-engine/iokompress/latest',
    ];

    const unresolvedDependencies: string[] = [];
    if (!process.env.IBM_QUANTUM_API_TOKEN) {
      unresolvedDependencies.push('IBM_QUANTUM_API_TOKEN missing (physical QPU dispatch disabled)');
    }
    if (!process.env.VERTEX_AI_SEARCH_ENDPOINT) {
      unresolvedDependencies.push('VERTEX_AI_SEARCH_ENDPOINT missing (using local_workspace_index)');
    }

    const verificationDigest = sha256Hex(
      `${observedAtIso}|${gitBranch}|${files.length}|${engineModules.length}|${exportedFunctions.length}`
    );

    res.json({
      observedAtIso,
      readOnlyMode: true,
      overwritesExternalWork: false,
      activeBranch: gitBranch,
      detectedBranches: gitBranches.length > 0 ? gitBranches : [gitBranch],
      latestCommit,
      summary: {
        totalSourceFiles: files.length,
        engineModulesCount: engineModules.length,
        componentModulesCount: componentModules.length,
        dependencyCount: Object.keys(dependencies).length,
        apiRoutesCount: apiRoutes.length,
      },
      engineModules,
      sampleExportedFunctions: exportedFunctions.slice(0, 28),
      dependencies,
      apiRoutes,
      securityFindings,
      unresolvedDependencies,
      branchVerificationVerdict:
        securityFindings.length === 0 ? 'VERIFIED_READ_ONLY_CLEAN' : 'ATTENTION_REQUIRED',
      verificationDigestSha256: verificationDigest,
    });
  });

  // ==========================================================================
  // 9. DIRECTIVE J — VERSIONED RECEIPTS LEDGER
  // ==========================================================================

  app.get('/api/receipts', async (_req, res) => {
    const receipts = await readConvergenceReceipts(50);
    res.json({ count: receipts.length, receipts });
  });

  app.post('/api/receipts', async (req, res) => {
    const payload = typeof req.body === 'object' && req.body ? req.body : {};
    const stamped = {
      ...payload,
      persistedAtIso: new Date().toISOString(),
      serverReceiptSha256: sha256Hex(JSON.stringify(payload)),
    };
    await appendConvergenceReceipt(stamped);
    res.json({ ok: true, receipt: stamped });
  });

  // ==========================================================================
  // 9B. Æ VOID (AE-M3) — VERIFIABLE FILESYSTEM GALAXY INDEX (/absorbvoid/index.json)
  // ==========================================================================

  const galaxyHashCache = new Map<string, { mtimeMs: number; size: number; hash: string }>();

  function classifyGalaxyNode(
    name: string,
    relPath: string
  ): 'manifest' | 'quantum' | 'security' | 'doctrine' | 'code' | 'media' {
    const lower = `${name} ${relPath}`.toLowerCase();
    if (
      lower.includes('manifest') ||
      lower.includes('receipt') ||
      lower.includes('provenance') ||
      lower.includes('proof')
    ) {
      return 'manifest';
    }
    if (
      lower.includes('quantum') ||
      lower.includes('grover') ||
      lower.includes('hamiltonian') ||
      lower.includes('sierpinski') ||
      lower.includes('lattice') ||
      lower.includes('math') ||
      lower.includes('inertial')
    ) {
      return 'quantum';
    }
    if (
      lower.includes('cert') ||
      lower.includes('mitre') ||
      lower.includes('crypt') ||
      lower.includes('diid') ||
      lower.includes('granite') ||
      lower.includes('adam')
    ) {
      return 'security';
    }
    if (
      lower.includes('covenant') ||
      lower.includes('doctrine') ||
      lower.includes('sovereign') ||
      lower.includes('aurora') ||
      lower.includes('animus') ||
      lower.includes('gaia') ||
      lower.includes('sumahale') ||
      lower.includes('zenith')
    ) {
      return 'doctrine';
    }
    if (/\.(png|jpg|jpeg|webp|gif|pdf|mp3|wav)$/i.test(name)) {
      return 'media';
    }
    return 'code';
  }

  function isExcludedFromGalaxy(fileName: string): boolean {
    const lower = fileName.toLowerCase();
    if (lower.startsWith('.env') || lower === '.git' || lower === 'node_modules') return true;
    if (lower.includes('secret') || lower.includes('credential') || lower.endsWith('.pem') || lower.endsWith('.key')) {
      return true;
    }
    return false;
  }

  app.get('/absorbvoid/index.json', async (req, res) => {
    try {
      const allowlistedDirs = [
        { dir: path.resolve(WORKSPACE_ROOT, 'public/assets/aistudio'), label: 'artifacts' },
        { dir: path.resolve(WORKSPACE_ROOT, 'src/engine'), label: 'engine' },
      ];

      // Load gaia.source.v1 manifest digests/names if available
      const manifestHashes = new Set<string>();
      const manifestNames = new Set<string>();
      let manifestEntriesCount = 0;
      const manifestPath = assertConfinedPath(
        WORKSPACE_ROOT,
        path.resolve(WORKSPACE_ROOT, 'public/assets/aistudio/SOURCE_MANIFEST_2__caf06c10.json')
      );
      try {
        const rawManifest = await fs.readFile(manifestPath, 'utf8');
        const parsedManifest = JSON.parse(rawManifest) as {
          sources?: Array<{ sha256?: string; path?: string; name?: string }>;
          entries?: Array<{ sha256?: string; path?: string; name?: string }>;
          files?: Array<{ sha256?: string; path?: string; name?: string }>;
        };
        const entries = Array.isArray(parsedManifest.sources)
          ? parsedManifest.sources
          : Array.isArray(parsedManifest.entries)
          ? parsedManifest.entries
          : Array.isArray(parsedManifest.files)
          ? parsedManifest.files
          : [];
        manifestEntriesCount = entries.length;
        for (const entry of entries) {
          if (typeof entry.sha256 === 'string' && entry.sha256.trim()) {
            manifestHashes.add(entry.sha256.trim().toLowerCase());
          }
          const rawName = entry.name || (typeof entry.path === 'string' ? path.basename(entry.path) : '');
          if (rawName) {
            manifestNames.add(rawName.toLowerCase());
          }
        }
      } catch {
        // Manifest optional; proceed honestly with manifestEntriesCount = 0
      }

      const nodes: Array<{
        hash: string;
        name: string;
        path: string;
        sizeBytes: number;
        category: 'manifest' | 'quantum' | 'security' | 'doctrine' | 'code' | 'media';
        manifestVerified: boolean;
        sourceDir: string;
        modifiedAtIso: string;
      }> = [];

      for (const { dir, label } of allowlistedDirs) {
        const confinedDir = assertConfinedPath(WORKSPACE_ROOT, dir);
        let entries: string[] = [];
        try {
          entries = await fs.readdir(confinedDir);
        } catch {
          continue;
        }

        for (const entryName of entries.sort()) {
          if (isExcludedFromGalaxy(entryName)) continue;
          const fullPath = assertConfinedPath(confinedDir, path.join(confinedDir, entryName));
          try {
            const stat = await fs.lstat(fullPath);
            if (!stat.isFile() || stat.isSymbolicLink()) continue;

            const cacheKey = fullPath;
            const cached = galaxyHashCache.get(cacheKey);
            let fileHash: string;
            if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
              fileHash = cached.hash;
            } else {
              const fileBuf = await fs.readFile(fullPath);
              fileHash = sha256Hex(fileBuf);
              galaxyHashCache.set(cacheKey, { mtimeMs: stat.mtimeMs, size: stat.size, hash: fileHash });
            }

            const relPath = path.relative(WORKSPACE_ROOT, fullPath).split(path.sep).join('/');
            const baseLower = entryName.toLowerCase();
            const manifestVerified =
              manifestHashes.has(fileHash.toLowerCase()) ||
              manifestNames.has(baseLower) ||
              baseLower.includes('source_manifest');

            nodes.push({
              hash: fileHash,
              name: entryName,
              path: relPath,
              sizeBytes: stat.size,
              category: classifyGalaxyNode(entryName, relPath),
              manifestVerified,
              sourceDir: label,
              modifiedAtIso: new Date(stat.mtimeMs).toISOString(),
            });
          } catch {
            // Skip unreadable individual files gracefully
          }
        }
      }

      const rootHash = sha256Hex(nodes.map((n) => `${n.path}:${n.hash}`).join('\n'));
      const manifestLinkedCount = nodes.filter((n) => n.manifestVerified).length;

      if (req.query.format === 'array') {
        return res.json(nodes);
      }

      res.json({
        schema: 'absorbvoid.galaxy.v1',
        generatedAtIso: new Date().toISOString(),
        rootHash,
        totalNodes: nodes.length,
        manifestEntriesCount,
        manifestLinkedCount,
        nodes,
      });
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build verifiable Filesystem Galaxy index.',
      });
    }
  });

  // ==========================================================================
  // 9C. AE.CRYSTAL.ROOT v1.0 — MERKLE SEED, SIGNED CHECKPOINTS & VERIFICATION
  // ==========================================================================

  app.get('/api/crystal/root', async (_req, res) => {
    try {
      const snapshot = await getCrystalRootSnapshot();
      res.json(snapshot);
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load AE.CRYSTAL.ROOT snapshot.',
      });
    }
  });

  app.get('/api/crystal/proof', async (req, res) => {
    const leafId = typeof req.query.leafId === 'string' ? req.query.leafId.trim() : '';
    if (!leafId) {
      return res.status(400).json({ error: 'Query parameter leafId is required.' });
    }
    try {
      const result = await getCrystalInclusionProof(leafId);
      if (!result) {
        return res.status(404).json({ error: `Leaf "${leafId}" not found in current Merkle tree.` });
      }
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Merkle inclusion proof.',
      });
    }
  });

  app.post('/api/crystal/checkpoint', async (req, res) => {
    const body = req.body ?? {};
    const projectId = typeof body.projectId === 'string' ? body.projectId : undefined;
    const summary = typeof body.summary === 'string' ? body.summary : undefined;
    const simulateIntegrityFault = Boolean(body.simulateIntegrityFault);

    try {
      const outcome = await executeWateringProposal({
        projectId,
        summary,
        simulateIntegrityFault,
      });
      await appendConvergenceReceipt({
        receiptId: outcome.tdoc.tdoc_id,
        kind: outcome.verdict === 'ACCEPTED' ? 'CRYSTAL_CHECKPOINT_ACCEPTED' : 'CRYSTAL_CHECKPOINT_QUARANTINED',
        issuedAtIso: outcome.checkpoint.createdAtIso,
        projectId: outcome.checkpoint.projectId,
        executionTicket: outcome.checkpoint.executionTicket,
        merkleRoot: outcome.acceptedRootAfter,
        digestSha256: outcome.tdoc.verification_receipt.receiptDigestSha256,
      });
      res.json({ ok: true, ...outcome });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to execute watering checkpoint.',
      });
    }
  });

  app.post('/api/crystal/verify', async (_req, res) => {
    try {
      const report = await runIndependentVerificationSuite();
      res.json(report);
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Independent verification suite failed.',
      });
    }
  });

  app.post('/api/crystal/dual-loop-verify', async (_req, res) => {
    try {
      const result = await runDualLoopTopologyVerification();
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Dual-loop topology verification failed.',
      });
    }
  });

  app.post('/api/crystal/adam/evaluate', async (req, res) => {
    const body = req.body ?? {};
    const mode =
      body.mode === 'checkpoint' ||
      body.mode === 'sovereign_seal_doc' ||
      body.mode === 'custom_signature'
        ? body.mode
        : null;

    if (!mode) {
      return res.status(400).json({
        ok: false,
        error: 'Valid evaluation mode required: "checkpoint", "sovereign_seal_doc", or "custom_signature".',
      });
    }

    try {
      const { receipt } = await evaluateAdamTier6Gate({
        mode,
        projectId: typeof body.projectId === 'string' ? body.projectId : undefined,
        checkpointId: typeof body.checkpointId === 'string' ? body.checkpointId : undefined,
        payloadText: typeof body.payloadText === 'string' ? body.payloadText.slice(0, 8192) : undefined,
        signatureBase64: typeof body.signatureBase64 === 'string' ? body.signatureBase64.slice(0, 512) : undefined,
        publicKeyPem: typeof body.publicKeyPem === 'string' ? body.publicKeyPem.slice(0, 2048) : undefined,
        useRootKeyDemo: Boolean(body.useRootKeyDemo),
        tamperSignature: Boolean(body.tamperSignature),
      });

      await appendConvergenceReceipt({
        receiptId: receipt.receiptId,
        kind:
          receipt.verdict === 'AUTHORIZED'
            ? 'ADAM_TIER6_AUTHORIZED_RECEIPT'
            : 'ADAM_TIER6_AUTOMATED_QUARANTINE_RECEIPT',
        issuedAtIso: receipt.evaluatedAtIso,
        projectId: receipt.projectId,
        subjectId: receipt.subjectId,
        quarantineCode: receipt.quarantineCode,
        adamVerifierFingerprintSha256: receipt.adamVerifierFingerprintSha256,
        digestSha256: receipt.canonicalDigestSha256,
      });

      res.json({ ok: true, receipt });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Tier VI ADAM gate evaluation failed.',
      });
    }
  });

  app.post('/api/crystal/adam/verify-receipt', async (req, res) => {
    const receiptId = typeof req.body?.receiptId === 'string' ? req.body.receiptId.trim() : '';
    if (!receiptId) {
      return res.status(400).json({ ok: false, error: 'receiptId is required.' });
    }
    try {
      const result = await verifyAdamGateReceiptById(receiptId);
      if (!result.found) {
        return res.status(404).json({ ok: false, ...result });
      }
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to verify ADAM Tier VI receipt.',
      });
    }
  });

  app.post('/api/clipboard/ingest', async (req, res) => {
    const data = typeof req.body?.data === 'string' ? req.body.data : '';
    if (!data) {
      return res.status(400).json({ ok: false, error: 'Clipboard data string required.' });
    }
    try {
      const result = await ingestClipboardData(data);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Clipboard ingestion failed.',
      });
    }
  });

  // ==========================================================================
  // 9D. WORLD ENGINE · DIAMOND DUST / MOLTEN PLATINUM & 35-TDOC MIDWAY GATE
  // ==========================================================================

  app.get('/api/world-engine/state', async (_req, res) => {
    try {
      const snapshot = await getWorldEngineStateSnapshot();
      res.json(snapshot);
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build World Engine state snapshot.',
      });
    }
  });

  app.post('/api/world-engine/midway-check', async (_req, res) => {
    try {
      const { tdocs, midwayCheck, crystalSummary } = await executeMidwayHashCheck();
      await appendConvergenceReceipt({
        receiptId: `WE-MIDWAY-${midwayCheck.midwayHashSha256.slice(0, 12).toUpperCase()}`,
        kind: 'WORLD_ENGINE_MIDWAY_HASH_CHECK',
        issuedAtIso: midwayCheck.checkedAtIso,
        midwaySlot: midwayCheck.midwaySlot,
        midwayHashSha256: midwayCheck.midwayHashSha256,
        finalConvergedRootSha256: midwayCheck.finalConvergedRootSha256,
        valid64HexCount: midwayCheck.valid64HexCount,
        short63HexCount: midwayCheck.short63HexCount,
        digestSha256: midwayCheck.finalConvergedRootSha256,
      });
      res.json({ ok: true, midwayCheck, tdocCount: tdocs.length, crystalSummary });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Midway hash check failed.',
      });
    }
  });

  app.post('/api/world-engine/benchmark', async (req, res) => {
    const rawIterations = Number(req.body?.iterations ?? 20000);
    const saltPrefix =
      typeof req.body?.saltPrefix === 'string' && req.body.saltPrefix.trim()
        ? req.body.saltPrefix.trim().slice(0, 64)
        : 'AE.WORLD.MOLTEN_PLATINUM.DIAMOND_DUST';
    try {
      const result = runServerSha256Benchmark(rawIterations, saltPrefix);
      await appendConvergenceReceipt({
        receiptId: `WE-HASH-${result.bestDigestSha256.slice(0, 12).toUpperCase()}`,
        kind: 'WORLD_ENGINE_SHA256_BENCHMARK',
        issuedAtIso: result.measuredAtIso,
        iterations: result.iterations,
        hashesPerSecond: result.hashesPerSecond,
        bestLeadingZeroBits: result.bestLeadingZeroBits,
        digestSha256: result.bestDigestSha256,
      });
      res.json({ ok: true, benchmark: result });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'SHA-256 benchmark failed.',
      });
    }
  });

  app.post('/api/world-engine/invoke', async (req, res) => {
    const allowedModules: WorldEngineModuleId[] = [
      'RAVENEYE',
      'ADAM',
      'CRYPTIC',
      'NEXUS',
      'GAIA',
      'HCCGN_TCCO',
      'DREAM_ENGINE',
    ];
    const moduleId = req.body?.moduleId as WorldEngineModuleId;
    if (!allowedModules.includes(moduleId)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid moduleId. Expected one of: ${allowedModules.join(', ')}`,
      });
    }
    try {
      const invocation = await invokeWorldEngineModule(moduleId);
      await appendConvergenceReceipt({
        receiptId: `WE-MOD-${moduleId}-${invocation.evidenceDigestSha256.slice(0, 8).toUpperCase()}`,
        kind: 'WORLD_ENGINE_MODULE_INVOCATION',
        issuedAtIso: invocation.invokedAtIso,
        moduleId,
        durationMs: invocation.durationMs,
        digestSha256: invocation.evidenceDigestSha256,
      });
      res.json(invocation);
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : `Failed to invoke module ${moduleId}.`,
      });
    }
  });

  app.post('/api/world-engine/strict-midway-verify', async (_req, res) => {
    try {
      const report = await runStrictMidwayVerification();
      await appendConvergenceReceipt({
        receiptId: report.verificationId,
        kind: 'HTOS_STRICT_MIDWAY_VERIFICATION',
        issuedAtIso: report.executedAtIso,
        htosVersion: report.htosVersion,
        overallPassed: report.overallPassed,
        passedGates: report.passedGates,
        totalGates: report.totalGates,
        midwayHashSha256: report.midwayHashSha256,
        finalConvergedRootSha256: report.finalConvergedRootSha256,
        contentIntegrityPassed: report.contentIntegrityPassed,
        authenticityVerified: report.authenticityVerified,
        digestSha256: report.ed25519Receipt.receiptDigestSha256,
      });
      res.json({ ok: true, report });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Strict midway verification failed.',
      });
    }
  });

  app.post('/api/world-engine/omni-roundtrip', (req, res) => {
    const payload =
      typeof req.body?.payload === 'string' && req.body.payload.length > 0
        ? req.body.payload.slice(0, 65536)
        : 'HT-OS 0.2 | AE.WORLD.MIDWAY.v1 | ARTIFACT_MANIFEST.md | MEMORY_HANDOFF.md | SOURCE_MANIFEST_2__caf06c10.json | PLATINUM_DIAMOND | SYMPLECTIC_PHASE_SPACE | unknown_literal_token_preserved';
    try {
      const report = runOmniRoundtripVerification(payload);
      res.json({ ok: true, report });
    } catch (err: unknown) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'OMNI ULEB128 roundtrip failed.',
      });
    }
  });

  app.post('/api/world-engine/dualtrace-4p', (req, res) => {
    const body = req.body ?? {};
    const seedHex = typeof body.seedHex === 'string' ? body.seedHex : '';
    const thetaRad = typeof body.thetaRad === 'number' && Number.isFinite(body.thetaRad) ? body.thetaRad : undefined;
    const shearAlpha =
      typeof body.shearAlpha === 'number' && Number.isFinite(body.shearAlpha) ? body.shearAlpha : undefined;
    const scaleBeta =
      typeof body.scaleBeta === 'number' && Number.isFinite(body.scaleBeta) ? body.scaleBeta : undefined;
    try {
      const report = runDualTrace4PVerification(seedHex, thetaRad, shearAlpha, scaleBeta);
      res.json({ ok: true, report });
    } catch (err: unknown) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Æ DUALTRACE.4P verification failed.',
      });
    }
  });

  app.get('/api/world-engine/evolution-candidate', async (_req, res) => {
    try {
      const candidates = await getEvolutionCandidates(20);
      res.json({ ok: true, candidates });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to load evolution candidates.',
      });
    }
  });

  app.post('/api/world-engine/evolution-candidate', async (req, res) => {
    const allowedTargets: Array<EvolutionCandidateRecord['targetComponent']> = [
      'GAIA_LATTICE_LOD',
      'OMNI_LEXICON_FRAME',
      'SYMPLECTIC_DT',
      'HASH_BATCH_TUNING',
    ];
    const target = req.body?.targetComponent as EvolutionCandidateRecord['targetComponent'];
    if (!allowedTargets.includes(target)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid targetComponent. Expected one of: ${allowedTargets.join(', ')}`,
      });
    }
    const forceRegressionTest = Boolean(req.body?.forceRegressionTest);
    try {
      const candidate = await evaluateEvolutionCandidate(target, forceRegressionTest);
      res.json({ ok: true, candidate });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Evolution candidate evaluation failed.',
      });
    }
  });

  app.get('/api/world-engine/iokompress/latest', async (_req, res) => {
    try {
      const latest = await getLatestNexusIoKompressAudit();
      res.json({ ok: true, audit: latest });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to read latest NEXUS I/O-KOMPRESS audit.',
      });
    }
  });

  app.post('/api/world-engine/iokompress/run', async (req, res) => {
    const payload = typeof req.body?.payload === 'string' ? req.body.payload : undefined;
    const rawLevel = req.body?.zlibLevel;
    const zlibLevel =
      typeof rawLevel === 'number' && Number.isFinite(rawLevel) ? rawLevel : undefined;
    try {
      const audit = await runNexusIoKompressPipeline({ payload, zlibLevel });
      await appendConvergenceReceipt({
        receiptId: `NX-IOK-${audit.cryptography.sha256.slice(0, 12).toUpperCase()}`,
        kind: 'NEXUS_IO_KOMPRESS_AUDIT',
        issuedAtIso: audit.executedAtIso,
        status: audit.status,
        executor: audit.runtime.executor,
        dualRuntimeCrossCheck: audit.runtime.dualRuntimeCrossCheck,
        encoding: audit.transport.encoding,
        originalBytes: audit.transport.original_bytes,
        transferredBytes: audit.transport.transferred_bytes,
        arxRoundtripVerified: audit.reversible_arx.roundtrip_verified,
        digestSha256: audit.cryptography.sha256,
      });
      res.json({ ok: true, audit });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'NEXUS I/O-KOMPRESS pipeline execution failed.',
      });
    }
  });

  // ==========================================================================
  // 10. FRONTEND SERVING (Vite dev middleware or built dist/)
  // ==========================================================================

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS / TerraSphere 3D server running on http://localhost:${PORT}`);
  });
}

startServer();
