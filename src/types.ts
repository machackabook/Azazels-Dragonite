// ============================================================================
// UNIFIED APPLICATION TYPES — TERRASPHERE 3D + SWARM MESH + OMNI APPSTORE
// ============================================================================

// --- Swarm / Golden Army Types ---
export type NodeState = 'active' | 'jammed' | 'disabled' | 'reconfiguring';
export type NodeType = 'scout' | 'heavy' | 'sentinel' | 'relay';
export type OSImage = 'aegis' | 'chronos' | 'titan' | 'spectre';

export interface OSMetadata {
  id: OSImage;
  name: string;
  kernel: string;
  shieldBonus: number;
  recoverySpeed: number;
  speedBonus: number;
  rangeBonus: number;
  desc: string;
}

export interface ArmyNode {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: NodeState;
  battery: number;
  shield: number;
  maxShield: number;
  type: NodeType;
  connections: string[];
  lastPing: number;
  signalQuality: Record<string, number>;
  osImage?: OSImage;
  osFlashing?: boolean;
  osFlashProgress?: number;
}

export interface SingularityState {
  x: number;
  y: number;
  mass: number;
  resonance: number;
  pulseRadius: number;
  pulseActive: boolean;
  pulseProgress: number;
  autoHookEnabled: boolean;
  autoHookParameters: {
    gravityTrigger: 'dispersion' | 'manual';
    resonanceTrigger: 'threat' | 'manual';
    autoPulseThreshold: number;
  };
}

export interface JammingZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  intensity: number;
}

export interface NetworkPacket {
  id: string;
  // Swarm fields (optional for TerraSphere compatibility)
  sourceId?: string;
  targetId?: string;
  progress?: number;
  speed?: number;
  type?: 'data' | 'ping' | 'heal' | 'recon';
  // TerraSphere diagnostic packet fields
  timestamp?: string;
  sourceNode?: string;
  destNode?: string;
  protocol?: string;
  lengthBytes?: number;
  latencyMs?: number;
  checksumValid?: boolean;
  payloadSnippet?: string;
  flag?: 'NORMAL' | 'RETRY' | 'CORRUPTED' | 'CONGESTION' | string;
}

export interface ProbePingPulse {
  nodeId: string;
  distance: number;
  latency: number;
  quality: 'fast' | 'medium' | 'degraded';
  progress: number;
}

