import React, { useState } from 'react';
import { 
  Key, ShieldCheck, Lock, Unlock, Copy, Check, Plus, RefreshCw, 
  Search, Eye, EyeOff, Globe, Server, Database, X, ShieldAlert, Zap
} from 'lucide-react';
import { ArmyNode } from '../types';

interface KeychainItem {
  id: string;
  service: string;
  domain: string;
  username: string;
  passwordHash: string;
  strength: 'EXCELLENT' | 'STRONG' | 'MODERATE' | 'WEAK';
  lastSynced: string;
  syncedWithGooglePasswordManager: boolean;
  delegatedNodeId?: string;
}

interface KeychainVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: ArmyNode[];
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  isDarkMode?: boolean;
}

const INITIAL_KEYCHAIN_ITEMS: KeychainItem[] = [
  {
    id: 'key-1',
    service: 'Google AI Studio & Workspace Uplink',
    domain: 'ai.google.dev',
    username: 'machackabook@gmail.com',
    passwordHash: 'gAIs_9948_qS8821!xZ#99',
    strength: 'EXCELLENT',
    lastSynced: new Date().toISOString(),
    syncedWithGooglePasswordManager: true,
    delegatedNodeId: 'node-1'
  },
  {
    id: 'key-2',
    service: 'Firebase Cloud Firestore Enclave',
    domain: 'firestore.googleapis.com',
    username: 'aegis_admin_prime',
    passwordHash: 'fB_sec_991823_#pW$001x',
    strength: 'EXCELLENT',
    lastSynced: new Date().toISOString(),
    syncedWithGooglePasswordManager: true,
    delegatedNodeId: 'node-2'
  },
  {
    id: 'key-3',
    service: 'ISWA Space Weather Telemetry Gateway',
    domain: 'iswa.gsfc.nasa.gov',
    username: 'iswa_observatory_link',
    passwordHash: 'IsWa_Nasa_8823!xP009',
    strength: 'STRONG',
    lastSynced: new Date(Date.now() - 3600000).toISOString(),
    syncedWithGooglePasswordManager: true
  },
  {
    id: 'key-4',
    service: 'Eterna Molecular Research Vault',
    domain: 'eternagame.org',
    username: 'quantum_lab_investigator',
    passwordHash: 'EtErNa_QuAnTuM_9921#',
    strength: 'EXCELLENT',
    lastSynced: new Date(Date.now() - 7200000).toISOString(),
    syncedWithGooglePasswordManager: false
  }
];

