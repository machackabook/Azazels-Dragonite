import React from 'react';
import { ArmyNode, HardeningMode } from '../types';
import { Activity, ShieldAlert, Cpu, Network, Wifi, Percent } from 'lucide-react';

interface TelemetryStatsProps {
  nodes: ArmyNode[];
  resilienceIndex: number;
  dataRate: number;
  jammingCount: number;
  hardening: HardeningMode;
  resilienceHistory: number[];
}

export default function TelemetryStats({
  nodes,
  resilienceIndex,
  dataRate,
  jammingCount,
  hardening,
  resilienceHistory,
}: TelemetryStatsProps) {
  const activeNodesCount = nodes.filter(n => n.state === 'active' || n.state === 'reconfiguring').length;
  const jammedNodesCount = nodes.filter(n => n.state === 'jammed').length;
  const disabledNodesCount = nodes.filter(n => n.state === 'disabled').length;
  const totalNodesCount = nodes.length;

  // Render a responsive path for the Resilience Index Sparkline
  const renderSparkline = () => {
    if (resilienceHistory.length < 2) return null;
    const width = 300;
    const height = 48;
    const padding = 2;
    
    // Scale history points to fit the sparkline box
    const points = resilienceHistory.map((val, idx) => {
      const x = (idx / (resilienceHistory.length - 1)) * (width - padding * 2) + padding;
      // Invert Y because 0,0 is top-left in SVG
      const y = height - (val / 100) * (height - padding * 2) - padding;
      return `${x},${y}`;
    }).join(' ');

    let sparklineColor = '#e5a435'; // gold
    if (resilienceIndex < 40) sparklineColor = '#ef4444'; // red
    else if (resilienceIndex < 75) sparklineColor = '#f59e0b'; // amber
    else if (hardening === 'cryptographic_healing') sparklineColor = '#10b889'; // green

    return (
      <svg id="resilience-sparkline" viewBox={`0 0 ${width} ${height}`} className="w-full h-12 overflow-visible">
        <defs>
          <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={sparklineColor} stopOpacity="0.25" />
            <stop offset="100%" stopColor={sparklineColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {/* Fill Area */}
        <path
          d={`M ${padding},${height} L ${points} L ${width - padding},${height} Z`}
          fill="url(#sparklineGrad)"
        />
        {/* Stroke Line */}
        <polyline
          fill="none"
          stroke={sparklineColor}
          strokeWidth="1.5"
          points={points}
        />
        {/* Current Value Dot */}
        {resilienceHistory.length > 0 && (
          <circle
            cx={(width - padding)}
            cy={height - (resilienceIndex / 100) * (height - padding * 2) - padding}
            r="3"
            fill={sparklineColor}
            className="animate-ping"
          />
        )}
      </svg>
    );
  };

  return (
    <div id="telemetry-stats-root" className="grid grid-cols-1 md:grid-cols-4 gap-4 w-full">
      
      {/* 1. Swarm Sentry Status */}
      <div id="stat-card-swarm" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-md">
        <div className="flex justify-between items-start">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
              SWARM SENTRIES
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-sans font-bold text-gold-400">
                {activeNodesCount}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                / {totalNodesCount} ONLINE
              </span>
            </div>
          </div>
          <div className="p-2 bg-gold-500/10 border border-gold-500/20 text-gold-400 rounded-lg">
            <Cpu className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-slate-950 pt-2.5 mt-3 text-[10px] font-mono">
          <div className="flex items-center gap-1 text-slate-400">
            <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></span>
            <span>{jammedNodesCount} Jammed</span>
          </div>
          <div className="flex items-center gap-1 text-slate-400">
            <span className="w-1.5 h-1.5 bg-slate-600 rounded-full"></span>
            <span>{disabledNodesCount} Offline</span>
          </div>
        </div>
      </div>

      {/* 2. Resilience Health Index */}
      <div id="stat-card-resilience" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-md md:col-span-2">
        <div className="flex justify-between items-start">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
              MESH INTEGRITY & PATH RESILIENCE
            </span>
            <div className="flex items-baseline gap-1">
              <span className={`text-2xl font-sans font-bold ${
                resilienceIndex < 40 ? 'text-red-400' :
                resilienceIndex < 75 ? 'text-amber-400' :
                'text-emerald-400'
              }`}>
                {resilienceIndex.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 font-mono">% SHIELD RATIO</span>
            </div>
          </div>
          
          <div className={`p-2 rounded-lg text-xs font-mono font-bold flex items-center gap-1 capitalize ${
            hardening === 'standard' ? 'bg-slate-800 text-slate-400 border border-slate-700/50' :
            hardening === 'frequency_hopping' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
            hardening === 'cryptographic_healing' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
          }`}>
            <Network className="w-3.5 h-3.5" />
            {hardening.replace('_', ' ')}
          </div>
        </div>

        {/* Dynamic Canvas Sparkline */}
        <div id="resilience-history-chart" className="mt-3 border-t border-slate-950 pt-2 flex-1 flex flex-col justify-end">
          {renderSparkline()}
        </div>
      </div>

      {/* 3. Real-Time Telemetry Rate */}
      <div id="stat-card-bandwidth" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-md">
        <div className="flex justify-between items-start">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
              MESH TRANSMISSION RATE
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-sans font-bold text-slate-100">
                {dataRate.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500 font-mono">GB/S</span>
            </div>
          </div>
          <div className="p-2 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg">
            <Wifi className="w-4 h-4" />
          </div>
        </div>

        <div className="flex justify-between items-center border-t border-slate-950 pt-2.5 mt-3 text-[10px] font-mono">
          <span className="text-slate-500 uppercase">ACTIVE JAM SINK:</span>
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
            jammingCount > 0 ? 'bg-red-500/15 text-red-400 animate-pulse' : 'bg-slate-800 text-slate-400'
          }`}>
            {jammingCount > 0 ? `${jammingCount} ACTIVE ZONE` : 'NO EMP FEED'}
          </span>
        </div>
      </div>

    </div>
  );
}
