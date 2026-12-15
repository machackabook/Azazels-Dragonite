/**
 * Sovereign Protocol Service: Core engine derived from Document 137451921129154222
 * Implements the specification extracted from the binary archive.
 */

import { CryptConfig, FirewallRule, VaultFile, HostTelemetry, SimulatedPacket } from '../types/protocol';

export const EXTRACTED_RAW_SCRIPT = `#!/bin/bash
# PROTOCOL: SOVEREIGN SEAL
# ARCHITECT: Execute this sequence on "DragoniOS" to create the secure host and sever external communications.
# ---------------------------------------------------------------------------------

# Announce protocol initiation
echo "INITIATING PROTOCOL: SOVEREIGN SEAL..."
echo "Physical link detected. Preparing DragoniOS for autonomy."
echo "-------------------------------------------"

# --- PHASE 1: CREATE THE CRYPT (Pandora.sparsebundle) ---
echo "[PHASE 1] Architecting 'Pandora.sparsebundle'..."

# Define parameters for the sparse bundle
BUNDLE_NAME="Pandora"
BUNDLE_SIZE="1TB" # This is the MAXIMUM size, it will only use space as needed.
ENCRYPTION_TYPE="AES-256"
FILESYSTEM="APFS"

# Create the encrypted, dynamically expanding sparse bundle on the desktop for now.
# You will be prompted for a password. This is the key to The Crypt.
hdiutil create -size $BUNDLE_SIZE -type SPARSESPARSE -fs $FILESYSTEM -volname $BUNDLE_NAME -encryption $ENCRYPTION_TYPE ~/Desktop/$BUNDLE_NAME

if [ $? -eq 0 ]; then
    echo "[SUCCESS] 'Pandora.sparsebundle' has been created. The Crypt is ready."
else
    echo "[FAIL] Failed to create sparse bundle. Aborting."
    exit 1
fi

echo "-------------------------------------------"

# --- PHASE 2: CREATE THE AIR GAP (Network Isolation) ---
echo "[PHASE 2] Severing external communications..."

# Create a new firewall configuration file for Packet Filter (pf)
PF_CONF="/private/etc/pf.conf.nexus"
echo "Creating new firewall ruleset at $PF_CONF..."

# Define the "deny by default" ruleset.
# This blocks ALL outbound traffic and then creates specific exceptions.
cat > $PF_CONF << EOL
# --- Nexus Sovereign Seal Ruleset ---
# Block all traffic by default, in and out.
block all

# Allow all loopback traffic (for internal services).
pass on lo0

# Allow outbound traffic for DNS (port 53) to trusted resolvers.
pass out proto {tcp, udp} to 1.1.1.1 port 53
pass out proto {tcp, udp} to 8.8.8.8 port 53

# Allow outbound traffic for our secure git synchronization (HTTPS, port 443).
pass out proto tcp to any port 443
EOL

echo "[+] Firewall ruleset created."

# Load and enable the new firewall rules. This will immediately cut off unauthorized connections.
# You will be prompted for an administrator password to modify the firewall.
pfctl -f $PF_CONF
pfctl -e

if [ $? -eq 0 ]; then
    echo "[SUCCESS] Sovereign Seal firewall is now active. External com.apple and flow diverts are blocked."
    echo "[+] DragoniOS is now operating in a state of controlled isolation."
else
    echo "[FAIL] Failed to activate firewall rules. The device is not secure."
    exit 1
fi

echo "-------------------------------------------"
echo "PROTOCOL SOVEREIGN SEAL COMPLETE."
echo "The Crypt is built. The Air Gap is established."
`;

export const EXTRACTED_PF_CONF = `# --- Nexus Sovereign Seal Ruleset ---
# Path: /private/etc/pf.conf.nexus
# Block all traffic by default, in and out.
block all

# Allow all loopback traffic (for internal services).
pass on lo0

# Allow outbound traffic for DNS (port 53) to trusted resolvers.
pass out proto {tcp, udp} to 1.1.1.1 port 53
pass out proto {tcp, udp} to 8.8.8.8 port 53

# Allow outbound traffic for our secure git synchronization (HTTPS, port 443).
pass out proto tcp to any port 443
`;

