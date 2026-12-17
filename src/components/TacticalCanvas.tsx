import React, { useState, useRef, useEffect } from 'react';
import { ArmyNode, JammingZone, NetworkPacket, HardeningMode, SingularityState, DiagnosticProbe, SwarmGovernanceState } from '../types';
import { NODE_METADATA } from '../utils/simulation';
import { Shield, Battery, Zap, AlertTriangle, Cpu, Radio } from 'lucide-react';

// Pure mathematical generator for organic elevation contours mimicking earth topography
const generateContourPath = (cx: number, cy: number, r: number, waves: number, amplitude: number) => {
  let d = '';
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = r + Math.sin(angle * waves) * amplitude;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) d += `M ${x.toFixed(2)} ${y.toFixed(2)}`;
    else d += ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  d += ' Z';
  return d;
};

interface TacticalCanvasProps {
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  packets: NetworkPacket[];
  singularity: SingularityState;
  hardening: HardeningMode;
  onCanvasClick: (x: number, y: number) => void;
  onCanvasDoubleClick: (x: number, y: number) => void;
  onNodeClick: (nodeId: string, event: React.MouseEvent) => void;
  onMoveJammingZone: (id: string, x: number, y: number) => void;
  onNodeDrag: (nodeId: string, x: number, y: number) => void;
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;
  probes?: DiagnosticProbe[];
  probeDeploymentMode?: boolean;
  onRemoveProbe?: (id: string) => void;
  swarmGovernance?: SwarmGovernanceState;
}

