export interface MitreTechnique {
  id: string;
  name: string;
  tacticId: string;
  platforms: string[];
  kaliTools: string[];
  azazelDefense: string;
  defaultScore: number;
  description: string;
  subtechniques?: string[];
}

export interface MitreTactic {
  id: string;
  shortName: string;
  name: string;
  description: string;
}

export const KALI_DRAGON_BANNER = `              ______________
        ,===:'.,            \`-._
             \`:.\`---.__         \`-._
               \`:.     \`--.         \`.
                 \\.        \`.         \`.
         (,,(,    \\.         \`.   ____,-\`.,
      (,'     \`/   \\.   ,--.___\`.'
  ,  ,'  ,--.  \`,   \\.;'         \`
   \`{D, {    \\  :    \\;
     V,,'    /  /    //
     j;;    /  ,' ,-//.    ,---.      ,
     \\;'   /  ,' /  _  \\  /  _  \\   ,'/
           \\   \`'  / \\  \`'  / \\  \`.' /
            \`.___,'   \`.__,'   \`.__,'
   KALI LINUX DRAGON // AZAZEL MITRE POLYGLOT`;

export const MITRE_TACTICS: MitreTactic[] = [
  { id: 'TA0043', shortName: 'reconnaissance', name: 'Reconnaissance', description: 'Gather information to plan future operations' },
  { id: 'TA0042', shortName: 'resource-development', name: 'Resource Development', description: 'Establish resources to support operations' },
  { id: 'TA0001', shortName: 'initial-access', name: 'Initial Access', description: 'Trying to get into your network' },
  { id: 'TA0002', shortName: 'execution', name: 'Execution', description: 'Trying to run malicious code' },
  { id: 'TA0003', shortName: 'persistence', name: 'Persistence', description: 'Trying to maintain foothold' },
  { id: 'TA0004', shortName: 'privilege-escalation', name: 'Privilege Escalation', description: 'Trying to gain higher-level permissions' },
  { id: 'TA0005', shortName: 'defense-evasion', name: 'Defense Evasion', description: 'Trying to avoid being detected' },
  { id: 'TA0006', shortName: 'credential-access', name: 'Credential Access', description: 'Trying to steal account names and passwords' },
  { id: 'TA0007', shortName: 'discovery', name: 'Discovery', description: 'Trying to figure out your environment' },
  { id: 'TA0008', shortName: 'lateral-movement', name: 'Lateral Movement', description: 'Trying to move through your environment' },
  { id: 'TA0009', shortName: 'collection', name: 'Collection', description: 'Trying to gather data of interest' },
  { id: 'TA0011', shortName: 'command-and-control', name: 'Command & Control', description: 'Trying to communicate with compromised systems' },
  { id: 'TA0010', shortName: 'exfiltration', name: 'Exfiltration', description: 'Trying to steal data' },
  { id: 'TA0040', shortName: 'impact', name: 'Impact', description: 'Trying to manipulate, interrupt, or destroy systems' },
];

