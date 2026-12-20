import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GlobeStreetScene } from './components/GlobeStreetScene';
import { TopHud } from './components/TopHud';
import { BottomDock, DockTab } from './components/BottomDock';
import { NewsAlertTicker } from './components/NewsAlertTicker';
import { CrypticObservatory } from './components/CrypticObservatory';
import { QuantumConvergenceConsole } from './components/QuantumConvergenceConsole';
import { DiidHiiSWorkspace } from './components/DiidHiiSWorkspace';
import { CryptManager } from './components/CryptManager';
import { VoidMorphingWorkspace } from './components/VoidMorphingWorkspace';
import { CrystalRootConsole } from './components/CrystalRootConsole';
import { WorldEngineWorkspace } from './components/WorldEngineWorkspace';
import { TerrasphereAtlasConsole } from './components/TerrasphereAtlasConsole';
import { ArrowLeft, Atom, Cpu, Diamond, Fingerprint, HardDrive, Orbit, ShieldCheck } from 'lucide-react';
import { CryptConfig, CryptState, HostTelemetry, VaultFile } from './types/protocol';
import {
  SEED_MARKERS,
  SEED_FRIENDS,
  SEED_EMERGENCIES,
  SEED_DISASTER_WARNINGS,
  SEED_TRAFFIC_SEGMENTS,
  SEED_TRAIL_CAMS,
  SEED_NETWORK_NODES,
  SEED_NETWORK_PACKETS,
  SEED_ALERT_RULES,
  SEED_REMEDY_LOG,
  SEED_NEWS_BULLETINS,
  SEED_GPS_BREADCRUMBS,
  SEED_HOME_RULES,
  INITIAL_WEATHER,
  getOrCreateUserProfile,
  saveUserProfile,
} from './utils/storage';
import { encodePlusCode, decodePlusCode, isValidPlusCode } from './utils/plusCodes';
import { audioEngine } from './utils/audioEngine';
import {
  ViewMode,
  GlobeBaseLayer,
  MarkerItem,
  WeatherData,
  EmergencyIncident,
  DisasterWarning,
  TrafficSegment,
  FriendUser,
  TrailCam,
  NetworkTelemetry,
  NetworkPacket,
  HeatmapAlertRule,
  AutomatedRemedyLog,
  UserProfile,
  GpsBreadcrumb,
  GoogleHomeAutomationRule,
  NewsBulletin,
} from './types';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('globe');
  const [globeBaseLayer, setGlobeBaseLayer] = useState<GlobeBaseLayer>('satellite');
  const [currentLat, setCurrentLat] = useState<number>(37.7749);
  const [currentLng, setCurrentLng] = useState<number>(-122.4194);
  const [currentAltitude, setCurrentAltitude] = useState<number>(18);
  const [plusCode, setPlusCode] = useState<string>(encodePlusCode(37.7749, -122.4194));

  const [profile, setProfile] = useState<UserProfile>(getOrCreateUserProfile);
  const [markers, setMarkers] = useState<MarkerItem[]>(SEED_MARKERS);
  const [activeMarker, setActiveMarker] = useState<MarkerItem | null>(SEED_MARKERS[0]);
  const [weather, setWeather] = useState<WeatherData>(INITIAL_WEATHER);
  const [emergencies, setEmergencies] = useState<EmergencyIncident[]>(SEED_EMERGENCIES);
  const [disasters, setDisasters] = useState<DisasterWarning[]>(SEED_DISASTER_WARNINGS);
  const [trafficSegments, setTrafficSegments] = useState<TrafficSegment[]>(SEED_TRAFFIC_SEGMENTS);
  const [friends, setFriends] = useState<FriendUser[]>(SEED_FRIENDS);
  const [trailCams, setTrailCams] = useState<TrailCam[]>(SEED_TRAIL_CAMS);
  const [networkNodes, setNetworkNodes] = useState<NetworkTelemetry[]>(SEED_NETWORK_NODES);
  const [networkPackets, setNetworkPackets] = useState<NetworkPacket[]>(SEED_NETWORK_PACKETS);
  const [alertRules, setAlertRules] = useState<HeatmapAlertRule[]>(SEED_ALERT_RULES);
  const [remedyLogs, setRemedyLogs] = useState<AutomatedRemedyLog[]>(SEED_REMEDY_LOG);
  const [newsBulletins, setNewsBulletins] = useState<NewsBulletin[]>(SEED_NEWS_BULLETINS);
  const [gpsBreadcrumbs, setGpsBreadcrumbs] = useState<GpsBreadcrumb[]>(SEED_GPS_BREADCRUMBS);
  const [homeRules, setHomeRules] = useState<GoogleHomeAutomationRule[]>(SEED_HOME_RULES);

  const [sosActive, setSosActive] = useState<boolean>(false);
  const [activeImdfFloor, setActiveImdfFloor] = useState<number>(0);
  const [lightingHue, setLightingHue] = useState<number>(180);
  const [rfScanActive, setRfScanActive] = useState<boolean>(false);
  const [arModeActive, setArModeActive] = useState<boolean>(false);
  const [crypticObservatoryOpen, setCrypticObservatoryOpen] = useState<boolean>(false);
  const [quantumConsoleOpen, setQuantumConsoleOpen] = useState<boolean>(false);
  const [diidSentinelOpen, setDiidSentinelOpen] = useState<boolean>(false);
  const [voidWorkspaceOpen, setVoidWorkspaceOpen] = useState<boolean>(false);
  const [crystalRootOpen, setCrystalRootOpen] = useState<boolean>(false);
  const [terrasphereAtlasOpen, setTerrasphereAtlasOpen] = useState<boolean>(false);
  const [worldEngineOpen, setWorldEngineOpen] = useState<boolean>(true);
  const [sovereignTab, setSovereignTab] = useState<'crypt' | 'diid'>('crypt');
  const [diidLogs, setDiidLogs] = useState<Array<{ id: string; timestamp: string; source: string; message: string; level?: string }>>([]);

  // Sovereign Seal Crypt Vault (Pandora.sparsebundle) — starts locked until WebAuthn biometric verification passes
  const [sovereignCryptConfig, setSovereignCryptConfig] = useState<CryptConfig>({
    bundleName: 'Pandora',
    fileSystem: 'APFS',
    filesystem: 'APFS',
    sizeMb: 1024 * 1024,
    bundleSize: '1TB',
    encryptionType: 'AES-256',
    passphrase: '',
  });
  const [sovereignCryptState, setSovereignCryptState] = useState<CryptState>({
    isCreated: true,
    isMounted: false,
    sizeMb: 1024 * 1024,
    mountPoint: '/Volumes/Pandora',
    encryptionAlgorithm: 'AES-256-XTS',
    allocatedBytes: 48 * 1024 * 1024,
    virtualFilesCount: 3,
    checksum: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  });
  const [sovereignTelemetry, setSovereignTelemetry] = useState<HostTelemetry>({
    hostname: 'dragonios-sovereign-01',
    osName: 'DragoniOS / macOS APFS',
    autonomyIndex: 88,
    isolationStatus: 'SOVEREIGN_ISOLATED',
    firewallState: 'ENFORCING',
    cryptStatus: 'LOCKED',
    blockedTelemetryCount: 142,
  });
  const [sovereignVaultFiles, setSovereignVaultFiles] = useState<VaultFile[]>([
    {
      id: 'pandora-01',
      name: 'sovereign_seal_master_directives.enc',
      size: 24576,
      type: 'application/octet-stream (AES-256-GCM)',
      encrypted: true,
      classification: 'AUTONOMOUS CORE',
      createdAt: '2026-12-16 08:15:00',
      checksum: 'sha256:4a7d1ed414474e4033ac29ccb8653d9b8f9c02a1',
      contentSummary: 'Protocol Sovereign Seal APFS volume directives, air-gap pf.conf anchor hashes, and ADAM admittance policy.',
    },
    {
      id: 'pandora-02',
      name: 'diid_hiis_provenance_keys.enc',
      size: 16384,
      type: 'application/octet-stream (AES-256-GCM)',
      encrypted: true,
      classification: 'TOP SECRET',
      createdAt: '2026-12-16 09:42:18',
      checksum: 'sha256:c4ca4238a0b923820dcc509a6f75849b1e02f3b9',
      contentSummary: '1:1 DIID HiiS R(θ)² provenance verification key schedule and sealed nexus receipt index.',
    },
    {
      id: 'pandora-03',
      name: 'quantum_convergence_receipts.enc',
      size: 32768,
      type: 'application/octet-stream (AES-256-GCM)',
      encrypted: true,
      classification: 'RESTRICTED',
      createdAt: '2026-12-16 11:04:52',
      checksum: 'sha256:0f5165b3c0b83a2313df303d367c5b6bc8fb350a',
      contentSummary: 'AE.QUANTUM.GRANITE.CRYPTIC SHA-256 execution receipts and Cain & Abel promotion audit bundle.',
    },
  ]);

  const handleAddDiidLog = useCallback((entry: { source?: string; phase?: string; message?: string; level?: string } | string) => {
    const normalized =
      typeof entry === 'string'
        ? { source: 'DIID', message: entry, level: 'info' }
        : {
            source: entry?.source || entry?.phase || 'SOVEREIGN',
            message: entry?.message || JSON.stringify(entry),
            level: entry?.level || 'info',
          };
    setDiidLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        ...normalized,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  // Elevation Profile & Topographic Cross-Section State
  const [elevationPointA, setElevationPointA] = useState<{ lat: number; lng: number; label: string }>({
    lat: 36.2135,
    lng: -112.0581,
    label: 'North Kaibab Trailhead (2,510m)',
  });
  const [elevationPointB, setElevationPointB] = useState<{ lat: number; lng: number; label: string }>({
    lat: 36.0544,
    lng: -112.1401,
    label: 'Bright Angel Trailhead (2,090m)',
  });
  const [isPickingElevationPoint, setIsPickingElevationPoint] = useState<'A' | 'B' | null>(null);
  const [dockActiveTab, setDockActiveTab] = useState<DockTab | undefined>(undefined);

  const handleToggleRfScan = useCallback(() => {
    setRfScanActive((prev) => !prev);
  }, []);

  const handleToggleArMode = useCallback(() => {
    setArModeActive((prev) => !prev);
  }, []);

  const handleChangeGlobeBaseLayer = useCallback((layer: GlobeBaseLayer) => {
    setGlobeBaseLayer(layer);
    setViewMode((currentMode) => (currentMode === 'globe' || currentMode === 'orbit' ? currentMode : 'globe'));
    const note = layer === 'satellite' ? 67 : layer === 'topographic' ? 71 : 62;
    audioEngine.playNote(note, 0.35);
  }, []);

  const handleOpenElevationProfile = useCallback(() => {
    setDockActiveTab('elevation');
    audioEngine.playNote(74, 0.6);
  }, []);

  const [etHomeToast, setEtHomeToast] = useState<string | null>(null);

  const handleFlyToCoordinate = useCallback((lat: number, lng: number) => {
    setCurrentLat(lat);
    setCurrentLng(lng);
    setViewMode('globe');
    audioEngine.playNote(68, 0.5);
  }, []);

  // E.T. Phone Home / Return to Home Base Teleport
  const handleFlyHome = useCallback(() => {
    setCurrentLat(37.7749);
    setCurrentLng(-122.4194);
    setCurrentAltitude(16);
    setPlusCode('849VQJVX+XX');
    setViewMode('globe');

    // Trigger legendary 5-note interstellar contact beacon
    audioEngine.playEtPhoneHomeBeacon();

    setEtHomeToast('📡 Interstellar Uplink: "E.T. Phone Home" — Returned to Home Base (37.7749°N, 122.4194°W)');
    setTimeout(() => {
      setEtHomeToast(null);
    }, 4500);
  }, []);

  // Generate dynamic markers combined with friend markers respecting privacy settings
  const allDisplayMarkers = useMemo(() => {
    const friendMarkers: MarkerItem[] = friends
      .filter((f) => {
        const perm = profile.friendPermissions[f.id] || f.privacyLevel;
        return perm !== 'hidden';
      })
      .map((f) => {
        const perm = profile.friendPermissions[f.id] || f.privacyLevel;
        const isApprox = perm === 'approx';
        return {
          id: f.id,
          name: `${f.name} [${f.callsign}]`,
          category: 'friend' as const,
          lat: f.lat + (isApprox ? 0.003 : 0),
          lng: f.lng + (isApprox ? -0.003 : 0),
          altitude: isApprox ? 0 : f.altitude,
          plusCode: f.plusCode,
          color: f.avatarColor,
          status: f.status,
          details: `${f.role} | Battery: ${f.batteryPct}% | Floor: ${f.currentFloor || 1} | Privacy: ${perm.toUpperCase()}`,
        };
      });

    const disasterMarkers: MarkerItem[] = disasters.map((d) => ({
      id: d.id,
      name: `WARNING: ${d.title}`,
      category: 'emergency' as const,
      lat: d.center[0],
      lng: d.center[1],
      altitude: 10,
      plusCode: encodePlusCode(d.center[0], d.center[1]),
      color: '#ef4444',
      details: d.instructions,
    }));

    return [...markers, ...friendMarkers, ...disasterMarkers];
  }, [markers, friends, disasters, profile.friendPermissions]);

  // Periodic offline packet trace stream simulator
  useEffect(() => {
    const protocols: NetworkPacket['protocol'][] = ['MQTT', 'CoAP', 'TCP', 'UDP', 'DNS', 'ICMP'];
    const nodes = ['mesh-node-01', 'mesh-node-02', 'mesh-node-03', 'mesh-node-04'];

    const interval = setInterval(() => {
      const src = nodes[Math.floor(Math.random() * nodes.length)];
      let dst = nodes[Math.floor(Math.random() * nodes.length)];
      while (dst === src) {
        dst = nodes[Math.floor(Math.random() * nodes.length)];
      }

      const proto = protocols[Math.floor(Math.random() * protocols.length)];
      const latMs = src === 'mesh-node-02' ? 70 + Math.floor(Math.random() * 25) : 8 + Math.floor(Math.random() * 15);
      const isCorrupt = Math.random() < 0.08;

      const newPkt: NetworkPacket = {
        id: 'pkt-' + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toTimeString().split(' ')[0] + '.' + Math.floor(100 + Math.random() * 899),
        sourceNode: src,
        destNode: dst,
        protocol: proto,
        lengthBytes: Math.floor(64 + Math.random() * 1200),
        latencyMs: latMs,
        checksumValid: !isCorrupt,
        payloadSnippet: isCorrupt
          ? '[FRAME_DROPPED: CRC32_MISMATCH 0x' + Math.random().toString(16).substring(2, 6).toUpperCase() + ']'
          : proto === 'MQTT'
          ? '{"sensor":"env_grid","aqi":' + Math.floor(20 + Math.random() * 40) + ',"uv":3}'
          : 'SYNC_BEACON frame=' + Math.floor(Math.random() * 500),
        flag: isCorrupt ? 'CORRUPTED' : latMs > 60 ? 'RETRY' : 'NORMAL',
      };

      setNetworkPackets((prev) => [newPkt, ...prev.slice(0, 49)]);
    }, 3800);

    return () => clearInterval(interval);
  }, []);

  // Coordinate selection callback from 3D scene (Globe click or Street click)
  const handleSelectCoordinate = useCallback((lat: number, lng: number, altitude: number, code: string) => {
    // If user is interactive picking Point A or Point B for elevation profile
    if (isPickingElevationPoint === 'A') {
      setElevationPointA({
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000,
        label: `Selected Point A (${lat.toFixed(3)}°, ${lng.toFixed(3)}°)`,
      });
      setIsPickingElevationPoint(null);
      audioEngine.playNote(76, 0.6);
      return;
    }
    if (isPickingElevationPoint === 'B') {
      setElevationPointB({
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000,
        label: `Selected Point B (${lat.toFixed(3)}°, ${lng.toFixed(3)}°)`,
      });
      setIsPickingElevationPoint(null);
      audioEngine.playNote(79, 0.6);
      return;
    }

    setCurrentLat(lat);
    setCurrentLng(lng);
    setCurrentAltitude(altitude);
    setPlusCode(code);

    // Record high-precision Garmin GNSS breadcrumb memory
    const newCrumb: GpsBreadcrumb = {
      id: 'crumb-' + Date.now().toString(36),
      lat,
      lng,
      altitude,
      timestamp: new Date().toTimeString().split(' ')[0],
      speedKmh: Math.round((3.8 + Math.random() * 1.5) * 10) / 10,
      plusCode: code,
      accuracyM: 0.42,
    };
    setGpsBreadcrumbs((prev) => [...prev.slice(-39), newCrumb]);
  }, [isPickingElevationPoint]);

  // Clear GPS breadcrumbs memory
  const handleClearBreadcrumbs = useCallback(() => {
    setGpsBreadcrumbs([]);
    audioEngine.playNote(60, 0.5);
  }, []);

  // Toggle Google Home automation rule
  const handleToggleHomeRule = useCallback((ruleId: string) => {
    setHomeRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  // Test fire Google Home automation rule
  const handleFireHomeRule = useCallback((ruleId: string) => {
    setHomeRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? { ...r, lastTriggered: new Date().toTimeString().split(' ')[0] }
          : r
      )
    );
  }, []);

  // Handle incoming news bulletin selection from Awatch ticker
  const handleSelectBulletin = useCallback((bulletin: NewsBulletin) => {
    if (bulletin.category === 'wildfire') {
      setCurrentLat(37.8651);
      setCurrentLng(-119.5383);
      setPlusCode(encodePlusCode(37.8651, -119.5383));
      setViewMode('globe');
    } else if (bulletin.category === 'seismic') {
      setCurrentLat(37.7749);
      setCurrentLng(-122.4194);
      setPlusCode(encodePlusCode(37.7749, -122.4194));
      setViewMode('street');
    } else if (bulletin.category === 'geonav') {
      setViewMode('globe');
    }
  }, []);

  // Marker selection callback
  const handleSelectMarker = useCallback((marker: MarkerItem) => {
    setActiveMarker(marker);
    setCurrentLat(marker.lat);
    setCurrentLng(marker.lng);
    setCurrentAltitude(marker.altitude);
    setPlusCode(marker.plusCode);
    audioEngine.playNote(68, 0.7);
  }, []);

  // Add new user marker
  const handleAddMarker = useCallback((marker: MarkerItem) => {
    setMarkers((prev) => [marker, ...prev]);
    setActiveMarker(marker);
    audioEngine.playNote(76, 0.8);
  }, []);

  // Fly to emergency incident
  const handleSelectEmergency = useCallback((incident: EmergencyIncident) => {
    setCurrentLat(incident.lat);
    setCurrentLng(incident.lng);
    setPlusCode(incident.plusCode);
    const matched = markers.find((m) => m.lat === incident.lat);
    if (matched) setActiveMarker(matched);
  }, [markers]);

  // Select disaster warning
  const handleSelectDisaster = useCallback((disaster: DisasterWarning) => {
    setCurrentLat(disaster.center[0]);
    setCurrentLng(disaster.center[1]);
    setPlusCode(encodePlusCode(disaster.center[0], disaster.center[1]));
  }, []);

  // Select traffic segment
  const handleSelectTraffic = useCallback((segment: TrafficSegment) => {
    setCurrentLat(segment.startCoord[0]);
    setCurrentLng(segment.startCoord[1]);
    setPlusCode(encodePlusCode(segment.startCoord[0], segment.startCoord[1]));
    setViewMode('street');
  }, []);

  // Report new incident
  const handleReportIncident = useCallback((incident: EmergencyIncident) => {
    setEmergencies((prev) => [incident, ...prev]);
    const incidentMarker: MarkerItem = {
      id: incident.id,
      name: incident.title,
      category: 'emergency',
      lat: incident.lat,
      lng: incident.lng,
      altitude: 12,
      plusCode: incident.plusCode,
      color: '#ef4444',
      details: incident.description,
    };
    setMarkers((prev) => [incidentMarker, ...prev]);
    setActiveMarker(incidentMarker);
  }, []);

  // Add new friend to roster
  const handleAddFriend = useCallback((newFriend: FriendUser) => {
    setFriends((prev) => [newFriend, ...prev]);
  }, []);

  // Update friend privacy permission
  const handleUpdateFriendPrivacy = useCallback((friendId: string, level: 'exact' | 'approx' | 'hidden') => {
    setProfile((prev) => {
      const updated = {
        ...prev,
        friendPermissions: {
          ...prev.friendPermissions,
          [friendId]: level,
        },
      };
      saveUserProfile(updated);
      return updated;
    });
  }, []);

  // Update profile
  const handleUpdateProfile = useCallback((updated: UserProfile) => {
    setProfile(updated);
    saveUserProfile(updated);
  }, []);

  // Locate friend in 3D
  const handleLocateFriend = useCallback((friend: FriendUser) => {
    setCurrentLat(friend.lat);
    setCurrentLng(friend.lng);
    setCurrentAltitude(friend.altitude);
    setPlusCode(friend.plusCode);

    if (friend.currentFloor) {
      setActiveImdfFloor(friend.currentFloor);
      setViewMode('indoor');
    } else {
      setViewMode('street');
    }
  }, []);

  // Fly camera to Trail Cam Sentinel
  const handleFlyToCam = useCallback((cam: TrailCam) => {
    setCurrentLat(cam.lat);
    setCurrentLng(cam.lng);
    setPlusCode(cam.plusCode);
    setViewMode('street');
  }, []);

  // Network remedy trigger
  const handleTriggerRemedy = useCallback((nodeId: string, remedy: string) => {
    setNetworkNodes((prev) =>
      prev.map((node) => {
        if (node.nodeId === nodeId) {
          return {
            ...node,
            latencyMs: Math.max(5, Math.round(node.latencyMs * 0.45)),
            packetLossPct: 0.0,
            status: 'healthy',
            activeRemedy: remedy,
          };
        }
        return node;
      })
    );

    const logEntry: AutomatedRemedyLog = {
      id: 'rem-' + Date.now().toString(36),
      timestamp: new Date().toTimeString().split(' ')[0],
      triggerCondition: `Manual / Automated Trigger on ${nodeId}`,
      actionTaken: remedy,
      result: 'resolved',
      nodeId,
    };
    setRemedyLogs((prev) => [logEntry, ...prev]);
  }, []);

  // Update alert rule threshold / toggle
  const handleUpdateAlertRule = useCallback((ruleId: string, enabled: boolean, threshold: number) => {
    setAlertRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, autoRemedyEnabled: enabled, threshold } : r))
    );
  }, []);

  // Global search handler (supports Plus Codes, city names, or coordinates)
  const handleSearchQuery = useCallback((query: string) => {
    const clean = query.trim();

    // 1. Check if Plus Code
    if (isValidPlusCode(clean)) {
      const decoded = decodePlusCode(clean);
      if (decoded) {
        setCurrentLat(decoded.latitudeCenter);
        setCurrentLng(decoded.longitudeCenter);
        setPlusCode(clean.toUpperCase());
        setViewMode('globe');
        audioEngine.playNote(80, 0.85);
        return;
      }
    }

    // 2. Check if comma-separated lat, lng
    if (clean.includes(',')) {
      const [latStr, lngStr] = clean.split(',');
      const latNum = parseFloat(latStr.trim());
      const lngNum = parseFloat(lngStr.trim());
      if (!isNaN(latNum) && !isNaN(lngNum)) {
        setCurrentLat(latNum);
        setCurrentLng(lngNum);
        setPlusCode(encodePlusCode(latNum, lngNum));
        setViewMode('globe');
        audioEngine.playNote(80, 0.85);
        return;
      }
    }

    // 3. Check predefined cities / markers / Home shortcuts
    const lower = clean.toLowerCase();
    if (lower === 'et' || lower.includes('homie') || lower.includes('phone home') || lower === 'home') {
      handleFlyHome();
      return;
    }

    const found = allDisplayMarkers.find((m) => m.name.toLowerCase().includes(lower));
    if (found) {
      handleSelectMarker(found);
      return;
    }

    if (lower.includes('tokyo')) {
      setCurrentLat(35.658);
      setCurrentLng(139.7016);
      setPlusCode(encodePlusCode(35.658, 139.7016));
    } else if (lower.includes('geneva') || lower.includes('cern')) {
      setCurrentLat(46.233);
      setCurrentLng(6.0557);
      setPlusCode(encodePlusCode(46.233, 6.0557));
    } else if (lower.includes('yosemite') || lower.includes('sierra')) {
      setCurrentLat(37.8651);
      setCurrentLng(-119.5383);
      setPlusCode(encodePlusCode(37.8651, -119.5383));
    } else if (lower.includes('francisco') || lower.includes('sf')) {
      setCurrentLat(37.7749);
      setCurrentLng(-122.4194);
      setPlusCode(encodePlusCode(37.7749, -122.4194));
    }
  }, [allDisplayMarkers, handleSelectMarker]);

  // SOS Toggle
  const handleToggleSos = useCallback(() => {
    setSosActive((prev) => !prev);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans">
      {/* 3D WebGL Scene (100vw x 100vh unobstructed) with live overlays */}
      <GlobeStreetScene
        viewMode={viewMode}
        globeBaseLayer={globeBaseLayer}
        activeMarker={activeMarker}
        allMarkers={allDisplayMarkers}
        weather={weather}
        trafficSegments={trafficSegments}
        disasterWarnings={disasters}
        networkNodes={networkNodes}
        gpsBreadcrumbs={gpsBreadcrumbs}
        friends={friends}
        userLat={currentLat}
        userLng={currentLng}
        activeImdfFloor={activeImdfFloor}
        onSelectCoordinate={handleSelectCoordinate}
        onSelectMarker={handleSelectMarker}
        sosActive={sosActive}
        lightingHue={lightingHue}
        rfScanActive={rfScanActive}
        arModeActive={arModeActive}
        elevationPointA={elevationPointA}
        elevationPointB={elevationPointB}
        isPickingElevationPoint={isPickingElevationPoint}
      />

      {/* Minimal Top Telemetry & View Controls */}
      <TopHud
        currentLat={currentLat}
        currentLng={currentLng}
        currentAltitude={currentAltitude}
        plusCode={plusCode}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        globeBaseLayer={globeBaseLayer}
        onChangeGlobeBaseLayer={handleChangeGlobeBaseLayer}
        onSearchQuery={handleSearchQuery}
        sosActive={sosActive}
        onToggleSos={handleToggleSos}
        arModeActive={arModeActive}
        onToggleArMode={handleToggleArMode}
        elevationProfileActive={dockActiveTab === 'elevation'}
        onOpenElevationProfile={handleOpenElevationProfile}
        onFlyHome={handleFlyHome}
        crypticObservatoryOpen={crypticObservatoryOpen}
        onToggleCrypticObservatory={() => {
          setQuantumConsoleOpen(false);
          setDiidSentinelOpen(false);
          setVoidWorkspaceOpen(false);
          setCrystalRootOpen(false);
          setWorldEngineOpen(false);
          setCrypticObservatoryOpen((prev) => !prev);
        }}
        quantumConsoleOpen={quantumConsoleOpen}
        onToggleQuantumConsole={() => {
          setCrypticObservatoryOpen(false);
          setDiidSentinelOpen(false);
          setVoidWorkspaceOpen(false);
          setCrystalRootOpen(false);
          setWorldEngineOpen(false);
          setQuantumConsoleOpen((prev) => !prev);
        }}
        diidSentinelOpen={diidSentinelOpen}
        onToggleDiidSentinel={() => {
          setCrypticObservatoryOpen(false);
          setQuantumConsoleOpen(false);
          setVoidWorkspaceOpen(false);
          setCrystalRootOpen(false);
          setWorldEngineOpen(false);
          setDiidSentinelOpen((prev) => !prev);
        }}
        voidWorkspaceOpen={voidWorkspaceOpen}
        onToggleVoidWorkspace={() => {
          setCrypticObservatoryOpen(false);
          setQuantumConsoleOpen(false);
          setDiidSentinelOpen(false);
          setCrystalRootOpen(false);
          setWorldEngineOpen(false);
          setVoidWorkspaceOpen((prev) => !prev);
        }}
        crystalRootOpen={crystalRootOpen}
        onToggleCrystalRoot={() => {
          setCrypticObservatoryOpen(false);
          setQuantumConsoleOpen(false);
          setDiidSentinelOpen(false);
          setVoidWorkspaceOpen(false);
          setWorldEngineOpen(false);
          setCrystalRootOpen((prev) => !prev);
        }}
        worldEngineOpen={worldEngineOpen}
        onToggleWorldEngine={() => {
          setCrypticObservatoryOpen(false);
          setQuantumConsoleOpen(false);
          setDiidSentinelOpen(false);
          setVoidWorkspaceOpen(false);
          setCrystalRootOpen(false);
          setWorldEngineOpen((prev) => !prev);
        }}
      />

      {/* WORLD ENGINE (◉) · Crystalline Diamond Dust & Molten Platinum Convergence */}
      {worldEngineOpen && (
        <WorldEngineWorkspace
          onClose={() => setWorldEngineOpen(false)}
          onOpenCrystalRoot={() => {
            setWorldEngineOpen(false);
            setCrystalRootOpen(true);
          }}
          onOpenVoidWorkspace={() => {
            setWorldEngineOpen(false);
            setVoidWorkspaceOpen(true);
          }}
          onOpenQuantumConsole={() => {
            setWorldEngineOpen(false);
            setQuantumConsoleOpen(true);
          }}
          onOpenCrypticObservatory={() => {
            setWorldEngineOpen(false);
            setCrypticObservatoryOpen(true);
          }}
          onOpenDiidSentinel={() => {
            setWorldEngineOpen(false);
            setDiidSentinelOpen(true);
          }}
        />
      )}

      {/* AE.CRYSTAL.ROOT v1.0 · Merkle Seed, Ed25519 Checkpoints & Progressive Tiers */}
      {crystalRootOpen && (
        <CrystalRootConsole
          onClose={() => setCrystalRootOpen(false)}
          onOpenWorldEngine={() => {
            setCrystalRootOpen(false);
            setWorldEngineOpen(true);
          }}
          onOpenVoidWorkspace={() => {
            setCrystalRootOpen(false);
            setVoidWorkspaceOpen(true);
          }}
          onOpenQuantumConsole={() => {
            setCrystalRootOpen(false);
            setQuantumConsoleOpen(true);
          }}
          onOpenCrypticObservatory={() => {
            setCrystalRootOpen(false);
            setCrypticObservatoryOpen(true);
          }}
          onOpenDiidSentinel={() => {
            setCrystalRootOpen(false);
            setDiidSentinelOpen(true);
          }}
          onOpenTerrasphereAtlas={() => {
            setCrystalRootOpen(false);
            setTerrasphereAtlasOpen(true);
          }}
          addLog={handleAddDiidLog}
        />
      )}

      {terrasphereAtlasOpen && (
        <TerrasphereAtlasConsole
          onClose={() => setTerrasphereAtlasOpen(false)}
          addLog={handleAddDiidLog}
        />
      )}

      {/* Æ VOID Morphing Engine (AE-M3) · Verifiable Filesystem Galaxy & OS.absorb Kernel */}
      {voidWorkspaceOpen && (
        <VoidMorphingWorkspace
          onClose={() => setVoidWorkspaceOpen(false)}
          initialLat={currentLat}
          initialLng={currentLng}
          onFocusTerraSphereCoordinate={(lat, lng) => {
            setCurrentLat(lat);
            setCurrentLng(lng);
            setPlusCode(encodePlusCode(lat, lng));
            setViewMode('globe');
          }}
          onOpenWorldEngine={() => {
            setVoidWorkspaceOpen(false);
            setWorldEngineOpen(true);
          }}
          onOpenCrystalRoot={() => {
            setVoidWorkspaceOpen(false);
            setCrystalRootOpen(true);
          }}
          onOpenQuantumConsole={() => {
            setVoidWorkspaceOpen(false);
            setQuantumConsoleOpen(true);
          }}
          onOpenCrypticObservatory={() => {
            setVoidWorkspaceOpen(false);
            setCrypticObservatoryOpen(true);
          }}
          onOpenDiidSentinel={() => {
            setVoidWorkspaceOpen(false);
            setDiidSentinelOpen(true);
          }}
        />
      )}

      {/* CRYPTIC · GAIA/NEXUS Unified Mining Computation & Memory Fabric Observatory */}
      {crypticObservatoryOpen && (
        <CrypticObservatory onClose={() => setCrypticObservatoryOpen(false)} />
      )}

      {/* AE.QUANTUM.GRANITE.CRYPTIC · Convergence 1.0 Console */}
      {quantumConsoleOpen && (
        <QuantumConvergenceConsole
          onClose={() => setQuantumConsoleOpen(false)}
          onOpenCrypticObservatory={() => {
            setQuantumConsoleOpen(false);
            setCrypticObservatoryOpen(true);
          }}
          onOpenDiidSentinel={() => {
            setQuantumConsoleOpen(false);
            setDiidSentinelOpen(true);
          }}
        />
      )}

      {/* Restored Sovereign Seal · Crypt Vault (Pandora.sparsebundle) & 1:1 DIID HiiS Workspace */}
      {diidSentinelOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
          <header className="h-14 border-b border-slate-800 bg-slate-950 px-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDiidSentinelOpen(false)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Globe</span>
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <Fingerprint className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="truncate">
                  <div className="text-sm font-semibold text-white truncate">
                    Sovereign Seal · Crypt Vault & Biometric Sentinel
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    WebAuthn FIDO2 Biometric Gate · Pandora.sparsebundle & 1:1 DIID HiiS
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 mr-1">
                <button
                  type="button"
                  onClick={() => setSovereignTab('crypt')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                    sovereignTab === 'crypt'
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Pandora Crypt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSovereignTab('diid')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                    sovereignTab === 'diid'
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  <span>1:1 DIID HiiS</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDiidSentinelOpen(false);
                  setWorldEngineOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-300/40 text-xs text-slate-100"
              >
                <Diamond className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">World Engine</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiidSentinelOpen(false);
                  setCrystalRootOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-sky-700/60 text-xs text-sky-200"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Crystal Root</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiidSentinelOpen(false);
                  setVoidWorkspaceOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-sky-700/60 text-xs text-sky-300"
              >
                <Orbit className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Æ VOID</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiidSentinelOpen(false);
                  setQuantumConsoleOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-indigo-700/60 text-xs text-indigo-300"
              >
                <Atom className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Quantum</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiidSentinelOpen(false);
                  setCrypticObservatoryOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-cyan-700/60 text-xs text-cyan-300"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cryptic</span>
              </button>
            </div>
          </header>
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="max-w-7xl mx-auto space-y-4">
              {sovereignTab === 'crypt' ? (
                <CryptManager
                  config={sovereignCryptConfig}
                  setConfig={setSovereignCryptConfig}
                  state={sovereignCryptState}
                  setState={setSovereignCryptState}
                  vaultFiles={sovereignVaultFiles}
                  setVaultFiles={setSovereignVaultFiles}
                  telemetry={sovereignTelemetry}
                  setTelemetry={setSovereignTelemetry}
                  onMountToggle={() => {
                    setSovereignCryptState((prev) => {
                      const nextMounted = !prev.isMounted;
                      setSovereignTelemetry((t) => ({
                        ...t,
                        cryptStatus: nextMounted ? 'MOUNTED_SECURE' : 'LOCKED',
                      }));
                      return {
                        ...prev,
                        isMounted: nextMounted,
                        lastMountedAt: nextMounted ? new Date().toLocaleTimeString() : prev.lastMountedAt,
                      };
                    });
                  }}
                  addLog={handleAddDiidLog}
                />
              ) : (
                <DiidHiiSWorkspace addLog={handleAddDiidLog} />
              )}
              {diidLogs.length > 0 && (
                <div className="border border-slate-800 rounded-lg bg-slate-900/50 p-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                    Sovereign Seal Biometric & Crypt Audit ({diidLogs.length})
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto font-mono text-[11px]">
                    {diidLogs.map((l) => (
                      <div key={l.id} className="text-slate-300">
                        <span className="text-slate-500">[{l.timestamp}]</span>{' '}
                        <span className="text-emerald-400">{l.source}:</span> {l.message}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* E.T. Phone Home Interstellar Beacon Notification */}
      {etHomeToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-slate-900/95 border border-amber-500/80 rounded-2xl shadow-2xl text-amber-200 text-xs font-mono flex items-center gap-2.5 animate-bounce">
          <span className="text-sm">🔹 🔹</span>
          <span className="font-bold">{etHomeToast}</span>
        </div>
      )}

      {/* Awatch Live News & Emergency Alert Ticker */}
      <NewsAlertTicker
        bulletins={newsBulletins}
        onSelectBulletin={handleSelectBulletin}
      />

      {/* Unified Bottom Control Dock (Zero Viewport Occlusion) */}
      <BottomDock
        markers={markers}
        activeMarker={activeMarker}
        onSelectMarker={handleSelectMarker}
        onAddMarker={handleAddMarker}
        currentLat={currentLat}
        currentLng={currentLng}
        currentAltitude={currentAltitude}
        plusCode={plusCode}
        weather={weather}
        onUpdateWeather={setWeather}
        emergencies={emergencies}
        disasters={disasters}
        trafficSegments={trafficSegments}
        sosActive={sosActive}
        onToggleSos={handleToggleSos}
        onSelectEmergency={handleSelectEmergency}
        onSelectDisaster={handleSelectDisaster}
        onSelectTraffic={handleSelectTraffic}
        onReportIncident={handleReportIncident}
        friends={friends}
        activeImdfFloor={activeImdfFloor}
        onSelectFloor={setActiveImdfFloor}
        onLocateFriend={handleLocateFriend}
        onAddFriend={handleAddFriend}
        onUpdateFriendPrivacy={handleUpdateFriendPrivacy}
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
        trailCams={trailCams}
        onFlyToCam={handleFlyToCam}
        networkNodes={networkNodes}
        networkPackets={networkPackets}
        alertRules={alertRules}
        remedyLogs={remedyLogs}
        onTriggerRemedy={handleTriggerRemedy}
        onUpdateAlertRule={handleUpdateAlertRule}
        gpsBreadcrumbs={gpsBreadcrumbs}
        onClearBreadcrumbs={handleClearBreadcrumbs}
        homeRules={homeRules}
        onToggleHomeRule={handleToggleHomeRule}
        onFireHomeRule={handleFireHomeRule}
        rfScanActive={rfScanActive}
        onToggleRfScan={handleToggleRfScan}
        elevationPointA={elevationPointA}
        elevationPointB={elevationPointB}
        onChangeElevationPointA={setElevationPointA}
        onChangeElevationPointB={setElevationPointB}
        isPickingElevationPoint={isPickingElevationPoint}
        onSetPickingElevationPoint={setIsPickingElevationPoint}
        onFlyToCoordinate={handleFlyToCoordinate}
        externalActiveTab={dockActiveTab}
      />
    </div>
  );
}
