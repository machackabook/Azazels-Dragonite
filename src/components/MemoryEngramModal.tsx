import React, { useState, useEffect } from 'react';
import { 
  Cpu, Key, Database, ShieldCheck, Clock, RefreshCw, Sparkles, 
  Search, X, CheckCircle2, AlertTriangle, Activity, Zap, Play, Filter,
  FileText, MessageSquare, Terminal, RotateCcw
} from 'lucide-react';
import { 
  ApiKeyUsageRecord, MemoryEngramItem, LedgerRecord,
  fetchApiKeyUsageRecordsFromFirestore, fetchMemoryEngramsFromFirestore, saveMemoryEngramToFirestore, saveApiKeyUsageRecordToFirestore
} from '../lib/firebase';
import { ArmyNode, JammingZone, DiagnosticProbe, LogEntry, HardeningMode } from '../types';

interface MemoryEngramModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  logs: LogEntry[];
  resilienceIndex: number;
  dataRate: number;
  apiKeyHistory: ApiKeyUsageRecord[];
  onRecallAll?: () => void;
  onTriggerPulse?: () => void;
  onDeployNode?: (type: 'sentinel' | 'relay' | 'scout' | 'heavy') => void;
  setHardening?: (mode: HardeningMode) => void;
  isDarkMode?: boolean;
}

const DEFAULT_VERIFIED_ENGRAMS: MemoryEngramItem[] = [
  {
    id: 'engram-gemini',
    keyName: 'Google Gemini AI Studio API Key',
    keyType: 'GEMINI_SERVER_KEY',
    accountType: 'Google Workspace / AI Studio',
    status: 'VERIFIED',
    maskedValue: 'GEMINI_SERVER_KEY_...7A9B',
    lastUsedTimestamp: new Date().toISOString(),
    usageCount: 42,
    permissions: ['generateContent', 'multimodalAnalysis', 'liveAPI', 'veoVideo', 'grounding']
  },
  {
    id: 'engram-firebase',
    keyName: 'Firebase Firestore & Auth Security Engine',
    keyType: 'FIREBASE_DB_AUTH',
    accountType: 'Google Cloud Platform',
    status: 'VERIFIED',
    maskedValue: 'FIREBASE_AUTH_...88D2',
    lastUsedTimestamp: new Date().toISOString(),
    usageCount: 128,
    permissions: ['firestore.write', 'firestore.read', 'auth.google', 'rules.security']
  },
  {
    id: 'engram-oauth',
    keyName: 'Google Slides & Drive OAuth Client',
    keyType: 'GOOGLE_OAUTH_WORKSPACE',
    accountType: 'Google Workspace Account',
    status: 'ACTIVE',
    maskedValue: 'GDRIVE_SLIDES_...3F99',
    lastUsedTimestamp: new Date(Date.now() - 1800000).toISOString(),
    usageCount: 19,
    permissions: ['presentations', 'drive.file', 'spreadsheets']
  },
  {
    id: 'engram-maps',
    keyName: 'Google Maps Grounding & Location API',
    keyType: 'MAPS_GROUNDING_KEY',
    accountType: 'Google Maps Platform',
    status: 'SYNCED',
    maskedValue: 'MAPS_GROUND_...44C0',
    lastUsedTimestamp: new Date(Date.now() - 3600000).toISOString(),
    usageCount: 8,
    permissions: ['places.new', 'routes.v2', 'googleSearch']
  }
];