export const MITRE_TECHNIQUES: MitreTechnique[] = [
  {
    id: 'T1595',
    name: 'Active Scanning',
    tacticId: 'TA0043',
    platforms: ['PRE', 'Network', 'Linux', 'macOS'],
    kaliTools: ['nmap', 'masscan', 'zmap'],
    azazelDefense: 'Zero-Trust pf.conf.nexus drops unsolicited probes silently (set block-policy drop).',
    defaultScore: 85,
    description: 'Adversaries probe victim infrastructure via network traffic to identify open ports and services.',
    subtechniques: ['T1595.001 Scanning IP Blocks', 'T1595.002 Vulnerability Scanning'],
  },
  {
    id: 'T1592',
    name: 'Gather Victim Host Info',
    tacticId: 'TA0043',
    platforms: ['PRE', 'Linux', 'macOS'],
    kaliTools: ['whatweb', 'amass', 'recon-ng'],
    azazelDefense: 'Air Gap strips external com.apple telemetry & suppresses banner exposure.',
    defaultScore: 70,
    description: 'Enumerate hardware, OS versions, and host configuration metadata.',
  },
  {
    id: 'T1583',
    name: 'Acquire Infrastructure',
    tacticId: 'TA0042',
    platforms: ['PRE', 'Network'],
    kaliTools: ['terraform', 'proxychains4', 'tor'],
    azazelDefense: 'All outbound egress outside DNS 1.1.1.1/8.8.8.8 and Tumbler-attested 443 is severed.',
    defaultScore: 65,
    description: 'Buy or lease domains, VPS nodes, or relays for staging.',
  },
  {
    id: 'T1587',
    name: 'Develop Capabilities',
    tacticId: 'TA0042',
    platforms: ['PRE', 'Linux'],
    kaliTools: ['msfvenom', 'veil', 'shellter'],
    azazelDefense: 'Polyglot payloads audited via Merkle BLAKE2b & FNV-1a-32 reversal invariants.',
    defaultScore: 75,
    description: 'Build custom exploits, polyglot scripts, or tooling.',
  },
  {
    id: 'T1190',
    name: 'Exploit Public-Facing App',
    tacticId: 'TA0001',
    platforms: ['Linux', 'macOS', 'Containers', 'Network'],
    kaliTools: ['sqlmap', 'nuclei', 'nikto', 'burpsuite'],
    azazelDefense: 'Localhost endpoints enforce strict path confinement and dynamic Tumbler handshakes.',
    defaultScore: 90,
    description: 'Exploit flaws in internet-facing or local bridge services.',
  },
  {
    id: 'T1200',
    name: 'Hardware Additions',
    tacticId: 'TA0001',
    platforms: ['Linux', 'macOS', 'Android'],
    kaliTools: ['bettercap', 'ubertooth', 'bleah'],
    azazelDefense: 'BLE GATT bridge & wireless ADB debugging gated by Zero Host Config Trust.',
    defaultScore: 80,
    description: 'Introduce rogue wireless/BLE peripherals or USB debug bridges.',
  },
  {
    id: 'T1059',
    name: 'Command & Scripting Interpreter',
    tacticId: 'TA0002',
    platforms: ['Linux', 'macOS', 'Windows'],
    kaliTools: ['bash', 'python3', 'powershell', 'php'],
    azazelDefense: 'Polyglot execution sandboxed inside encrypted Pandora.sparsebundle APFS container.',
    defaultScore: 95,
    description: 'Abuse shells, Python, PHP, or JS interpreters to execute commands.',
    subtechniques: ['T1059.004 Unix Shell', 'T1059.006 Python'],
  },
  {
    id: 'T1053',
    name: 'Scheduled Task / Job',
    tacticId: 'TA0003',
    platforms: ['Linux', 'macOS'],
    kaliTools: ['crontab', 'launchctl', 'systemd-run'],
    azazelDefense: 'DragoniOS Task Manager monitors all active PIDs and wireless debug workers.',
    defaultScore: 75,
    description: 'Abuse cron, launchd, or systemd timers for recurring execution.',
  },
  {
    id: 'T1547',
    name: 'Boot or Logon Autostart',
    tacticId: 'TA0003',
    platforms: ['macOS', 'Linux'],
    kaliTools: ['linpeas', 'chkrootkit'],
    azazelDefense: 'Sovereign Seal Crypt must be manually unlocked before sensitive keys mount.',
    defaultScore: 82,
    description: 'Configure LaunchAgents/Daemons to survive reboot.',
  },
  {
    id: 'T1548',
    name: 'Abuse Elevation Control',
    tacticId: 'TA0004',
    platforms: ['macOS', 'Linux'],
    kaliTools: ['sudo', 'gtfobins', 'pspy'],
    azazelDefense: 'Zero Host Config Trust disables implicit sudo/hosts trust.',
    defaultScore: 88,
    description: 'Bypass sudo or SUID elevation boundaries.',
  },
  {
    id: 'T1027',
    name: 'Obfuscated Files or Info',
    tacticId: 'TA0005',
    platforms: ['Linux', 'macOS', 'Windows'],
    kaliTools: ['xxd', 'base64', 'polyglot-packer'],
    azazelDefense: '16->12-bit ZWJ cryptencoding & Snappy IWA reconstructor inspect hidden streams.',
    defaultScore: 85,
    description: 'Hide payloads via polyglots, steganography, or zero-width joiners.',
    subtechniques: ['T1027.003 Steganography', 'T1027.010 Command Obfuscation'],
  },
  {
    id: 'T1562',
    name: 'Impair Defenses',
    tacticId: 'TA0005',
    platforms: ['macOS', 'Linux', 'Network'],
    kaliTools: ['pfctl', 'iptables', 'kill'],
    azazelDefense: 'Failsafe monitor immediately alerts if pfctl Air Gap transitions from ENFORCING.',
    defaultScore: 92,
    description: 'Attempt to disable host firewalls or logging daemons.',
  },
  {
    id: 'T1557',
    name: 'Adversary-in-the-Middle',
    tacticId: 'TA0006',
    platforms: ['Network', 'Linux', 'macOS'],
    kaliTools: ['responder', 'bettercap', 'mitmproxy', 'ettercap'],
    azazelDefense: 'Zero Host Config Trust drops mDNS/LLMNR (5353/5355) & multicast spoofing.',
    defaultScore: 95,
    description: 'Poison mDNS/ARP/LLMNR to intercept credentials on local networks.',
  },
  {
    id: 'T1110',
    name: 'Brute Force',
    tacticId: 'TA0006',
    platforms: ['Linux', 'macOS', 'Network'],
    kaliTools: ['hydra', 'hashcat', 'john'],
    azazelDefense: 'Dynamic 15s 4-ring HMAC Tumbler cycling renders static brute force ineffective.',
    defaultScore: 90,
    description: 'Guess passwords or offline hashes using dictionary/GPU attacks.',
  },
  {
    id: 'T1046',
    name: 'Network Service Discovery',
    tacticId: 'TA0007',
    platforms: ['Linux', 'macOS', 'Network'],
    kaliTools: ['nmap', 'netdiscover', 'arp-scan'],
    azazelDefense: 'Aggregated Device Manager inventories authorized ADB, RTSP, and BLE endpoints.',
    defaultScore: 80,
    description: 'Enumerate open local TCP/UDP ports and wireless services.',
  },
  {
    id: 'T1016',
    name: 'System Network Config Discovery',
    tacticId: 'TA0007',
    platforms: ['Linux', 'macOS'],
    kaliTools: ['ip', 'ifconfig', 'netstat', 'lsof'],
    azazelDefense: 'Loopback scoping limits local discovery to attested PIDs.',
    defaultScore: 72,
    description: 'Inspect routing tables, ARP caches, and local interfaces.',
  },
  {
    id: 'T1021',
    name: 'Remote Services',
    tacticId: 'TA0008',
    platforms: ['Linux', 'macOS', 'Android'],
    kaliTools: ['ssh', 'adb', 'impacket', 'evil-winrm'],
    azazelDefense: 'Remote App Links require 3-way Tumbler Cycling Handshake.',
    defaultScore: 90,
    description: 'Use SSH, ADB Wireless Debugging, or remote shells for lateral movement.',
  },
  {
    id: 'T1119',
    name: 'Automated Collection',
    tacticId: 'TA0009',
    platforms: ['Linux', 'macOS'],
    kaliTools: ['tcpdump', 'tshark', 'wireshark'],
    azazelDefense: 'Sensitive files reside inside encrypted AES-256 Pandora.sparsebundle.',
    defaultScore: 78,
    description: 'Capture files or network traffic systematically.',
  },
  {
    id: 'T1071',
    name: 'Application Layer Protocol',
    tacticId: 'TA0011',
    platforms: ['Linux', 'macOS', 'Network'],
    kaliTools: ['chisel', 'socat', 'curl', 'ngrok'],
    azazelDefense: 'Air Gap blocks unauthorized C2; only Ollama 127.0.0.1 & verified 443 allowed.',
    defaultScore: 94,
    description: 'Blend C2 traffic over HTTPS, DNS, or WebSockets.',
  },
  {
    id: 'T1041',
    name: 'Exfiltration Over C2 Channel',
    tacticId: 'TA0010',
    platforms: ['Linux', 'macOS', 'Network'],
    kaliTools: ['dnscat2', 'iodine', 'nc'],
    azazelDefense: 'Packet Filter Air Gap drops unapproved outbound egress & Apple flow diverts.',
    defaultScore: 100,
    description: 'Steal data over existing command and control channels.',
  },
  {
    id: 'T1486',
    name: 'Data Encrypted for Impact',
    tacticId: 'TA0040',
    platforms: ['Linux', 'macOS'],
    kaliTools: ['openssl', 'gpg'],
    azazelDefense: 'Dual-Root SHA-256/BLAKE2b Merkle Trees + GF(2^8) RS parity detect tampering.',
    defaultScore: 96,
    description: 'Ransom or corrupt data volumes; mitigated by Merkle band verification.',
  },
];