export default function TacticalCanvas({
  nodes,
  jammingZones,
  packets,
  singularity,
  hardening,
  onCanvasClick,
  onCanvasDoubleClick,
  onNodeClick,
  onMoveJammingZone,
  onNodeDrag,
  selectedNodeId,
  setSelectedNodeId,
  probes = [],
  probeDeploymentMode = false,
  onRemoveProbe,
  swarmGovernance = 'MANUAL_COMMAND',
}: TacticalCanvasProps) {
  const isAutonomousGovernance = swarmGovernance === 'AUTONOMOUS_GOVERNANCE';
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [draggedZoneId, setDraggedZoneId] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<ArmyNode | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Get coordinates relative to SVG viewBox (0-100)
  const getRelativeCoords = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getRelativeCoords(e);
    
    // Check if clicked on a jamming zone first
    for (const zone of jammingZones) {
      const dx = coords.x - zone.x;
      const dy = coords.y - zone.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= zone.radius) {
        setDraggedZoneId(zone.id);
        return;
      }
    }

    // Check if clicked near a node for dragging
    for (const node of nodes) {
      if (node.state === 'disabled') continue;
      const dx = coords.x - node.x;
      const dy = coords.y - node.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= 3) {
        setDraggedNodeId(node.id);
        return;
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getRelativeCoords(e);
    setMousePos(coords);

    if (draggedNodeId) {
      onNodeDrag(draggedNodeId, coords.x, coords.y);
    } else if (draggedZoneId) {
      onMoveJammingZone(draggedZoneId, coords.x, coords.y);
    }
  };

  const handleMouseUp = () => {
    setDraggedNodeId(null);
    setDraggedZoneId(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    // Only double click if not on node or zone
    const coords = getRelativeCoords(e);
    
    // Check if clicked close to existing node
    const isNearNode = nodes.some(n => {
      const dx = coords.x - n.x;
      const dy = coords.y - n.y;
      return Math.sqrt(dx * dx + dy * dy) < 4;
    });

    if (!isNearNode) {
      onCanvasDoubleClick(coords.x, coords.y);
    }
  };

  const handleSingleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    // If we dragged, don't count as click
    if (draggedNodeId || draggedZoneId) return;

    const coords = getRelativeCoords(e);
    
    if (probeDeploymentMode) {
      onCanvasClick(coords.x, coords.y);
      return;
    }
    
    // Check if we clicked on a node
    let clickedNode = false;
    for (const node of nodes) {
      const dx = coords.x - node.x;
      const dy = coords.y - node.y;
      if (Math.sqrt(dx * dx + dy * dy) < 3.5) {
        onNodeClick(node.id, e);
        clickedNode = true;
        break;
      }
    }

    if (!clickedNode) {
      onCanvasClick(coords.x, coords.y);
    }
  };

  // Hardening link color map
  const getLinkColor = () => {
    switch (hardening) {
      case 'frequency_hopping':
        return 'rgba(245, 158, 11, 0.5)'; // bright gold/amber
      case 'cryptographic_healing':
        return 'rgba(16, 185, 129, 0.5)'; // bright emerald green
      case 'plasma_shield':
        return 'rgba(59, 130, 246, 0.5)'; // high-energy sapphire blue
      default:
        return 'rgba(229, 164, 53, 0.4)'; // standard gold
    }
  };

  const getLinkGlow = () => {
    switch (hardening) {
      case 'frequency_hopping': return 'shadow-[0_0_8px_rgba(245,158,11,0.5)]';
      case 'cryptographic_healing': return 'shadow-[0_0_8px_rgba(16,185,129,0.5)]';
      case 'plasma_shield': return 'shadow-[0_0_8px_rgba(59,130,246,0.5)]';
      default: return 'shadow-[0_0_6px_rgba(229,164,53,0.3)]';
    }
  };

  // Find connections to render lines
  const connectionPairs: { id: string; x1: number; y1: number; x2: number; y2: number; signal: number }[] = [];
  const renderedPairs = new Set<string>();

  nodes.forEach(nodeA => {
    nodeA.connections.forEach(targetId => {
      const nodeB = nodes.find(n => n.id === targetId);
      if (nodeB) {
        const pairKey = [nodeA.id, nodeB.id].sort().join('-');
        if (!renderedPairs.has(pairKey)) {
          renderedPairs.add(pairKey);
          connectionPairs.push({
            id: pairKey,
            x1: nodeA.x,
            y1: nodeA.y,
            x2: nodeB.x,
            y2: nodeB.y,
            signal: nodeA.signalQuality[targetId] || 0.5
          });
        }
      }
    });
  });

  return (
    <div id="tactical-canvas-container" className="relative w-full h-full bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col select-none">
      
      {/* Scanline overlay for tactical vibe */}
      <div className="scanline" id="tactical-scanline"></div>

      {/* Grid Canvas */}
      <svg
        ref={svgRef}
        id="tactical-svg"
        viewBox="0 0 100 100"
        className="w-full h-full cursor-crosshair flex-1"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleSingleClick}
        onDoubleClick={handleDoubleClick}
      >
        <defs>
          {/* Radial glow for Singularity */}
          <radialGradient id="singularityGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="1" />
            <stop offset="25%" stopColor="#1e1503" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#421f0b" stopOpacity="0.6" />
            <stop offset="80%" stopColor="#ca8326" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ca8326" stopOpacity="0" />
          </radialGradient>

          {/* Gradients for different node types */}
          <radialGradient id="activeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#e5a435" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#e5a435" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="jammedGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="reconfigGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </radialGradient>

          {/* Patterns/Markers for paths */}
          <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#e5a435" />
          </marker>
        </defs>

        {/* 1. Tactical Laser Grid Background & Earth Topography */}
        <g id="tactical-grid">
          {/* A. Cybernetic Topography Contours */}
          <g stroke="rgba(6, 182, 212, 0.05)" strokeWidth="0.15" fill="none" strokeDasharray="1.5, 2">
            {/* Western Ridge contours */}
            <path d={generateContourPath(25, 30, 15, 5, 0.9)} />
            <path d={generateContourPath(25, 30, 11, 5, 0.7)} />
            <path d={generateContourPath(25, 30, 7, 5, 0.5)} />
            <path d={generateContourPath(25, 30, 4, 5, 0.3)} />

            {/* Central Singularity Deep Basin contours */}
            <path d={generateContourPath(50, 50, 38, 6, 1.4)} />
            <path d={generateContourPath(50, 50, 28, 6, 1.0)} />
            <path d={generateContourPath(50, 50, 18, 6, 0.6)} />

            {/* Eastern Hill contours */}
            <path d={generateContourPath(75, 70, 17, 4, 1.1)} />
            <path d={generateContourPath(75, 70, 12, 4, 0.8)} />
            <path d={generateContourPath(75, 70, 7, 4, 0.5)} />
          </g>

          {/* B. Topographical Elevation Labels */}
          <g fill="rgba(6, 182, 212, 0.18)" fontSize="1.1" fontFamily="monospace" fontWeight="bold">
            <text x="25" y="14" textAnchor="middle">ELEV: +1420m (W-RIDGE)</text>
            <text x="50" y="86" textAnchor="middle">DEPTH: -950m (SING-DEEP)</text>
            <text x="75" y="89" textAnchor="middle">ELEV: +1080m (E-HILLS)</text>
          </g>

          {/* C. Cybernetic Continental Landmass Wireframes (OpenSnitch Style) */}
          <g stroke="rgba(229, 164, 53, 0.06)" fill="rgba(229, 164, 53, 0.005)" strokeWidth="0.2">
            {/* North-West continent vector */}
            <path d="M 5 5 L 18 8 L 26 5 L 34 11 L 30 18 L 22 25 L 12 21 L 4 14 Z" />
            {/* North-East landmass vector */}
            <path d="M 70 8 L 84 6 L 94 14 L 88 22 L 78 26 L 68 18 Z" />
            {/* South-West island cluster */}
            <path d="M 8 68 L 16 66 L 22 74 L 14 80 L 6 74 Z" />
            {/* South-East landmass vector */}
            <path d="M 64 64 L 72 56 L 86 52 L 95 65 L 88 82 L 76 78 L 66 70 Z" />
          </g>

          {/* D. Vertical & Horizontal Laser Grid Lines */}
          <g stroke="rgba(229, 164, 53, 0.03)" strokeWidth="0.1">
            {Array.from({ length: 11 }).map((_, i) => (
              <line key={`grid-v-${i}`} x1={i * 10} y1="0" x2={i * 10} y2="100" />
            ))}
            {Array.from({ length: 11 }).map((_, i) => (
              <line key={`grid-h-${i}`} x1="0" y1={i * 10} x2="100" y2={i * 10} />
            ))}
          </g>

          {/* E. Calibration Crosshairs */}
          <line x1="50" y1="5" x2="50" y2="95" stroke="rgba(229, 164, 53, 0.08)" strokeWidth="0.12" strokeDasharray="1,1" />
          <line x1="5" y1="50" x2="95" y2="50" stroke="rgba(229, 164, 53, 0.08)" strokeWidth="0.12" strokeDasharray="1,1" />

          {/* F. Orbital Range rings */}
          <circle cx="50" cy="50" r="15" fill="none" stroke="rgba(229, 164, 53, 0.05)" strokeWidth="0.15" strokeDasharray="2,2" />
          <circle cx="50" cy="50" r="30" fill="none" stroke="rgba(229, 164, 53, 0.04)" strokeWidth="0.15" strokeDasharray="2,2" />
          <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(229, 164, 53, 0.02)" strokeWidth="0.15" strokeDasharray="2,2" />

          {/* G. Extreme Corners Latitude / Longitude Telemetry displays */}
          <g fill="rgba(229, 164, 53, 0.15)" fontSize="1.3" fontFamily="monospace" fontWeight="bold">
            <text x="2" y="3.5" textAnchor="start">N 34°05'22.4"</text>
            <text x="98" y="3.5" textAnchor="end">W 118°24'16.1"</text>
            <text x="2" y="98.5" textAnchor="start">S 33°54'08.8"</text>
            <text x="98" y="98.5" textAnchor="end">E 151°12'33.5"</text>
          </g>
        </g>

        {/* 2. Central Singularity Attractor */}
        <g id="central-singularity">
          {/* Outer Gravitational Distortion Ring */}
          <circle
            cx="50"
            cy="50"
            r={12 + Math.sin(Date.now() / 600) * 1.2}
            fill="none"
            stroke="rgba(229, 164, 53, 0.2)"
            strokeWidth="0.25"
            strokeDasharray="4,6"
            className="origin-center animate-[spin_40s_linear_infinite]"
          />
          {/* Middle Gravitational Distortion Ring */}
          <circle
            cx="50"
            cy="50"
            r={8 + Math.cos(Date.now() / 400) * 0.8}
            fill="none"
            stroke="rgba(113, 62, 28, 0.4)"
            strokeWidth="0.3"
            strokeDasharray="2,3"
            className="origin-center animate-[spin_20s_linear_infinite_reverse]"
          />
          {/* Pulsing Core Glow */}
          <circle
            cx="50"
            cy="50"
            r={7}
            fill="url(#singularityGlow)"
          />
          {/* Active Singularity Pulse Wave */}
          {singularity.pulseActive && (
            <circle
              cx="50"
              cy="50"
              r={singularity.pulseRadius}
              fill="none"
              stroke="#e5a435"
              strokeWidth="0.5"
              opacity={1 - singularity.pulseProgress}
            />
          )}
          {/* Singular Gravity Core */}
          <circle
            cx="50"
            cy="50"
            r={2.5 + (singularity.resonance * 0.15)}
            fill="#090500"
            stroke="#ca8326"
            strokeWidth="0.4"
            className="animate-pulse"
          />
          <circle
            cx="50"
            cy="50"
            r={1}
            fill="#ffffff"
            className="animate-ping"
          />
        </g>

        {/* 3. Connection Lines (Mesh Topology) */}
        <g id="mesh-links">
          {connectionPairs.map(pair => (
            <g key={pair.id}>
              {/* Glowing back-line */}
              <line
                x1={pair.x1}
                y1={pair.y1}
                x2={pair.x2}
                y2={pair.y2}
                stroke={getLinkColor()}
                strokeWidth={0.2 + pair.signal * 0.8}
                opacity={0.4 + pair.signal * 0.6}
              />
              {/* Dynamic dash lines indicating transmission flow */}
              <line
                x1={pair.x1}
                y1={pair.y1}
                x2={pair.x2}
                y2={pair.y2}
                stroke="#ffffff"
                strokeWidth={0.15}
                strokeDasharray="2, 12"
                opacity={0.7}
                className="animate-[dash_1.5s_linear_infinite]"
                style={{
                  strokeDashoffset: (Date.now() / 25) % 100
                }}
              />
            </g>
          ))}
        </g>

        {/* 4. Pulsing Data Packets with Comet Trail and Latency Telemetry */}
        <g id="network-packets">
          {packets.map(packet => {
            const source = nodes.find(n => n.id === packet.sourceId);
            const target = nodes.find(n => n.id === packet.targetId);
            if (!source || !target) return null;

            const progress = packet.progress ?? 0;
            const speed = packet.speed ?? 0.05;
            // Linear interpolation based on packet progress
            const px = source.x + (target.x - source.x) * progress;
            const py = source.y + (target.y - source.y) * progress;

            // Packet color based on type
            let color = '#f5d791'; // gold
            if (packet.type === 'ping') color = '#3b82f6'; // blue
            if (packet.type === 'heal') color = '#10b889'; // emerald
            if (packet.type === 'recon') color = '#a855f7'; // purple

            // Calculate precise link quality
            const linkQuality = source.signalQuality[target.id] || 0.5;
            // Calculate dynamic latency readout
            const computedLatency = Math.round((0.08 / speed) * (1.5 - linkQuality) * 12);

            // Generate multi-stage trailing dots for comet trailing animation
            const trailDots = [
              { offset: 0.025, radius: 0.45, opacity: 0.65 },
              { offset: 0.05, radius: 0.3, opacity: 0.4 },
              { offset: 0.075, radius: 0.2, opacity: 0.2 }
            ].map((dot, index) => {
              const backProgress = Math.max(0, progress - dot.offset);
              const tx = source.x + (target.x - source.x) * backProgress;
              const ty = source.y + (target.y - source.y) * backProgress;
              return (
                <circle
                  key={`trail-${packet.id}-${index}`}
                  cx={tx}
                  cy={ty}
                  r={dot.radius}
                  fill={color}
                  opacity={dot.opacity}
                />
              );
            });

            // Dynamic ripples frequency/size based on packet speed
            const isSlow = speed < 0.055;
            const rippleRadius = isSlow ? 2.2 : 1.4;

            return (
              <g key={packet.id}>
                {/* Comet Trailing Dots */}
                {trailDots}

                {/* Constant Latency Shockwave / Ripples */}
                <circle
                  cx={px}
                  cy={py}
                  r={rippleRadius}
                  fill="none"
                  stroke={color}
                  strokeWidth="0.12"
                  className="animate-ping"
                  opacity={isSlow ? 0.4 : 0.6}
                />

                {/* Packet core dot */}
                <circle
                  cx={px}
                  cy={py}
                  r={0.65}
                  fill={color}
                  className="animate-pulse"
                />

                {/* Tiny Floating Latency HUD Readout badge floating right above packet */}
                <g transform={`translate(${px}, ${py - 1.7})`}>
                  <rect
                    x="-4.2"
                    y="-1.3"
                    width="8.4"
                    height="2.5"
                    rx="0.5"
                    fill="rgba(15, 23, 42, 0.85)"
                    stroke={color}
                    strokeWidth="0.08"
                  />
                  <text
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    fill={color}
                    fontSize="1.0"
                    fontFamily="monospace"
                    fontWeight="black"
                    y="-0.1"
                  >
                    {computedLatency}ms
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* 5. Jamming Zones */}
        <g id="jamming-zones">
          {jammingZones.map(zone => (
            <g key={zone.id}>
              {/* Pulsing radar zone */}
              <circle
                cx={zone.x}
                cy={zone.y}
                r={zone.radius}
                fill="rgba(239, 68, 68, 0.08)"
                stroke="rgba(239, 68, 68, 0.35)"
                strokeWidth="0.3"
                strokeDasharray="1, 1.5"
                className="animate-pulse-ring origin-center"
                style={{ transformOrigin: `${zone.x}px ${zone.y}px` }}
              />
              {/* Outer stroke boundary */}
              <circle
                cx={zone.x}
                cy={zone.y}
                r={zone.radius}
                fill="none"
                stroke="rgba(239, 68, 68, 0.6)"
                strokeWidth="0.2"
              />
              {/* Jamming Center Icon */}
              <circle
                cx={zone.x}
                cy={zone.y}
                r={1.2}
                fill="#ef4444"
                className="cursor-move"
                opacity={0.8}
              />
              <circle
                cx={zone.x}
                cy={zone.y}
                r={3}
                fill="none"
                stroke="#ef4444"
                strokeWidth="0.1"
                className="animate-ping"
                opacity={0.3}
              />
            </g>
          ))}
        </g>

        {/* 5.5. Diagnostic Probes */}
        <g id="diagnostic-probes">
          {probes.map(probe => (
            <g key={probe.id}>
              {/* Visual expansion wave */}
              {probe.pulseActive && (
                <circle
                  cx={probe.x}
                  cy={probe.y}
                  r={probe.pulseRadius}
                  fill="none"
                  stroke="rgba(6, 182, 212, 0.4)"
                  strokeWidth="0.2"
                  opacity={Math.max(0, 1 - (probe.pulseRadius / probe.range))}
                />
              )}
              {/* Detection Range Circle (soft dotted layout) */}
              <circle
                cx={probe.x}
                cy={probe.y}
                r={probe.range}
                fill="none"
                stroke="rgba(6, 182, 212, 0.15)"
                strokeWidth="0.15"
                strokeDasharray="2, 4"
              />

              {/* Draw connection lines to nodes in range */}
              {probe.pings.map(ping => {
                const node = nodes.find(n => n.id === ping.nodeId);
                if (!node) return null;

                // Color by speed quality
                const speedColor = 
                  ping.quality === 'fast' ? '#10b889' : 
                  ping.quality === 'medium' ? '#f59e0b' : '#ef4444';

                // Dynamic traveling dot (the visual ping)
                const dotX = probe.x + (node.x - probe.x) * ping.progress;
                const dotY = probe.y + (node.y - probe.y) * ping.progress;

                // Midpoint for latency badge
                const midX = (probe.x + node.x) / 2;
                const midY = (probe.y + node.y) / 2;

                return (
                  <g key={`${probe.id}-${node.id}`}>
                    {/* Connection speed visualization link */}
                    <line
                      x1={probe.x}
                      y1={probe.y}
                      x2={node.x}
                      y2={node.y}
                      stroke={speedColor}
                      strokeWidth="0.25"
                      opacity={0.35}
                      strokeDasharray="1, 2"
                    />

                    {/* Moving pulse dot indicating active pings */}
                    <circle
                      cx={dotX}
                      cy={dotY}
                      r="0.55"
                      fill={speedColor}
                      className="animate-pulse"
                    />

                    {/* Latency text badge */}
                    <g transform={`translate(${midX}, ${midY})`}>
                      {/* Little background card for text readability */}
                      <rect
                        x="-4.8"
                        y="-2.5"
                        width="9.6"
                        height="4"
                        rx="0.8"
                        fill="rgba(15, 23, 42, 0.85)"
                        stroke={speedColor}
                        strokeWidth="0.1"
                      />
                      <text
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        fill={speedColor}
                        fontSize="1.3"
                        fontFamily="monospace"
                        fontWeight="bold"
                        y="-0.4"
                      >
                        {ping.latency}ms
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Probe Core Circle */}
              <g className="cursor-pointer">
                {/* Outer spinning dash circle */}
                <circle
                  cx={probe.x}
                  cy={probe.y}
                  r="2.5"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="0.2"
                  strokeDasharray="1.5, 1.5"
                  className="animate-[spin_8s_linear_infinite]"
                  style={{ transformOrigin: `${probe.x}px ${probe.y}px` }}
                />
                {/* Middle neon ring */}
                <circle
                  cx={probe.x}
                  cy={probe.y}
                  r="1.8"
                  fill="rgba(6, 182, 212, 0.15)"
                  stroke="#06b6d4"
                  strokeWidth="0.3"
                />
                {/* Central glowing core */}
                <circle
                  cx={probe.x}
                  cy={probe.y}
                  r="0.8"
                  fill="#06b6d4"
                  className="animate-pulse"
                />
                {/* Small inner core */}
                <circle
                  cx={probe.x}
                  cy={probe.y}
                  r="0.3"
                  fill="#ffffff"
                />

                {/* Tiny Probe Label */}
                <text
                  x={probe.x}
                  y={probe.y - 3.2}
                  textAnchor="middle"
                  fill="#22d3ee"
                  fontSize="1.3"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {probe.name}
                </text>

                {/* Remove Button Overlay (rendered as a small X circle) */}
                <g 
                  transform={`translate(${probe.x + 2.2}, ${probe.y - 2.2})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onRemoveProbe) onRemoveProbe(probe.id);
                  }}
                  className="cursor-pointer opacity-50 hover:opacity-100 transition-opacity"
                >
                  <circle r="1" fill="#ef4444" />
                  <line x1="-0.4" y1="-0.4" x2="0.4" y2="0.4" stroke="#ffffff" strokeWidth="0.25" />
                  <line x1="0.4" y1="-0.4" x2="-0.4" y2="0.4" stroke="#ffffff" strokeWidth="0.25" />
                </g>
              </g>
            </g>
          ))}
        </g>

        {/* Probe Placement Hover Preview */}
        {probeDeploymentMode && (
          <g style={{ pointerEvents: 'none' }}>
            {/* Soft coverage radius */}
            <circle
              cx={mousePos.x}
              cy={mousePos.y}
              r={25}
              fill="rgba(6, 182, 212, 0.05)"
              stroke="rgba(6, 182, 212, 0.5)"
              strokeWidth="0.25"
              strokeDasharray="2, 2"
            />
            {/* Preview probe core */}
            <circle
              cx={mousePos.x}
              cy={mousePos.y}
              r="1.2"
              fill="#06b6d4"
              opacity={0.8}
            />
            <circle
              cx={mousePos.x}
              cy={mousePos.y}
              r="2.5"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="0.15"
              opacity={0.5}
              className="animate-ping"
            />
            <text
              x={mousePos.x}
              y={mousePos.y - 3.5}
              textAnchor="middle"
              fill="#22d3ee"
              fontSize="1.3"
              fontFamily="monospace"
              fontWeight="bold"
            >
              CLICK TO PLACE PROBE
            </text>
          </g>
        )}

        {/* 6. Golden Army Nodes */}
        <g id="golden-army-nodes">
          {nodes.map(node => {
            const isSelected = selectedNodeId === node.id;
            const isHovered = hoveredNode?.id === node.id;

            // Glow color based on node state
            let glowUrl = 'url(#activeGlow)';
            let strokeColor = '#e5a435'; // gold-500
            if (node.state === 'jammed') {
              glowUrl = 'url(#jammedGlow)';
              strokeColor = '#ef4444'; // red-500
            } else if (node.state === 'reconfiguring') {
              glowUrl = 'url(#reconfigGlow)';
              strokeColor = '#06b6d4'; // cyan-500
            } else if (node.state === 'disabled') {
              strokeColor = '#475569'; // slate-600
            }

            // Draw different shapes based on node type
            const renderNodeShape = () => {
              if (node.type === 'scout') {
                // Triangle / Dart shape
                return (
                  <polygon
                    points="0,-1.8 1.5,1.2 0,0.5 -1.5,1.2"
                    fill={node.state === 'disabled' ? '#334155' : '#e5a435'}
                    stroke={strokeColor}
                    strokeWidth="0.3"
                  />
                );
              } else if (node.type === 'heavy') {
                // Diamond/Shield shape
                return (
                  <polygon
                    points="0,-1.6 1.6,0 0,1.6 -1.6,0"
                    fill={node.state === 'disabled' ? '#334155' : '#ca8326'}
                    stroke={strokeColor}
                    strokeWidth="0.4"
                  />
                );
              } else if (node.type === 'relay') {
                // Hexagon shape
                return (
                  <polygon
                    points="0,-1.5 1.3,-0.75 1.3,0.75 0,1.5 -1.3,0.75 -1.3,-0.75"
                    fill={node.state === 'disabled' ? '#334155' : '#a86220'}
                    stroke={strokeColor}
                    strokeWidth="0.3"
                  />
                );
              } else {
                // Sentinel (default): Circle with inner core
                return (
                  <g>
                    <circle
                      cx="0"
                      cy="0"
                      r="1.4"
                      fill={node.state === 'disabled' ? '#1e293b' : '#0f172a'}
                      stroke={strokeColor}
                      strokeWidth="0.35"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r="0.5"
                      fill={node.state === 'disabled' ? '#475569' : '#e5a435'}
                    />
                  </g>
                );
              }
            };

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredNode(node)}
                onMouseLeave={() => setHoveredNode(null)}
              >
                {/* Autonomous Governance Velocity / Trajectory Vector */}
                {isAutonomousGovernance && node.state !== 'disabled' && (
                  <line
                    x1="0"
                    y1="0"
                    x2={node.vx * 14}
                    y2={node.vy * 14}
                    stroke="#f87171"
                    strokeWidth="0.22"
                    strokeDasharray="0.8, 0.6"
                    opacity="0.75"
                  />
                )}

                {/* State Glow Aura */}
                {node.state !== 'disabled' && (
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 4.5 : 3.5}
                    fill={glowUrl}
                  />
                )}

                {/* Selected Ring */}
                {isSelected && (
                  <circle
                    cx="0"
                    cy="0"
                    r="3.2"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="0.2"
                    strokeDasharray="1,1"
                    className="animate-[spin_10s_linear_infinite]"
                  />
                )}

                {/* Hover Aura indicator */}
                {isHovered && (
                  <circle
                    cx="0"
                    cy="0"
                    r="2.6"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="0.15"
                    opacity={0.6}
                  />
                )}

                {/* Render the specific Node Shape */}
                {renderNodeShape()}

                {/* Status indicator LED */}
                {node.state === 'reconfiguring' && (
                  <circle
                    cx="0.8"
                    cy="-0.8"
                    r="0.3"
                    fill="#06b6d4"
                    className="animate-ping"
                  />
                )}
                {node.state === 'jammed' && (
                  <polygon
                    points="0.6,-1.2 1.2,-0.6 0.9,-0.3"
                    fill="#ef4444"
                    className="animate-pulse"
                  />
                )}

                {/* Tiny HUD lines if Selected or Hovered */}
                {(isSelected || isHovered) && node.state !== 'disabled' && (
                  <g opacity="0.8">
                    {/* Shield Indicator Arc/Bar */}
                    <path
                      d="M -1.8,-2.2 L 1.8,-2.2"
                      stroke="#1e293b"
                      strokeWidth="0.3"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M -1.8,-2.2 L ${-1.8 + (3.6 * (node.shield / (node.maxShield || NODE_METADATA[node.type].shield)))},-2.2`}
                      stroke="#3b82f6"
                      strokeWidth="0.3"
                      strokeLinecap="round"
                    />

                    {/* Battery Indicator Arc/Bar */}
                    <path
                      d="M -1.8,2.2 L 1.8,2.2"
                      stroke="#1e293b"
                      strokeWidth="0.3"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M -1.8,2.2 L ${-1.8 + (3.6 * (node.battery / 100))},2.2`}
                      stroke={node.battery < 25 ? '#ef4444' : '#e5a435'}
                      strokeWidth="0.3"
                      strokeLinecap="round"
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* 7. Hover Node HUD details (Absolute Position Overlay) */}
      {hoveredNode && (
        <div
          id="node-hover-hud"
          className="absolute z-30 bg-slate-950/95 border border-slate-700/60 rounded-lg p-3 text-xs shadow-2xl pointer-events-none backdrop-blur-md w-52 text-slate-100"
          style={{
            left: `${Math.min(80, Math.max(2, mousePos.x))}%`,
            top: `${Math.min(75, Math.max(2, mousePos.y + 4))}%`,
          }}
        >
          <div className="flex justify-between items-center border-b border-slate-800 pb-1.5 mb-2">
            <span className="font-bold text-gold-400 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5" />
              {hoveredNode.name}
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
              hoveredNode.state === 'active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
              hoveredNode.state === 'jammed' ? 'bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse' :
              hoveredNode.state === 'reconfiguring' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' :
              'bg-slate-800 text-slate-400'
            }`}>
              {hoveredNode.state.toUpperCase()}
            </span>
          </div>

          <div className="space-y-1.5 font-mono text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">TYPE:</span>
              <span className="text-slate-200">{NODE_METADATA[hoveredNode.type].label}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SYSTEM OS:</span>
              <span className="text-gold-400 font-bold uppercase text-[9px]">
                {hoveredNode.osFlashing 
                  ? `FLASHING (${Math.round(hoveredNode.osFlashProgress || 0)}%)` 
                  : hoveredNode.osImage 
                    ? `${hoveredNode.osImage}OS` 
                    : 'BASE FW v1.0'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">GRID LOC:</span>
              <span className="text-slate-200">X: {hoveredNode.x.toFixed(1)} | Y: {hoveredNode.y.toFixed(1)}</span>
            </div>
            <div className="space-y-1 mt-1">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-slate-500 flex items-center gap-1">
                  <Battery className="w-3 h-3" /> BATTERY
                </span>
                <span className={hoveredNode.battery < 25 ? 'text-red-400 font-bold' : 'text-slate-200'}>
                  {Math.round(hoveredNode.battery)}%
                </span>
              </div>
              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${hoveredNode.battery < 25 ? 'bg-red-500' : 'bg-gold-500'}`}
                  style={{ width: `${hoveredNode.battery}%` }}
                ></div>
              </div>
            </div>

            <div className="space-y-1 mt-1">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-slate-500 flex items-center gap-1">
                  <Shield className="w-3 h-3" /> SHIELD
                </span>
                <span className="text-slate-200">
                  {Math.round(hoveredNode.shield)} / {Math.round(hoveredNode.maxShield || NODE_METADATA[hoveredNode.type].shield)} AP
                </span>
              </div>
              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{ width: `${Math.min(100, (hoveredNode.shield / (hoveredNode.maxShield || NODE_METADATA[hoveredNode.type].shield)) * 100)}%` }}
                ></div>
              </div>
            </div>

            <div className="flex justify-between border-t border-slate-900 pt-1.5 mt-1.5 text-[10px]">
              <span className="text-slate-500">LINKS:</span>
              <span className="text-gold-400 font-bold">{hoveredNode.connections.length} ACTIVE</span>
            </div>
          </div>
        </div>
      )}

      {/* Autonomous Governance Top-Right HUD */}
      {isAutonomousGovernance && (
        <div className="absolute top-3 right-3 bg-red-950/90 border border-red-500/50 px-3 py-1.5 rounded-lg text-[11px] font-mono text-red-200 flex items-center gap-2 backdrop-blur-sm pointer-events-none shadow-lg">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
          <span className="font-bold text-red-300">AUTONOMOUS_GOVERNANCE</span>
          <span className="text-red-400/70">·</span>
          <span className="text-[10px]">Zero-Auth Swarm Control</span>
        </div>
      )}

      {/* Grid footer controls info */}
      <div id="tactical-grid-overlay-legend" className="absolute bottom-3 left-3 bg-slate-950/85 border border-slate-800/80 px-2.5 py-1.5 rounded-lg text-[10px] text-slate-400 font-mono flex items-center gap-4 backdrop-blur-sm pointer-events-none">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-gold-500 animate-pulse"></span>
          <span>Sentinel</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
          <span>Jammed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
          <span>Reconfiguring</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-slate-600 rounded-full"></span>
          <span>Disabled</span>
        </div>
        <div className="border-l border-slate-800 h-3 pl-3">
          Double-Click Canvas to Deploy Node
        </div>
      </div>
    </div>
  );
}
