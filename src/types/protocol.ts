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
}

export interface CryptConfig {
  bundleName: string;
  fileSystem: string;
  sizeMb: number;
}

export interface FirewallRule {
  id: string;
  name: string;
  action: 'block' | 'divert' | 'allow';
  destination: string;
  protocol: string;
  isActive: boolean;
  raw: string;
}

export interface VaultFile {
  id: string;
  name: string;
  size: number;
  classification: 'TOP_SECRET' | 'RESTRICTED' | 'CONFIDENTIAL' | 'ARCHIVAL';
  updatedAt: string;
  content: string;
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
