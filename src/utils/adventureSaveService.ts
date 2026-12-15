import {
  AdventureGameState,
  AdventureSaveData,
  serializeAdventureState,
  validateAndParseSaveData,
} from '../data/textAdventureData';

const LOCAL_SAVE_KEY = 'meridian_archive_save_v1';
const MAX_UPLOAD_BYTES = 256 * 1024; // 256 KB ceiling for uploaded JSON save files

export interface SaveLoadResult {
  ok: boolean;
  saveData?: AdventureSaveData;
  gameState?: AdventureGameState;
  storageSource?: 'server-file' | 'local-storage' | 'json-file';
  error?: string;
}

/**
 * Saves the game state to both the server-side JSON save file (/api/adventure/save)
 * and localStorage so restarting the game immediately detects and restores the save.
 */
export async function persistAdventureSave(
  state: AdventureGameState
): Promise<SaveLoadResult> {
  const saveData = serializeAdventureState(state);
  const jsonString = JSON.stringify(saveData, null, 2);

  // Mirror into localStorage for instant offline/restart access
  try {
    localStorage.setItem(LOCAL_SAVE_KEY, jsonString);
  } catch {
    // Continue to server file persistence even if localStorage is unavailable
  }

  try {
    const res = await fetch('/api/adventure/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: jsonString,
    });
    if (res.ok) {
      return { ok: true, saveData, storageSource: 'server-file' };
    }
  } catch {
    // Fallback cleanly to localStorage if server is unreachable
  }

  return { ok: true, saveData, storageSource: 'local-storage' };
}

/**
 * Checks for an existing saved JSON state (prefers server-side JSON file,
 * falling back to localStorage) so the player can restore on restart.
 */
export async function fetchPersistedAdventureSave(): Promise<SaveLoadResult> {
  // 1. Check backend JSON save file first
  try {
    const res = await fetch('/api/adventure/save', { method: 'GET' });
    if (res.ok) {
      const payload = (await res.json()) as { exists?: boolean; saveData?: unknown };
      if (payload.exists && payload.saveData) {
        const parsed = validateAndParseSaveData(payload.saveData);
        if (parsed.ok) {
          // Keep localStorage synced
          try {
            localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(parsed.saveData, null, 2));
          } catch {
            // ignore
          }
          return {
            ok: true,
            saveData: parsed.saveData,
            gameState: parsed.gameState,
            storageSource: 'server-file',
          };
        }
      }
    }
  } catch {
    // Fall back to localStorage
  }

  // 2. Fallback to localStorage
  try {
    const raw = localStorage.getItem(LOCAL_SAVE_KEY);
    if (raw) {
      const parsed = validateAndParseSaveData(JSON.parse(raw));
      if (parsed.ok) {
        return {
          ok: true,
          saveData: parsed.saveData,
          gameState: parsed.gameState,
          storageSource: 'local-storage',
        };
      }
    }
  } catch {
    return { ok: false, error: 'Stored save data could not be read.' };
  }

  return { ok: false };
}

/**
 * Triggers a browser download of the formatted JSON save file.
 */
export function downloadAdventureSaveFile(state: AdventureGameState): AdventureSaveData {
  const saveData = serializeAdventureState(state);
  const formatted = JSON.stringify(saveData, null, 2);
  const blob = new Blob([formatted], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19);

  const link = document.createElement('a');
  link.href = url;
  link.download = `meridian-archive-save-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return saveData;
}

/**
 * Reads and validates a user-uploaded .json save file, and syncs it to persistent storage.
 */
export async function importAdventureSaveFile(file: File): Promise<SaveLoadResult> {
  if (!file) {
    return { ok: false, error: 'No save file selected.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Save file exceeds the 256 KB maximum allowed size.' };
  }

  try {
    const text = await file.text();
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(text);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax. Please choose a valid adventure save file.' };
    }

    const validated = validateAndParseSaveData(rawJson);
    if ('error' in validated) {
      return { ok: false, error: validated.error };
    }

    // Also persist the imported save so restarting the game keeps it available
    await persistAdventureSave(validated.gameState);

    return {
      ok: true,
      saveData: validated.saveData,
      gameState: validated.gameState,
      storageSource: 'json-file',
    };
  } catch {
    return { ok: false, error: 'Failed to read the selected save file.' };
  }
}

export async function clearPersistedAdventureSave(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_SAVE_KEY);
  } catch {
    // ignore
  }
  try {
    await fetch('/api/adventure/save', { method: 'DELETE' });
  } catch {
    // ignore
  }
}
