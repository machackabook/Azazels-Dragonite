/**
 * Audio Spectrum & Waveform Visualizer
 * Real-time canvas-based FFT frequency spectrum, oscilloscope waveform,
 * and rolling spectrogram waterfall for spatial audio synthesis feedback.
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Activity,
  AudioWaveform,
  BarChart3,
  Flame,
  Pause,
  Play,
  Maximize2,
  Sliders,
  Volume2,
  Sparkles,
  Zap,
} from 'lucide-react';
import { audioEngine } from '../../utils/audioEngine';

export type VisualizerMode = 'spectrum' | 'waveform' | 'waterfall';

interface AudioSpectrumVisualizerProps {
  spatialEnabled: boolean;
  windLevel: number;
  bustleLevel: number;
  signalNoiseLevel: number;
}

export const AudioSpectrumVisualizer: React.FC<AudioSpectrumVisualizerProps> = ({
  spatialEnabled,
  windLevel,
  bustleLevel,
  signalNoiseLevel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animationFrameId = useRef<number | null>(null);

  const [mode, setMode] = useState<VisualizerMode>('spectrum');
  const [sensitivity, setSensitivity] = useState<number>(1.5);
  const [isFrozen, setIsFrozen] = useState<boolean>(false);
  const [currentDb, setCurrentDb] = useState<number>(-90);
  const [peakFreqText, setPeakFreqText] = useState<string>('Idle (0 Hz)');

  // Peak hold array for frequency bars
  const peakHoldRef = useRef<Float32Array>(new Float32Array(64));
  // Offscreen canvas for rolling waterfall spectrogram
  const waterfallCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Initialize offscreen waterfall canvas
  useEffect(() => {
    if (!waterfallCanvasRef.current) {
      waterfallCanvasRef.current = document.createElement('canvas');
      waterfallCanvasRef.current.width = 300;
      waterfallCanvasRef.current.height = 120;
      const ctx = waterfallCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, 300, 120);
      }
    }
  }, []);

  const drawVisualizer = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const analyser = audioEngine.getAnalyser();

    // If frozen or no analyser, maintain current frame
    if (isFrozen) {
      animationFrameId.current = requestAnimationFrame(drawVisualizer);
      return;
    }

    // Clear background with subtle cybernetic dark grid
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, height);

    // Subtle horizontal reference grid lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    for (let y = height * 0.25; y < height; y += height * 0.25) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    if (!analyser || !spatialEnabled) {
      // Idle pulse line when disabled
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(spatialEnabled ? 'STANDBY: Awaiting Audio Stream' : 'AUDIO ENGINE BYPASSED', width / 2, height / 2 - 8);

      setCurrentDb(-90);
      setPeakFreqText('Muted / Standby');
      animationFrameId.current = requestAnimationFrame(drawVisualizer);
      return;
    }

    const bufferLength = analyser.frequencyBinCount; // 256 bins

    if (mode === 'spectrum') {
      // FFT Frequency Spectrum Mode
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(dataArray);

      // Compute RMS and peak
      let sum = 0;
      let maxVal = 0;
      let maxBin = 0;

      for (let i = 0; i < bufferLength; i++) {
        const val = dataArray[i];
        sum += val * val;
        if (val > maxVal) {
          maxVal = val;
          maxBin = i;
        }
      }

      const rms = Math.sqrt(sum / bufferLength);
      const computedDb = rms > 0 ? Math.round(20 * Math.log10(rms / 255)) : -90;
      setCurrentDb(computedDb);

      const nyquist = (analyser.context.sampleRate || 44100) / 2;
      const peakHz = Math.round((maxBin / bufferLength) * nyquist);
      if (maxVal > 15) {
        let tag = '';
        if (peakHz < 400 && windLevel > 0) tag = ' (Wind)';
        else if (peakHz >= 400 && peakHz < 1500 && bustleLevel > 0) tag = ' (Urban)';
        else if (peakHz >= 1500 && signalNoiseLevel > 0) tag = ' (RF Static)';
        else tag = ' (Synth)';
        setPeakFreqText(`${peakHz} Hz${tag}`);
      } else {
        setPeakFreqText('Ambient Floor');
      }

      // Draw 48 aggregated frequency bars
      const barCount = 48;
      const barWidth = (width - (barCount - 1) * 2) / barCount;
      const binStep = Math.floor(bufferLength / barCount) || 1;

      for (let i = 0; i < barCount; i++) {
        let binSum = 0;
        for (let b = 0; b < binStep; b++) {
          binSum += dataArray[i * binStep + b] || 0;
        }
        let avgVal = (binSum / binStep) * sensitivity;
        avgVal = Math.min(255, avgVal);

        const barHeight = (avgVal / 255) * (height - 18);
        const x = i * (barWidth + 2);
        const y = height - barHeight - 4;

        // Gradient based on frequency and height
        const grad = ctx.createLinearGradient(0, height, 0, y);
        grad.addColorStop(0, '#06b6d4'); // Cyan base
        grad.addColorStop(0.5, '#10b981'); // Emerald
        grad.addColorStop(0.85, '#f59e0b'); // Amber
        grad.addColorStop(1, '#ec4899'); // Neon Pink Peak

        ctx.fillStyle = grad;
        ctx.fillRect(x, y, barWidth, barHeight);

        // Peak Hold logic
        if (avgVal >= peakHoldRef.current[i]) {
          peakHoldRef.current[i] = avgVal;
        } else {
          peakHoldRef.current[i] = Math.max(0, peakHoldRef.current[i] - 1.8);
        }

        const peakY = height - (peakHoldRef.current[i] / 255) * (height - 18) - 5;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, Math.max(2, peakY), barWidth, 1.5);
      }

      // Frequency label indicators at bottom
      ctx.fillStyle = '#64748b';
      ctx.font = '8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('60Hz', 4, height - 3);
      ctx.textAlign = 'center';
      ctx.fillText('250Hz (Wind)', width * 0.22, height - 3);
      ctx.fillText('650Hz (Bustle)', width * 0.48, height - 3);
      ctx.fillText('3.5kHz (RF Static)', width * 0.78, height - 3);
      ctx.textAlign = 'right';
      ctx.fillText('16kHz', width - 4, height - 3);

    } else if (mode === 'waveform') {
      // Time Domain Oscilloscope Mode
      const timeArray = new Uint8Array(bufferLength);
      analyser.getByteTimeDomainData(timeArray);

      // Find zero crossing for waveform stability
      let startIdx = 0;
      for (let i = 0; i < bufferLength - 1; i++) {
        if (timeArray[i] < 128 && timeArray[i + 1] >= 128) {
          startIdx = i;
          break;
        }
      }

      // Compute RMS
      let sumSquares = 0;
      for (let i = 0; i < bufferLength; i++) {
        const norm = (timeArray[i] - 128) / 128;
        sumSquares += norm * norm;
      }
      const rms = Math.sqrt(sumSquares / bufferLength);
      const computedDb = rms > 0 ? Math.round(20 * Math.log10(rms)) : -90;
      setCurrentDb(computedDb);
      setPeakFreqText(`Scope (RMS: ${(rms * 100).toFixed(1)}%)`);

      // Center reference line
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw smooth oscilloscope glow
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 8;
      ctx.beginPath();

      const sliceWidth = width / (bufferLength - startIdx);
      let x = 0;

      for (let i = startIdx; i < bufferLength; i++) {
        const v = (timeArray[i] - 128) / 128; // -1 to +1
        const y = height / 2 + v * (height * 0.44) * sensitivity;

        if (i === startIdx) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.stroke();
      ctx.shadowBlur = 0; // Reset shadow

      // Upper / Lower limit bounds
      ctx.fillStyle = '#475569';
      ctx.font = '8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('+1.0', 4, 12);
      ctx.fillText(' 0.0', 4, height / 2 + 3);
      ctx.fillText('-1.0', 4, height - 6);

    } else if (mode === 'waterfall') {
      // Cascading Spectrogram Waterfall Mode
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(dataArray);

      // Compute RMS
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
      const avg = sum / bufferLength;
      setCurrentDb(avg > 0 ? Math.round(20 * Math.log10(avg / 255)) : -90);
      setPeakFreqText('Waterfall Spectrogram');

      const offCanvas = waterfallCanvasRef.current;
      if (offCanvas) {
        const offCtx = offCanvas.getContext('2d');
        if (offCtx) {
          // Scroll image downwards by 2 pixels
          offCtx.drawImage(offCanvas, 0, 0, offCanvas.width, offCanvas.height - 2, 0, 2, offCanvas.width, offCanvas.height - 2);

          // Draw latest slice into top 2 rows
          const imgData = offCtx.createImageData(offCanvas.width, 2);
          for (let x = 0; x < offCanvas.width; x++) {
            const binIdx = Math.floor((x / offCanvas.width) * (bufferLength * 0.75));
            let val = (dataArray[binIdx] || 0) * sensitivity;
            val = Math.min(255, val);

            // Color map: Heat map (Black -> Blue -> Cyan -> Emerald -> Yellow -> White)
            let r = 0, g = 0, b = 0;
            if (val < 64) {
              b = val * 4;
            } else if (val < 128) {
              g = (val - 64) * 4;
              b = 255;
            } else if (val < 192) {
              r = (val - 128) * 4;
              g = 255;
              b = 255 - (val - 128) * 4;
            } else {
              r = 255;
              g = 255;
              b = (val - 192) * 4;
            }

            for (let row = 0; row < 2; row++) {
              const pixelIdx = (row * offCanvas.width + x) * 4;
              imgData.data[pixelIdx] = r;
              imgData.data[pixelIdx + 1] = g;
              imgData.data[pixelIdx + 2] = b;
              imgData.data[pixelIdx + 3] = 255;
            }
          }
          offCtx.putImageData(imgData, 0, 0);

          // Render scaled offscreen canvas to main canvas
          ctx.drawImage(offCanvas, 0, 0, offCanvas.width, offCanvas.height, 0, 0, width, height - 12);
        }
      }

      // Waterfall bottom scale labels
      ctx.fillStyle = '#64748b';
      ctx.font = '8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('0 Hz', 4, height - 3);
      ctx.textAlign = 'center';
      ctx.fillText('1 kHz', width * 0.33, height - 3);
      ctx.fillText('4 kHz', width * 0.66, height - 3);
      ctx.textAlign = 'right';
      ctx.fillText('16 kHz', width - 4, height - 3);
    }

    animationFrameId.current = requestAnimationFrame(drawVisualizer);
  }, [mode, sensitivity, isFrozen, spatialEnabled, windLevel, bustleLevel, signalNoiseLevel]);

  // Handle ResizeObserver to maintain crisp resolution
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  // Animation Loop
  useEffect(() => {
    animationFrameId.current = requestAnimationFrame(drawVisualizer);
    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [drawVisualizer]);

  return (
    <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-2.5 flex flex-col gap-2 shadow-xl">
      {/* Visualizer Header: Mode Toggles & Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-lg bg-cyan-950 border border-cyan-800/80 text-cyan-400">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-white text-xs tracking-wide">
                Acoustic Spectrum &amp; Waveform Analyzer
              </span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold ${
                currentDb > -35
                  ? 'bg-emerald-950 border border-emerald-700 text-emerald-300'
                  : currentDb > -70
                  ? 'bg-cyan-950 border border-cyan-700 text-cyan-300'
                  : 'bg-slate-800 text-slate-400'
              }`}>
                {currentDb > -80 ? `${currentDb} dBFS` : 'SILENCE'}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Peak: <span className="text-cyan-300 font-bold">{peakFreqText}</span>
            </span>
          </div>
        </div>

        {/* Mode Selector and Controls */}
        <div className="flex items-center gap-1.5">
          {/* Mode Switchers */}
          <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px] font-mono">
            <button
              onClick={() => setMode('spectrum')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                mode === 'spectrum' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="Fast Fourier Transform (FFT) Frequency Spectrum"
            >
              <BarChart3 className="w-3 h-3" />
              <span>Spectrum</span>
            </button>
            <button
              onClick={() => setMode('waveform')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                mode === 'waveform' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="Oscilloscope Time-Domain Waveform"
            >
              <AudioWaveform className="w-3 h-3" />
              <span>Waveform</span>
            </button>
            <button
              onClick={() => setMode('waterfall')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                mode === 'waterfall' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="Rolling 2D Spectrogram Waterfall"
            >
              <Flame className="w-3 h-3" />
              <span>Waterfall</span>
            </button>
          </div>

          {/* Sensitivity Boost */}
          <button
            onClick={() => {
              setSensitivity((prev) => (prev === 1.0 ? 2.0 : prev === 2.0 ? 4.0 : 1.0));
              audioEngine.playNote(78, 0.3);
            }}
            className="flex items-center gap-1 bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2 py-1 rounded text-[10px] font-mono text-cyan-300 transition-colors"
            title="Adjust Visualizer Gain Sensitivity"
          >
            <span>{sensitivity}x Gain</span>
          </button>

          {/* Freeze / Live Toggle */}
          <button
            onClick={() => setIsFrozen((prev) => !prev)}
            className={`p-1 rounded border transition-colors ${
              isFrozen
                ? 'bg-amber-600 text-white border-amber-400'
                : 'bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800'
            }`}
            title={isFrozen ? 'Resume Real-Time Feed' : 'Freeze Frame to Inspect'}
          >
            {isFrozen ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="w-full h-28 relative rounded-lg overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center shadow-inner"
      >
        <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />

        {/* Ambient Signal Badges Overlay */}
        <div className="absolute top-1.5 right-2 flex items-center gap-1 pointer-events-none">
          {windLevel > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 font-mono">
              Wind ~320Hz
            </span>
          )}
          {bustleLevel > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-700/60 text-cyan-300 font-mono">
              Bustle ~650Hz
            </span>
          )}
          {signalNoiseLevel > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-700/60 text-purple-300 font-mono">
              RF Static ~3.5kHz
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
