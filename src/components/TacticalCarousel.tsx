import React, { useState, useRef, useEffect } from 'react';
import { 
  Shield, 
  Cpu, 
  Zap, 
  Settings, 
  Database, 
  Cloud, 
  ChevronLeft, 
  ChevronRight, 
  Radio, 
  Compass, 
  Info, 
  Activity, 
  Binary, 
  Map
} from 'lucide-react';
import { ArmyNode, HardeningMode, SingularityState } from '../types';

interface TacticalCarouselProps {
  nodes: ArmyNode[];
  resilienceIndex: number;
  dataRate: number;
  jammingCount: number;
  hardening: HardeningMode;
  formation: string;
  singularity: SingularityState;
}

export default function TacticalCarousel({
  nodes,
  resilienceIndex,
  dataRate,
  jammingCount,
  hardening,
  formation,
  singularity
}: TacticalCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const currentTranslate = useRef(0);
  const prevTranslate = useRef(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Swarm metrics calculations for live slides
  const activeNodes = nodes.filter(n => n.state === 'active');
  const jammedNodes = nodes.filter(n => n.state === 'jammed');
  const reconfigNodes = nodes.filter(n => n.state === 'reconfiguring');
  const disabledNodes = nodes.filter(n => n.state === 'disabled');
  
  const avgBattery = nodes.length > 0 
    ? Math.round(nodes.reduce((sum, n) => sum + n.battery, 0) / nodes.length) 
    : 0;

  const totalShields = nodes.reduce((sum, n) => sum + n.shield, 0);
  const maxPossibleShields = nodes.reduce((sum, n) => sum + (n.maxShield || 100), 0);
  const avgShieldPct = maxPossibleShields > 0 ? Math.round((totalShields / maxPossibleShields) * 100) : 0;

  // Carousel Slides HTML Contents
  const slides = [
    {
      id: 'swarm-status',
      title: 'Swarm Matrix Core',
      icon: <Activity className="w-4 h-4 text-gold-400" />,
      tag: 'LIVE TELEMETRY',
      color: 'border-gold-500/20 shadow-gold-500/5',
      content: (
        <div className="grid grid-cols-2 gap-3 h-full font-mono text-[11px] text-slate-300">
          <div className="space-y-1.5 bg-slate-950/40 border border-slate-900 rounded p-2 flex flex-col justify-between">
            <span className="text-slate-500 text-[9px] uppercase tracking-wider">Node Allocations</span>
            <div className="grid grid-cols-2 gap-1 text-[10px]">
              <span className="text-emerald-400">● {activeNodes.length} ACTV</span>
              <span className="text-red-400">▲ {jammedNodes.length} JAMD</span>
              <span className="text-cyan-400">◆ {reconfigNodes.length} RCFG</span>
              <span className="text-slate-500">■ {disabledNodes.length} DSBL</span>
            </div>
          </div>
          <div className="space-y-1 bg-slate-950/40 border border-slate-900 rounded p-2 flex flex-col justify-between">
            <span className="text-slate-500 text-[9px] uppercase tracking-wider">Grid Resilience</span>
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-bold text-slate-100">{Math.round(resilienceIndex)}%</span>
              <span className="text-[9px] text-emerald-400">STABLE</span>
            </div>
            <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  resilienceIndex > 70 ? 'bg-emerald-500' : resilienceIndex > 40 ? 'bg-gold-500' : 'bg-red-500'
                }`}
                style={{ width: `${resilienceIndex}%` }}
              ></div>
            </div>
          </div>
          <div className="space-y-1 bg-slate-950/40 border border-slate-900 rounded p-2 flex flex-col justify-between col-span-2">
            <div className="flex justify-between items-center text-[10px]">
              <span className="text-slate-500 uppercase tracking-wider">Swarm Capacities</span>
              <span className="text-slate-400">TX: {dataRate.toFixed(2)} MB/s</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[9px]">
              <div className="flex justify-between">
                <span className="text-slate-500">AVG BATTERY:</span>
                <span className={avgBattery < 25 ? 'text-red-400 font-bold' : 'text-slate-200'}>{avgBattery}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">AVG SHIELDS:</span>
                <span className="text-slate-200">{avgShieldPct}%</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'healing-protocols',
      title: 'Healing Protocols',
      icon: <Shield className="w-4 h-4 text-emerald-400" />,
      tag: 'ACTIVE SYSTEM',
      color: 'border-emerald-500/20 shadow-emerald-500/5',
      content: (
        <div className="flex flex-col justify-between h-full font-mono text-[11px] text-slate-300">
          <div className="bg-slate-950/40 border border-slate-900 rounded p-2.5 space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                {hardening.replace('_', ' ')}
              </span>
              <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 border border-emerald-500/20 rounded font-bold">
                ENGAGED
              </span>
            </div>
            <p className="text-[10px] text-slate-400 leading-tight">
              {hardening === 'frequency_hopping' && 'Modulating wireless transport spectrum dynamically at 42 hops/sec to bypass broadband jamming.'}
              {hardening === 'cryptographic_healing' && 'Rebuilding damaged routing structures in-flight via decentralized Byzantine-fault cryptographic consensus.'}
              {hardening === 'plasma_shield' && 'Broadcasting synchronized high-power electromagnetic barrier waves to mitigate active EMP sectors.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1.5 mt-2 text-center text-[9px]">
            <div className="bg-slate-950/60 border border-slate-900/60 rounded py-1">
              <span className="text-slate-500 block">REPAIR RATE</span>
              <span className="text-emerald-400 font-bold">{hardening === 'cryptographic_healing' ? '1.8x' : '1.0x'}</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-900/60 rounded py-1">
              <span className="text-slate-500 block">EMP DAMPING</span>
              <span className="text-emerald-400 font-bold">{hardening === 'plasma_shield' ? '92%' : '15%'}</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-900/60 rounded py-1">
              <span className="text-slate-500 block">BANDWIDTH+</span>
              <span className="text-emerald-400 font-bold">{hardening === 'frequency_hopping' ? '+1.4MB' : '+0.0MB'}</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'formations',
      title: 'Swarm Formation',
      icon: <Compass className="w-4 h-4 text-cyan-400" />,
      tag: 'GEOMETRY MATRIX',
      color: 'border-cyan-500/20 shadow-cyan-500/5',
      content: (
        <div className="flex flex-col justify-between h-full font-mono text-[11px] text-slate-300">
          <div className="bg-slate-950/40 border border-slate-900 rounded p-2.5 flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider">Active Formation</span>
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-widest">{formation.replace('_', ' ')}</span>
            </div>
            <div className="w-9 h-9 border border-slate-800 rounded flex items-center justify-center bg-slate-950/80">
              <Map className="w-5 h-5 text-cyan-500/60" />
            </div>
          </div>
          
          <div className="space-y-1.5 bg-slate-950/40 border border-slate-900 rounded p-2 text-[9.5px]">
            <div className="flex justify-between">
              <span className="text-slate-500">TARGET DIAMETER:</span>
              <span className="text-slate-200">{formation === 'orbit' ? '55m' : formation === 'shield_wall' ? '45m' : 'Scattered'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">COHESION FORCE:</span>
              <span className="text-cyan-400 font-bold">12.4 nN</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">AUTO-ALIGNMENT:</span>
              <span className="text-emerald-400">ACTIVE</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'singularity-core',
      title: 'Singularity Attractor',
      icon: <Radio className="w-4 h-4 text-purple-400" />,
      tag: 'GRAVITATIONAL FIELD',
      color: 'border-purple-500/20 shadow-purple-500/5',
      content: (
        <div className="grid grid-cols-2 gap-2.5 h-full font-mono text-[11px] text-slate-300">
          <div className="bg-slate-950/40 border border-slate-900 rounded p-2 flex flex-col justify-between">
            <span className="text-slate-500 text-[9px] uppercase tracking-wider">Field Parameters</span>
            <div className="space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-500">MASS:</span>
                <span className="text-purple-400 font-bold">{singularity.mass.toFixed(1)}x</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">RESONANCE:</span>
                <span className="text-slate-200">{singularity.resonance.toFixed(1)}Hz</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-950/40 border border-slate-900 rounded p-2 flex flex-col justify-between">
            <span className="text-slate-500 text-[9px] uppercase tracking-wider">Gravitational Core</span>
            <div className="space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-500">PULSE STATUS:</span>
                <span className={singularity.pulseActive ? 'text-emerald-400 font-bold animate-pulse' : 'text-slate-500'}>
                  {singularity.pulseActive ? 'EXPANDING' : 'READY'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">AUTO-HOOK:</span>
                <span className={singularity.autoHookEnabled ? 'text-emerald-400' : 'text-slate-500'}>
                  {singularity.autoHookEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          </div>

          <div className="col-span-2 bg-slate-950/40 border border-slate-900 rounded p-2 flex items-center justify-between text-[9.5px]">
            <span className="text-slate-500">AUTO-PULSE THRESHOLD:</span>
            <span className="text-purple-400 font-bold">
              {singularity.autoHookParameters.autoPulseThreshold > 0 
                ? `${singularity.autoHookParameters.autoPulseThreshold}% Resilience` 
                : 'OFF'}
            </span>
          </div>
        </div>
      )
    },
    {
      id: 'oauth-vault',
      title: 'Cloud Vault Status',
      icon: <Cloud className="w-4 h-4 text-cyan-400" />,
      tag: 'AUTHORIZED OAUTH',
      color: 'border-cyan-500/20 shadow-cyan-500/5',
      content: (
        <div className="flex flex-col justify-between h-full font-mono text-[11px] text-slate-300">
          <div className="bg-slate-950/40 border border-slate-900 rounded p-2 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[9px] text-slate-500 uppercase tracking-wider">Cloud Storage Endpoint</span>
              <span className="text-xs font-bold text-cyan-400 truncate font-mono">Google Drive Workspace</span>
            </div>
            <div className="w-6 h-6 rounded-full bg-cyan-950/40 border border-cyan-800/60 flex items-center justify-center">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-2 text-[9px] mt-1">
            <div className="bg-slate-950/60 border border-slate-900/60 rounded p-1.5">
              <span className="text-slate-500 block">SECURE CREDENTIAL</span>
              <span className="text-emerald-400 font-bold">ACTIVE KEY</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-900/60 rounded p-1.5">
              <span className="text-slate-500 block">SYNC STORAGE</span>
              <span className="text-cyan-400 font-bold">FIRESTORE DB</span>
            </div>
          </div>
        </div>
      )
    }
  ];

  // Infinite sliding navigation
  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  // Drag/Swipe Gesture Handling
  const handleTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const currentX = e.touches[0].clientX;
    const diff = currentX - startX.current;
    
    // Prevent default scroll behaviors during horizontal swipe
    if (Math.abs(diff) > 10) {
      if (e.cancelable) e.preventDefault();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const endX = e.changedTouches[0].clientX;
    const diff = startX.current - endX;

    if (diff > 50) {
      handleNext();
    } else if (diff < -50) {
      handlePrev();
    }
    setIsDragging(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    startX.current = e.clientX;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const endX = e.clientX;
    const diff = startX.current - endX;

    if (diff > 50) {
      handleNext();
    } else if (diff < -50) {
      handlePrev();
    }
    setIsDragging(false);
  };

  return (
    <div 
      id="tactical-swarm-carousel-panel" 
      className="bg-slate-950/60 border border-slate-900 rounded-xl p-4 shadow-xl select-none relative overflow-hidden"
    >
      <div className="flex justify-between items-center mb-3.5 border-b border-slate-900/80 pb-2">
        <div className="flex items-center gap-2">
          <Binary className="w-4 h-4 text-gold-400" />
          <span className="text-[11px] font-bold font-mono text-slate-300 uppercase tracking-widest">
            Tactical Node Stream & Diagnostics
          </span>
          <span className="text-[8px] font-mono bg-gold-500/10 text-gold-400 px-1 py-0.5 rounded border border-gold-500/20 animate-pulse">
            SWIPEABLE INDEX
          </span>
        </div>

        {/* Manual Carousel Navigation Arrows */}
        <div className="flex items-center gap-1.5 z-20">
          <button
            onClick={handlePrev}
            className="p-1 hover:bg-slate-800 text-slate-500 hover:text-slate-200 border border-slate-900 rounded transition-all cursor-pointer"
            title="Previous diagnostic card"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          
          {/* Indicators dots */}
          <div className="flex items-center gap-1 px-1">
            {slides.map((_, i) => (
              <span
                key={i}
                onClick={() => setCurrentIndex(i)}
                className={`w-1.5 h-1.5 rounded-full cursor-pointer transition-all ${
                  i === currentIndex ? 'bg-gold-500 scale-125' : 'bg-slate-800 hover:bg-slate-600'
                }`}
              />
            ))}
          </div>

          <button
            onClick={handleNext}
            className="p-1 hover:bg-slate-800 text-slate-500 hover:text-slate-200 border border-slate-900 rounded transition-all cursor-pointer"
            title="Next diagnostic card"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Slide frame wrapper with touch/mouse swipe listeners */}
      <div 
        ref={carouselRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => setIsDragging(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-hidden cursor-grab active:cursor-grabbing min-h-[145px]"
      >
        {/* Render visible slides using a responsive layout or translation */}
        <div 
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <div 
              key={slide.id} 
              className="w-full flex-shrink-0 px-1"
              style={{ width: '100%' }}
            >
              <div className={`bg-slate-900/50 border ${slide.color} rounded-lg p-3 h-full flex flex-col justify-between backdrop-blur-sm min-h-[145px]`}>
                {/* Header info of card */}
                <div className="flex justify-between items-center mb-2.5">
                  <span className="text-[10px] font-bold font-mono text-slate-400 flex items-center gap-1.5 uppercase tracking-wide">
                    {slide.icon}
                    {slide.title}
                  </span>
                  <span className="text-[8.5px] font-mono text-slate-500">
                    {slide.tag}
                  </span>
                </div>

                {/* HTML content body of card */}
                <div className="flex-1">
                  {slide.content}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
