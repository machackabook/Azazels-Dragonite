/**
 * Types for Protocol: Sovereign Seal (DragoniOS Host Security Engine)
 */

export type ProtocolPhase = 'idle' | 'announcing' | 'crypt_creation' | 'airgap_isolation' | 'complete' | 'failed';

export interface ProtocolLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'phase' | 'success' | 'warn' | 'error' | 'cmd';
  message: string;
  phase?: 'INIT' | 'PHASE 1' | 'PHASE 2' | 'SYSTEM';
}

export interface CryptConfig {
  bundleName: string;
  bundleSize: string;
  encryptionType: 'AES-128' | 'AES-256';
  filesystem: 'APFS' | 'HFS+';
  targetPath: string;
  passphrase?: string;
}

export interface CryptState {
  isCreated: boolean;
  isMounted: boolean;
  mountPoint: string;
  allocatedBytes: number;
  maxSizeBytes: number;
  virtualFilesCount: number;
  checksum: string;
  lastMountedAt?: string;
}

export interface FirewallRule {
  id: string;
  raw: string;
  action: 'block' | 'pass';
  direction?: 'in' | 'out' | 'any';
  protocol?: 'tcp' | 'udp' | 'icmp' | 'any';
  target: string;
  port?: string;
  comment: string;
  isActive: boolean;
  isCustom?: boolean;
}

export interface SimulatedPacket {
  id: string;
  timestamp: string;
  source: string;
  destination: string;
  port: number | string;
  protocol: 'TCP' | 'UDP' | 'ICMP';
  verdict: 'pass' | 'block';
  matchedRule: string;
  serviceDescription: string;
}

export interface VaultFile {
  id: string;
  name: string;
  size: number;
  type: string;
  encrypted: boolean;
  checksum: string;
  createdAt: string;
  classification: 'TOP SECRET' | 'RESTRICTED' | 'OPERATIONAL' | 'AUTONOMOUS CORE';
  contentSummary?: string;
}

export interface HostTelemetry {
  hostname: string;
  osName: string;
  physicalLink: 'CONNECTED' | 'DISCONNECTED' | 'VERIFIED';
  isolationStatus: 'VULNERABLE' | 'PARTIAL' | 'SOVEREIGN_ISOLATED';
  autonomyIndex: number; // 0 - 100%
  firewallState: 'DISABLED' | 'ENABLED' | 'ENFORCING';
  cryptStatus: 'UNINITIALIZED' | 'LOCKED' | 'MOUNTED_SECURE';
  activeConnectionsCount: number;
  blockedTelemetryCount: number;
  cpuLoad: number;
  memoryUsage: number;
}
