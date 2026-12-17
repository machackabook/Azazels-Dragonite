// ============================================================================
// AE.CRYSTAL.ROOT v1.0 — CANONICAL SERIALIZATION, DOMAIN-SEPARATED MERKLE
// TREE, PROGRESSIVE TIER SCHEMA & INDEPENDENT BROWSER/NODE PROOF VERIFIER
// ============================================================================

export type CrystalBranchName = 'source' | 'algorithm' | 'tdoc' | 'runtime';

export type CrystalTierLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type CrystalTierStatus = 'PASSED' | 'GATED_PENDING' | 'BLOCKED';

export interface CrystalTierAssessment {
  tier: CrystalTierLevel;
  code: string;
  title: string;
  scope: string;
  status: CrystalTierStatus;
  inheritedFrom: CrystalTierLevel | null;
  evidenceSummary: string;
  checks: Array<{
    label: string;
    passed: boolean;
    detail: string;
  }>;
}

export interface CrystalMerkleLeaf {
  leafId: string;
  branch: CrystalBranchName;
  path: string;
  contentSha256: string;
  sizeBytes: number;
  version: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface CrystalMerkleProofStep {
  side: 'left' | 'right';
  hash: string;
}

export interface CrystalInclusionProof {
  treeSchema: 'ae.crystal.merkle.sha256.domain-sep.v1';
  branch: CrystalBranchName;
  leaf: CrystalMerkleLeaf;
  leafCanonicalJson: string;
  leafHash: string;
  branchProof: CrystalMerkleProofStep[];
  branchRoot: string;
  topLevelProof: CrystalMerkleProofStep[];
  merkleRoot: string;
}

export interface CrystalGenesisManifest {
  schema: 'ae.crystal.root.v1';
  rootId: 'AE.CRYSTAL.ROOT';
  policyVersion: string;
  treeSchema: 'ae.crystal.merkle.sha256.domain-sep.v1';
  signatureAlgorithm: 'Ed25519';
  createdAtIso: string;
  publicKeyPem: string;
  publicKeyFingerprintSha256: string;
  invariant: string;
  trustFormula: string;
  doctrine: {
    boundary: string;
    capacity: string;
    correctness: string;
  };
  genesisDigestSha256: string;
  genesisSignatureBase64: string;
}

export interface CrystalCheckpoint {
  schema: 'ae.crystal.checkpoint.v1';
  version: number;
  checkpointId: string;
  projectId: string;
  parentRootHash: string | null;
  genesisDigestSha256: string;
  treeSchema: 'ae.crystal.merkle.sha256.domain-sep.v1';
  merkleRoot: string;
  branchRoots: Record<CrystalBranchName, string>;
  branchCounts: Record<CrystalBranchName, number>;
  leafCount: number;
  executionTicket: string;
  createdAtIso: string;
  signerFingerprintSha256: string;
  signatureBase64: string;
  status: 'ACCEPTED' | 'QUARANTINED';
  summary: string;
}

export interface CrystalTDocRecord {
  tdoc_id: string;
  parent_tdoc: string | null;
  project_id: string;
  source_merkle_root: string;
  algorithm_manifest: {
    algorithms: string[];
    digestSha256: string;
  };
  execution_ticket: string;
  environment_manifest: {
    runtime: string;
    platform: string;
    nodeVersion: string;
    shellProfile: string;
  };
  verification_receipt: {
    verdict: 'ACCEPTED' | 'QUARANTINED';
    checkedAtIso: string;
    checksPassed: number;
    checksTotal: number;
    reason: string;
    receiptDigestSha256: string;
  };
  result_merkle_root: string;
  signature: string;
}

export interface AdamAuditFinding {
  code: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';
  line: number | null;
  message: string;
  remediation: string;
}

export interface AdamGateCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface AdamGateReceipt {
  schema: 'ae.crystal.adam.tier6.receipt.v1';
  receiptId: string;
  tier: 6;
  evaluationMode: 'checkpoint' | 'sovereign_seal_doc' | 'custom_signature';
  verdict: 'AUTHORIZED' | 'QUARANTINED';
  quarantineCode: string | null;
  subjectId: string;
  subjectLabel: string;
  subjectSha256: string;
  projectId: string;
  evaluatedAtIso: string;
  rootGenesisDigestSha256: string;
  acceptedMerkleRoot: string;
  rootSignerFingerprintSha256: string;
  adamVerifierId: 'ADAM.TIER6.INDEPENDENT.VERIFIER';
  adamVerifierFingerprintSha256: string;
  keySeparationVerified: boolean;
  signatureValidation: {
    algorithm: 'Ed25519';
    valid: boolean;
    signerKeyFingerprintSha256: string | null;
    reason: string;
  };
  checks: AdamGateCheck[];
  findings: AdamAuditFinding[];
  canonicalDigestSha256: string;
  adamSignatureBase64: string;
}

export interface AdamGateStateSummary {
  verifierId: 'ADAM.TIER6.INDEPENDENT.VERIFIER';
  publicKeyPem: string;
  publicKeyFingerprintSha256: string;
  keySeparatedFromRoot: boolean;
  totalReceipts: number;
  authorizedCount: number;
  quarantinedCount: number;
  sovereignSealArtifact: {
    assetUrl: string;
    workspacePath: string;
    present: boolean;
    sha256: string | null;
    sizeBytes: number;
    lineCount: number;
    previewLines: string[];
    findings: AdamAuditFinding[];
  };
}

export interface CrystalVerificationCheckResult {
  id: string;
  category: 'canonical' | 'merkle' | 'signature' | 'lineage' | 'quarantine' | 'tier' | 'adam_tier6';
  name: string;
  passed: boolean;
  durationMs: number;
  detail: string;
}

export interface CrystalVerificationReport {
  verifiedAtIso: string;
  overallPassed: boolean;
  passedCount: number;
  totalCount: number;
  totalDurationMs: number;
  checks: CrystalVerificationCheckResult[];
  receiptSha256: string;
}

export interface CrystalRootSnapshot {
  genesis: CrystalGenesisManifest;
  latestAcceptedCheckpoint: CrystalCheckpoint;
  checkpoints: CrystalCheckpoint[];
  tdocLedger: CrystalTDocRecord[];
  leaves: CrystalMerkleLeaf[];
  tiers: CrystalTierAssessment[];
  adamGate: AdamGateStateSummary;
  adamReceipts: AdamGateReceipt[];
  roadmap: Array<{
    version: string;
    deliverable: string;
    completionCondition: string;
    status: 'IMPLEMENTED_VERIFIED' | 'PARTIAL_FOUNDATION' | 'NOT_YET_IMPLEMENTED';
  }>;
}

export const CRYSTAL_DOMAIN_LEAF_PREFIX = 'AE.CRYSTAL.LEAF.v1';
export const CRYSTAL_DOMAIN_NODE_PREFIX = 'AE.CRYSTAL.NODE.v1';
export const CRYSTAL_DOMAIN_BRANCH_ROOT_PREFIX = 'AE.CRYSTAL.BRANCH.v1';
export const CRYSTAL_DOMAIN_TREE_ROOT_PREFIX = 'AE.CRYSTAL.ROOT.v1';
export const CRYSTAL_BRANCH_ORDER: readonly CrystalBranchName[] = [
  'source',
  'algorithm',
  'tdoc',
  'runtime',
] as const;

export const CRYSTAL_FOUNDATIONAL_INVARIANT =
  'No project inherits trust merely by existing beneath the root.';

export const CRYSTAL_TRUST_FORMULA =
  'Trust = Authenticated Lineage + Verified Dependencies + Authorized Execution + Independent Evidence';

export const CRYSTAL_DOCTRINE = {
  boundary: 'Nothing executes beyond its time.',
  capacity: 'Nothing claims capacity without measurement.',
  correctness: 'Nothing claims correctness without verification.',
} as const;

// ============================================================================
// DETERMINISTIC CANONICAL SERIALIZATION (RFC-8785-style sorted-key UTF-8 JSON)
// ============================================================================

export function canonicalSerialize(value: unknown): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'number') {
    if (!Number.isFinite(value as number)) {
      throw new Error('Canonical serialization rejects non-finite numbers (NaN/Infinity).');
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (t === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item === undefined ? null : item)).join(',')}]`;
  }
  if (t === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const pairs = keys.map((k) => `${JSON.stringify(k)}:${canonicalSerialize(record[k])}`);
    return `{${pairs.join(',')}}`;
  }
  throw new Error(`Unsupported type in canonicalSerialize: ${t}`);
}

// ============================================================================
// BROWSER-SAFE INDEPENDENT SHA-256 VERIFIER (Web Crypto API)
// ============================================================================

export async function sha256HexBrowser(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digestBuf = await crypto.subtle.digest('SHA-256', bytes);
  const arr = Array.from(new Uint8Array(digestBuf));
  return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeLeafHashBrowser(
  branch: CrystalBranchName,
  leaf: CrystalMerkleLeaf
): Promise<{ canonicalJson: string; hash: string }> {
  const canonicalJson = canonicalSerialize(leaf);
  const hash = await sha256HexBrowser(`${CRYSTAL_DOMAIN_LEAF_PREFIX}\0${branch}\0${canonicalJson}`);
  return { canonicalJson, hash };
}

export async function computeNodeHashBrowser(
  domain: string,
  leftHash: string,
  rightHash: string
): Promise<string> {
  return sha256HexBrowser(`${CRYSTAL_DOMAIN_NODE_PREFIX}\0${domain}\0${leftHash}\0${rightHash}`);
}

export async function computeBranchWrapperHashBrowser(
  branch: CrystalBranchName,
  branchRoot: string
): Promise<string> {
  return sha256HexBrowser(`${CRYSTAL_DOMAIN_BRANCH_ROOT_PREFIX}\0${branch}\0${branchRoot}`);
}

/**
 * Independently verifies a full two-level (leaf -> branchRoot -> merkleRoot)
 * inclusion proof strictly in browser Web Crypto without trusting the server.
 */
export async function verifyInclusionProofIndependently(
  proof: CrystalInclusionProof,
  expectedMerkleRoot: string,
  leafOverride?: CrystalMerkleLeaf
): Promise<{
  valid: boolean;
  recomputedLeafHash: string;
  recomputedBranchRoot: string;
  recomputedMerkleRoot: string;
  failureReason: string | null;
}> {
  const leafToCheck = leafOverride ?? proof.leaf;
  const { hash: recomputedLeafHash } = await computeLeafHashBrowser(proof.branch, leafToCheck);

  let current = recomputedLeafHash;
  for (const step of proof.branchProof) {
    current =
      step.side === 'left'
        ? await computeNodeHashBrowser(proof.branch, step.hash, current)
        : await computeNodeHashBrowser(proof.branch, current, step.hash);
  }
  const recomputedBranchRoot = current;

  // Lift branch root into the 4-branch top-level Merkle root
  let topCurrent = await computeBranchWrapperHashBrowser(proof.branch, recomputedBranchRoot);
  for (const step of proof.topLevelProof) {
    topCurrent =
      step.side === 'left'
        ? await computeNodeHashBrowser(CRYSTAL_DOMAIN_TREE_ROOT_PREFIX, step.hash, topCurrent)
        : await computeNodeHashBrowser(CRYSTAL_DOMAIN_TREE_ROOT_PREFIX, topCurrent, step.hash);
  }
  const recomputedMerkleRoot = topCurrent;

  const branchOk = recomputedBranchRoot === proof.branchRoot;
  const rootOk = recomputedMerkleRoot === expectedMerkleRoot;
  const valid = branchOk && rootOk;

  let failureReason: string | null = null;
  if (!branchOk) {
    failureReason = `Branch root mismatch (computed ${recomputedBranchRoot.slice(0, 12)} vs claimed ${proof.branchRoot.slice(0, 12)}).`;
  } else if (!rootOk) {
    failureReason = `Merkle root mismatch (computed ${recomputedMerkleRoot.slice(0, 12)} vs accepted ${expectedMerkleRoot.slice(0, 12)}).`;
  }

  return {
    valid,
    recomputedLeafHash,
    recomputedBranchRoot,
    recomputedMerkleRoot,
    failureReason,
  };
}

export function unsignedAdamReceiptBody(
  receipt: Omit<AdamGateReceipt, 'canonicalDigestSha256' | 'adamSignatureBase64'>
) {
  return {
    schema: receipt.schema,
    receiptId: receipt.receiptId,
    tier: receipt.tier,
    evaluationMode: receipt.evaluationMode,
    verdict: receipt.verdict,
    quarantineCode: receipt.quarantineCode,
    subjectId: receipt.subjectId,
    subjectLabel: receipt.subjectLabel,
    subjectSha256: receipt.subjectSha256,
    projectId: receipt.projectId,
    evaluatedAtIso: receipt.evaluatedAtIso,
    rootGenesisDigestSha256: receipt.rootGenesisDigestSha256,
    acceptedMerkleRoot: receipt.acceptedMerkleRoot,
    rootSignerFingerprintSha256: receipt.rootSignerFingerprintSha256,
    adamVerifierId: receipt.adamVerifierId,
    adamVerifierFingerprintSha256: receipt.adamVerifierFingerprintSha256,
    keySeparationVerified: receipt.keySeparationVerified,
    signatureValidation: receipt.signatureValidation,
    checks: receipt.checks,
    findings: receipt.findings,
  };
}

function spkiPemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Independently verifies an ADAM Tier VI Authorization or Quarantine Receipt
 * in the browser using Web Crypto SHA-256 and Ed25519 SPKI verification.
 */
export async function verifyAdamReceiptInBrowser(
  receipt: AdamGateReceipt,
  adamPublicKeyPem: string
): Promise<{
  digestMatches: boolean;
  recomputedDigestSha256: string;
  ed25519Supported: boolean;
  ed25519Valid: boolean | null;
  detail: string;
}> {
  const canonical = canonicalSerialize(unsignedAdamReceiptBody(receipt));
  const recomputedDigestSha256 = await sha256HexBrowser(`AE.CRYSTAL.ADAM.TIER6.v1\0${canonical}`);
  const digestMatches = recomputedDigestSha256 === receipt.canonicalDigestSha256;

  try {
    const key = await crypto.subtle.importKey(
      'spki',
      spkiPemToArrayBuffer(adamPublicKeyPem),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const sigBuf = base64ToArrayBuffer(receipt.adamSignatureBase64);
    const msgBuf = new TextEncoder().encode(canonical);
    const valid = await crypto.subtle.verify('Ed25519', key, sigBuf, msgBuf);
    return {
      digestMatches,
      recomputedDigestSha256,
      ed25519Supported: true,
      ed25519Valid: valid,
      detail:
        digestMatches && valid
          ? 'Browser Web Crypto confirmed both SHA-256 canonical digest and independent ADAM Ed25519 signature.'
          : !digestMatches
          ? 'Canonical SHA-256 digest mismatch detected in browser.'
          : 'Ed25519 signature rejected by browser Web Crypto.',
    };
  } catch {
    return {
      digestMatches,
      recomputedDigestSha256,
      ed25519Supported: false,
      ed25519Valid: null,
      detail: digestMatches
        ? 'Browser SHA-256 digest matched; Web Crypto Ed25519 unavailable in this browser runtime (server Ed25519 verification still active).'
        : 'Canonical SHA-256 digest mismatch detected in browser.',
    };
  }
}