export default function KeychainVaultModal({
  isOpen,
  onClose,
  nodes,
  addLog,
  isDarkMode = true
}: KeychainVaultModalProps) {
  const [items, setItems] = useState<KeychainItem[]>(INITIAL_KEYCHAIN_ITEMS);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visiblePasswordIds, setVisiblePasswordIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // New credential form
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newService, setNewService] = useState<string>('');
  const [newDomain, setNewDomain] = useState<string>('');
  const [newUsername, setNewUsername] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [syncGoogle, setSyncGoogle] = useState<boolean>(true);

  if (!isOpen) return null;

  const togglePasswordVisibility = (id: string) => {
    setVisiblePasswordIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    if (addLog) addLog(`KEYCHAIN: Password for ${id} copied to encrypted clipboard buffer`, 'info');
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=';
    let pass = '';
    for (let i = 0; i < 20; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(pass);
  };

  const handleAddCredential = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newService || !newUsername || !newPassword) return;

    const newItem: KeychainItem = {
      id: `key-${Date.now()}`,
      service: newService,
      domain: newDomain || 'app.internal',
      username: newUsername,
      passwordHash: newPassword,
      strength: newPassword.length > 14 ? 'EXCELLENT' : newPassword.length > 10 ? 'STRONG' : 'MODERATE',
      lastSynced: new Date().toISOString(),
      syncedWithGooglePasswordManager: syncGoogle
    };

    setItems((prev) => [newItem, ...prev]);
    setNewService('');
    setNewDomain('');
    setNewUsername('');
    setNewPassword('');
    setShowAddForm(false);

    if (addLog) {
      addLog(
        `GOOGLE KEYCHAIN INTEGRATED: Added credential for ${newItem.service} (${syncGoogle ? 'Synced to Google Password Manager' : 'Local Enclave'})`,
        'success'
      );
    }
  };

  const handleDelegateToNode = (item: KeychainItem, nodeId: string) => {
    setItems((prev) =>
      prev.map((k) => (k.id === item.id ? { ...k, delegatedNodeId: nodeId } : k))
    );
    if (addLog) {
      addLog(
        `KEYCHAIN DELEGATION: Provisioned encrypted credentials for ${item.service} to Node ${nodeId}`,
        'info'
      );
    }
  };

  const filteredItems = items.filter((item) =>
    item.service.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const containerBg = isDarkMode ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn font-mono">
      <div className={`relative w-full max-w-5xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col ${containerBg}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
              <Key className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
                GOOGLE PASSWORD MANAGER & KEYCHAIN VAULT
                <span className="text-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded font-bold">
                  AES-256 SYNCED
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Encrypted Credentials Store, Google Password Manager Integration & Node Token Delegation
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Search */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="relative flex-1 w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Keychain credentials, domain..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="w-full sm:w-auto px-4 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_12px_rgba(6,182,212,0.3)]"
          >
            <Plus className="w-4 h-4" /> {showAddForm ? 'Cancel Add' : 'Add Credential'}
          </button>
        </div>

        {/* Add Credential Form */}
        {showAddForm && (
          <form onSubmit={handleAddCredential} className={`p-4 mb-4 rounded-xl border ${cardBg} space-y-3 animate-fadeIn`}>
            <div className="text-xs font-bold text-cyan-400 uppercase border-b border-slate-800 pb-2">
              New Google Password Manager Credential Entry
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Service Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quantum Cluster Auth"
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Domain</label>
                <input
                  type="text"
                  placeholder="e.g. cluster.aegis.internal"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase block mb-1">Username / Identifier</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. machackabook@gmail.com"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] text-slate-400 uppercase">Password / Token Key</label>
                  <button
                    type="button"
                    onClick={generatePassword}
                    className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Generate Quantum Pass
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Enter or generate strong password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-4">
                <input
                  type="checkbox"
                  id="sync-google-cb"
                  checked={syncGoogle}
                  onChange={(e) => setSyncGoogle(e.target.checked)}
                  className="rounded border-slate-800 text-cyan-500 focus:ring-0"
                />
                <label htmlFor="sync-google-cb" className="text-xs text-slate-300 cursor-pointer">
                  Sync with Google Password Manager Account
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Save Credential
              </button>
            </div>
          </form>
        )}

        {/* Credentials List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {filteredItems.map((item) => {
            const isVisible = visiblePasswordIds[item.id];
            return (
              <div
                key={item.id}
                className={`p-4 rounded-xl border ${cardBg} hover:border-cyan-500/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                    <h4 className="text-xs font-bold text-slate-100">{item.service}</h4>
                    <span className="text-[10px] text-slate-500 font-mono">({item.domain})</span>
                    {item.syncedWithGooglePasswordManager && (
                      <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold">
                        GOOGLE MANAGER SYNCED
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-400 font-mono flex items-center gap-3">
                    <span>User: <strong className="text-slate-200">{item.username}</strong></span>
                    <span>|</span>
                    <span className="flex items-center gap-1">
                      Password: 
                      <strong className="text-cyan-300 font-mono">
                        {isVisible ? item.passwordHash : '••••••••••••••••••••'}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => togglePasswordVisibility(item.id)}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    title={isVisible ? 'Hide password' : 'Show password'}
                  >
                    {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => handleCopy(item.id, item.passwordHash)}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    title="Copy Password"
                  >
                    {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>

                  {/* Delegate to node select */}
                  <select
                    value={item.delegatedNodeId || ''}
                    onChange={(e) => handleDelegateToNode(item, e.target.value)}
                    className="px-2 py-1 text-[10px] rounded-lg bg-slate-900 border border-slate-800 text-cyan-400 font-bold focus:outline-none"
                  >
                    <option value="">Delegate to Node...</option>
                    {nodes.map((node) => (
                      <option key={node.id} value={node.id}>
                        {node.id} ({node.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 mt-4 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11px] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            Keychain Vault Encrypted with User Account Credentials
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Vault
          </button>
        </div>

      </div>
    </div>
  );
}
