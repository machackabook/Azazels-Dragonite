export type NavSection =
  | 'overview'
  | 'adb'
  | 'desktop'
  | 'enclave'
  | 'cli'
  | 'policies';

export type OperatorRole = 'SuperAdmin' | 'DeviceEngineer' | 'Auditor';

export interface OperatorSession {
  username: string;
  role: OperatorRole;
  gatewayEndpoint: string;
  token: string; // Held strictly in memory
}

export type DevicePlatform = 'Android' | 'Apple' | 'Windows';
export type DeviceTransport = 'WebUSB' | 'Wireless-ADB' | 'Gateway-Relay';
export type DeviceAuthState = 'Pending' | 'Authorized' | 'Quarantined';
export type OptimizationProfile = 'Balanced' | 'Performance' | 'Low-Power';

export interface EndpointDevice {
  id: string;
  name: string;
  model: string;
  platform: DevicePlatform;
  osVersion: string;
  transport: DeviceTransport;
  serial: string;
  ipAddress: string;
  port: number;
  rsaFingerprint: string;
  authState: DeviceAuthState;
  trustScope: 'Once' | 'Always' | 'None';
  cacheSizeMb: number;
  storageUsedPct: number;
  ramUsagePct: number;
  batteryPct: number;
  autoCleanEnabled: boolean;
  cleanIntervalMin: number;
  optimizationProfile: OptimizationProfile;
  usbDebuggingEnabled: boolean;
  wirelessAdbActive: boolean;
  lastCleanedAt: string | null;
  lastSeen: string;
}

export type DesktopOsTarget = 'macOS-OCLP' | 'Android-AOSP' | 'Windows-WDK';
export type DesktopStatus = 'Stopped' | 'Provisioning' | 'Running' | 'Updating';

export interface KextModule {
  id: string;
  name: string;
  version: string;
  latestVersion: string;
  enabled: boolean;
  purpose: string;
}

export interface OclpConfig {
  oclpVersion: string;
  latestOclpVersion: string;
  smbiosModel: string;
  targetMacOs: string;
  sipDisabled: boolean;
  amfiAllowBeta: boolean;
  secureBootModel: 'Default' | 'Disabled' | 'j137';
  rootPatchesApplied: boolean;
  graphicsAcceleration: string;
  wifiPatchEnabled: boolean;
  lastPatchedAt: string | null;
  kexts: KextModule[];
}

export interface DesktopPackage {
  id: string;
  name: string;
  version: string;
  latestVersion: string;
  category: 'Patcher' | 'SDK' | 'Driver' | 'Kernel';
  installed: boolean;
  sizeMb: number;
}

export interface CloudDesktopInstance {
  id: string;
  name: string;
  osTarget: DesktopOsTarget;
  status: DesktopStatus;
  region: string;
  cpuCores: number;
  ramGb: number;
  diskGb: number;
  desktopUrl: string;
  activeAppPreview: string;
  oclpConfig?: OclpConfig;
  packages: DesktopPackage[];
  lastDeployedAt: string | null;
}

export type MountProtocol = 'WebDAV' | 'SMB3' | 'SFTP';

export interface EnclaveFile {
  id: string;
  name: string;
  path: string;
  folder: string;
  sizeBytes: number;
  classification: 'Confidential' | 'Restricted' | 'Internal';
  updatedAt: string;
  lockedByDlp: boolean;
}

export interface EnclaveDriveState {
  mountProtocol: MountProtocol;
  mountUri: string;
  driveLabel: string;
  localMountPoint: string;
  mounted: boolean;
  encryptionCipher: string;
  quotaGb: number;
  usedGb: number;
  readOnlyMode: boolean;
  files: EnclaveFile[];
}

export interface DlpAndAccessPolicy {
  activeRole: OperatorRole;
  usbPassthrough: boolean;
  wirelessAdbAllowed: boolean;
  clipboardSync: boolean;
  allowFileDownload: boolean;
  allowDesktopUpdates: boolean;
  enforceWatermark: boolean;
  requireRsaPrompt: boolean;
  quarantineOnViolation: boolean;
  maxUploadMb: number;
  blockedExtensions: string[];
  auditRetentionDays: number;
}

export type LogChannel = 'ADB' | 'CLI' | 'Gateway' | 'OCLP' | 'DLP';
export type LogSeverity = 'Info' | 'Warn' | 'Blocked';

export interface EndpointLogEntry {
  id: string;
  timestamp: string;
  endpointId: string;
  endpointName: string;
  channel: LogChannel;
  severity: LogSeverity;
  message: string;
}

export interface RsaAuthPrompt {
  id: string;
  deviceId: string;
  deviceName: string;
  transport: DeviceTransport;
  rsaFingerprint: string;
  sourceAddress: string;
  requestedAt: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warn' | 'error';
}

export interface WorkspaceSnapshot {
  devices: EndpointDevice[];
  desktops: CloudDesktopInstance[];
  enclave: EnclaveDriveState;
  policy: DlpAndAccessPolicy;
  logs: EndpointLogEntry[];
  pendingPrompts: RsaAuthPrompt[];
}
