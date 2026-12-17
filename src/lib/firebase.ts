import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  deleteDoc, 
  query, 
  where 
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase services
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Setup Google OAuth Provider with Workspace (Google Drive, Slides, Sheets & Gmail) scopes
export const provider = new GoogleAuthProvider();

// Scopes requested by user
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/presentations.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send'
];

WORKSPACE_SCOPES.forEach(scope => {
  provider.addScope(scope);
});

// Cache the access token in-memory only (Never in localStorage for security)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Register with Email & Password
export const registerWithEmail = async (email: string, pass: string) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
  return userCredential.user;
};

// Login with Email & Password
export const loginWithEmail = async (email: string, pass: string) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, pass);
  return userCredential.user;
};

// Initialize Auth Listener
export const initAuth = (
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // No cached token but user is active - needs interactive sign in to retrieve token
        cachedAccessToken = null;
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

// Sign In with Google (optionally hinting a specific Gmail account)
export const googleSignIn = async (
  loginHint?: string
): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    if (loginHint) {
      provider.setCustomParameters({
        login_hint: loginHint,
        prompt: 'select_account'
      });
    } else {
      provider.setCustomParameters({ prompt: 'select_account' });
    }
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Credentials');
    }
    const token = credential.accessToken;
    cachedAccessToken = token;
    return { user: result.user, accessToken: token };
  } catch (error) {
    console.error('Firebase/Google sign-in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Sign Out
export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

// --- FIRESTORE PERSISTENT OPERATIONS ---

export interface FirestoreTacticalLayout {
  id: string;
  name: string;
  description: string;
  userId: string;
  nodesJson: string;
  jammingZonesJson: string;
  probesJson: string;
  createdAt: string;
  updatedAt: string;
}

// Save a tactical layout to Firestore
export const saveLayoutToFirestore = async (
  id: string,
  name: string,
  description: string,
  nodes: any[],
  jammingZones: any[],
  probes: any[]
): Promise<void> => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Unauthenticated write block');
  }

  const nowStr = new Date().toISOString();
  const layoutDoc: FirestoreTacticalLayout = {
    id,
    name: name.substring(0, 100),
    description: description.substring(0, 500),
    userId: user.uid,
    nodesJson: JSON.stringify(nodes),
    jammingZonesJson: JSON.stringify(jammingZones),
    probesJson: JSON.stringify(probes),
    createdAt: nowStr, // Simplifies validation consistency
    updatedAt: nowStr
  };

  const docRef = doc(db, 'tacticalLayouts', id);
  await setDoc(docRef, layoutDoc);
};

// Fetch user's layouts from Firestore
export const loadLayoutsFromFirestore = async (): Promise<FirestoreTacticalLayout[]> => {
  const user = auth.currentUser;
  if (!user) {
    return [];
  }

  const layoutsCol = collection(db, 'tacticalLayouts');
  const q = query(layoutsCol, where('userId', '==', user.uid));
  const snapshot = await getDocs(q);

  const results: FirestoreTacticalLayout[] = [];
  snapshot.forEach(doc => {
    results.push(doc.data() as FirestoreTacticalLayout);
  });
  return results;
};

// Delete layout from Firestore
export const deleteLayoutFromFirestore = async (id: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Unauthenticated deletion block');
  }

  const docRef = doc(db, 'tacticalLayouts', id);
  await deleteDoc(docRef);
};

// --- GOOGLE DRIVE STORAGE OPERATIONS ---

export interface GoogleDriveFile {
  id: string;
  name: string;
  createdTime?: string;
  description?: string;
}

// List tactical layout files saved in user's Google Drive
export const listLayoutsInGoogleDrive = async (): Promise<GoogleDriveFile[]> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error('No Google Drive Access Token available');
  }

  // Find files starting with 'tactical_mesh_' and of json mimeType
  const q = encodeURIComponent("name contains 'tactical_mesh_' and mimeType = 'application/json' and trashed = false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime,description)`;

  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!res.ok) {
    throw new Error(`Google Drive API error: ${res.statusText}`);
  }

  const data = await res.json();
  return data.files || [];
};

// Save Layout to Google Drive
export const saveLayoutToGoogleDrive = async (
  name: string,
  description: string,
  nodes: any[],
  jammingZones: any[],
  probes: any[]
): Promise<GoogleDriveFile> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error('No Google Drive Access Token available');
  }

  const safeName = `tactical_mesh_${name.trim().replace(/\s+/g, '_')}.json`;
  const fileBody = {
    nodes,
    jammingZones,
    probes,
    name,
    description,
    exportedAt: new Date().toISOString()
  };

  // Step 1: Create file metadata
  const metaRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: safeName,
      mimeType: 'application/json',
      description: description || 'Hardened Golden Army Mesh simulation export'
    })
  });

  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Failed to create Google Drive file metadata: ${errText}`);
  }

  const fileMeta = await metaRes.json();
  const fileId = fileMeta.id;

  // Step 2: Upload the actual file content
  const contentRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(fileBody)
  });

  if (!contentRes.ok) {
    const errText = await contentRes.text();
    throw new Error(`Failed to upload file content to Google Drive: ${errText}`);
  }

  return {
    id: fileId,
    name: safeName,
    description: description
  };
};

// Fetch specific layout file content from Google Drive
export const loadLayoutFromGoogleDrive = async (fileId: string): Promise<any> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error('No Google Drive Access Token available');
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch file content from Google Drive: ${res.statusText}`);
  }

  return await res.json();
};

