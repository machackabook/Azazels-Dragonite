// ============================================================================
// Æ VOID MORPHING ENGINE (AE-M3) — MODULAR LIVING OS KERNEL & GALAXY GRAPH
// ============================================================================

export type VoidMode = 'IDLE' | 'GALAXY' | 'PORTAL' | 'STEP_AUDIT';
export type VoidSecurityState = 'STABLE' | 'ELEVATED' | 'AUDITING';
export type VoidPlaybackMode = 'live' | 'slow' | 'paused';
export type VoidNodeCategory = 'manifest' | 'quantum' | 'security' | 'doctrine' | 'code' | 'media';

export const GATE_INSCRIPTION = {
  title: 'GOD at the Gate',
  lines: [
    'May ADAM act with evidence.',
    'May EVE verify without fear.',
    'May the Ledger remember without distortion.',
  ],
} as const;

export interface VoidGalaxyLink {
  id: string; // Full SHA-256 digest
  label: string;
  data: string; // Workspace-relative path
  sizeBytes: number;
  category: VoidNodeCategory;
  manifestVerified: boolean;
  sourceDir: string;
  modifiedAtIso: string;
  // Deterministic normalized galaxy coordinates (-1..1) derived from SHA-256
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  orbitRadius: number;
  orbitAngle: number;
}

export interface VoidGalaxyResponse {
  schema: string;
  generatedAtIso: string;
  rootHash: string;
  totalNodes: number;
  manifestEntriesCount: number;
  manifestLinkedCount: number;
  nodes: Array<{
    hash: string;
    name: string;
    path: string;
    sizeBytes?: number;
    category?: VoidNodeCategory;
    manifestVerified?: boolean;
    sourceDir?: string;
    modifiedAtIso?: string;
  }>;
}

export interface VoidPulsePacket {
  id: string;
  sourceId: string;
  sourceLabel: string;
  targetId: string;
  targetLabel: string;
  progress: number; // 0.0 -> 0.66 -> midpoint exchange (0.33) -> 0.0
  phase: 'outbound' | 'midpoint_exchange' | 'returning' | 'settled';
  payloadDigest: string;
  createdAtMs: number;
  exchangedAtMs: number | null;
  settledAtMs: number | null;
}

export interface VoidPulseReceipt {
  id: string;
  packetId: string;
  timestampIso: string;
  clockMs: number;
  sourceLabel: string;
  targetLabel: string;
  handoffRule: '0.66 -> 0.33';
  payloadDigest: string;
}

export interface VoidEarthState {
  status: 'idle' | 'acquiring' | 'locked' | 'denied' | 'unavailable';
  lat: number;
  lng: number;
  accuracyM: number | null;
  updatedAtIso: string | null;
  errorMessage: string | null;
}

export interface VoidState {
  entropy: number;
  pulse: number;
  mode: VoidMode;
  links: VoidGalaxyLink[];
  audioEnergy: number;
  threat: number;
  securityState: VoidSecurityState;
  clockMs: number;
  playbackMode: VoidPlaybackMode;
  stepIncrementMs: number;
  stepCount: number;
  rootHash: string | null;
  manifestEntriesCount: number;
  manifestLinkedCount: number;
}

export interface SpatialEntity {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
}

export interface AbsorbedModule {
  name: string;
  title: string;
  version: string;
  summary: string;
  active: boolean;
  capabilities: string[];
  telemetry: Record<string, string | number | boolean>;
  onStep?: (dtMs: number, state: VoidState) => void;
}

export interface LocalBridgeState {
  url: string;
  status: 'idle' | 'connecting' | 'connected' | 'offline' | 'error';
  lastMessageAtIso: string | null;
  messagesReceived: number;
  lastError: string | null;
}

export const CATEGORY_COLORS: Record<VoidNodeCategory, string> = {
  manifest: '#38bdf8', // Ice cyan
  quantum: '#a78bfa',  // Violet
  security: '#34d399', // Emerald
  doctrine: '#f59e0b', // Amber
  code: '#94a3b8',     // Slate
  media: '#f472b6',    // Rose
};

