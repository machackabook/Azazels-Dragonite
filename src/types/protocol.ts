export interface ProtocolLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'cmd' | 'success' | 'warning' | 'warn' | 'error' | 'phase';
  message: string;
  phase?: string;
}

export interface SimulatedPacket {
  id: string;
  timestamp: string;
  source: string;
  destination: string;
  port: number;
  protocol: string;
  action?: 'BLOCKED' | 'PASSED' | 'ALLOWED' | 'DIVERTED' | string;
  verdict: 'BLOCKED' | 'PASSED' | 'ALLOWED' | 'DIVERTED' | string;
  serviceDescription?: string;
  matchedRule?: string;
  ruleMatched?: string;
  reason?: string;
  bytes?: number;
}

export interface HostTelemetry {
  hostname: string;
  osName: string;
  autonomyIndex: number;
  isolationStatus: 'SOVEREIGN_ISOLATED' | 'AIR_GAPPED' | 'CONNECTED';
  firewallState: 'ENFORCING' | 'PERMISSIVE' | 'DISABLED';
  cryptStatus: 'MOUNTED_SECURE' | 'LOCKED' | 'UNINITIALIZED';
  blockedTelemetryCount: number;
}

export interface CryptState {
  isCreated: boolean;
  isMounted: boolean;
  sizeMb: number;
  mountPoint: string;
  encryptionAlgorithm: string;
  lastMountedAt?: string;
  allocatedBytes: number;
  virtualFilesCount: number;
  checksum: string;
}

export interface CryptConfig {
  bundleName: string;
  fileSystem: string;
  filesystem?: string;
  sizeMb: number;
  bundleSize?: string;
  encryptionType?: string;
  passphrase?: string;
}

export interface FirewallRule {
  id: string;
  name?: string;
  action: 'block' | 'divert' | 'allow' | 'pass';
  target?: string;
  destination?: string;
  protocol?: string;
  isActive: boolean;
  isCustom?: boolean;
  raw: string;
  comment?: string;
}

export interface VaultFile {
  id: string;
  name: string;
  size: number;
  type?: string;
  encrypted?: boolean;
  classification:
    | 'TOP_SECRET'
    | 'TOP SECRET'
    | 'AUTONOMOUS CORE'
    | 'RESTRICTED'
    | 'CONFIDENTIAL'
    | 'ARCHIVAL';
  updatedAt?: string;
  createdAt?: string;
  checksum?: string;
  contentSummary?: string;
  content?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  description: string;
  stars: number;
  forks: number;
  language: string;
  updatedAt: string;
  htmlUrl: string;
  isSovereignProtected: boolean;
}

export interface GitHubCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}
