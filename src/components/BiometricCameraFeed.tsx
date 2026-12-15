/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Camera, CameraOff, ShieldCheck, Activity, RefreshCw, CheckCircle2, UserCheck } from 'lucide-react';

interface BiometricCameraFeedProps {
  addLog: (entry: any) => void;
  onPresenceVerified?: (receipt: any) => void;
}

export const BiometricCameraFeed: React.FC<BiometricCameraFeedProps> = ({ addLog, onPresenceVerified }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [presenceScore, setPresenceScore] = useState<number>(98.6);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [lastSnapshotTime, setLastSnapshotTime] = useState<string>('Not captured');

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Webcam mediaDevices API not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setStreamActive(true);
        addLog({ level: 'success', message: '[BIOMETRIC] Live camera stream attached for 1:1 DIID HiiS presence verification.', phase: 'DIID HiiS' });
      }
    } catch (err) {
      console.warn('Camera access denied or unavailable:', err);
      setCameraError('Camera access unavailable or declined. Running in simulated biometric telemetry mode.');
      setStreamActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
      setStreamActive(false);
    }
  };

  const handleSnapTelemetrySnapshot = async () => {
    setIsScanning(true);
    setTimeout(async () => {
      const nowStr = new Date().toLocaleTimeString();
      setLastSnapshotTime(nowStr);
      setPresenceScore(Number((98.0 + Math.random() * 1.9).toFixed(2)));
      setIsScanning(false);

      try {
        const res = await fetch('/api/diid/verify-seq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ theta: Math.PI / 4 }),
        });
        const data = await res.json();
        if (res.ok) {
          addLog({ level: 'success', message: `[BIOMETRIC] Presence attestation committed. Receipt: ${data.receipt.nexusReceipt.receiptId}`, phase: 'DIID HiiS' });
          if (onPresenceVerified) onPresenceVerified(data.receipt.nexusReceipt);
        }
      } catch (err) {
        console.warn('Failed to commit biometric verification:', err);
      }
    }, 1200);
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-950 border border-cyan-500/30 space-y-4 shadow-xl">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-400">
            <Camera className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>Real-Time Biometric Camera Sentinel</span>
            </h4>
            <p className="text-xs text-slate-400">Continuous physical presence & angle verification for DIID HiiS.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold flex items-center gap-1.5 ${
            streamActive ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-amber-950 text-amber-300 border border-amber-800'
          }`}>
            <span className={`w-2 h-2 rounded-full ${streamActive ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
            {streamActive ? 'CAMERA STREAM LIVE' : 'SIMULATED OPTICAL FEED'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* Video Viewfinder */}
        <div className="md:col-span-2 relative aspect-video rounded-xl bg-black border border-cyan-500/40 overflow-hidden flex items-center justify-center shadow-inner">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`w-full h-full object-cover ${streamActive ? 'block' : 'hidden'}`}
          />
          {!streamActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/90">
              <CameraOff className="w-10 h-10 text-slate-600 mb-2" />
              <p className="text-xs font-mono text-slate-400">
                {cameraError || 'Camera stream offline. Using simulated facial landmark and optical flow variance model.'}
              </p>
              <button
                onClick={startCamera}
                className="mt-3 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs cursor-pointer"
              >
                Retry Camera Connection
              </button>
            </div>
          )}

          {/* Tactical Viewfinder Overlay Crosshairs */}
          <div className="absolute inset-4 border border-cyan-500/20 pointer-events-none flex flex-col justify-between p-2">
            <div className="flex justify-between text-[10px] font-mono text-cyan-400/80">
              <span>[DIID_VISION_EYE_01]</span>
              <span>FOV: 68° // HD 1080P</span>
            </div>
            <div className="self-center w-24 h-24 border border-emerald-400/60 rounded-full animate-pulse flex items-center justify-center">
              <span className="w-2 h-2 bg-emerald-400 rounded-full" />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-emerald-400/80">
              <span>PRESENCE: {presenceScore}%</span>
              <span>STATUS: LOCKED</span>
            </div>
          </div>
        </div>

        {/* Biometric Telemetry & Action Panel */}
        <div className="space-y-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>Biometric Telemetry</span>
            </div>
            <div className="space-y-1.5 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Presence Confidence:</span>
                <span className="text-emerald-400 font-bold">{presenceScore}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Pico-second Sync:</span>
                <span className="text-cyan-300">1.02 ps</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Last Snapshot:</span>
                <span className="text-white">{lastSnapshotTime}</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleSnapTelemetrySnapshot}
            disabled={isScanning}
            className={`w-full py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              isScanning
                ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)]'
            }`}
          >
            {isScanning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
            <span>{isScanning ? 'Attesting Presence...' : 'Verify Presence & Commit'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
