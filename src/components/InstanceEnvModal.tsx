import React, { useState } from 'react';
import { Sliders, Cpu, Eye, X, Check, RefreshCw } from 'lucide-react';

interface InstanceEnvModalProps {
  isOpen: boolean;
  onClose: () => void;
  envConfig: {
    instanceLabel: string;
    defaultFormation: string;
    tacticalMode: string;
    securityLevel: string;
    enableSlides: boolean;
    dynamicGraphicsQuality: string;
  };
  onUpdateEnvConfig: (updated: {
    instanceLabel: string;
    defaultFormation: string;
    tacticalMode: string;
    securityLevel: string;
    enableSlides: boolean;
    dynamicGraphicsQuality: string;
  }) => void;
  isDarkMode?: boolean;
}

export default function InstanceEnvModal({
  isOpen,
  onClose,
  envConfig,
  onUpdateEnvConfig,
  isDarkMode = true
}: InstanceEnvModalProps) {
  const [config, setConfig] = useState(envConfig);
  const [saved, setSaved] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateEnvConfig(config);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 800);
  };

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const inputBg = isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn font-mono">
      <div className={`relative w-full max-w-lg border rounded-2xl p-6 shadow-2xl transition-all ${containerBg}`}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider">
                Instance Dynamic Environment
              </h3>
              <p className="text-[10px] text-slate-400">
                Runtime parameters governing dynamic rendering & features
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-400 font-bold mb-1">
              VITE_INSTANCE_LABEL (Instance Identification)
            </label>
            <input
              type="text"
              value={config.instanceLabel}
              onChange={(e) => setConfig({ ...config, instanceLabel: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-amber-500 ${inputBg}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1">
                VITE_TACTICAL_MODE
              </label>
              <select
                value={config.tacticalMode}
                onChange={(e) => setConfig({ ...config, tacticalMode: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-amber-500 ${inputBg}`}
              >
                <option value="DEFCON_1">DEFCON 1 (MAX ALERT)</option>
                <option value="DEFCON_2">DEFCON 2 (ELEVATED)</option>
                <option value="PEACETIME">PEACETIME (NORMAL)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">
                VITE_SECURITY_LEVEL
              </label>
              <select
                value={config.securityLevel}
                onChange={(e) => setConfig({ ...config, securityLevel: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-amber-500 ${inputBg}`}
              >
                <option value="MAXIMUM">MAXIMUM</option>
                <option value="STANDARD">STANDARD</option>
                <option value="RESTRICTED">RESTRICTED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1">
                VITE_GRAPHICS_QUALITY
              </label>
              <select
                value={config.dynamicGraphicsQuality}
                onChange={(e) => setConfig({ ...config, dynamicGraphicsQuality: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-amber-500 ${inputBg}`}
              >
                <option value="ULTRA">ULTRA (High FPS & Trails)</option>
                <option value="HIGH">HIGH (Standard Vectors)</option>
                <option value="BALANCED">BALANCED</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">
                VITE_DEFAULT_FORMATION
              </label>
              <select
                value={config.defaultFormation}
                onChange={(e) => setConfig({ ...config, defaultFormation: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-amber-500 ${inputBg}`}
              >
                <option value="orbit">Orbit Ring</option>
                <option value="shield_wall">Shield Wall</option>
                <option value="scatter">Dispersed Scatter</option>
                <option value="arrowhead">Tactical Arrowhead</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-950/50">
            <div>
              <span className="font-bold text-slate-200 block">VITE_ENABLE_SLIDES</span>
              <span className="text-[10px] text-slate-400">Allow Google Slides workspace briefing generation</span>
            </div>
            <button
              type="button"
              onClick={() => setConfig({ ...config, enableSlides: !config.enableSlides })}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                config.enableSlides ? 'bg-amber-500' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-slate-950 absolute top-0.5 transition-transform ${
                  config.enableSlides ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5"
            >
              {saved ? <Check className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
              {saved ? 'Applied!' : 'Apply Parameters'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