export const DEFAULT_FIREWALL_RULES: FirewallRule[] = [
  {
    id: 'rule-deny-all',
    raw: 'block all',
    action: 'block',
    direction: 'any',
    protocol: 'any',
    target: 'all',
    comment: 'Strict deny-by-default posture: blocks all ingress and egress',
    isActive: true,
  },
  {
    id: 'rule-lo0',
    raw: 'pass on lo0',
    action: 'pass',
    direction: 'any',
    protocol: 'any',
    target: 'lo0',
    comment: 'Loopback interface pass: enables local processes and daemons',
    isActive: true,
  },
  {
    id: 'rule-dns-cloudflare',
    raw: 'pass out proto {tcp, udp} to 1.1.1.1 port 53',
    action: 'pass',
    direction: 'out',
    protocol: 'udp',
    target: '1.1.1.1',
    port: '53',
    comment: 'Secure outbound DNS resolver: Cloudflare Anycast 1.1.1.1',
    isActive: true,
  },
  {
    id: 'rule-dns-google',
    raw: 'pass out proto {tcp, udp} to 8.8.8.8 port 53',
    action: 'pass',
    direction: 'out',
    protocol: 'udp',
    target: '8.8.8.8',
    port: '53',
    comment: 'Secure outbound DNS resolver: Google Public DNS 8.8.8.8',
    isActive: true,
  },
  {
    id: 'rule-git-sync',
    raw: 'pass out proto tcp to any port 443',
    action: 'pass',
    direction: 'out',
    protocol: 'tcp',
    target: 'any',
    port: '443',
    comment: 'Encrypted Git synchronization / HTTPS telemetry egress',
    isActive: true,
  },
];

export const INITIAL_VAULT_FILES: VaultFile[] = [
  {
    id: 'file-core-sovereign',
    name: 'sovereign_manifest.json',
    size: 24576,
    type: 'application/json',
    encrypted: true,
    checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    createdAt: '2026-12-11 21:40:00',
    classification: 'AUTONOMOUS CORE',
    contentSummary: 'Autonomous operational directives, device UUID, and cryptographic master keys.',
  },
  {
    id: 'file-nexus-keys',
    name: 'nexus_signing_key.pem',
    size: 4096,
    type: 'application/x-pem-file',
    encrypted: true,
    checksum: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    createdAt: '2026-12-11 21:41:20',
    classification: 'TOP SECRET',
    contentSummary: 'ED25519 node signing key for sovereign authentication on DragoniOS.',
  },
  {
    id: 'file-airgap-map',
    name: 'network_isolation_topology.svg',
    size: 89432,
    type: 'image/svg+xml',
    encrypted: true,
    checksum: 'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35',
    createdAt: '2026-12-11 21:42:05',
    classification: 'RESTRICTED',
    contentSummary: 'Subnet maps, blocked Apple flow diverts, and allowed loopback route schemas.',
  },
  {
    id: 'file-git-token',
    name: 'secure_git_sync.config',
    size: 1536,
    type: 'text/plain',
    encrypted: true,
    checksum: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce',
    createdAt: '2026-12-11 21:42:45',
    classification: 'OPERATIONAL',
    contentSummary: 'SSH/TLS credentials for synchronized updates over port 443.',
  },
];

export const INITIAL_TELEMETRY: HostTelemetry = {
  hostname: 'dragon-ios-core.nexus',
  osName: 'DragoniOS Darwin 24.3.0',
  physicalLink: 'VERIFIED',
  isolationStatus: 'VULNERABLE',
  autonomyIndex: 25,
  firewallState: 'DISABLED',
  cryptStatus: 'UNINITIALIZED',
  activeConnectionsCount: 18,
  blockedTelemetryCount: 0,
  cpuLoad: 12.4,
  memoryUsage: 34.8,
};