// Firestore Ledger & Scope of Work Persistence
export interface LedgerRecord {
  id: string;
  type: 'scope_of_work' | 'extracted_ai' | 'tactical_history' | 'system_directive';
  title: string;
  content: string;
  timestamp: string;
  author?: string;
  status?: string;
  extractedData?: any;
}

// API Key Audit & Usage Record
export interface ApiKeyUsageRecord {
  id: string;
  keyMasked: string;
  keyType: 'GEMINI_SERVER_KEY' | 'FIREBASE_DB_AUTH' | 'GOOGLE_OAUTH_WORKSPACE' | 'MAPS_GROUNDING_KEY' | 'VEO_VIDEO_KEY';
  endpoint: string;
  timestamp: string;
  modelUsed?: string;
  latencyMs?: number;
  status: 'SUCCESS' | 'SIMULATED' | 'DENIED' | 'RATE_LIMITED';
  accountName?: string;
  sourceContext?: string;
}

// Memory Engram - Verified Account API Key Matrix
export interface MemoryEngramItem {
  id: string;
  keyName: string;
  keyType: string;
  accountType: string;
  status: 'VERIFIED' | 'ACTIVE' | 'SYNCED' | 'STANDBY';
  maskedValue: string;
  lastUsedTimestamp: string;
  usageCount: number;
  permissions: string[];
  timelineRef?: string;
}

export const saveLedgerRecordToFirestore = async (record: LedgerRecord): Promise<void> => {
  try {
    const docRef = doc(db, 'swarm_ledger', record.id);
    await setDoc(docRef, {
      ...record,
      createdAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Firestore Ledger save fallback warning:', err);
  }
};

export const fetchLedgerRecordsFromFirestore = async (): Promise<LedgerRecord[]> => {
  try {
    const colRef = collection(db, 'swarm_ledger');
    const snapshot = await getDocs(colRef);
    const records: LedgerRecord[] = [];
    snapshot.forEach(docSnap => {
      records.push(docSnap.data() as LedgerRecord);
    });
    return records.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (err) {
    console.warn('Firestore Ledger fetch fallback warning:', err);
    return [];
  }
};

export const saveApiKeyUsageRecordToFirestore = async (record: ApiKeyUsageRecord): Promise<void> => {
  try {
    const docRef = doc(db, 'api_key_history', record.id);
    await setDoc(docRef, {
      ...record,
      createdAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Firestore API key history save fallback warning:', err);
  }
};

export const fetchApiKeyUsageRecordsFromFirestore = async (): Promise<ApiKeyUsageRecord[]> => {
  try {
    const colRef = collection(db, 'api_key_history');
    const snapshot = await getDocs(colRef);
    const records: ApiKeyUsageRecord[] = [];
    snapshot.forEach(docSnap => {
      records.push(docSnap.data() as ApiKeyUsageRecord);
    });
    return records.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (err) {
    console.warn('Firestore API key history fetch fallback warning:', err);
    return [];
  }
};

export const saveMemoryEngramToFirestore = async (engram: MemoryEngramItem): Promise<void> => {
  try {
    const docRef = doc(db, 'memory_engram', engram.id);
    await setDoc(docRef, {
      ...engram,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Firestore Memory Engram save fallback warning:', err);
  }
};

export const fetchMemoryEngramsFromFirestore = async (): Promise<MemoryEngramItem[]> => {
  try {
    const colRef = collection(db, 'memory_engram');
    const snapshot = await getDocs(colRef);
    const items: MemoryEngramItem[] = [];
    snapshot.forEach(docSnap => {
      items.push(docSnap.data() as MemoryEngramItem);
    });
    return items;
  } catch (err) {
    console.warn('Firestore Memory Engram fetch fallback warning:', err);
    return [];
  }
};

// Delete (trash) a layout file in Google Drive
export const deleteLayoutFromGoogleDrive = async (fileId: string): Promise<void> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error('No Google Drive Access Token available');
  }

  // Trash is safer and standard
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      trashed: true
    })
  });

  if (!res.ok) {
    throw new Error(`Failed to trash file in Google Drive: ${res.statusText}`);
  }
};
