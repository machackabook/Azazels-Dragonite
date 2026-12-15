import React, { useState } from 'react';
import { Presentation, ExternalLink, RefreshCw, X, CheckCircle2, AlertCircle, FileSpreadsheet, Download, Sparkles } from 'lucide-react';
import { ArmyNode, JammingZone, DiagnosticProbe, LogEntry, HardeningMode } from '../types';
import { createTacticalGoogleSlidesBriefing, CreatedPresentation } from '../lib/googleSlides';
import { getAccessToken, googleSignIn } from '../lib/firebase';

interface GoogleSlidesModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  logs: LogEntry[];
  resilienceIndex: number;
  dataRate: number;
  hardening: HardeningMode;
  isDarkMode?: boolean;
}

export default function GoogleSlidesModal({
  isOpen,
  onClose,
  nodes,
  jammingZones,
  probes,
  logs,
  resilienceIndex,
  dataRate,
  hardening,
  isDarkMode = true
}: GoogleSlidesModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<CreatedPresentation | null>(null);

  if (!isOpen) return null;

  const handleGenerateSlides = async () => {
    setLoading(true);
    setError(null);

    try {
      let token = getAccessToken();
      if (!token) {
        // Need Google OAuth token to access Slides API
        const res = await googleSignIn();
        if (!res?.accessToken) {
          throw new Error('Google OAuth token required to generate Google Slides.');
        }
        token = res.accessToken;
      }

      const instanceLabel = import.meta.env.VITE_INSTANCE_LABEL || 'ALPHA-COMMAND-NEXUS';
      const created = await createTacticalGoogleSlidesBriefing(token, {
        resilienceIndex,
        dataRate,
        hardening,
        nodes,
        jammingZones,
        probes,
        logs,
        instanceLabel
      });

      setPresentation(created);
    } catch (err: any) {
      console.error('Google Slides creation error:', err);
      setError(err.message || 'Failed to create Google Slides presentation.');
    } finally {
      setLoading(false);
    }
  };

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className={`relative w-full max-w-4xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col ${containerBg}`}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-mono text-base font-bold uppercase tracking-wider flex items-center gap-2">
                Google Slides Tactical Briefing
                <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded border border-amber-500/30">
                  WORKSPACE INTEGRATED
                </span>
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Generate live executive presentation decks in Google Slides from active swarm telemetry
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto space-y-4 font-mono pr-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button 
                onClick={handleGenerateSlides}
                className="text-amber-400 hover:underline font-bold text-xs"
              >
                Retry
              </button>
            </div>
          )}

          {!presentation ? (
            <div className={`border rounded-2xl p-8 text-center space-y-4 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 mx-auto flex items-center justify-center text-amber-400">
                <Sparkles className="w-8 h-8 animate-pulse" />
              </div>

              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider text-slate-200">
                  Automated Google Slides Deck Generation
                </h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                  Exports current node positions, active hardening modes, signal resilience indices ({Math.round(resilienceIndex)}%), and operational event logs directly to Google Slides.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto text-left text-[11px] pt-2">
                <div className={`p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <span className="text-slate-500 block text-[9px]">SLIDE 1</span>
                  <span className="font-bold text-slate-300">Command Title & Overview</span>
                </div>
                <div className={`p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <span className="text-slate-500 block text-[9px]">SLIDE 2</span>
                  <span className="font-bold text-slate-300">Swarm Telemetry Breakdown</span>
                </div>
                <div className={`p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <span className="text-slate-500 block text-[9px]">SLIDE 3</span>
                  <span className="font-bold text-slate-300">Incident Event Logs</span>
                </div>
              </div>

              <button
                onClick={handleGenerateSlides}
                disabled={loading}
                className="mt-4 py-3 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Generating Google Slides...
                  </>
                ) : (
                  <>
                    <Presentation className="w-4 h-4" />
                    Build Google Slides Briefing
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl text-emerald-400 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="font-bold">Google Slides Presentation Created Successfully</span>
                </div>
                <a
                  href={presentation.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-500 text-slate-950 px-3 py-1 rounded-lg font-bold hover:bg-emerald-400 flex items-center gap-1 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open in Google Slides
                </a>
              </div>

              {/* Embed Iframe Preview */}
              <div className="border border-slate-800 rounded-2xl overflow-hidden bg-black aspect-video relative shadow-2xl">
                <iframe
                  src={presentation.embedUrl}
                  title="Google Slides Presentation Preview"
                  className="w-full h-full border-0"
                  allowFullScreen
                />
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-xs text-slate-400">
                  ID: <code className="text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">{presentation.presentationId}</code>
                </span>

                <button
                  onClick={handleGenerateSlides}
                  disabled={loading}
                  className="py-2 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Regenerate Updated Deck
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
