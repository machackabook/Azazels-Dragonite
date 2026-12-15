import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Database, Sparkles, FileText, CheckCircle2, Clock, Plus, 
  Search, Shield, Download, X, Cpu, Activity, RefreshCw, AlertCircle 
} from 'lucide-react';
import { LedgerRecord, saveLedgerRecordToFirestore, fetchLedgerRecordsFromFirestore } from '../lib/firebase';
import { ArmyNode, JammingZone, DiagnosticProbe, LogEntry } from '../types';

interface TheLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  logs: LogEntry[];
  resilienceIndex: number;
  dataRate: number;
  isDarkMode?: boolean;
}

const INITIAL_SOW_ITEMS: LedgerRecord[] = [
  {
    id: 'sow-1',
    type: 'scope_of_work',
    title: 'Kinetic Swarm Perimeter Recall Protocol',
    content: 'Establish perimeter resetting capability around Singularity energy core (R=18.0) to clear cluttered tactical grids in DEFCON-1 environments.',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    author: 'Commander Alpha',
    status: 'completed'
  },
  {
    id: 'sow-2',
    type: 'scope_of_work',
    title: 'Extracted AI Spectral & Telemetry Analysis',
    content: 'Real-time extraction of neural swarm health, signal quality vectors, and EMP interference logs into persistent Ledger database.',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    author: 'Quantum AI Core',
    status: 'active'
  },
  {
    id: 'sow-3',
    type: 'scope_of_work',
    title: 'Google Workspace Briefing Slide Automation',
    content: 'Automated synthesis of executive slide decks with Google Presentations API for real-time tactical briefs.',
    timestamp: new Date().toISOString(),
    author: 'Workspace Integration',
    status: 'completed'
  }
];