const CATEGORY_RING_RADII: Record<VoidNodeCategory, number> = {
  manifest: 0.24,
  quantum: 0.38,
  security: 0.50,
  doctrine: 0.62,
  code: 0.74,
  media: 0.84,
};

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function hexSliceToUnit(hex: string, start: number, len: number): number {
  const slice = hex.slice(start, start + len);
  const parsed = parseInt(slice || '0', 16);
  const max = Math.pow(16, len) - 1;
  return max > 0 ? parsed / max : 0;
}

export function buildDeterministicGalaxyLinks(
  rawNodes: VoidGalaxyResponse['nodes']
): VoidGalaxyLink[] {
  return rawNodes.map((node, index) => {
    const hash = typeof node.hash === 'string' && node.hash.length >= 16 ? node.hash : `${index.toString(16).padStart(16, '0')}`;
    const category: VoidNodeCategory = node.category ?? 'code';
    const baseRadius = CATEGORY_RING_RADII[category] ?? 0.65;
    const radialJitter = (hexSliceToUnit(hash, 0, 4) - 0.5) * 0.14;
    const orbitRadius = Math.max(0.14, Math.min(0.90, baseRadius + radialJitter));
    const orbitAngle = hexSliceToUnit(hash, 4, 6) * Math.PI * 2;
    const zDepth = (hexSliceToUnit(hash, 10, 4) - 0.5) * 0.6;

    return {
      id: hash,
      label: node.name,
      data: node.path,
      sizeBytes: typeof node.sizeBytes === 'number' ? node.sizeBytes : 0,
      category,
      manifestVerified: Boolean(node.manifestVerified),
      sourceDir: node.sourceDir ?? 'artifacts',
      modifiedAtIso: node.modifiedAtIso ?? new Date().toISOString(),
      x: Math.cos(orbitAngle) * orbitRadius,
      y: Math.sin(orbitAngle) * orbitRadius,
      z: zDepth,
      vx: 0,
      vy: 0,
      orbitRadius,
      orbitAngle,
    };
  });
}

