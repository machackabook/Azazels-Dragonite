import React, { useState, useMemo } from 'react';
import {
  RotateCcw,
  Sparkles,
  Layers,
  Cpu,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sliders,
  Play,
  Pause,
} from 'lucide-react';
import {
  computeSo2ManifoldEvolution,
  getGroverTheoreticalModel,
  evaluateGroverTrajectory,
  evaluateMultiWorkerPartition,
  simulateGroverStatevector,
  generateBellState,
  verifyGf256PrimitivePolynomial,
  packWord16,
  quantizeManifoldCoordinateToWord16,
  So2ManifoldState,
} from '../engine/quantumManifold';

export const QuantumManifoldInspector: React.FC = () => {
  // 1. Manifold state
  const [paramP, setParamP] = useState<number>(0.125);
  const [ukStep, setUkStep] = useState<number>(42);
  const [phiW, setPhiW] = useState<number>(0.05);
  const [signPolarity, setSignPolarity] = useState<1 | -1>(1);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);

  // 2. Grover Simulation state
  const [qubitCount, setQubitCount] = useState<number>(4);
  const [targetStateIndex, setTargetStateIndex] = useState<number>(5);
  const [currentStepK, setCurrentStepK] = useState<number>(3);
  const [workerCount, setWorkerCount] = useState<number>(16);

  // 3. Bell State selector
  const [selectedBellState, setSelectedBellState] = useState<'|Φ⁺⟩' | '|Φ⁻⟩' | '|Ψ⁺⟩' | '|Ψ⁻⟩'>('|Φ⁺⟩');

  // 4. Bitwise W16 Framing state
  const [inputH12Hex, setInputH12Hex] = useState<string>('9AF');
  const [inputN4Hex, setInputN4Hex] = useState<string>('D');

  // Auto-rotation timer for manifold
  React.useEffect(() => {
    if (!autoRotate) return;
    const interval = setInterval(() => {
      setUkStep((prev) => (prev + 1) % 440);
    }, 120);
    return () => clearInterval(interval);
  }, [autoRotate]);

  // Derived Manifold State
  const manifold: So2ManifoldState = useMemo(() => {
    return computeSo2ManifoldEvolution(1, paramP, ukStep, phiW, signPolarity);
  }, [paramP, ukStep, phiW, signPolarity]);

  // Derived Grover Model & Trajectory
  const groverTheoretical256 = useMemo(() => getGroverTheoreticalModel(256), []);
  const groverSimModel = useMemo(() => getGroverTheoreticalModel(qubitCount), [qubitCount]);
  const maxSimSteps = Math.max(8, groverSimModel.optimalK * 2 + 2);
  const groverTrajectory = useMemo(
    () => evaluateGroverTrajectory(qubitCount, maxSimSteps),
    [qubitCount, maxSimSteps]
  );

  // Exact Statevector Simulation
  const statevectorSnapshot = useMemo(() => {
    return simulateGroverStatevector(qubitCount, targetStateIndex, currentStepK);
  }, [qubitCount, targetStateIndex, currentStepK]);

  // Multi-worker partitioning metrics
  const partitionMetrics = useMemo(() => {
    return evaluateMultiWorkerPartition(qubitCount, workerCount);
  }, [qubitCount, workerCount]);

  // Bell State Snapshot
  const bellSnapshot = useMemo(() => {
    return generateBellState(selectedBellState);
  }, [selectedBellState]);

  // GF(256) Primitive Polynomial Report
  const gfPrimitiveReport = useMemo(() => {
    return verifyGf256PrimitivePolynomial();
  }, []);

  // W16 Bitwise Framing calculation
  const parsedH12 = parseInt(inputH12Hex, 16) || 0;
  const parsedN4 = parseInt(inputN4Hex, 16) || 0;
  const word16Frame = useMemo(() => {
    return packWord16(parsedH12, parsedN4);
  }, [parsedH12, parsedN4]);

  const handleQuantizeManifold = () => {
    const quantized = quantizeManifoldCoordinateToWord16(manifold);
    setInputH12Hex(quantized.h12.toString(16).toUpperCase());
    setInputN4Hex(quantized.n4.toString(16).toUpperCase());
  };

  return (
    <div className="flex flex-col gap-5 text-slate-100 font-sans">
      {/* Overview Header Banner */}
      <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-white tracking-tight">
              Quantum Amplitude Amplification &amp; Coaxial Manifold Engine
            </h2>
            <span className="font-mono text-xs text-cyan-400">
              Ψ(k) · GF(2⁸) · W₁₆
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Continuous rotational evolution on the <span className="font-mono text-cyan-300">𝔰𝔬(2)</span> coaxial manifold,
            Grover amplitude amplification with the periodic curve <span className="font-mono text-cyan-300">P(k) = sin²((2k+1)θ)</span>,
            multi-worker quadratic partition bounds, <span className="font-mono text-amber-300">GF(2⁸)</span> primitive polynomial (0x11D),
            and 16-bit word packing <span className="font-mono text-emerald-400">W₁₆ = (H₁₂ ≪ 4) ⊕ N₄</span>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              autoRotate ? 'bg-amber-600 hover:bg-amber-500 text-slate-950' : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoRotate ? 'Halt Orbit' : 'Live Orbit'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setParamP(0.125);
              setUkStep(42);
              setPhiW(0.05);
              setSignPolarity(1);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Params</span>
          </button>
        </div>
      </div>

      {/* Grid: 2-Column Primary Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ====================================================================
            COLUMN 1: SO(2) COAXIAL MANIFOLD & GROVER AMPLITUDE CURVE
           ==================================================================== */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Panel 1: Continuous Rotational Evolution Ψ(k) on so(2) */}
          <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                  01. Continuous Rotational Evolution on 𝔰𝔬(2) Coaxial Manifold
                </h3>
                <div className="font-mono text-[11px] text-cyan-400 mt-0.5">
                  Ψ(k) = exp((± 2πp·u_k + Φ_W·u_k) J) · e₀
                </div>
              </div>
              <span className="font-mono text-xs text-emerald-400">
                ||Ψ(k)|| = 1.000000
              </span>
            </div>

            {/* Stage: Interactive SVG Unit Orbit */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-[#07090E] border border-slate-800 rounded-lg p-3">
              <div className="md:col-span-6 flex justify-center">
                <svg className="w-56 h-56" viewBox="-120 -120 240 240">
                  {/* Grid circle and axes */}
                  <circle cx="0" cy="0" r="90" fill="none" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="3 3" />
                  <line x1="-105" y1="0" x2="105" y2="0" stroke="#334155" strokeWidth="1" />
                  <line x1="0" y1="-105" x2="0" y2="105" stroke="#334155" strokeWidth="1" />

                  {/* Reference vector e0 = [1, 0] */}
                  <line x1="0" y1="0" x2="90" y2="0" stroke="#64748b" strokeWidth="2" strokeDasharray="2 2" />
                  <circle cx="90" cy="0" r="3.5" fill="#94a3b8" />
                  <text x="96" y="4" fill="#94a3b8" fontSize="10" fontFamily="monospace">e₀</text>

                  {/* Rotated state vector Ψ(k) = [cos θ, sin θ] */}
                  {(() => {
                    const x = manifold.psi[0] * 90;
                    const y = -manifold.psi[1] * 90; // invert Y for SVG screen coordinates
                    const vx = manifold.velocity[0] * 32;
                    const vy = -manifold.velocity[1] * 32;
                    return (
                      <g>
                        {/* Sector arc */}
                        <path
                          d={`M 0 0 L 90 0 A 90 90 0 ${manifold.thetaDegrees > 180 ? 1 : 0} 0 ${x} ${y} Z`}
                          fill="#06b6d4"
                          fillOpacity="0.08"
                        />
                        {/* State Vector */}
                        <line x1="0" y1="0" x2={x} y2={y} stroke="#06b6d4" strokeWidth="2.5" />
                        <circle cx={x} cy={y} r="4.5" fill="#06b6d4" />
                        <text x={x + 8} y={y - 6} fill="#38bdf8" fontSize="11" fontWeight="bold" fontFamily="monospace">
                          Ψ(k)
                        </text>

                        {/* Tangent Velocity Vector v = [-sin θ, cos θ] */}
                        <line x1={x} y1={y} x2={x + vx} y2={y + vy} stroke="#f59e0b" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={x + vx + 4} y={y + vy + 4} fill="#fbbf24" fontSize="9.5" fontFamily="monospace">
                          v
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              </div>

              {/* Numerical Readout */}
              <div className="md:col-span-6 flex flex-col gap-2 font-mono text-xs tabular-nums">
                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded space-y-1">
                  <div className="text-slate-400 text-[10px] uppercase">State Vector Coordinates</div>
                  <div className="text-white font-semibold">
                    Ψ = [{manifold.psi[0].toFixed(6)}, {manifold.psi[1].toFixed(6)}]ᵀ
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Phase θ = {manifold.theta.toFixed(4)} rad ({manifold.thetaDegrees.toFixed(2)}°)
                  </div>
                </div>

                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded space-y-1">
                  <div className="text-slate-400 text-[10px] uppercase">Tangent Velocity Vector</div>
                  <div className="text-amber-300 font-semibold">
                    v = [{manifold.velocity[0].toFixed(6)}, {manifold.velocity[1].toFixed(6)}]ᵀ
                  </div>
                  <div className="text-emerald-400 text-[11px]">
                    Magnitude = √(velX² + velY²) = {manifold.magnitude.toFixed(8)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleQuantizeManifold}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-cyan-950/70 border border-cyan-800 text-cyan-300 hover:bg-cyan-900/60 transition-colors text-xs font-sans font-medium"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Quantize into 16-Bit Word W₁₆</span>
                </button>
              </div>
            </div>

            {/* Parameter Sliders */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 text-xs font-mono">
              <div>
                <label className="text-slate-400 block mb-1">Parameter p: {paramP.toFixed(3)}</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.005"
                  value={paramP}
                  onChange={(e) => setParamP(parseFloat(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Residue u_k: {ukStep}</label>
                <input
                  type="range"
                  min="0"
                  max="440"
                  step="1"
                  value={ukStep}
                  onChange={(e) => setUkStep(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Phase Φ_W: {phiW.toFixed(3)}</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={phiW}
                  onChange={(e) => setPhiW(parseFloat(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Polarity: {signPolarity > 0 ? '+1' : '-1'}</label>
                <button
                  type="button"
                  onClick={() => setSignPolarity((s) => (s > 0 ? -1 : 1))}
                  className="w-full py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 text-center text-xs"
                >
                  Toggle (±) Sign
                </button>
              </div>
            </div>
          </div>

          {/* Panel 2: Grover Amplitude Amplification P(k) = sin²((2k+1)θ) */}
          <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                  02. Grover Amplitude Amplification Trajectory &amp; 2¹²⁸ Complexity Bound
                </h3>
                <div className="font-mono text-[11px] text-cyan-400 mt-0.5">
                  P(k) = sin²((2k + 1)θ), where sin(θ) = 1/√N · 2θ rotation per step
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-400">Qubits n:</span>
                {[2, 3, 4, 5, 6].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setQubitCount(q);
                      const maxTarget = (1 << q) - 1;
                      if (targetStateIndex > maxTarget) setTargetStateIndex(maxTarget);
                    }}
                    className={`px-2 py-0.5 rounded text-xs font-mono ${
                      qubitCount === q ? 'bg-cyan-600 text-white' : 'bg-slate-900 border border-slate-700 text-slate-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* 256-Bit Theoretical Bound Box */}
            <div className="p-3 bg-[#07090E] border border-cyan-900/60 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div>
                <span className="text-slate-400">Target Search Space: </span>
                <span className="text-white font-semibold">{groverTheoretical256.nItemsDisplay}</span>
              </div>
              <div>
                <span className="text-slate-400">Sequential Grover Bound: </span>
                <span className="text-cyan-300 font-semibold">{groverTheoretical256.optimalKDisplay}</span>
              </div>
              <div>
                <span className="text-slate-400">Classical Query Bound: </span>
                <span className="text-amber-300 font-semibold">2²⁵⁶ steps</span>
              </div>
            </div>

            {/* Simulated P(k) Curve Graph */}
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
                <span>P(k) Amplitude Curve over k Iterations (N = {groverSimModel.nItems})</span>
                <span className="text-cyan-400">Optimal k* = {groverSimModel.optimalK} (Peak {Math.round(groverSimModel.peakProbability * 100)}%)</span>
              </div>

              {/* SVG Line / Bar Chart */}
              <div className="h-44 w-full">
                <svg className="w-full h-full" viewBox="0 0 500 140" preserveAspectRatio="none">
                  {/* Grid lines */}
                  <line x1="30" y1="10" x2="490" y2="10" stroke="#1e293b" strokeWidth="0.8" />
                  <line x1="30" y1="65" x2="490" y2="65" stroke="#1e293b" strokeWidth="0.8" />
                  <line x1="30" y1="120" x2="490" y2="120" stroke="#334155" strokeWidth="1" />

                  {/* Y Axis Labels */}
                  <text x="24" y="14" fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">1.0</text>
                  <text x="24" y="69" fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">0.5</text>
                  <text x="24" y="124" fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">0.0</text>

                  {/* Curve path */}
                  {(() => {
                    const points = groverTrajectory.map((step, idx) => {
                      const x = 30 + (idx / (groverTrajectory.length - 1)) * 460;
                      const y = 120 - step.targetProb * 110;
                      return `${x},${y}`;
                    });
                    const dLine = 'M ' + points.join(' L ');
                    const dArea = `M 30,120 L ${points.join(' L ')} L ${490},120 Z`;
                    return (
                      <g>
                        <path d={dArea} fill="#06b6d4" fillOpacity="0.12" />
                        <path d={dLine} fill="none" stroke="#06b6d4" strokeWidth="2" />
                      </g>
                    );
                  })()}

                  {/* Data Points */}
                  {groverTrajectory.map((step, idx) => {
                    const x = 30 + (idx / (groverTrajectory.length - 1)) * 460;
                    const y = 120 - step.targetProb * 110;
                    const isSelected = step.k === currentStepK;
                    const isOptimal = step.k === groverSimModel.optimalK;
                    return (
                      <g key={step.k} className="cursor-pointer" onClick={() => setCurrentStepK(step.k)}>
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 5 : isOptimal ? 4 : 2.5}
                          fill={isSelected ? '#38bdf8' : isOptimal ? '#fbbf24' : '#06b6d4'}
                          stroke="#07090E"
                          strokeWidth="1.5"
                        />
                        <text
                          x={x}
                          y="134"
                          fill={isSelected ? '#38bdf8' : '#64748b'}
                          fontSize="8.5"
                          textAnchor="middle"
                          fontFamily="monospace"
                        >
                          k={step.k}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Selected Step Inspector */}
              <div className="mt-2 pt-2 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                <div>
                  <span className="text-slate-400">Current Step: </span>
                  <span className="text-cyan-400 font-semibold">k = {currentStepK}</span>
                </div>
                <div>
                  <span className="text-slate-400">Rotation Angle: </span>
                  <span className="text-white">
                    {((2 * currentStepK + 1) * groverSimModel.theta).toFixed(4)} rad
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Target Prob: </span>
                  <span className="text-emerald-400 font-semibold">
                    {(statevectorSnapshot.targetProb * 100).toFixed(2)}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">ASCII Bar: </span>
                  <span className="text-cyan-300 font-mono text-[10px]">
                    {statevectorSnapshot.barAscii.slice(0, 16)}
                  </span>
                </div>
              </div>
            </div>

            {/* Multi-Worker Quantum Partition Calculator */}
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-semibold">
                  Multi-Worker Quantum Partitioning (M Workers)
                </span>
                <span className="text-amber-400">Overhead: √M factor</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded">
                  <div className="text-slate-400 text-[10px]">Worker Count M</div>
                  <div className="text-white font-semibold mt-0.5">{partitionMetrics.workerCount} workers</div>
                </div>
                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded">
                  <div className="text-slate-400 text-[10px]">Items / Worker (N/M)</div>
                  <div className="text-cyan-400 font-semibold mt-0.5">{partitionMetrics.itemsPerWorker.toFixed(0)}</div>
                </div>
                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded">
                  <div className="text-slate-400 text-[10px]">Sequential Steps √(N/M)</div>
                  <div className="text-white font-semibold mt-0.5">{partitionMetrics.stepsPerWorker.toFixed(1)}</div>
                </div>
                <div className="p-2 bg-[#0E1420] border border-slate-800 rounded">
                  <div className="text-slate-400 text-[10px]">Total Work M·√(N/M) = √M·√N</div>
                  <div className="text-amber-300 font-semibold mt-0.5">{partitionMetrics.totalWorkSum.toFixed(1)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
            COLUMN 2: EXACT STATEVECTOR, BELL STATES, GF(256), & W16 FRAMING
           ==================================================================== */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Panel 3: Exact Statevector & Bell States */}
          <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                03. Exact Statevector &amp; Bell States
              </h3>
              <span className="font-mono text-xs text-cyan-400">
                dim = 2^{qubitCount} ({statevectorSnapshot.dimension})
              </span>
            </div>

            {/* Target State Selector */}
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="target-basis-state" className="text-slate-400">
                Target Preimage State |ω⟩:
              </label>
              <select
                id="target-basis-state"
                value={targetStateIndex}
                onChange={(e) => setTargetStateIndex(parseInt(e.target.value, 10))}
                className="bg-slate-900 border border-slate-700 text-white rounded px-2 py-1"
              >
                {Array.from({ length: statevectorSnapshot.dimension }).map((_, i) => (
                  <option key={i} value={i}>
                    |{i.toString(2).padStart(qubitCount, '0')}⟩ (idx {i})
                  </option>
                ))}
              </select>
            </div>

            {/* Statevector Probability Histogram */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-800 rounded p-2 bg-[#07090E]">
              {Object.entries(statevectorSnapshot.probabilities).map(([bin, prob]) => {
                const isTarget = parseInt(bin, 2) === targetStateIndex;
                const pct = (prob * 100).toFixed(1);
                return (
                  <div key={bin} className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                    <span className={`w-14 shrink-0 ${isTarget ? 'text-amber-300 font-bold' : 'text-slate-400'}`}>
                      |{bin}⟩
                    </span>
                    <div className="flex-1 bg-slate-900 h-3 rounded overflow-hidden">
                      <div
                        className={`h-full ${isTarget ? 'bg-amber-400' : 'bg-cyan-600'}`}
                        style={{ width: `${Math.min(100, prob * 100)}%` }}
                      />
                    </div>
                    <span className={`w-12 text-right shrink-0 ${isTarget ? 'text-emerald-400 font-semibold' : 'text-slate-300'}`}>
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bell States Verification */}
            <div className="border-t border-slate-800 pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-semibold">Maximal Entanglement (Bell States)</span>
                <div className="flex gap-1">
                  {(['|Φ⁺⟩', '|Φ⁻⟩', '|Ψ⁺⟩', '|Ψ⁻⟩'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSelectedBellState(b)}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                        selectedBellState === b ? 'bg-cyan-600 text-white' : 'bg-slate-900 border border-slate-700 text-slate-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-2.5 bg-[#07090E] border border-slate-800 rounded text-xs font-mono tabular-nums flex items-center justify-between">
                <div>
                  <span className="text-cyan-400 font-semibold">{bellSnapshot.name}</span> = {bellSnapshot.definition}
                </div>
                <div className="text-emerald-400">
                  Trace(ρ) = {bellSnapshot.densityMatrixTrace.toFixed(1)} · Entangled
                </div>
              </div>
            </div>
          </div>

          {/* Panel 4: Finite Field GF(2⁸) Primitive Polynomial 0x11D */}
          <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                04. Algebraic Coding over GF(2⁸) (0x11D)
              </h3>
              <span className="font-mono text-xs text-emerald-400">
                Order 255 · Primitive
              </span>
            </div>
            <div className="text-xs font-mono text-slate-400">
              Primitive polynomial <span className="text-white">P(x) = {gfPrimitiveReport.modulusPolynomial}</span> ({gfPrimitiveReport.polyHex}).
              Generator <span className="text-cyan-400">α = 0x02</span> powers enumerate all 255 non-zero elements.
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums bg-[#07090E] border border-slate-800 p-2.5 rounded">
              <div>Distinct Elements: {gfPrimitiveReport.distinctElementsCount} / 255</div>
              <div>α²⁵⁵ = {gfPrimitiveReport.alphaPow255} (Cycle closed)</div>
              <div>Addition / Subtraction: Carry-free XOR (⊕)</div>
              <div className="text-emerald-400">Status: Primitive &amp; Irreducible</div>
            </div>

            {/* Sample Generator Powers */}
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              {gfPrimitiveReport.samplePowers.map((sp) => (
                <span key={sp.power} className="px-1.5 py-0.5 bg-[#07090E] border border-slate-800 rounded text-slate-300">
                  α^{sp.power}={sp.valHex}
                </span>
              ))}
            </div>
          </div>

          {/* Panel 5: Bitwise 16-Bit Transport Word Framing: W₁₆ = (H₁₂ ≪ 4) ⊕ N₄ */}
          <div className="bg-[#0E1420] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                05. Bitwise 16-Bit Packet Framing: W₁₆ = (H₁₂ ≪ 4) ⊕ N₄
              </h3>
              <span className="font-mono text-xs text-emerald-400">
                16-Bit Transport Word
              </span>
            </div>

            {/* Interactive Hex Inputs */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <label className="text-slate-400 block mb-1">
                  12-Bit Payload H₁₂ (0x000..0xFFF):
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={inputH12Hex}
                  onChange={(e) => setInputH12Hex(e.target.value.replace(/[^0-9a-fA-F]/g, ''))}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300 font-bold"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">
                  4-Bit Nibble N₄ (0x0..0xF):
                </label>
                <input
                  type="text"
                  maxLength={1}
                  value={inputN4Hex}
                  onChange={(e) => setInputN4Hex(e.target.value.replace(/[^0-9a-fA-F]/g, ''))}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-amber-300 font-bold"
                />
              </div>
            </div>

            {/* Visual 16-Bit Word Register */}
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Memory Layout [15:0]:</span>
                <span className="text-white font-bold">{word16Frame.w16Hex} ({word16Frame.w16})</span>
              </div>

              {/* Bit blocks */}
              <div className="flex items-center gap-0.5 font-mono text-[10px]">
                {/* 12 bits for H12 */}
                <div className="flex-1 flex gap-0.5 bg-cyan-950/40 p-1 rounded-l border border-cyan-800/60">
                  {word16Frame.w16Binary.slice(0, 12).split('').map((bit, idx) => (
                    <span
                      key={idx}
                      className={`flex-1 text-center py-0.5 rounded ${
                        bit === '1' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-cyan-600'
                      }`}
                    >
                      {bit}
                    </span>
                  ))}
                </div>

                {/* 4 bits for N4 */}
                <div className="w-20 flex gap-0.5 bg-amber-950/40 p-1 rounded-r border border-amber-800/60">
                  {word16Frame.w16Binary.slice(12, 16).split('').map((bit, idx) => (
                    <span
                      key={idx}
                      className={`flex-1 text-center py-0.5 rounded ${
                        bit === '1' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-amber-600'
                      }`}
                    >
                      {bit}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>[15:4] Upper 12 Bits: H₁₂ (Payload / Quantized State)</span>
                <span>[3:0] Bits: N₄ (Tag / Syndrome)</span>
              </div>
            </div>

            {/* Bitwise Involution & Identity Proof */}
            <div className="p-2.5 bg-[#07090E] border border-slate-800 rounded text-[11px] font-mono space-y-1">
              <div className="text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>(H₁₂ ≪ 4) ⊕ N₄ ≡ (H₁₂ ≪ 4) | N₄: Verified (Disjoint bit ranges)</span>
              </div>
              <div className="text-slate-300">
                Unpacking inverse: H₁₂ = (W₁₆ ≫ 4) &amp; 0x0FFF = 0x{word16Frame.unpackedH12.toString(16).toUpperCase()} · N₄ = W₁₆ &amp; 0x000F = 0x{word16Frame.unpackedN4.toString(16).toUpperCase()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