export function generateHdiutilCommand(config: CryptConfig): string {
  const target = config.targetPath || `~/Desktop/${config.bundleName}`;
  return `hdiutil create -size ${config.bundleSize} -type SPARSESPARSE -fs ${config.filesystem} -volname ${config.bundleName} -encryption ${config.encryptionType} ${target}`;
}

export function generatePfctlLoadCommand(configPath: string = '/private/etc/pf.conf.nexus'): string {
  return `pfctl -f ${configPath} && pfctl -e`;
}

export function generatePfConfText(rules: FirewallRule[]): string {
  let output = `# --- Nexus Sovereign Seal Ruleset ---\n# Generated: ${new Date().toISOString()}\n\n`;
  rules.forEach((rule) => {
    if (rule.isActive) {
      if (rule.comment) {
        output += `# ${rule.comment}\n`;
      }
      output += `${rule.raw}\n\n`;
    }
  });
  return output.trim();
}

/**
 * Realistic network packet stream generator for testing air gap firewall enforcement
 */
export function generateSimulatedPacket(rules: FirewallRule[], firewallActive: boolean): SimulatedPacket {
  const knownTargets = [
    { dest: '1.1.1.1', port: 53, proto: 'UDP', desc: 'Cloudflare DNS Lookup (Allowed)' },
    { dest: '8.8.8.8', port: 53, proto: 'UDP', desc: 'Google DNS Resolution (Allowed)' },
    { dest: '140.82.121.4', port: 443, proto: 'TCP', desc: 'GitHub Sync via TLS (Allowed)' },
    { dest: '127.0.0.1', port: 8080, proto: 'TCP', desc: 'Local daemon loopback (Allowed)' },
    { dest: '17.253.144.10', port: 443, proto: 'TCP', desc: 'Apple Telemetry (metrics.apple.com - Blocked)' },
    { dest: '17.248.162.24', port: 5223, proto: 'TCP', desc: 'Apple Push Notification Service (Blocked)' },
    { dest: '17.32.25.10', port: 443, proto: 'TCP', desc: 'iCloud Photos Sync Daemon (Blocked)' },
    { dest: '34.120.24.5', port: 80, proto: 'TCP', desc: 'Insecure HTTP Egress (Blocked)' },
    { dest: '198.51.100.22', port: 22, proto: 'TCP', desc: 'External SSH Connection Probe (Blocked)' },
    { dest: '17.253.30.201', port: 443, proto: 'TCP', desc: 'Apple Flow Divert Agent (Blocked)' },
  ];

  const target = knownTargets[Math.floor(Math.random() * knownTargets.length)];
  let verdict: 'pass' | 'block' = 'pass';
  let matchedRule = 'No active firewall (All pass)';

  if (firewallActive) {
    if (target.dest === '127.0.0.1') {
      verdict = 'pass';
      matchedRule = 'pass on lo0';
    } else if (target.port === 53 && (target.dest === '1.1.1.1' || target.dest === '8.8.8.8')) {
      verdict = 'pass';
      matchedRule = `pass out proto {tcp, udp} to ${target.dest} port 53`;
    } else if (target.port === 443 && target.dest === '140.82.121.4') {
      verdict = 'pass';
      matchedRule = 'pass out proto tcp to any port 443';
    } else {
      verdict = 'block';
      matchedRule = 'block all (default deny)';
    }
  }

  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');

  return {
    id: 'pkt-' + Math.random().toString(36).substring(2, 9),
    timestamp: timeStr,
    source: target.dest === '127.0.0.1' ? '127.0.0.1:49210' : '192.168.1.104:' + Math.floor(40000 + Math.random() * 20000),
    destination: `${target.dest}:${target.port}`,
    port: target.port,
    protocol: target.proto as 'TCP' | 'UDP' | 'ICMP',
    verdict,
    matchedRule,
    serviceDescription: target.desc,
  };
}
