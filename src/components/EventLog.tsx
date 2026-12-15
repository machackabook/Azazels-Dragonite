import React, { useEffect, useRef, useState } from 'react';
import { LogEntry } from '../types';
import { 
  Terminal, Shield, ShieldAlert, CheckCircle, AlertOctagon, 
  Download, FileCode, FileSpreadsheet, ChevronDown, Check 
} from 'lucide-react';

interface EventLogProps {
  logs: LogEntry[];
  onClearLogs: () => void;
  resilienceHistory?: number[];
  currentResilience?: number;
}

export default function EventLog({ 
  logs, 
  onClearLogs, 
  resilienceHistory = [], 
  currentResilience 
}: EventLogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const [showCsvDropdown, setShowCsvDropdown] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Auto-scroll logs to bottom as they arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowCsvDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const triggerFeedback = (type: string) => {
    setDownloadSuccess(type);
    setTimeout(() => setDownloadSuccess(null), 2000);
  };

  const exportAsJson = () => {
    const exportData = {
      system: "Aegis Swarm Singularity Mesh Telemetry",
      exportTimestamp: new Date().toISOString(),
      currentResilienceIndex: typeof currentResilience === 'number' ? Math.round(currentResilience * 10) / 10 : null,
      resilienceHistoryCount: resilienceHistory.length,
      resilienceHistory: resilienceHistory,
      totalLogsCount: logs.length,
      logs: logs.map(l => ({
        id: l.id,
        timestamp: l.timestamp,
        type: l.type,
        message: l.message
      }))
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesh_resilience_logs_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerFeedback('json');
  };

  const escapeCsvCell = (str: string) => {
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const exportAsCsv = (mode: 'combined' | 'logs' | 'resilience' = 'combined') => {
    let csvContent = "";

    if (mode === 'logs' || mode === 'combined') {
      csvContent += `# Aegis Swarm Telemetry Logs Export\n`;
      csvContent += `# Export Timestamp: ${new Date().toISOString()}\n`;
      csvContent += `# Total Log Entries: ${logs.length}\n`;
      csvContent += `ID,Timestamp,Type,Message\n`;
      logs.forEach(l => {
        csvContent += `${escapeCsvCell(l.id)},${escapeCsvCell(l.timestamp)},${escapeCsvCell(l.type)},${escapeCsvCell(l.message)}\n`;
      });
    }

    if (mode === 'combined') {
      csvContent += `\n\n`;
    }

    if (mode === 'resilience' || mode === 'combined') {
      csvContent += `# Aegis Swarm Mesh Resilience History Export\n`;
      csvContent += `# Current Resilience Index: ${typeof currentResilience === 'number' ? currentResilience.toFixed(1) + '%' : 'N/A'}\n`;
      csvContent += `Sample_Tick,Resilience_Percentage\n`;
      resilienceHistory.forEach((val, idx) => {
        csvContent += `${idx + 1},${val.toFixed(2)}\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesh_${mode}_export_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setShowCsvDropdown(false);
    triggerFeedback(`csv-${mode}`);
  };

  const getLogIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'alert':
        return <AlertOctagon className="w-3.5 h-3.5 text-red-500 animate-pulse" />;
      case 'success':
        return <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />;
      case 'warning':
        return <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />;
      default:
        return <Shield className="w-3.5 h-3.5 text-gold-400" />;
    }
  };

  const getLogStyle = (type: LogEntry['type']) => {
    switch (type) {
      case 'alert':
        return 'text-red-400 font-bold bg-red-950/20 border-l-2 border-red-500 px-1.5 py-0.5 rounded-r';
      case 'success':
        return 'text-emerald-300 bg-emerald-950/10 border-l-2 border-emerald-500 px-1.5 py-0.5 rounded-r';
      case 'warning':
        return 'text-amber-300 bg-amber-950/10 border-l-2 border-amber-500 px-1.5 py-0.5 rounded-r';
      default:
        return 'text-slate-300 px-1.5 py-0.5';
    }
  };

  return (
    <div id="event-log-container" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col h-[220px] shadow-xl text-slate-100">
      
      {/* Title & Actions Header */}
      <div id="event-log-header" className="flex flex-wrap justify-between items-center border-b border-slate-800 pb-2 mb-2 font-sans gap-2">
        <div className="flex items-center gap-1.5">
          <Terminal className="w-4 h-4 text-gold-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Secure Mesh Telemetry Logs
          </span>
          <span className="text-[10px] bg-slate-800 text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded font-mono font-semibold">
            {logs.length} events
          </span>
          {resilienceHistory.length > 0 && (
            <span className="hidden sm:inline-block text-[10px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 px-1.5 py-0.5 rounded font-mono font-semibold">
              {resilienceHistory.length} resilience ticks
            </span>
          )}
        </div>

        {/* Export & Action Controls */}
        <div className="flex items-center gap-2">
          {/* JSON Export Button */}
          <button
            id="btn-export-json"
            onClick={exportAsJson}
            className="text-[10px] font-mono bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-sm active:scale-95"
            title="Export full resilience history and log entries as JSON"
          >
            {downloadSuccess === 'json' ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <FileCode className="w-3 h-3 text-cyan-400" />
            )}
            JSON
          </button>

          {/* CSV Export Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              id="btn-export-csv-menu"
              onClick={() => setShowCsvDropdown(!showCsvDropdown)}
              className="text-[10px] font-mono bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-sm active:scale-95"
              title="Export mesh data as CSV file"
            >
              {downloadSuccess?.startsWith('csv') ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <FileSpreadsheet className="w-3 h-3 text-emerald-400" />
              )}
              CSV <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            {/* Dropdown menu */}
            {showCsvDropdown && (
              <div className="absolute right-0 mt-1 w-48 bg-slate-950 border border-slate-800 rounded-xl shadow-2xl z-30 overflow-hidden font-mono text-[11px] py-1">
                <button
                  onClick={() => exportAsCsv('combined')}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-800 text-slate-200 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>CSV (All Telemetry)</span>
                  <Download className="w-3 h-3 text-emerald-400" />
                </button>
                <button
                  onClick={() => exportAsCsv('logs')}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-800 text-slate-300 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>CSV (Logs Only)</span>
                  <Download className="w-3 h-3 text-slate-400" />
                </button>
                <button
                  onClick={() => exportAsCsv('resilience')}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-800 text-slate-300 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>CSV (Resilience Only)</span>
                  <Download className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            )}
          </div>

          <div className="h-3 w-[1px] bg-slate-800 mx-0.5" />

          {/* Flush Buffer Button */}
          <button
            id="btn-clear-logs"
            onClick={onClearLogs}
            className="text-[10px] font-mono text-slate-500 hover:text-slate-300 cursor-pointer uppercase transition-all"
            title="Flush terminal buffer"
          >
            Flush
          </button>
        </div>
      </div>

      {/* Terminal logs list */}
      <div
        ref={containerRef}
        id="logs-buffer"
        className="flex-1 overflow-y-auto space-y-1.5 pr-2 scrollbar-thin scrollbar-thumb-slate-800 font-mono text-[11px]"
      >
        {logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-600 italic">
            Buffer empty. System online.
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className={`flex items-start gap-2 py-0.5 transition-all leading-normal ${getLogStyle(log.type)}`}
            >
              <span className="text-slate-600 text-[10px] select-none shrink-0 pt-0.5">
                [{log.timestamp}]
              </span>
              <span className="shrink-0 pt-0.5">{getLogIcon(log.type)}</span>
              <span className="break-all">{log.message}</span>
            </div>
          ))
        )}
      </div>

    </div>
  );
}