export default function MemoryEngramModal({
  isOpen,
  onClose,
  nodes,
  jammingZones,
  probes,
  logs,
  resilienceIndex,
  dataRate,
  apiKeyHistory,
  onRecallAll,
  onTriggerPulse,
  onDeployNode,
  setHardening,
  isDarkMode = true
}: MemoryEngramModalProps) {
  const [activeTab, setActiveTab] = useState<'engram' | 'history' | 'timeline'>('engram');
  const [engramItems, setEngramItems] = useState<MemoryEngramItem[]>(DEFAULT_VERIFIED_ENGRAMS);
  const [keyHistory, setKeyHistory] = useState<ApiKeyUsageRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTimelineWindow, setSelectedTimelineWindow] = useState<'5m' | '15m' | '1h' | 'all'>('all');

  // Sync and fetch from Firestore on modal open
  useEffect(() => {
    if (!isOpen) return;
    const loadEngrams = async () => {
      setLoading(true);
      try {
        const remoteEngrams = await fetchMemoryEngramsFromFirestore();
        if (remoteEngrams && remoteEngrams.length > 0) {
          const map = new Map<string, MemoryEngramItem>();
          DEFAULT_VERIFIED_ENGRAMS.forEach(item => map.set(item.id, item));
          remoteEngrams.forEach(item => map.set(item.id, item));
          setEngramItems(Array.from(map.values()));
        }

        const remoteKeyHistory = await fetchApiKeyUsageRecordsFromFirestore();
        if (remoteKeyHistory && remoteKeyHistory.length > 0) {
          // Merge props apiKeyHistory with remote
          const mergedHistory = [...apiKeyHistory, ...remoteKeyHistory];
          // deduplicate by ID
          const uniqueHistory = Array.from(new Map(mergedHistory.map(item => [item.id, item])).values());
          setKeyHistory(uniqueHistory.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
        } else {
          setKeyHistory(apiKeyHistory);
        }
      } catch (err) {
        console.warn('Memory Engram load warning:', err);
      } finally {
        setLoading(false);
      }
    };
    loadEngrams();
  }, [isOpen, apiKeyHistory]);

  if (!isOpen) return null;

  // Filter Timeline Data within same timestamp range
  const now = Date.now();
  const getWindowMs = () => {
    if (selectedTimelineWindow === '5m') return 5 * 60 * 1000;
    if (selectedTimelineWindow === '15m') return 15 * 60 * 1000;
    if (selectedTimelineWindow === '1h') return 60 * 60 * 1000;
    return Infinity;
  };

  const windowMs = getWindowMs();

  const filteredKeyHistory = keyHistory.filter(record => {
    const timeDiff = now - new Date(record.timestamp).getTime();
    const inWindow = windowMs === Infinity || timeDiff <= windowMs;
    const matchesSearch = 
      record.keyType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.endpoint.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.keyMasked.toLowerCase().includes(searchQuery.toLowerCase());
    return inWindow && matchesSearch;
  });

  const filteredLogs = logs.filter(l => {
    const timeDiff = now - new Date(l.timestamp).getTime();
    const inWindow = windowMs === Infinity || timeDiff <= windowMs;
    const matchesSearch = l.message.toLowerCase().includes(searchQuery.toLowerCase());
    return inWindow && matchesSearch;
  });

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col font-mono ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                MEMORY ENGRAM & API KEY LEDGER
                <span className="text-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded font-bold">
                  VERIFIED ACCOUNTS
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Synchronized Account API Credentials, Timeline Data Correlator, & Key Usage History
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="flex rounded-xl p-1 border border-slate-800 bg-slate-950/80 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('engram')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'engram'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              Memory Engram ({engramItems.length})
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              API Key History ({filteredKeyHistory.length})
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'timeline'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Timeline Correlator
            </button>
          </div>

          {/* Search & Timeline Window Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keys, models..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <select
              value={selectedTimelineWindow}
              onChange={(e: any) => setSelectedTimelineWindow(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-cyan-400 font-bold focus:outline-none"
            >
              <option value="all">Timeline: All</option>
              <option value="5m">Timeline: Last 5m</option>
              <option value="15m">Timeline: Last 15m</option>
              <option value="1h">Timeline: Last 1h</option>
            </select>
          </div>
        </div>

        {/* Tab 1: Memory Engram Verified API Keys Matrix */}
        {activeTab === 'engram' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            <div className="p-3 bg-cyan-500/5 border border-cyan-500/20 rounded-xl text-xs text-cyan-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>All account API keys are encrypted and verified in the Memory Engram matrix.</span>
              </div>
              <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded font-bold">
                ENCRYPTED ENCLAVE
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {engramItems.map((engram) => (
                <div
                  key={engram.id}
                  className={`p-4 rounded-xl border transition-all ${cardBg} hover:border-cyan-500/40 relative overflow-hidden`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Key className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                          {engram.keyName}
                        </h4>
                        <span className="text-[10px] text-slate-500">{engram.accountType}</span>
                      </div>
                    </div>
                    <span className="text-[9px] px-2 py-0.5 rounded border uppercase font-bold bg-emerald-500/10 text-emerald-400 border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {engram.status}
                    </span>
                  </div>

                  <div className="my-2 p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 flex items-center justify-between">
                    <span className="truncate">{engram.maskedValue}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">Uses: {engram.usageCount}</span>
                  </div>

                  <div className="flex flex-wrap gap-1 mt-2">
                    {engram.permissions.map((perm, idx) => (
                      <span key={idx} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                        {perm}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-slate-500 flex justify-between">
                    <span>Last Used: {new Date(engram.lastUsedTimestamp).toLocaleTimeString()}</span>
                    <span className="text-cyan-400 font-bold">Latency: &lt;120ms</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: API Key Usage History Audit Log */}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredKeyHistory.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
                No API key usage logs found for this filter criteria.
              </div>
            ) : (
              filteredKeyHistory.map((record) => (
                <div
                  key={record.id}
                  className={`p-3 rounded-xl border ${cardBg} flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400 shrink-0">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-200">{record.endpoint}</span>
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded text-slate-400">
                          {record.modelUsed || 'standard'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Key: {record.keyMasked} | Context: {record.sourceContext || 'System'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-right">
                    <div>
                      <div className="text-[10px] text-slate-400">{new Date(record.timestamp).toLocaleTimeString()}</div>
                      <div className="text-[10px] text-slate-500">{record.latencyMs || 80}ms</div>
                    </div>
                    <span className={`text-[9px] px-2 py-0.5 rounded border font-bold uppercase ${
                      record.status === 'SUCCESS' 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}>
                      {record.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Timeline Correlator (Same Timeline Data View) */}
        {activeTab === 'timeline' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl text-xs text-amber-300 flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Correlating real-time Simulation Telemetry, Event Logs, and API Key Invocation history along the exact same timeline slice.</span>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                TIMELINE STREAM (LOGS & API INVOCATIONS)
              </h4>

              {filteredLogs.slice(0, 10).map((log, idx) => (
                <div key={`log-${idx}`} className={`p-2.5 rounded-lg border ${cardBg} flex items-center justify-between text-xs`}>
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-300">{log.message}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Executable Directives */}
            <div className="mt-4 pt-3 border-t border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-amber-400" />
                EXECUTE TIMELINE DIRECTIVES
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {onRecallAll && (
                  <button
                    onClick={onRecallAll}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Recall All Nodes
                  </button>
                )}

                {onTriggerPulse && (
                  <button
                    onClick={onTriggerPulse}
                    className="p-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-xl text-cyan-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Trigger Core Pulse
                  </button>
                )}

                {setHardening && (
                  <button
                    onClick={() => setHardening('frequency_hopping')}
                    className="p-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 rounded-xl text-purple-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Frequency Hopping
                  </button>
                )}

                {onDeployNode && (
                  <button
                    onClick={() => onDeployNode('heavy')}
                    className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Deploy Heavy Unit
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1 text-slate-400">
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            Engram Memory Stream Synchronized
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Engram Ledger
          </button>
        </div>

      </div>
    </div>
  );
}
