export type NodeState = 'active' | 'jammed' | 'disabled' | 'reconfiguring';

export type NodeType = 'scout' | 'heavy' | 'sentinel' | 'relay';

export type OSImage = 'aegis' | 'chronos' | 'titan' | 'spectre';

export interface OSMetadata {
  id: OSImage;
  name: string;
  kernel: string;
  shieldBonus: number; // e.g., multiplier (1.0 = baseline)
  recoverySpeed: number; // multiplier for shield self-repair rate
  speedBonus: number; // multiplier
  rangeBonus: number; // multiplier
  desc: string;
}

export interface ArmyNode {
  id: string;
  name: string;
  x: number; // 0 to 100 representing percentage of canvas size
  y: number; // 0 to 100 representing percentage of canvas size
  vx: number; // velocity x
  vy: number; // velocity y
  state: NodeState;
  battery: number; // percentage
  shield: number; // current shield points
  maxShield: number; // maximum shield capacity based on type and OS Image
  type: NodeType;
  connections: string[]; // Connected Node IDs
  lastPing: number; // Timestamp
  signalQuality: Record<string, number>; // Map of targetNodeId -> signal strength (0 to 1)
  osImage?: OSImage; // Current flashed OS
  osFlashing?: boolean; // Is OS being flashed currently
  osFlashProgress?: number; // 0 to 100
}

export interface SingularityState {
  x: number; // center of canvas (50)
  y: number; // center of canvas (50)
  mass: number; // 1 to 10 (gravitational pull strength)
  resonance: number; // frequency/energy level
  pulseRadius: number; // radius of active pulse
  pulseActive: boolean;
  pulseProgress: number; // 0 to 1
  autoHookEnabled: boolean; // Auto Hook Toggle
  autoHookParameters: {
    gravityTrigger: 'dispersion' | 'manual'; // Auto scale gravity based on mesh dispersion
    resonanceTrigger: 'threat' | 'manual'; // Auto scale resonance based on jamming zones
    autoPulseThreshold: number; // 0 to 100, auto-pulse when resilience drops below this (0 = disabled)
  };
}

export interface JammingZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  intensity: number; // 0 to 1
}

export interface NetworkPacket {
  id: string;
  sourceId: string;
  targetId: string;
  progress: number; // 0 to 1
  speed: number;
  type: 'data' | 'ping' | 'heal' | 'recon';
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
