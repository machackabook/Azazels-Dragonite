/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header, ActiveTab } from './components/Header';
import { ProtocolRunner } from './components/ProtocolRunner';
import { CryptManager } from './components/CryptManager';
import { AirGapFirewall } from './components/AirGapFirewall';
import { CoaxialVisualizer } from './components/CoaxialVisualizer';
import { MerkleSparseEngine } from './components/MerkleSparseEngine';
import { StratumVerifier } from './components/StratumVerifier';
import { DragonTerminal } from './components/DragonTerminal';
import { DocumentRecreator } from './components/DocumentRecreator';
import { MitreNavigator } from './components/MitreNavigator';
import { GaiaTripaneSuite } from './components/GaiaTripaneSuite';
import { NetworkTaskManager } from './components/NetworkTaskManager';
import { DiidHiiSWorkspace } from './components/DiidHiiSWorkspace';

import { 
  HostTelemetry, 
  CryptConfig, 
  CryptState, 
  FirewallRule, 
  VaultFile, 
  ProtocolLogEntry, 
  SimulatedPacket 
} from './types/protocol';

import { 
  INITIAL_TELEMETRY, 
  DEFAULT_FIREWALL_RULES, 
  INITIAL_VAULT_FILES, 
  generateSimulatedPacket 
} from './services/sovereignProtocol';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('remote_session') ? 'firewall' : 'diid';
  });

  // Core Host Telemetry
  const [telemetry, setTelemetry] = useState<HostTelemetry>(INITIAL_TELEMETRY);

  // Crypt Configuration & State
  const [cryptConfig, setCryptConfig] = useState<CryptConfig>({
    bundleName: 'Pandora',
    bundleSize: '1TB',
    encryptionType: 'AES-256',
    filesystem: 'APFS',
    targetPath: '~/Desktop/Pandora',
    passphrase: 'nexus-master-key-sovereign-seal-2026',
  });

  const [cryptState, setCryptState] = useState<CryptState>({
    isCreated: false,
    isMounted: false,
    mountPoint: '/Volumes/Pandora',
    allocatedBytes: 124 * 1024 * 1024, // 124 MB initial APFS block allocation
    maxSizeBytes: 1024 * 1024 * 1024 * 1024, // 1 TB
    virtualFilesCount: INITIAL_VAULT_FILES.length,
    checksum: 'a89c201e74f09cb9f3237a892b109cf932187b64',
  });

  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>(INITIAL_VAULT_FILES);

  // Firewall Rules & Packet Stream
  const [rules, setRules] = useState<FirewallRule[]>(DEFAULT_FIREWALL_RULES);
  const [packetStream, setPacketStream] = useState<SimulatedPacket[]>([]);

  // Orchestrator Logs
  const [logs, setLogs] = useState<ProtocolLogEntry[]>([
    {
      id: 'log-init',
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      message: 'Nexus Defense Control Deck & 1:1 DIID HiiS Sentinel initialized.',
      phase: 'INIT',
    },
    {
      id: 'log-doc',
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      message: 'Loaded specifications from Document 137451921129154222 & SO(2) R(θ)² pipeline.',
      phase: 'INIT',
    },
  ]);

  const addLog = (entry: Omit<ProtocolLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: ProtocolLogEntry = {
      ...entry,
      id: 'log-' + Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
    };
    setLogs((prev) => [...prev, newEntry]);
  };

  // Continuous background packet inspection ticker (runs without halting)
  useEffect(() => {
    const isFirewallActive = telemetry.firewallState === 'ENFORCING';
    const interval = setInterval(() => {
      const pkt = generateSimulatedPacket(rules, isFirewallActive);
      setPacketStream((prev) => [pkt, ...prev.slice(0, 49)]);

      if (pkt.verdict === 'block') {
        setTelemetry((prev) => ({
          ...prev,
          blockedTelemetryCount: prev.blockedTelemetryCount + 1,
        }));
      }
    }, 1800);

    return () => clearInterval(interval);
  }, [rules, telemetry.firewallState]);

  // Handler: Crypt Created & Mounted
  const handleCryptCreated = () => {
    setCryptState((prev) => ({
      ...prev,
      isCreated: true,
      isMounted: true,
      lastMountedAt: new Date().toLocaleTimeString(),
    }));
  };

  const handleMountToggle = () => {
    setCryptState((prev) => {
      const nextMounted = !prev.isMounted;
      setTelemetry((t) => ({
        ...t,
        cryptStatus: nextMounted ? 'MOUNTED_SECURE' : 'LOCKED',
      }));
      addLog({
        level: nextMounted ? 'success' : 'warn',
        message: nextMounted
          ? `The Crypt mounted at ${prev.mountPoint}. AES-256 APFS storage active.`
          : 'The Crypt unmounted and locked. Storage keys purged from active RAM.',
        phase: 'PHASE 1',
      });
      return { ...prev, isMounted: nextMounted };
    });
  };

  // Handler: Firewall Engaged
  const handleFirewallEngaged = () => {
    setTelemetry((prev) => ({
      ...prev,
      firewallState: 'ENFORCING',
      isolationStatus: 'SOVEREIGN_ISOLATED',
    }));
  };

  const handleToggleFirewall = () => {
    const willEnforce = telemetry.firewallState !== 'ENFORCING';
    setTelemetry((prev) => ({
      ...prev,
      firewallState: willEnforce ? 'ENFORCING' : 'DISABLED',
      isolationStatus: willEnforce ? 'SOVEREIGN_ISOLATED' : 'VULNERABLE',
      autonomyIndex: willEnforce ? 95 : 45,
    }));
    addLog({
      level: willEnforce ? 'success' : 'warn',
      message: willEnforce
        ? '[pfctl -e] Packet Filter active. Default deny enforced on DragoniOS.'
        : '[pfctl -d] Packet Filter disabled. Ingress/Egress restrictions removed.',
      phase: 'PHASE 2',
    });
  };

  // Turbo Instant Execution
  const handleTurboExecute = () => {
    setCryptState((prev) => ({
      ...prev,
      isCreated: true,
      isMounted: true,
    }));
    setTelemetry({
      ...telemetry,
      physicalLink: 'VERIFIED',
      isolationStatus: 'SOVEREIGN_ISOLATED',
      autonomyIndex: 100,
      firewallState: 'ENFORCING',
      cryptStatus: 'MOUNTED_SECURE',
      blockedTelemetryCount: telemetry.blockedTelemetryCount + 15,
    });
    addLog({
      level: 'phase',
      message: '[TURBO] Rapid execution initiated across all phases...',
      phase: 'INIT',
    });
    addLog({
      level: 'success',
      message: '[SUCCESS] The Crypt (Pandora.sparsebundle) architected and mounted.',
      phase: 'PHASE 1',
    });
    addLog({
      level: 'success',
      message: '[SUCCESS] Packet Filter (pfctl) loaded. com.apple telemetry severed.',
      phase: 'PHASE 2',
    });
    addLog({
      level: 'success',
      message: 'PROTOCOL SOVEREIGN SEAL COMPLETE. DragoniOS operating autonomously.',
      phase: 'SYSTEM',
    });
  };

  // Failsafe Reset
  const handleEmergencyReset = () => {
    setCryptState((prev) => ({
      ...prev,
      isMounted: false,
    }));
    setTelemetry({
      ...telemetry,
      isolationStatus: 'VULNERABLE',
      autonomyIndex: 25,
      firewallState: 'DISABLED',
      cryptStatus: 'UNINITIALIZED',
    });
    addLog({
      level: 'warn',
      message: '[FAILSAFE] Emergency reset executed. Firewall deactivated and Crypt locked.',
      phase: 'SYSTEM',
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-black">
      {/* Top Header & Telemetry Badges */}
      <Header
        telemetry={telemetry}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onTurboExecute={handleTurboExecute}
        onEmergencyReset={handleEmergencyReset}
      />

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {activeTab === 'diid' && (
          <DiidHiiSWorkspace addLog={addLog} />
        )}

        {activeTab === 'runner' && (
          <ProtocolRunner
            telemetry={telemetry}
            setTelemetry={setTelemetry}
            cryptConfig={cryptConfig}
            onCryptCreated={handleCryptCreated}
            onFirewallEngaged={handleFirewallEngaged}
            logs={logs}
            addLog={addLog}
            onReset={handleEmergencyReset}
          />
        )}

        {activeTab === 'crypt' && (
          <CryptManager
            config={cryptConfig}
            setConfig={setCryptConfig}
            state={cryptState}
            setState={setCryptState}
            vaultFiles={vaultFiles}
            setVaultFiles={setVaultFiles}
            telemetry={telemetry}
            setTelemetry={setTelemetry}
            onMountToggle={handleMountToggle}
            addLog={addLog}
          />
        )}

        {activeTab === 'firewall' && (
          <AirGapFirewall
            rules={rules}
            setRules={setRules}
            packetStream={packetStream}
            telemetry={telemetry}
            setTelemetry={setTelemetry}
            onToggleFirewall={handleToggleFirewall}
            addLog={addLog}
          />
        )}

        {activeTab === 'mitre' && (
          <MitreNavigator />
        )}

        {activeTab === 'gaia' && (
          <GaiaTripaneSuite />
        )}

        {activeTab === 'tasks' && (
          <NetworkTaskManager />
        )}

        {activeTab === 'coaxial' && (
          <CoaxialVisualizer />
        )}

        {activeTab === 'merkle' && (
          <MerkleSparseEngine />
        )}

        {activeTab === 'stratum' && (
          <StratumVerifier />
        )}

        {activeTab === 'terminal' && (
          <DragonTerminal
            telemetry={telemetry}
            setTelemetry={setTelemetry}
            cryptState={cryptState}
            setCryptState={setCryptState}
            cryptConfig={cryptConfig}
            rules={rules}
            vaultFiles={vaultFiles}
            onTriggerProtocol={(mode) => {
              if (mode === 'fast') handleTurboExecute();
              else setActiveTab('runner');
            }}
            addLog={addLog}
          />
        )}

        {activeTab === 'recreator' && (
          <DocumentRecreator />
        )}
      </main>

      {/* Persistent Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 py-3 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-[11px] font-mono text-slate-500 gap-2">
          <div className="flex items-center gap-3">
            <span>DRAGONIOS SOVEREIGN SEAL</span>
            <span>•</span>
            <span>DIID 1:1 HiiS & R(θ)² PIPELINE</span>
            <span>•</span>
            <span className="text-cyan-400">UNBOUNDED 8MB SPARSEBUNDLE</span>
          </div>
          <div>
            NEXUS PROTOCOL ARCHITECTURE v4.2 • AUTONOMOUS SECURITY HOST
          </div>
        </div>
      </footer>
    </div>
  );
}
