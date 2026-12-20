import React, { useState, useEffect, useRef } from 'react';
import { Globe, Navigation, Building2, Compass, Copy, Check, Search, AlertTriangle, Camera, Mountain, Home, Layers, ChevronDown, Satellite, Map as MapIcon, Moon, Cpu, Atom, Fingerprint, Orbit, ShieldCheck, Diamond } from 'lucide-react';
import { ViewMode, GlobeBaseLayer } from '../types';

interface TopHudProps {
  currentLat: number;
  currentLng: number;
  currentAltitude: number;
  plusCode: string;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  globeBaseLayer: GlobeBaseLayer;
  onChangeGlobeBaseLayer: (layer: GlobeBaseLayer) => void;
  onSearchQuery: (query: string) => void;
  sosActive: boolean;
  onToggleSos: () => void;
  arModeActive: boolean;
  onToggleArMode: () => void;
  elevationProfileActive?: boolean;
  onOpenElevationProfile?: () => void;
  onFlyHome?: () => void;
  crypticObservatoryOpen?: boolean;
  onToggleCrypticObservatory?: () => void;
  quantumConsoleOpen?: boolean;
  onToggleQuantumConsole?: () => void;
  diidSentinelOpen?: boolean;
  onToggleDiidSentinel?: () => void;
  voidWorkspaceOpen?: boolean;
  onToggleVoidWorkspace?: () => void;
  crystalRootOpen?: boolean;
  onToggleCrystalRoot?: () => void;
  worldEngineOpen?: boolean;
  onToggleWorldEngine?: () => void;
}

const GLOBE_BASE_LAYERS: {
  id: GlobeBaseLayer;
  label: string;
  description: string;
  accentClass: string;
  swatchClass: string;
}[] = [
  {
    id: 'satellite',
    label: 'Satellite',
    description: 'NASA Blue Marble imagery & ocean bathymetry',
    accentClass: 'text-cyan-300',
    swatchClass: 'bg-gradient-to-br from-sky-700 via-emerald-700 to-blue-950',
  },
  {
    id: 'topographic',
    label: 'Topographic',
    description: 'Hypsometric relief contours & summit elevations',
    accentClass: 'text-emerald-300',
    swatchClass: 'bg-gradient-to-br from-emerald-700 via-amber-700 to-sky-900',
  },
  {
    id: 'night_lights',
    label: 'Night Lights',
    description: 'Black Marble nocturnal cities & transit corridors',
    accentClass: 'text-amber-300',
    swatchClass: 'bg-gradient-to-br from-indigo-950 via-slate-950 to-amber-500',
  },
];