export async function fetchFilesystemGalaxy(): Promise<{
  links: VoidGalaxyLink[];
  rootHash: string;
  generatedAtIso: string;
  manifestEntriesCount: number;
  manifestLinkedCount: number;
}> {
  const response = await fetch('/absorbvoid/index.json', {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Galaxy index request failed (HTTP ${response.status})`);
  }
  const payload = (await response.json()) as VoidGalaxyResponse | VoidGalaxyResponse['nodes'];
  if (Array.isArray(payload)) {
    const links = buildDeterministicGalaxyLinks(payload);
    return {
      links,
      rootHash: links[0]?.id ?? 'unverified',
      generatedAtIso: new Date().toISOString(),
      manifestEntriesCount: 0,
      manifestLinkedCount: links.filter((l) => l.manifestVerified).length,
    };
  }
  const links = buildDeterministicGalaxyLinks(Array.isArray(payload.nodes) ? payload.nodes : []);
  return {
    links,
    rootHash: payload.rootHash || 'unverified',
    generatedAtIso: payload.generatedAtIso || new Date().toISOString(),
    manifestEntriesCount: payload.manifestEntriesCount ?? 0,
    manifestLinkedCount: payload.manifestLinkedCount ?? links.filter((l) => l.manifestVerified).length,
  };
}

// ============================================================================
// OS.field — Spatial Attraction Physics & OS.absorb Modular Registry
// ============================================================================

export class VoidOperatingKernel {
  public readonly modules = new Map<string, AbsorbedModule>();

  public readonly field = {
    /**
     * Pulls an entity smoothly toward a target zone with deterministic dtMs stepping.
     */
    attract(
      device: SpatialEntity,
      zone: { x: number; y: number },
      strength = 0.08,
      dtMs = 2
    ): { dx: number; dy: number; distance: number } {
      const dx = zone.x - device.x;
      const dy = zone.y - device.y;
      const distance = Math.hypot(dx, dy);
      const stepFactor = Math.min(1, (dtMs / 1000) * strength * 12);
      device.x += dx * stepFactor;
      device.y += dy * stepFactor;
      if (typeof device.vx === 'number') device.vx = dx * stepFactor;
      if (typeof device.vy === 'number') device.vy = dy * stepFactor;
      return { dx, dy, distance };
    },
  };

  public absorb(name: string, module: Omit<AbsorbedModule, 'name'>): AbsorbedModule {
    const record: AbsorbedModule = {
      ...module,
      name,
    };
    this.modules.set(name, record);
    return record;
  }

  public setModuleActive(name: string, active: boolean): boolean {
    const mod = this.modules.get(name);
    if (!mod) return false;
    mod.active = active;
    return true;
  }

  public getModules(): AbsorbedModule[] {
    return Array.from(this.modules.values());
  }

  public step(dtMs: number, state: VoidState): void {
    for (const mod of this.modules.values()) {
      if (mod.active && mod.onStep) {
        mod.onStep(dtMs, state);
      }
    }
  }
}

export function createInitialVoidKernel(): VoidOperatingKernel {
  const kernel = new VoidOperatingKernel();

  kernel.absorb('oracle', {
    title: 'Oracle Admittance Monitor',
    version: '1.0.0',
    summary: 'Monitors AE-M3 entropy, threat posture, and manifest provenance alignment under the Creed of Admittance.',
    active: true,
    capabilities: ['entropy-audit', 'threat-guard', 'provenance-check'],
    telemetry: {
      posture: 'STABLE',
      verifiedLinks: 0,
      entropy: 0.42,
    },
    onStep: (_dtMs, state) => {
      const mod = kernel.modules.get('oracle');
      if (!mod) return;
      const posture: VoidSecurityState =
        state.threat >= 0.55
          ? 'ELEVATED'
          : state.playbackMode === 'paused'
          ? 'AUDITING'
          : 'STABLE';
      state.securityState = posture;
      mod.telemetry = {
        posture,
        verifiedLinks: state.manifestLinkedCount,
        entropy: Number(state.entropy.toFixed(3)),
        threat: Number(state.threat.toFixed(3)),
      };
    },
  });

  kernel.absorb('earth', {
    title: 'Earth Geolocation & Portal Bridge',
    version: '1.0.0',
    summary: 'Binds browser Geolocation coordinates to a procedural Earth portal and routes live targets into TerraSphere 3D.',
    active: false,
    capabilities: ['geolocation', 'procedural-earth-portal', 'terrasphere-handoff'],
    telemetry: {
      coords: '37.7749°N, 122.4194°W',
      portal: 'STANDBY',
    },
  });

  kernel.absorb('omniava', {
    title: 'OmniAva Harmonic Field',
    version: '1.0.0',
    summary: 'Drives gentle orbital precession and OS.field spatial attraction vectors across the Filesystem Galaxy.',
    active: true,
    capabilities: ['orbital-precession', 'field-attraction', 'harmonic-pulse'],
    telemetry: {
      angularVelRadS: 0.045,
      pulseEnvelope: 0,
    },
    onStep: (dtMs, state) => {
      const tSec = state.clockMs / 1000;
      const pulseVal = 0.5 + 0.5 * Math.sin(tSec * 1.4 + state.audioEnergy * 5.0);
      state.pulse = pulseVal;
      const mod = kernel.modules.get('omniava');
      if (mod) {
        mod.telemetry = {
          angularVelRadS: Number((0.03 + state.entropy * 0.08).toFixed(4)),
          pulseEnvelope: Number(pulseVal.toFixed(3)),
          stepMs: dtMs,
        };
      }
    },
  });

  return kernel;
}

// ============================================================================
// MIDPOINT PULSE PACKET ROUTER (0.66 -> 0.33 payload exchange)
// ============================================================================

export function createPulsePacket(
  source: VoidGalaxyLink,
  target: VoidGalaxyLink,
  clockMs: number
): VoidPulsePacket {
  const shortA = source.id.slice(0, 8);
  const shortB = target.id.slice(0, 8);
  return {
    id: `PLS-${shortA.slice(0, 4).toUpperCase()}-${Math.floor(clockMs).toString(16).toUpperCase()}`,
    sourceId: source.id,
    sourceLabel: source.label,
    targetId: target.id,
    targetLabel: target.label,
    progress: 0.0,
    phase: 'outbound',
    payloadDigest: `${shortA}::${shortB}`,
    createdAtMs: clockMs,
    exchangedAtMs: null,
    settledAtMs: null,
  };
}

/**
 * Advances active pulse packets by exact dtMs.
 * When an outbound packet reaches progress >= 0.66, it executes the midpoint
 * payload exchange (reflecting progress to 0.33 and emitting a receipt) before
 * returning smoothly to 0.0.
 */
export function advancePulsePackets(
  packets: VoidPulsePacket[],
  dtMs: number,
  clockMs: number
): { packets: VoidPulsePacket[]; newReceipts: VoidPulseReceipt[] } {
  const newReceipts: VoidPulseReceipt[] = [];
  const ratePerSec = 0.42; // ~1.57s to reach 0.66 in live mode, exact 0.00084 per 2ms step
  const delta = (dtMs / 1000) * ratePerSec;

  const updated: VoidPulsePacket[] = [];
  for (const pkt of packets) {
    if (pkt.phase === 'settled') {
      continue;
    }

    if (pkt.phase === 'outbound') {
      const nextProgress = pkt.progress + delta;
      if (nextProgress >= 0.66) {
        const exchanged: VoidPulsePacket = {
          ...pkt,
          progress: 0.33,
          phase: 'returning',
          exchangedAtMs: clockMs,
        };
        updated.push(exchanged);
        newReceipts.push({
          id: `RCP-${pkt.id}-${Math.floor(clockMs)}`,
          packetId: pkt.id,
          timestampIso: new Date().toISOString(),
          clockMs,
          sourceLabel: pkt.sourceLabel,
          targetLabel: pkt.targetLabel,
          handoffRule: '0.66 -> 0.33',
          payloadDigest: pkt.payloadDigest,
        });
      } else {
        updated.push({ ...pkt, progress: nextProgress });
      }
    } else if (pkt.phase === 'returning') {
      const nextProgress = pkt.progress - delta;
      if (nextProgress <= 0) {
        updated.push({
          ...pkt,
          progress: 0,
          phase: 'settled',
          settledAtMs: clockMs,
        });
      } else {
        updated.push({ ...pkt, progress: nextProgress });
      }
    }
  }

  return { packets: updated, newReceipts };
}

// ============================================================================
// OPT-IN LOOPBACK WEBSOCKET TELEMETRY BRIDGE VALIDATION
// ============================================================================

export function validateLoopbackBridgeUrl(rawUrl: string): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a local WebSocket URL such as ws://localhost:7777.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      return { ok: false, error: 'Bridge URL must use ws:// or wss:// protocol.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]') {
      return {
        ok: false,
        error: 'Bridge connections are restricted to loopback hosts (localhost / 127.0.0.1).',
      };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, error: 'Malformed WebSocket URL.' };
  }
}

export interface SanitizedBridgeTelemetry {
  entropy?: number;
  audioEnergy?: number;
  threat?: number;
  securityState?: VoidSecurityState;
}

export function sanitizeBridgePayload(rawData: string): SanitizedBridgeTelemetry | null {
  try {
    const parsed = JSON.parse(rawData) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const out: SanitizedBridgeTelemetry = {};
    if (typeof parsed.entropy === 'number' && Number.isFinite(parsed.entropy)) {
      out.entropy = clamp01(parsed.entropy);
    }
    if (typeof parsed.audioEnergy === 'number' && Number.isFinite(parsed.audioEnergy)) {
      out.audioEnergy = clamp01(parsed.audioEnergy);
    } else if (typeof parsed.audio === 'number' && Number.isFinite(parsed.audio)) {
      out.audioEnergy = clamp01(parsed.audio);
    }
    if (typeof parsed.threat === 'number' && Number.isFinite(parsed.threat)) {
      out.threat = clamp01(parsed.threat);
    }
    if (
      parsed.securityState === 'STABLE' ||
      parsed.securityState === 'ELEVATED' ||
      parsed.securityState === 'AUDITING'
    ) {
      out.securityState = parsed.securityState;
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

export function buildStreetViewExternalUrl(lat: number, lng: number): string {
  const safeLat = Number.isFinite(lat) ? lat.toFixed(6) : '0';
  const safeLng = Number.isFinite(lng) ? lng.toFixed(6) : '0';
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${safeLat},${safeLng}`;
}