export default function TheLedgerModal({
  isOpen,
  onClose,
  nodes,
  jammingZones,
  probes,
  logs,
  resilienceIndex,
  dataRate,
  isDarkMode = true
}: TheLedgerModalProps) {
  const [activeTab, setActiveTab] = useState<'sow' | 'ai' | 'history'>('sow');
  const [records, setRecords] = useState<LedgerRecord[]>(INITIAL_SOW_ITEMS);
  const [loading, setLoading] = useState<boolean>(false);
  const [dbStatus, setDbStatus] = useState<'connected' | 'syncing' | 'error'>('connected');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // New SOW item inputs
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Load Firestore Ledger entries on open
  useEffect(() => {
    if (!isOpen) return;
    const loadLedger = async () => {
      setLoading(true);
      try {
        const firestoreData = await fetchLedgerRecordsFromFirestore();
        if (firestoreData && firestoreData.length > 0) {
          // Merge with initial defaults without duplicates
          const mergedMap = new Map<string, LedgerRecord>();
          INITIAL_SOW_ITEMS.forEach(item => mergedMap.set(item.id, item));
          firestoreData.forEach(item => mergedMap.set(item.id, item));
          setRecords(Array.from(mergedMap.values()));
        }
        setDbStatus('connected');
      } catch (err) {
        console.warn('Ledger fetch error:', err);
        setDbStatus('error');
      } finally {
        setLoading(false);
      }
    };
    loadLedger();
  }, [isOpen]);

  if (!isOpen) return null;

  // Extract current AI Telemetry state into a Ledger Record
  const handleExtractAITelemetry = async () => {
    setLoading(true);
    const activeNodes = nodes.filter(n => n.state === 'active').length;
    const jammedNodes = nodes.filter(n => n.state === 'jammed').length;
    
    const extractionRecord: LedgerRecord = {
      id: `ai-ext-${Date.now()}`,
      type: 'extracted_ai',
      title: `AI Extraction Snapshot [Resilience: ${Math.round(resilienceIndex)}%]`,
      content: `Extracted Telemetry Matrix:\n- Active Nodes: ${activeNodes}/${nodes.length}\n- Jammed Nodes: ${jammedNodes}\n- Data Rate: ${dataRate.toFixed(2)} MB/s\n- Threat Zones: ${jammingZones.length}\n- Diagnostic Probes: ${probes.length}`,
      timestamp: new Date().toISOString(),
      author: 'Gemini AI Studio Engine',
      status: 'active',
      extractedData: {
        resilienceIndex,
        dataRate,
        nodeCount: nodes.length,
        jammingCount: jammingZones.length
      }
    };

    const updated = [extractionRecord, ...records];
    setRecords(updated);
    
    // Persist to Firestore
    await saveLedgerRecordToFirestore(extractionRecord);
    setLoading(false);
  };

  // Add custom Scope of Work item
  const handleAddSOWItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const newRecord: LedgerRecord = {
      id: `sow-${Date.now()}`,
      type: 'scope_of_work',
      title: newTitle.trim(),
      content: newContent.trim(),
      timestamp: new Date().toISOString(),
      author: 'Tactical Command',
      status: 'active'
    };

    setRecords([newRecord, ...records]);
    await saveLedgerRecordToFirestore(newRecord);

    setNewTitle('');
    setNewContent('');
    setShowAddForm(false);
  };

  const filteredRecords = records.filter(r => {
    const matchesTab = 
      activeTab === 'sow' ? r.type === 'scope_of_work' :
      activeTab === 'ai' ? r.type === 'extracted_ai' : true;
    
    const matchesSearch = 
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.content.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesTab && matchesSearch;
  });

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
      <div className={`relative w-full max-w-4xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col font-mono ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                THE LEDGER
                <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded font-bold">
                  DIRECT CONNECTION
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Scope of Work, Extracted AI Insights, & Firestore Operational Logbook
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Direct Connection Status Indicator */}
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">DB:</span>
              <span className="text-cyan-400 font-bold">
                {dbStatus === 'connected' ? 'FIRESTORE ONLINE' : 'LOCAL SYNC'}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab switcher & Search */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="flex rounded-xl p-1 border border-slate-800 bg-slate-950/80 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('sow')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'sow'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Scope of Work ({records.filter(r => r.type === 'scope_of_work').length})
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'ai'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Extracted AI ({records.filter(r => r.type === 'extracted_ai').length})
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Full History ({records.length})
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ledger..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            {activeTab === 'ai' && (
              <button
                onClick={handleExtractAITelemetry}
                disabled={loading}
                className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Extract AI Snapshot
              </button>
            )}

            {activeTab === 'sow' && (
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Directive
              </button>
            )}
          </div>
        </div>

        {/* Add Scope of Work Form */}
        {showAddForm && (
          <form onSubmit={handleAddSOWItem} className="mb-4 p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3">
            <h4 className="text-xs font-bold uppercase text-amber-400 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Scope of Work Directive
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Directive Title..."
                className="px-3 py-2 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-amber-500"
              />
              <input
                type="text"
                required
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Operational Scope Details..."
                className="px-3 py-2 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1 text-xs text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg"
              >
                Save to Ledger
              </button>
            </div>
          </form>
        )}

        {/* Record Cards List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {filteredRecords.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
              No ledger records found matching the query.
            </div>
          ) : (
            filteredRecords.map((record) => (
              <div
                key={record.id}
                className={`p-4 rounded-xl border transition-all ${cardBg} hover:border-slate-700`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    {record.type === 'scope_of_work' ? (
                      <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                    )}
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide">
                      {record.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-slate-500">
                      {new Date(record.timestamp).toLocaleString()}
                    </span>
                    <span className={`text-[9px] px-2 py-0.5 rounded border uppercase font-bold ${
                      record.status === 'completed' 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}>
                      {record.status || 'ACTIVE'}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed font-sans pl-6">
                  {record.content}
                </p>

                {record.author && (
                  <div className="mt-2 pl-6 text-[10px] text-slate-500 flex items-center justify-between">
                    <span>Author: {record.author}</span>
                    <span className="text-slate-600">ID: {record.id}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 text-[11px]">
            <Shield className="w-3.5 h-3.5 text-amber-500" />
            Ledger Encrypted & Synchronized with Firestore
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
          >
            Close Ledger
          </button>
        </div>

      </div>
    </div>
  );
}