export const TopHud: React.FC<TopHudProps> = ({
  currentLat,
  currentLng,
  currentAltitude,
  plusCode,
  viewMode,
  onChangeViewMode,
  globeBaseLayer,
  onChangeGlobeBaseLayer,
  onSearchQuery,
  sosActive,
  onToggleSos,
  arModeActive,
  onToggleArMode,
  elevationProfileActive,
  onOpenElevationProfile,
  onFlyHome,
  crypticObservatoryOpen,
  onToggleCrypticObservatory,
  quantumConsoleOpen,
  onToggleQuantumConsole,
  diidSentinelOpen,
  onToggleDiidSentinel,
  voidWorkspaceOpen,
  onToggleVoidWorkspace,
  crystalRootOpen,
  onToggleCrystalRoot,
  worldEngineOpen,
  onToggleWorldEngine,
}) => {
  const [copied, setCopied] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false);
  const overlayMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!overlayMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (overlayMenuRef.current && !overlayMenuRef.current.contains(event.target as Node)) {
        setOverlayMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOverlayMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [overlayMenuOpen]);

  const activeLayerMeta = GLOBE_BASE_LAYERS.find((l) => l.id === globeBaseLayer) ?? GLOBE_BASE_LAYERS[0];

  const handleCopyPlusCode = () => {
    navigator.clipboard.writeText(plusCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      onSearchQuery(searchInput.trim());
      setSearchInput('');
    }
  };

  return (
    <header className="absolute top-3 left-3 right-3 pointer-events-none z-20 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
      {/* Brand & Telemetry Badge */}
      <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/90 border border-slate-700/80 px-3.5 py-2 rounded-xl text-slate-200 shadow-xl">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
          <span className="font-semibold tracking-wider text-white uppercase text-[11px]">TERRASPHERE 3D</span>
        </div>

        <div className="h-4 w-px bg-slate-700" />

        {/* Real-time Latitude & Longitude & Altitude */}
        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
          <span>{currentLat >= 0 ? `${currentLat.toFixed(4)}°N` : `${Math.abs(currentLat).toFixed(4)}°S`}</span>
          <span>{currentLng >= 0 ? `${currentLng.toFixed(4)}°E` : `${Math.abs(currentLng).toFixed(4)}°W`}</span>
          <span className="text-cyan-400 font-medium">ALT: {currentAltitude}m</span>
        </div>

        <div className="h-4 w-px bg-slate-700" />

        {/* Plus Code Badge with Copy */}
        <div className="flex items-center gap-1.5 bg-slate-800/90 px-2 py-1 rounded border border-cyan-500/30 font-mono text-[11px]">
          <span className="text-cyan-400 font-semibold">{plusCode}</span>
          <button
            onClick={handleCopyPlusCode}
            title="Copy Google Plus Code"
            className="text-slate-400 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Global Search Bar (Plus Code, Coordinates, City) */}
      <form
        onSubmit={handleSearchSubmit}
        className="pointer-events-auto flex items-center bg-slate-900/90 border border-slate-700/80 rounded-xl px-2.5 py-1.5 shadow-xl w-full max-w-xs"
      >
        <Search className="w-3.5 h-3.5 text-slate-400 mr-2 flex-shrink-0" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search Plus Code, city, or coordinates..."
          className="bg-transparent text-white placeholder-slate-400 text-xs focus:outline-none w-full font-mono"
        />
        <button
          type="submit"
          className="ml-1 bg-cyan-600 hover:bg-cyan-500 text-white px-2 py-0.5 rounded text-[10px] font-medium transition-colors"
        >
          FLY
        </button>
      </form>

      {/* View Mode Switcher & Emergency SOS */}
      <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/80 p-1 rounded-xl shadow-xl">
        <button
          onClick={() => onChangeViewMode('globe')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            viewMode === 'globe' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Globe 3D</span>
        </button>

        <button
          onClick={() => onChangeViewMode('street')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            viewMode === 'street' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Street View</span>
        </button>

        <button
          onClick={() => onChangeViewMode('indoor')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            viewMode === 'indoor' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Apple IMDF</span>
        </button>

        <button
          onClick={() => onChangeViewMode('orbit')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            viewMode === 'orbit' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Orbit</span>
        </button>

        {/* Globe Base Layer Overlay Selector (Satellite / Topographic / Night Lights) */}
        <div ref={overlayMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setOverlayMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={overlayMenuOpen}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              overlayMenuOpen
                ? 'bg-slate-800 text-white border-cyan-500/70'
                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-800 border-slate-700/80'
            }`}
            title="Switch Globe Base Layer (Satellite, Topographic, Night Lights)"
          >
            <Layers className={`w-3.5 h-3.5 ${activeLayerMeta.accentClass}`} />
            <span>Overlay</span>
            <span className="hidden xl:inline text-[10px] font-mono text-slate-400 border-l border-slate-700 pl-1.5">
              {activeLayerMeta.label}
            </span>
            <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${overlayMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {overlayMenuOpen && (
            <div
              role="menu"
              aria-label="Globe base layer style"
              className="absolute right-0 top-full mt-2 w-64 z-40 bg-slate-900/95 border border-slate-700/90 rounded-xl shadow-2xl p-1.5"
            >
              <div className="px-2.5 py-1.5 border-b border-slate-800 mb-1 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Globe Base Layer
                </span>
                <span className="text-[10px] font-mono text-cyan-400">{activeLayerMeta.label}</span>
              </div>

              <div className="flex flex-col gap-1">
                {GLOBE_BASE_LAYERS.map((layer) => {
                  const isActive = globeBaseLayer === layer.id;
                  const LayerIcon =
                    layer.id === 'satellite' ? Satellite : layer.id === 'topographic' ? MapIcon : Moon;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      onClick={() => {
                        onChangeGlobeBaseLayer(layer.id);
                        setOverlayMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors border ${
                        isActive
                          ? 'bg-slate-800 border-cyan-500/60 text-white'
                          : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-md border border-slate-600/80 flex items-center justify-center flex-shrink-0 ${layer.swatchClass}`}
                      >
                        <LayerIcon className={`w-3.5 h-3.5 ${layer.accentClass}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{layer.label}</span>
                          {isActive && <Check className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                          {layer.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Home Base / E.T. Phone Home Teleport Button */}
        {onFlyHome && (
          <button
            onClick={onFlyHome}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-600/60 shadow-sm transition-all"
            title='E.T. Phone Home — Return to Home Base (SF Mission HQ & Interstellar Uplink)'
          >
            <Home className="w-3.5 h-3.5 text-amber-400" />
            <span>Home</span>
          </button>
        )}

        <div className="h-4 w-px bg-slate-700 mx-1" />

        {/* SOS Emergency Toggle Button */}
        <button
          onClick={onToggleSos}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
            sosActive
              ? 'bg-red-600 text-white ring-2 ring-red-400/50'
              : 'bg-red-950/70 text-red-300 hover:bg-red-900 border border-red-700/50'
          }`}
          title="Emergency Response Dispatch & SOS Beacon"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{sosActive ? 'SOS ACTIVE' : 'SOS'}</span>
        </button>

        {/* AR Camera Overlay Toggle */}
        <button
          onClick={onToggleArMode}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
            arModeActive
              ? 'bg-cyan-600 text-white ring-2 ring-cyan-400/50 animate-pulse'
              : 'bg-slate-800 text-cyan-300 hover:bg-slate-700 border border-cyan-700/50'
          }`}
          title="Toggle AR Camera Overlay Mode with Live Telemetry"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{arModeActive ? 'AR CAM: ON' : 'AR CAM'}</span>
        </button>

        {/* Elevation Cross-Section Profile Tool */}
        {onOpenElevationProfile && (
          <button
            onClick={onOpenElevationProfile}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              elevationProfileActive
                ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50 shadow-md'
                : 'bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900 border border-emerald-700/60'
            }`}
            title="Calculate and display cross-section elevation profile between two coordinates on the globe"
          >
            <Mountain className="w-3.5 h-3.5" />
            <span>Elevation Profile</span>
          </button>
        )}

        {/* CRYPTIC · GAIA/NEXUS Computational Fabric Observatory */}
        {onToggleCrypticObservatory && (
          <button
            type="button"
            onClick={onToggleCrypticObservatory}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              crypticObservatoryOpen
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-slate-800 text-cyan-300 hover:bg-slate-700 border-cyan-700/60'
            }`}
            title="Open CRYPTIC · GAIA/NEXUS Unified Mining Computation & Memory Fabric Observatory"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Cryptic Fabric</span>
          </button>
        )}

        {/* AE.QUANTUM.GRANITE.CRYPTIC Convergence Console */}
        {onToggleQuantumConsole && (
          <button
            type="button"
            onClick={onToggleQuantumConsole}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              quantumConsoleOpen
                ? 'bg-indigo-600 text-white border-indigo-400'
                : 'bg-slate-800 text-indigo-300 hover:bg-slate-700 border-indigo-700/60'
            }`}
            title="Open AE.QUANTUM.GRANITE.CRYPTIC Convergence 1.0 Console"
          >
            <Atom className="w-3.5 h-3.5" />
            <span>Quantum</span>
          </button>
        )}

        {/* Restored Sovereign Seal · 1:1 DIID HiiS + Biometric Camera Feed */}
        {onToggleDiidSentinel && (
          <button
            type="button"
            onClick={onToggleDiidSentinel}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              diidSentinelOpen
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-800 text-emerald-300 hover:bg-slate-700 border-emerald-700/60'
            }`}
            title="Open Sovereign Seal / 1:1 DIID HiiS Workspace & Real-Time Biometric Camera Feed"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span>DIID Sentinel</span>
          </button>
        )}

        {/* Æ VOID Morphing Engine (AE-M3) & Filesystem Galaxy */}
        {onToggleVoidWorkspace && (
          <button
            type="button"
            onClick={onToggleVoidWorkspace}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              voidWorkspaceOpen
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-800 text-sky-300 hover:bg-slate-700 border-sky-700/60'
            }`}
            title="Open Æ VOID Morphing Engine (AE-M3), Filesystem Galaxy & OS.absorb Kernel"
          >
            <Orbit className="w-3.5 h-3.5" />
            <span>Æ VOID</span>
          </button>
        )}

        {/* AE.CRYSTAL.ROOT v1.0 Merkle Seed & Provenance Foundation */}
        {onToggleCrystalRoot && (
          <button
            type="button"
            onClick={onToggleCrystalRoot}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              crystalRootOpen
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-800 text-sky-200 hover:bg-slate-700 border-sky-700/60'
            }`}
            title="Open AE.CRYSTAL.ROOT v1.0 — Merkle Seed, Ed25519 Signed Checkpoints & Tier 0-V Provenance"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Crystal Root</span>
          </button>
        )}

        {/* WORLD ENGINE (◉) Diamond Dust & Molten Platinum Convergence */}
        {onToggleWorldEngine && (
          <button
            type="button"
            onClick={onToggleWorldEngine}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              worldEngineOpen
                ? 'bg-slate-100 text-slate-950 border-white'
                : 'bg-slate-800 text-slate-100 hover:bg-slate-700 border-slate-400/50'
            }`}
            title="Open World Engine (◉) — Diamond Dust & Molten Platinum Convergence, Midway Check & 35 TDocs"
          >
            <Diamond className="w-3.5 h-3.5 text-sky-400" />
            <span>World Engine</span>
          </button>
        )}
      </div>
    </header>
  );
};