export interface DiagnosticProbe {
  id: string;
  name: string;
  x: number;
  y: number;
  range: number;
  pulseRadius: number;
  pulseActive: boolean;
  lastPingTime: number;
  pings: ProbePingPulse[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  type: 'info' | 'alert' | 'success' | 'warning';
  message: string;
}

export type HardeningMode = 'standard' | 'frequency_hopping' | 'cryptographic_healing' | 'plasma_shield';
export type SwarmGovernanceState = 'MANUAL_COMMAND' | 'AUTONOMOUS_GOVERNANCE';

export interface AutonomousDecision {
  id: string;
  timestamp: string;
  domain: 'TRAJECTORY' | 'HARDENING' | 'DEFENSE';
  summary: string;
  detail: string;
}

export interface SimulationPreset {
  name: string;
  description: string;
  formation: 'orbit' | 'shield_wall' | 'scatter' | 'arrowhead';
  hardening: HardeningMode;
  nodeCount: number;
}

// --- TerraSphere 3D / Geospatial / Telemetry Types ---
export type ViewMode = 'globe' | 'street' | 'indoor' | 'orbit';
export type GlobeBaseLayer = 'satellite' | 'topographic' | 'night_lights';

export interface MarkerItem {
  id: string;
  name: string;
  category: 'poi' | 'custom' | 'trailcam' | 'emergency' | 'friend' | string;
  lat: number;
  lng: number;
  altitude: number;
  plusCode: string;
  details: string;
  color: string;
}

export interface FriendUser {
  id: string;
  name: string;
  callsign: string;
  role: string;
  avatarColor: string;
  lat: number;
  lng: number;
  altitude: number;
  plusCode: string;
  currentFloor?: number;
  roomName?: string;
  isSharing: boolean;
  lastPing: string;
  status: 'active' | 'exploring' | 'stationary' | 'offline';
  batteryPct: number;
  privacyLevel: 'exact' | 'approx' | 'hidden';
}

export interface EmergencyIncident {
  id: string;
  title: string;
  type: 'traffic_accident' | 'wildfire' | 'seismic' | 'medical' | 'weather' | string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  lat: number;
  lng: number;
  plusCode: string;
  reportedTime: string;
  status: 'active' | 'responding' | 'contained' | 'resolved';
  etaMinutes: number;
  description: string;
  unitsDispatched: string[];
  trafficImpact: 'none' | 'lane_closed' | 'road_blocked' | 'full_detour' | string;
  evacuationZoneRadiusKm: number;
}

export interface DisasterWarning {
  id: string;
  title: string;
  type: 'wildfire' | 'severe_storm' | 'seismic' | 'flood' | string;
  severity: 'advisory' | 'warning' | 'emergency';
  radiusKm: number;
  center: [number, number];
  evacuationRoute: string;
  issuedAt: string;
  instructions: string;
  shelterLocations: Array<{
    name: string;
    plusCode: string;
    capacity: number;
  }>;
}

export interface TrafficSegment {
  id: string;
  roadName: string;
  congestionLevel: 'free_flow' | 'moderate' | 'heavy' | 'closed';
  avgSpeedKmh: number;
  speedLimitKmh: number;
  startCoord: [number, number];
  endCoord: [number, number];
  closureReason?: string;
  incidentId?: string;
}

export interface TrailCam {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  plusCode: string;
  status: 'online' | 'alert' | 'warning' | 'offline';
  temperature: number;
  humidity: number;
  smokeLevelPpm: number;
  windSpeed: number;
  fireRiskScore: number;
  feedMode: 'visible' | 'thermal_ir' | 'motion_track' | string;
  detections: string[];
}

export interface NetworkTelemetry {
  nodeId: string;
  region: string;
  lat: number;
  lng: number;
  latencyMs: number;
  jitterMs: number;
  packetLossPct: number;
  throughputMbps: number;
  rssiDb: number;
  hardwareTempC: number;
  status: 'healthy' | 'degraded' | 'critical';
  activeRemedy: string | null;
  hardware: {
    batteryHealthPct: number;
    txPowerDbm: number;
    freqDriftPpm: number;
    vswr: number;
    voltageV: number;
    ambientNoiseFloorDbm: number;
    uptimeHours: number;
  };
}

export interface HeatmapAlertRule {
  id: string;
  name: string;
  metric: 'latency' | 'packetLoss' | 'hardwareTemp' | 'vswr' | string;
  threshold: number;
  severity: 'info' | 'warning' | 'critical';
  autoRemedyEnabled: boolean;
  remedyAction: string;
}

export interface AutomatedRemedyLog {
  id: string;
  timestamp: string;
  triggerCondition: string;
  actionTaken: string;
  result: 'resolved' | 'monitoring' | 'failed';
  nodeId: string;
}

export interface UserProfile {
  uuid: string;
  plusCode: string;
  callsign: string;
  displayName: string;
  role: string;
  avatarColor: string;
  bio: string;
  joinedDate: string;
  privacySetting: 'public' | 'friends_only' | 'stealth' | 'stealth_ghost';
  stealthExpiresAt: string | number | null;
  shareAltitude: boolean;
  sharePrecision: 'exact' | 'approx' | 'city';
  friendPermissions: Record<string, 'exact' | 'approx' | 'hidden'>;
}

export interface WeatherData {
  city: string;
  lat: number;
  lng: number;
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  windDirection: string;
  pressure: number;
  uvIndex: number;
  aqi: number;
  precipitationProbability: number;
}

export interface NewsBulletin {
  id: string;
  headline: string;
  source: string;
  timestamp: string;
  category: 'seismic' | 'wildfire' | 'geonav' | 'network' | string;
  severity: 'advisory' | 'urgent' | 'flash';
  geoTag: string;
  content: string;
}

export interface GpsBreadcrumb {
  id: string;
  lat: number;
  lng: number;
  altitude: number;
  timestamp: string;
  speedKmh: number;
  plusCode: string;
  accuracyM: number;
}

export interface GnssStatus {
  constellations: string[];
  satellitesLocked: number;
  hdop: number;
  precisionM: number;
  elevationAngle: number;
  lockType: string;
}

export interface GoogleHomeAutomationRule {
  id: string;
  name: string;
  triggerType: 'proximity_arrival' | 'proximity_departure' | 'hazard_alert' | string;
  targetDevice: string;
  actionPayload: string;
  enabled: boolean;
  lastTriggered: string | null;
}

export interface ImdfFloor {
  level: number;
  name: string;
  elevationM?: number;
  zones?: string[];
}

export interface ElevationProfilePoint {
  distanceKm: number;
  distanceMiles: number;
  elevationM: number;
  elevationFt: number;
  lat: number;
  lng: number;
  slopePct: number;
  terrainType: string;
}

export interface ElevationProfileData {
  pointA: { lat: number; lng: number; altitude: number; label: string };
  pointB: { lat: number; lng: number; altitude: number; label: string };
  totalDistanceKm: number;
  totalDistanceMiles: number;
  bearingDeg: number;
  bearingCardinal: string;
  peakElevationM: number;
  peakElevationFt: number;
  peakDistanceKm: number;
  peakCoordinate: { lat: number; lng: number };
  minElevationM: number;
  minElevationFt: number;
  minDistanceKm: number;
  minCoordinate: { lat: number; lng: number };
  elevationGainM: number;
  elevationLossM: number;
  avgSlopePct: number;
  maxUphillSlopePct: number;
  maxDownhillSlopePct: number;
  ruggednessClass: string;
  estimatedHikeHours: number;
  points: ElevationProfilePoint[];
}

export interface OmniWebApplet {
  id: string;
  name: string;
  domain: string;
  category: 'fitness' | 'productivity' | 'media' | 'geospatial' | 'social' | 'smarthome' | string;
  iconUrl: string;
  iconBg: string;
  description: string;
  authorizedWithGoogle: boolean;
  userEmail: string;
  scopes: string[];
  lastAccessed: string;
  appUrl: string;
  isInstalled: boolean;
  httpdfsMountedPath: string;
  badge?: string;
}

export interface HttpDfsFileNode {
  name: string;
  path: string;
  type: 'directory' | 'file';
  sizeBytes?: number;
  lastModified: string;
  contentSnippet?: string;
  children?: HttpDfsFileNode[];
}

export interface GoogleCoFactTelemetry {
  accountEmail: string;
  verifiedIdentity: boolean;
  coFactsCount: number;
  lastSyncTimestamp: string;
  syncedFriendsCount: number;
  activeGnssBeacons: number;
  geodeticElevationM: number;
  sessionTokenHash: string;
  oauthScopes: string[];
}
