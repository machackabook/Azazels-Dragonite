import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  saveLayoutToFirestore, 
  loadLayoutsFromFirestore, 
  deleteLayoutFromFirestore,
  saveLayoutToGoogleDrive,
  listLayoutsInGoogleDrive,
  loadLayoutFromGoogleDrive,
  deleteLayoutFromGoogleDrive,
  FirestoreTacticalLayout,
  GoogleDriveFile
} from '../lib/firebase';
import { 
  Cloud, 
  Database, 
  FolderLock, 
  LogOut, 
  RefreshCw, 
  Save, 
  Trash2, 
  UploadCloud, 
  CheckCircle, 
  AlertCircle,
  FileJson,
  User as UserIcon,
  HardDrive
} from 'lucide-react';
import { ArmyNode, JammingZone, DiagnosticProbe } from '../types';

interface CloudSyncTerminalProps {
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  onLoadSimulationState: (state: {
    nodes: ArmyNode[];
    jammingZones: JammingZone[];
    probes: DiagnosticProbe[];
  }) => void;
  addLog: (msg: string, type?: 'info' | 'alert' | 'success' | 'warning') => void;
}

export default function CloudSyncTerminal({
  nodes,
  jammingZones,
  probes,
  onLoadSimulationState,
  addLog
}: CloudSyncTerminalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Firestore Saved Layouts State
  const [firestoreLayouts, setFirestoreLayouts] = useState<FirestoreTacticalLayout[]>([]);
  const [isFirestoreLoading, setIsFirestoreLoading] = useState<boolean>(false);

  // Google Drive Files State
  const [driveFiles, setDriveFiles] = useState<GoogleDriveFile[]>([]);
  const [isDriveLoading, setIsDriveLoading] = useState<boolean>(false);

  // Form Inputs
  const [saveName, setSaveName] = useState<string>('');
  const [saveDesc, setSaveDesc] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [actionStatus, setActionStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);

  // Auto-clear status alerts
  useEffect(() => {
    if (actionStatus) {
      const timer = setTimeout(() => setActionStatus(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [actionStatus]);

  // Sync state helpers
  const fetchCloudData = async () => {
    setIsFirestoreLoading(true);
    setIsDriveLoading(true);
    try {
      const dbLayouts = await loadLayoutsFromFirestore();
      setFirestoreLayouts(dbLayouts);
    } catch (err: any) {
      console.error('Error fetching Firestore layouts:', err);
      addLog(`CLOUD SYNC ERROR: Failed to scan Firestore cloud vault: ${err.message}`, 'alert');
    } finally {
      setIsFirestoreLoading(false);
    }

    try {
      const files = await listLayoutsInGoogleDrive();
      setDriveFiles(files);
    } catch (err: any) {
      console.error('Error listing Google Drive files:', err);
      addLog(`WORKSPACE ERROR: Google Drive directory scan failed: ${err.message}`, 'alert');
    } finally {
      setIsDriveLoading(false);
    }
  };

  // Auth initialization
  useEffect(() => {
    const unsubscribe = initAuth(
      (authUser, authToken) => {
        setUser(authUser);
        setToken(authToken);
        setNeedsAuth(false);
        // Automatically fetch data on authentication
        fetchCloudData();
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setActionStatus(null);
    try {
      addLog('OAUTH: Initiating Google Sign-In with workspace scope authorizations...', 'info');
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        addLog(`OAUTH: Authentication successful. Bound user: ${result.user.email}`, 'success');
        fetchCloudData();
      }
    } catch (err: any) {
      console.error('Login failed:', err);
      setActionStatus({ type: 'error', msg: `Login aborted: ${err.message}` });
      addLog(`OAUTH ERROR: Authentication rejected: ${err.message}`, 'alert');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      setFirestoreLayouts([]);
      setDriveFiles([]);
      addLog('OAUTH: User session signed out. Cloud vaults closed.', 'info');
    } catch (err: any) {
      console.error('Logout failed:', err);
    }
  };

  // 1. SAVE WORKFLOWS
  const handleSaveToCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim()) {
      setActionStatus({ type: 'error', msg: 'Please provide a valid tactical layout name' });
      return;
    }

    setIsSaving(true);
    setActionStatus(null);

    const layoutId = `layout-${Date.now()}`;
    const name = saveName.trim();
    const desc = saveDesc.trim() || 'Custom simulation backup';

    try {
      // Step A: Save to Firestore
      await saveLayoutToFirestore(layoutId, name, desc, nodes, jammingZones, probes);
      addLog(`CLOUD SYNC: Successfully stored tactical layout "${name}" in Firestore cloud vault.`, 'success');

      // Step B: Export backup file to Google Drive
      await saveLayoutToGoogleDrive(name, desc, nodes, jammingZones, probes);
      addLog(`WORKSPACE: Exported layout backup "${name}" directly to Google Drive folder.`, 'success');

      setActionStatus({ type: 'success', msg: `Successfully synced "${name}" to Firestore & Google Drive!` });
      setSaveName('');
      setSaveDesc('');
      
      // Refresh listings
      fetchCloudData();
    } catch (err: any) {
      console.error('Cloud save failed:', err);
      setActionStatus({ type: 'error', msg: `Sync failed: ${err.message}` });
      addLog(`CLOUD SYNC ERROR: Failed to upload tactical backup: ${err.message}`, 'alert');
    } finally {
      setIsSaving(false);
    }
  };

  // 2. LOAD WORKFLOWS
  const handleLoadFromFirestore = (layout: FirestoreTacticalLayout) => {
    try {
      const parsedNodes = JSON.parse(layout.nodesJson);
      const parsedZones = JSON.parse(layout.jammingZonesJson);
      const parsedProbes = JSON.parse(layout.probesJson);

      onLoadSimulationState({
        nodes: parsedNodes,
        jammingZones: parsedZones,
        probes: parsedProbes
      });

      addLog(`CLOUD LOAD: Restored tactical grid from Firestore preset "${layout.name}"`, 'success');
    } catch (err: any) {
      addLog(`CLOUD LOAD ERROR: Failed to unpack Firestore preset: ${err.message}`, 'alert');
    }
  };

  const handleLoadFromGoogleDrive = async (file: GoogleDriveFile) => {
    setIsDriveLoading(true);
    try {
      addLog(`WORKSPACE: Fetching backup package "${file.name}" from Google Drive...`, 'info');
      const fileData = await loadLayoutFromGoogleDrive(file.id);
      
      onLoadSimulationState({
        nodes: fileData.nodes || [],
        jammingZones: fileData.jammingZones || [],
        probes: fileData.probes || []
      });

      addLog(`WORKSPACE LOAD: Successfully restored simulation state from Google Drive backup "${fileData.name || file.name}"`, 'success');
    } catch (err: any) {
      console.error('Drive read error:', err);
      addLog(`WORKSPACE ERROR: Failed to load backup from Google Drive: ${err.message}`, 'alert');
    } finally {
      setIsDriveLoading(false);
    }
  };

  // 3. DELETE WORKFLOWS (MANDATORY User Confirmation Dialogs)
  const handleDeleteFirestoreLayout = async (layout: FirestoreTacticalLayout, event: React.MouseEvent) => {
    event.stopPropagation();
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete the tactical layout "${layout.name}" from Firestore?\nThis action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await deleteLayoutFromFirestore(layout.id);
      addLog(`CLOUD SYNC: Removed layout preset "${layout.name}" from Firestore vault.`, 'warning');
      setFirestoreLayouts(prev => prev.filter(l => l.id !== layout.id));
    } catch (err: any) {
      addLog(`CLOUD SYNC ERROR: Deletion failed in Firestore: ${err.message}`, 'alert');
    }
  };

  const handleDeleteDriveFile = async (file: GoogleDriveFile, event: React.MouseEvent) => {
    event.stopPropagation();
    const confirmed = window.confirm(
      `Are you sure you want to move the backup file "${file.name}" in Google Drive to Trash?\nThis action will update your cloud drive.`
    );
    if (!confirmed) return;

    try {
      await deleteLayoutFromGoogleDrive(file.id);
      addLog(`WORKSPACE: Backup file "${file.name}" moved to Trash in Google Drive.`, 'warning');
      setDriveFiles(prev => prev.filter(f => f.id !== file.id));
    } catch (err: any) {
      addLog(`WORKSPACE ERROR: Deletion failed on Google Drive: ${err.message}`, 'alert');
    }
  };

  // Render Login Card
  if (needsAuth) {
    return (
      <div id="cloud-sync-terminal" className="bg-slate-950/40 border border-slate-800/80 rounded-lg p-4 space-y-4 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <FolderLock className="w-10 h-10 text-gold-500 animate-pulse" />
          <span className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider block">
            Quantum Cloud Sync Station
          </span>
          <p className="text-[10px] text-slate-500 font-mono leading-relaxed max-w-xs mx-auto">
            Review the card below to connect Google Drive and Firebase to your app. Once enabled, you'll be able to persist layouts in Firestore and export/import simulation states directly to/from your Google Drive, with permission from the app's users.
          </p>
        </div>

        {/* Official GSI Styled Material Button */}
        <div className="flex justify-center pt-2">
          <button 
            id="gsi-google-login-btn"
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button font-sans font-bold hover:shadow-[0_0_15px_rgba(229,164,53,0.15)] cursor-pointer disabled:opacity-50"
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: 'white',
              border: '1px solid #dadce0',
              borderRadius: '4px',
              padding: '0 12px',
              height: '40px',
              color: '#3c4043',
              fontSize: '14px',
              fontWeight: 500,
              gap: '12px',
              transition: 'all 0.2s'
            }}
          >
            <div className="gsi-material-button-icon" style={{ width: '20px', height: '20px' }}>
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              </svg>
            </div>
            <span className="gsi-material-button-contents">
              {isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // Render Dashboard/Terminal Controls when logged in
  return (
    <div id="cloud-sync-terminal" className="space-y-4">
      {/* Active User session bar */}
      <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          {user?.photoURL ? (
            <img 
              src={user.photoURL} 
              alt="Avatar" 
              className="w-7 h-7 rounded-full border border-gold-500/30" 
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-7 h-7 bg-slate-800 rounded-full flex items-center justify-center text-gold-400 border border-slate-700">
              <UserIcon className="w-4.5 h-4.5" />
            </div>
          )}
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-bold font-mono text-slate-200 truncate leading-tight">
              {user?.displayName || 'Tactical Officer'}
            </span>
            <span className="text-[8px] font-mono text-slate-500 truncate leading-none">
              {user?.email}
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="p-1 hover:bg-red-950/30 text-slate-500 hover:text-red-400 border border-transparent hover:border-red-950 rounded transition-all cursor-pointer"
          title="Sign Out Session"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Save current preset to Cloud */}
      <form onSubmit={handleSaveToCloud} className="bg-slate-950/40 border border-slate-800/80 rounded-lg p-3 space-y-2">
        <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest block">
          Backup Current Simulation State
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Layout name (e.g., Alpha-Grid)"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            disabled={isSaving}
            className="px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[10px] font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-gold-500/50"
          />
          <input
            type="text"
            placeholder="Optional description"
            value={saveDesc}
            onChange={(e) => setSaveDesc(e.target.value)}
            disabled={isSaving}
            className="px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[10px] font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-gold-500/50"
          />
        </div>
        
        <button
          type="submit"
          disabled={isSaving || nodes.length === 0}
          className={`w-full py-1.5 rounded text-[10px] font-bold font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
            isSaving
              ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
              : 'bg-gold-500 hover:bg-gold-400 border-gold-600 text-gold-950'
          }`}
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-3 h-3 animate-spin" /> EXPORTING SYNC...
            </>
          ) : (
            <>
              <UploadCloud className="w-3.5 h-3.5" /> EXPORT TO CLOUD VAULTS
            </>
          )}
        </button>

        {actionStatus && (
          <div className={`p-1.5 rounded text-[8.5px] font-mono flex items-center gap-1 border ${
            actionStatus.type === 'success' 
              ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-400' 
              : 'bg-red-950/20 border-red-500/20 text-red-400'
          }`}>
            {actionStatus.type === 'success' ? (
              <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
            )}
            <span className="truncate">{actionStatus.msg}</span>
          </div>
        )}
      </form>

      {/* Grid containing Firestore listings & Google Drive listings */}
      <div className="grid grid-cols-2 gap-2.5">
        
        {/* Firestore Saved Presets */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-lg p-2.5 flex flex-col h-[200px]">
          <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wider block border-b border-slate-900 pb-1 mb-2 flex items-center gap-1">
            <Database className="w-3 h-3 text-gold-400" />
            Firestore Presets
          </span>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {isFirestoreLoading ? (
              <div className="h-full flex items-center justify-center">
                <RefreshCw className="w-4 h-4 text-slate-600 animate-spin" />
              </div>
            ) : firestoreLayouts.length > 0 ? (
              firestoreLayouts.map(layout => (
                <div
                  key={layout.id}
                  onClick={() => handleLoadFromFirestore(layout)}
                  className="p-1.5 bg-slate-900/60 hover:bg-slate-850 border border-slate-850 hover:border-slate-800 rounded flex items-center justify-between gap-1 cursor-pointer transition-all group"
                  title={`Description: ${layout.description}`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[9.5px] font-bold text-slate-200 truncate font-mono">
                      {layout.name}
                    </span>
                    <span className="text-[7.5px] text-slate-500 font-mono">
                      {new Date(layout.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <button
                    onClick={(e) => handleDeleteFirestoreLayout(layout, e)}
                    className="p-1 hover:bg-red-950/30 text-slate-600 hover:text-red-400 rounded cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete layout preset"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-2">
                <span className="text-[8px] font-mono text-slate-600 uppercase">Vault Empty</span>
                <p className="text-[8px] text-slate-700 font-mono leading-tight mt-0.5">Save layout coordinates above to initialize cloud database copies.</p>
              </div>
            )}
          </div>
        </div>

        {/* Google Drive JSON Backups */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-lg p-2.5 flex flex-col h-[200px]">
          <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wider block border-b border-slate-900 pb-1 mb-2 flex items-center gap-1">
            <HardDrive className="w-3 h-3 text-cyan-400" />
            Google Drive JSONs
          </span>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {isDriveLoading ? (
              <div className="h-full flex items-center justify-center">
                <RefreshCw className="w-4 h-4 text-slate-600 animate-spin" />
              </div>
            ) : driveFiles.length > 0 ? (
              driveFiles.map(file => (
                <div
                  key={file.id}
                  onClick={() => handleLoadFromGoogleDrive(file)}
                  className="p-1.5 bg-slate-900/60 hover:bg-slate-850 border border-slate-850 hover:border-slate-800 rounded flex items-center justify-between gap-1 cursor-pointer transition-all group"
                  title="Click to load backup content from Google Drive"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[9.5px] font-bold text-cyan-400 truncate font-mono flex items-center gap-0.5">
                      <FileJson className="w-2.5 h-2.5 shrink-0 text-cyan-500/70" />
                      {file.name.replace('tactical_mesh_', '').replace('.json', '')}
                    </span>
                    <span className="text-[7.5px] text-slate-500 font-mono">
                      {file.createdTime ? new Date(file.createdTime).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <button
                    onClick={(e) => handleDeleteDriveFile(file, e)}
                    className="p-1 hover:bg-red-950/30 text-slate-600 hover:text-red-400 rounded cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Trash file in Google Drive"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-2">
                <span className="text-[8px] font-mono text-slate-600 uppercase">Drive Empty</span>
                <p className="text-[8px] text-slate-700 font-mono leading-tight mt-0.5">Export current state layouts to Google Drive to trigger secure JSON files.</p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Manual refresh trigger */}
      <button
        onClick={fetchCloudData}
        className="w-full py-1 text-[8.5px] font-mono font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-900/30 border border-slate-900 rounded cursor-pointer flex items-center justify-center gap-1 transition-all"
      >
        <RefreshCw className="w-2.5 h-2.5" /> MANUAL RESYNC DIRECTORIES
      </button>

    </div>
  );
}
