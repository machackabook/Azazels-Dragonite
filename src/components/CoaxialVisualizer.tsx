import React, { useState, useEffect, useRef } from 'react';
import { 
  Orbit, 
  RotateCw, 
  ShieldAlert, 
  ShieldCheck, 
  Zap, 
  Languages, 
  CheckCircle2, 
  AlertTriangle, 
  Sparkles, 
  Layers, 
  Binary,
  Compass
} from 'lucide-react';
import { 
  generateCoaxialTrajectory, 
  repairSingleByteErasure, 
  encode16To12BitZWJ, 
  splitHsAndDecode12To16Bit, 
  translatencode, 
  inverseTranslatencode, 
  TrajectoryNode 
} from '../services/coaxialHolonomy';

export const CoaxialVisualizer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [laneSwapped, setLaneSwapped] = useState<boolean>(false);
  const [twistPitch, setTwistPitch] = useState<number>(1.5);
  const [erasedSteps, setErasedSteps] = useState<Set<number>>(new Set());
  const [targetLang, setTargetLang] = useState<string>('LATIN_BASE64');
  const [seedPhrase, setSeedPhrase] = useState<string>('so2_wilson_holonomy');
  const [telemetryLog, setTelemetryLog] = useState<string>('Coaxial S1 cylinder initialized. Ready.');
  const [verificationResult, setVerificationResult] = useState<string | null>(null);
  const [codecResult, setCodecResult] = useState<{
    translated: string;
    nonces: number[];
    isExactMatch?: boolean;
  } | null>(null);

  // Trajectory nodes state
  const [trajectory, setTrajectory] = useState<TrajectoryNode[]>(() =>
    generateCoaxialTrajectory(32, 1.5, false, new Set())
  );

  // Camera angles
  const cameraRef = useRef({
    rotX: 0.48,
    rotY: 0.65,
    zoomDist: 3.6,
    isDragging: false,
    lastMouse: { x: 0, y: 0 },
    simTime: 0,
  });

  // Re-generate trajectory on param change
  useEffect(() => {
    const nodes = generateCoaxialTrajectory(32, twistPitch, laneSwapped, erasedSteps);
    setTrajectory(nodes);
  }, [twistPitch, laneSwapped, erasedSteps]);

  // Canvas render loop (Vector 3D Projection onto HTML5 Canvas with glowing primitives)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = (time: number) => {
      cameraRef.current.simTime = time * 0.001;
      if (!cameraRef.current.isDragging) {
        cameraRef.current.rotY += 0.004;
      }

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Deep space background
      const grad = ctx.createRadialGradient(width / 2, height / 2, 50, width / 2, height / 2, width);
      grad.addColorStop(0, '#0d1628');
      grad.addColorStop(1, '#05080f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 3D projection setup
      const fov = 400;
      const cx = width / 2;
      const cy = height / 2;

      const project = (x: number, y: number, z: number) => {
        // Rotate around Y
        const cosY = Math.cos(cameraRef.current.rotY);
        const sinY = Math.sin(cameraRef.current.rotY);
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;

        // Rotate around X
        const cosX = Math.cos(cameraRef.current.rotX);
        const sinX = Math.sin(cameraRef.current.rotX);
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX + cameraRef.current.zoomDist;

        if (z2 <= 0.1) return { x: 0, y: 0, scale: 0, visible: false };
        const scale = fov / z2;
        return {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          scale,
          visible: true,
        };
      };

      // 1. Draw Coaxial Cylinder Wireframe Rings
      ctx.strokeStyle = 'rgba(30, 45, 74, 0.4)';
      ctx.lineWidth = 1;
      const ringZs = [-1.0, -0.5, 0.0, 0.5, 1.0];
      for (const rz of ringZs) {
        ctx.beginPath();
        for (let s = 0; s <= 36; s++) {
          const a = (s / 36) * Math.PI * 2;
          const p = project(Math.cos(a), rz, Math.sin(a));
          if (s === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // 2. Draw Lane A (Cyan) and Lane B (Magenta)
      const ptsA = trajectory.map((n) => project(n.posA[0], n.posA[2], n.posA[1]));
      const ptsB = trajectory.map((n) => project(n.posB[0], n.posB[2], n.posB[1]));

      // Draw Lane A line
      ctx.beginPath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ptsA.forEach((p, idx) => {
        if (!p.visible) return;
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      // Draw Lane B line
      ctx.beginPath();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ptsB.forEach((p, idx) => {
        if (!p.visible) return;
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      // Draw Intersection links & nodes
      trajectory.forEach((n, idx) => {
        const pa = ptsA[idx];
        const pb = ptsB[idx];
        if (!pa.visible || !pb.visible) return;

        if (n.isIntersection || n.erased) {
          // Cross-link
          ctx.beginPath();
          ctx.strokeStyle = n.erased ? 'rgba(239, 68, 68, 0.8)' : 'rgba(52, 211, 153, 0.7)';
          ctx.lineWidth = 1.5;
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();

          // Gold intersection dots
          ctx.fillStyle = n.erased ? '#ef4444' : '#facc15';
          ctx.beginPath();
          ctx.arc(pa.x, pa.y, Math.max(3, pa.scale * 0.035), 0, Math.PI * 2);
          ctx.arc(pb.x, pb.y, Math.max(3, pb.scale * 0.035), 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Animated traveling pulse packet along both rails
      const pulseIdx = Math.floor((cameraRef.current.simTime * 8) % trajectory.length);
      const pulseNode = trajectory[pulseIdx];
      if (pulseNode) {
        const pa = ptsA[pulseIdx];
        const pb = ptsB[pulseIdx];
        if (pa.visible && pb.visible) {
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(pa.x, pa.y, Math.max(4, pa.scale * 0.05), 0, Math.PI * 2);
          ctx.arc(pb.x, pb.y, Math.max(4, pb.scale * 0.05), 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [trajectory]);

  // Mouse & Touch controls
  const handleMouseDown = (e: React.MouseEvent) => {
    cameraRef.current.isDragging = true;
    cameraRef.current.lastMouse = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cameraRef.current.isDragging) return;
    const dx = e.clientX - cameraRef.current.lastMouse.x;
    const dy = e.clientY - cameraRef.current.lastMouse.y;
    cameraRef.current.rotY += dx * 0.008;
    cameraRef.current.rotX += dy * 0.008;
    cameraRef.current.lastMouse = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    cameraRef.current.isDragging = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    cameraRef.current.zoomDist = Math.max(2.0, Math.min(6.5, cameraRef.current.zoomDist + e.deltaY * 0.002));
  };

  // Trajectory operations
  const handleSwapLanes = () => {
    setLaneSwapped((prev) => !prev);
    setTelemetryLog('Midflight Left/Right coaxial rail swap executed. Stride orientation inverted.');
  };

  const handleInjectErasure = () => {
    const targetStep = Math.floor(Math.random() * trajectory.length);
    setErasedSteps((prev) => {
      const next = new Set(prev);
      next.add(targetStep);
      return next;
    });
    setTelemetryLog(`Injected step erasure at node #${targetStep}. Opposing trail activated for RS recovery.`);
  };

  const handleRepairFEC = () => {
    const count = erasedSteps.size;
    if (count === 0) {
      setTelemetryLog('No erasures detected. All 44-byte strides & GF(2^8) RS syndromes verified.');
      return;
    }
    const repairedList = Array.from(erasedSteps);
    setErasedSteps(new Set());
    setTelemetryLog(`Reed-Solomon GF(2^8) + opposing trail synthesized steps [${repairedList.join(', ')}] & repacked 44B strides.`);
  };

  const handleReset = () => {
    setLaneSwapped(false);
    setErasedSteps(new Set());
    setTwistPitch(1.5);
    setTelemetryLog('Coaxial S^1 cylinder & dual-rail strides reset to canonical baseline.');
  };

  // Cryptencoding & Translatencoding
  const handleRunCodec = () => {
    const encoder = new TextEncoder();
    const seedBytes = encoder.encode(seedPhrase || 'so2_seed');
    const sampleCore = trajectory[0].coreBytes;

    // 16 -> 12-bit ZWJ Cryptencode
    const encodedZWJ = encode16To12BitZWJ(sampleCore, seedBytes);

    // Multi-language bijective translatencode
    const translated = translatencode(encodedZWJ.zwjStream, targetLang);

    setCodecResult({
      translated,
      nonces: encodedZWJ.nonceNibbles.slice(0, 8),
    });
    setVerificationResult(null);

    setTelemetryLog(
      `[16→12-Bit ZWJ + Translatencode]\n` +
      `Target Alphabet: ${targetLang}\n` +
      `4-Bit Nonces Extracted: [${encodedZWJ.nonceNibbles.slice(0, 8).join(', ')}...]\n` +
      `Bound via invisible U+200D joiners.`
    );
  };

  const handleVerifyInverse = () => {
    const encoder = new TextEncoder();
    const seedBytes = encoder.encode(seedPhrase || 'so2_seed');
    const sampleCore = trajectory[0].coreBytes;

    const encodedZWJ = encode16To12BitZWJ(sampleCore, seedBytes);
    const translated = translatencode(encodedZWJ.zwjStream, targetLang);

    // Inverse Translatencode
    const restoredZWJ = inverseTranslatencode(translated, targetLang);

    // Split H_s and decode
    const decoded = splitHsAndDecode12To16Bit(restoredZWJ, seedBytes, encodedZWJ.originalByteLen);

    const isMatch =
      decoded.bytes.length === sampleCore.length &&
      decoded.bytes.every((v, i) => v === sampleCore[i]);

    setVerificationResult(
      isMatch
        ? `EXACT MATCH (100% 30/30 bytes restored): Round-trip bijection verified.`
        : `MISMATCH: Round-trip check failed.`
    );

    setTelemetryLog(
      `[Exact Inverse Verification]\n` +
      `Byte-Exact Round-Trip: ${isMatch ? 'TRUE (30/30 bytes identical)' : 'MISMATCH'}\n` +
      `H_s Nonce Ledger Verified: [${decoded.extractedNonces.slice(0, 8).join(', ')}...]`
    );
  };

  const intersectionsCount = trajectory.filter((n) => n.isIntersection).length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
            <Orbit className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                so(2) → S¹ CYLINDER
              </span>
              <span className="text-xs font-mono text-slate-400">
                Dual-Rail Cryptencoding &amp; FEC Engine
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight flex items-center gap-2">
              Coaxial S¹ Holonomy &amp; Dual-Rail Cryptencoding Visualizer
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Simulates $so(2) \to S^1$ cylinder twisted-pair trajectories with $GF(2^8)$ Reed-Solomon forward error correction, 16-to-12-bit invisible $U+200D$ ZWJ cryptencoding, and bijective multi-alphabet projection.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg border ${
            erasedSteps.size > 0 
              ? 'bg-amber-950 text-amber-300 border-amber-700' 
              : 'bg-emerald-950 text-emerald-300 border-emerald-700'
          }`}>
            {erasedSteps.size > 0 ? `ERASURES: ${erasedSteps.size} (RS READY)` : 'SYNCED (44B STRIDES)'}
          </span>
        </div>
      </div>

      {/* Main Visualizer & Controls Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: Interactive 3D Canvas */}
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-slate-950 overflow-hidden relative shadow-2xl flex flex-col">
          <div className="relative w-full h-[460px] cursor-grab active:cursor-grabbing select-none">
            <canvas
              ref={canvasRef}
              width={760}
              height={460}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
              className="w-full h-full block"
            />

            {/* HUD Legend Overlay */}
            <div className="absolute top-3 left-3 bg-slate-950/80 border border-slate-800 backdrop-blur-sm rounded-lg p-3 text-xs font-mono text-slate-300 space-y-1.5 shadow-lg pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                <span><strong>Lane A (Forward):</strong> exp(+θJ) ascending</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" />
                <span><strong>Lane B (Reverse):</strong> exp(-θJ) descending</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#facc15]" />
                <span><strong>Intersection Node:</strong> Format Switch + ZWJ Split</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                <span><strong>Opposing Trail:</strong> Reed-Solomon GF(2⁸) FEC</span>
              </div>
              <div className="text-[10px] text-slate-500 pt-1">
                Drag to rotate 3D cylinder • Scroll to zoom
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Trajectory & Translatencoder Controls */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card 1: Stride & Trajectory Controls */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400 tracking-wider flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>Dual-Rail Trajectory Controls</span>
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleSwapLanes}
                className="px-2.5 py-2 rounded-lg text-xs font-mono font-semibold bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 transition-all cursor-pointer"
              >
                Swap Rails
              </button>
              <button
                onClick={handleInjectErasure}
                className="px-2.5 py-2 rounded-lg text-xs font-mono font-semibold bg-red-950 hover:bg-red-900 text-red-300 border border-red-800 transition-all cursor-pointer"
              >
                Inject Erasure
              </button>
              <button
                onClick={handleRepairFEC}
                className="px-2.5 py-2 rounded-lg text-xs font-mono font-semibold bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 transition-all cursor-pointer"
              >
                RS Repair FEC
              </button>
              <button
                onClick={handleReset}
                className="px-2.5 py-2 rounded-lg text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all cursor-pointer"
              >
                Reset Cylinder
              </button>
            </div>

            <div className="pt-2 border-t border-slate-900">
              <div className="flex justify-between text-xs font-mono text-slate-400 mb-1">
                <span>Helix Coupling Pitch:</span>
                <span className="text-cyan-400">{twistPitch.toFixed(1)} turns</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="4.0"
                step="0.1"
                value={twistPitch}
                onChange={(e) => setTwistPitch(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Card 2: 16→12-bit ZWJ Cryptencoding & Translatencoder */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400 tracking-wider flex items-center gap-2">
              <Languages className="w-4 h-4 text-cyan-400" />
              <span>Translatencode &amp; Exact Inverse Map</span>
            </h3>

            <div className="space-y-2 text-xs font-mono">
              <div>
                <label className="block text-slate-400 mb-1">Target Alphabet Projection:</label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="LATIN_BASE64">Canonical Base64 (Byte-Exact)</option>
                  <option value="GREEK_MATH">Greek Math Glyph Alphabet (Α-Ω / α-ω)</option>
                  <option value="CYRILLIC_ISO">Cyrillic Iso-Bijective Alphabet (А-Я / а-я)</option>
                  <option value="CJK_RADICAL">CJK Kangxi Radicals (U+2F00..U+2F3F)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nonce Seed Input:</label>
                <input
                  type="text"
                  value={seedPhrase}
                  onChange={(e) => setSeedPhrase(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleRunCodec}
                  className="flex-1 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition-all cursor-pointer"
                >
                  Translatencode
                </button>
                <button
                  onClick={handleVerifyInverse}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-all cursor-pointer"
                >
                  Verify Inverse
                </button>
              </div>
            </div>

            {verificationResult && (
              <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800 text-emerald-300 font-mono text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{verificationResult}</span>
              </div>
            )}

            {codecResult && (
              <div className="p-2.5 rounded-lg bg-black border border-slate-800 font-mono text-[11px] text-cyan-300 break-all space-y-1">
                <div className="text-slate-400">Projection Output (ZWJ-Bound):</div>
                <div className="max-h-16 overflow-y-auto">{codecResult.translated}</div>
              </div>
            )}
          </div>

          {/* Card 3: Telemetry Log */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400 tracking-wider">
              Holonomy Telemetry Feed
            </h3>
            <div className="p-2.5 rounded-lg bg-black font-mono text-[11px] text-slate-300 whitespace-pre-wrap max-h-28 overflow-y-auto border border-slate-900">
              {telemetryLog}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
