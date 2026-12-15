import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Backpack,
  ScrollText,
  Map as MapIcon,
  Save,
  Download,
  Upload,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  X,
  Check,
  Lock,
  Hand,
  Eye,
  Trash2,
  MessageSquare,
  Sparkles,
  FileJson,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Copy,
  Send,
  Play,
  HelpCircle,
} from 'lucide-react';
import {
  ADVENTURE_ART,
  ADVENTURE_ITEMS,
  ADVENTURE_QUESTS,
  ADVENTURE_ROOMS,
  AdventureGameState,
  AdventureSaveData,
  CharacterId,
  Direction,
  FeatureId,
  InteractionTargetId,
  ItemId,
  RoomId,
  VALID_ROOM_IDS,
  createInitialGameState,
  serializeAdventureState,
} from '../data/textAdventureData';
import {
  executeTextCommand,
  examineFeature,
  getRoomCharacters,
  getRoomFeatures,
  getVisibleRoomItems,
  inspectItem,
  movePlayer,
  playAdventureSound,
  takeItem,
  talkToCharacter,
  dropItem,
  useItemOnTarget,
  EngineActionResult,
} from '../utils/textAdventureEngine';
import {
  downloadAdventureSaveFile,
  fetchPersistedAdventureSave,
  importAdventureSaveFile,
  persistAdventureSave,
} from '../utils/adventureSaveService';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'VICTORY';
type SidebarTab = 'inventory' | 'quests' | 'map';

interface TextAdventureGameProps {
  isDarkMode?: boolean;
  isModal?: boolean;
  onClose?: () => void;
  onExpandFullscreen?: () => void;
  addLog?: (msg: string, type?: 'info' | 'alert' | 'success' | 'warning') => void;
}

const DIRECTION_ORDER: Direction[] = ['north', 'west', 'east', 'south'];

const DIRECTION_ICON: Record<Direction, React.ReactNode> = {
  north: <ArrowUp className="w-3.5 h-3.5" />,
  south: <ArrowDown className="w-3.5 h-3.5" />,
  east: <ArrowRight className="w-3.5 h-3.5" />,
  west: <ArrowLeft className="w-3.5 h-3.5" />,
};

export default function TextAdventureGame({
  isDarkMode = true,
  isModal = false,
  onClose,
  onExpandFullscreen,
  addLog,
}: TextAdventureGameProps) {
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [gameState, setGameState] = useState<AdventureGameState>(() =>
    createInitialGameState()
  );
  const [savedSnapshot, setSavedSnapshot] = useState<AdventureSaveData | null>(null);
  const [savedGameState, setSavedGameState] = useState<AdventureGameState | null>(null);
  const [saveSourceLabel, setSaveSourceLabel] = useState<string | null>(null);

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('inventory');
  const [selectedItemId, setSelectedItemId] = useState<ItemId | null>(null);
  const [commandText, setCommandText] = useState<string>('');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showJsonInspector, setShowJsonInspector] = useState<boolean>(false);
  const [showQuestHintId, setShowQuestHintId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logContainerRef = useRef<HTMLDivElement>(null);

  const showNotice = useCallback(
    (kind: 'success' | 'error' | 'info', text: string) => {
      setStatusNotice({ kind, text });
    },
    []
  );

  // Clear transient status banner after 4.5s
  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 4500);
    return () => clearTimeout(t);
  }, [statusNotice]);

  // Check for existing JSON save file on mount (enables immediate restore upon restarting)
  const refreshPersistedSave = useCallback(async () => {
    const result = await fetchPersistedAdventureSave();
    if (result.ok && result.saveData && result.gameState) {
      setSavedSnapshot(result.saveData);
      setSavedGameState(result.gameState);
      setSaveSourceLabel(
        result.storageSource === 'server-file'
          ? 'Saved JSON File'
          : 'Local Browser Save'
      );
    } else {
      setSavedSnapshot(null);
      setSavedGameState(null);
      setSaveSourceLabel(null);
    }
  }, []);

  useEffect(() => {
    void refreshPersistedSave();
  }, [refreshPersistedSave]);

  // Auto-scroll narrative log when new entries arrive
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [gameState.narrativeLog.length, phase]);

  // Deselect item if it is no longer carried (e.g., consumed or dropped)
  useEffect(() => {
    if (selectedItemId && !gameState.inventory.includes(selectedItemId)) {
      setSelectedItemId(null);
    }
  }, [gameState.inventory, selectedItemId]);

  const currentRoom = ADVENTURE_ROOMS[gameState.currentRoomId];
  const visibleRoomItems = useMemo(
    () => getVisibleRoomItems(gameState, gameState.currentRoomId),
    [gameState]
  );
  const roomCharacters = useMemo(
    () => getRoomCharacters(gameState.currentRoomId),
    [gameState.currentRoomId]
  );
  const roomFeatures = useMemo(
    () => getRoomFeatures(gameState.currentRoomId),
    [gameState.currentRoomId]
  );

  const liveJsonPreview = useMemo(
    () => JSON.stringify(serializeAdventureState(gameState), null, 2),
    [gameState]
  );

  const applyResult = useCallback(
    (result: EngineActionResult) => {
      const wasVictory = gameState.victoryAchieved;
      setGameState(result.nextState);
      if (result.sound) {
        playAdventureSound(result.sound, isMuted);
      }
      if (result.questCompleted) {
        showNotice('success', `Quest completed: ${result.questCompleted}`);
        addLog?.(`TEXT ADVENTURE: Completed quest "${result.questCompleted}"`, 'success');
      }
      if (result.nextState.victoryAchieved && !wasVictory) {
        setPhase('VICTORY');
        void persistAdventureSave(result.nextState).then((saved) => {
          if (saved.ok && saved.saveData) {
            setSavedSnapshot(saved.saveData);
            setSavedGameState(result.nextState);
          }
        });
      }
    },
    [gameState.victoryAchieved, isMuted, showNotice, addLog]
  );

  // Handlers
  const handleStartNewGame = () => {
    const fresh = createInitialGameState();
    setGameState(fresh);
    setSelectedItemId(null);
    setCommandText('');
    setPhase('PLAYING');
    playAdventureSound('step', isMuted);
    showNotice('info', 'Started a new journey in Courtyard Gate.');
  };

  const handleResumeSavedGame = async () => {
    if (savedGameState) {
      setGameState(savedGameState);
      setSelectedItemId(null);
      setPhase(savedGameState.victoryAchieved ? 'VICTORY' : 'PLAYING');
      playAdventureSound('save', isMuted);
      showNotice(
        'success',
        `Restored saved game in ${ADVENTURE_ROOMS[savedGameState.currentRoomId].name}.`
      );
      addLog?.(
        `TEXT ADVENTURE: Restored saved state at ${ADVENTURE_ROOMS[savedGameState.currentRoomId].name} (${savedGameState.inventory.length} items, ${savedGameState.completedQuestIds.length} quests).`,
        'info'
      );
      return;
    }
    const fetched = await fetchPersistedAdventureSave();
    if (fetched.ok && fetched.gameState) {
      setGameState(fetched.gameState);
      setSavedSnapshot(fetched.saveData || null);
      setSavedGameState(fetched.gameState);
      setPhase(fetched.gameState.victoryAchieved ? 'VICTORY' : 'PLAYING');
      playAdventureSound('save', isMuted);
      showNotice(
        'success',
        `Restored saved game in ${ADVENTURE_ROOMS[fetched.gameState.currentRoomId].name}.`
      );
    } else {
      showNotice('error', 'No saved JSON state found to restore.');
    }
  };

  const handleQuickSave = async () => {
    const result = await persistAdventureSave(gameState);
    if (result.ok && result.saveData) {
      setSavedSnapshot(result.saveData);
      setSavedGameState(gameState);
      setSaveSourceLabel(
        result.storageSource === 'server-file'
          ? 'Saved JSON File'
          : 'Local Browser Save'
      );
      playAdventureSound('save', isMuted);
      showNotice(
        'success',
        `Game saved (${ADVENTURE_ROOMS[gameState.currentRoomId].name} · ${gameState.inventory.length} items · ${gameState.completedQuestIds.length}/${ADVENTURE_QUESTS.length} quests).`
      );
      addLog?.(
        `TEXT ADVENTURE: Saved state to JSON (${ADVENTURE_ROOMS[gameState.currentRoomId].name}, ${gameState.inventory.length} items, ${gameState.completedQuestIds.length} completed quests).`,
        'success'
      );
    } else {
      showNotice('error', result.error || 'Could not save game state.');
    }
  };

  const handleExportJsonFile = async () => {
    await persistAdventureSave(gameState);
    const exported = downloadAdventureSaveFile(gameState);
    setSavedSnapshot(exported);
    setSavedGameState(gameState);
    playAdventureSound('save', isMuted);
    showNotice('success', 'Exported JSON save file and updated persistent save.');
    addLog?.('TEXT ADVENTURE: Exported game progress to downloadable JSON file.', 'info');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const result = await importAdventureSaveFile(file);
    if (result.ok && result.gameState && result.saveData) {
      setGameState(result.gameState);
      setSavedSnapshot(result.saveData);
      setSavedGameState(result.gameState);
      setSaveSourceLabel('Imported JSON File');
      setSelectedItemId(null);
      setPhase(result.gameState.victoryAchieved ? 'VICTORY' : 'PLAYING');
      playAdventureSound('save', isMuted);
      showNotice(
        'success',
        `Loaded "${file.name}" — restored ${ADVENTURE_ROOMS[result.gameState.currentRoomId].name} (${result.gameState.inventory.length} items, ${result.gameState.completedQuestIds.length}/${ADVENTURE_QUESTS.length} quests).`
      );
      addLog?.(
        `TEXT ADVENTURE: Loaded JSON save "${file.name}" into ${ADVENTURE_ROOMS[result.gameState.currentRoomId].name}.`,
        'success'
      );
    } else {
      playAdventureSound('locked', isMuted);
      showNotice('error', result.error || 'Failed to load JSON save file.');
    }
  };

  const handleRestartToMenu = async () => {
    await refreshPersistedSave();
    setSelectedItemId(null);
    setPhase('TITLE_MENU');
  };

  const handleMove = (dir: Direction) => {
    applyResult(movePlayer(gameState, dir));
  };

  const handleTake = (itemId: ItemId) => {
    applyResult(takeItem(gameState, itemId));
  };

  const handleDrop = (itemId: ItemId) => {
    applyResult(dropItem(gameState, itemId));
  };

  const handleInspect = (itemId: ItemId) => {
    applyResult(inspectItem(gameState, itemId));
  };

  const handleTalk = (charId: CharacterId) => {
    applyResult(talkToCharacter(gameState, charId));
  };

  const handleExamine = (featureId: FeatureId) => {
    applyResult(examineFeature(gameState, featureId));
  };

  const handleUseItem = (itemId: ItemId, targetId: InteractionTargetId) => {
    applyResult(useItemOnTarget(gameState, itemId, targetId));
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandText.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (lower === 'save') {
      setCommandText('');
      void handleQuickSave();
      return;
    }
    if (lower === 'export' || lower === 'save json') {
      setCommandText('');
      void handleExportJsonFile();
      return;
    }
    applyResult(executeTextCommand(gameState, trimmed));
    setCommandText('');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(liveJsonPreview);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      showNotice('error', 'Clipboard copy was blocked by the browser.');
    }
  };

  const handleMapRoomClick = (roomId: RoomId) => {
    if (roomId === gameState.currentRoomId) return;
    for (const dir of DIRECTION_ORDER) {
      const exit = currentRoom.exits[dir];
      if (exit && exit.to === roomId) {
        handleMove(dir);
        return;
      }
    }
  };

  // Surface tokens adhering to 60-30-10 & WCAG AA contrast in both Dark & Light modes
  const surfaceBg = isDarkMode
    ? 'bg-slate-950 text-slate-100 border-slate-800'
    : 'bg-stone-50 text-slate-900 border-stone-200';
  const panelBg = isDarkMode
    ? 'bg-slate-900/80 border-slate-800'
    : 'bg-white border-stone-200';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-600';
  const subtleBtn = isDarkMode
    ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
    : 'bg-white hover:bg-stone-100 text-slate-800 border-stone-300';
  const dividerClass = isDarkMode ? 'border-slate-800' : 'border-stone-200';

  const activeSceneImage = currentRoom.image || ADVENTURE_ART.observatory;
  const completedCount = gameState.completedQuestIds.length;
  const totalQuests = ADVENTURE_QUESTS.length;

  const allTargetsInRoom: {
    id: InteractionTargetId;
    name: string;
    kind: 'Character' | 'Environment';
  }[] = [
    ...roomCharacters.map((c) => ({
      id: c.id as InteractionTargetId,
      name: c.name,
      kind: 'Character' as const,
    })),
    ...roomFeatures.map((f) => ({
      id: f.id as InteractionTargetId,
      name: f.name,
      kind: 'Environment' as const,
    })),
  ];

  const innerContent = (
    <section
      id="text-adventure-game-root"
      className={`border rounded-xl overflow-hidden flex flex-col font-studio ${surfaceBg} ${
        isModal ? 'h-full max-h-[94vh] w-full max-w-[1380px] shadow-2xl' : 'w-full shadow-sm'
      }`}
    >
      {/* Hidden JSON File Input for Load JSON */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileSelected}
        className="hidden"
        aria-label="Load adventure save JSON file"
      />

      {/* Top HUD Bar */}
      <div
        className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-4 shrink-0 ${dividerClass} ${
          isDarkMode ? 'bg-slate-950' : 'bg-white'
        }`}
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="font-editorial text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
            The Meridian Archive
          </h2>
          {phase === 'PLAYING' && (
            <div className={`hidden sm:flex items-center gap-2 text-xs truncate ${mutedText}`}>
              <span className="truncate font-medium text-amber-500">{currentRoom.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Turn {gameState.turnCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {gameState.inventory.length} {gameState.inventory.length === 1 ? 'Item' : 'Items'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {completedCount}/{totalQuests} Quests
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {phase !== 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={handleQuickSave}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
                title="Save current room, inventory, and quests to persistent JSON storage"
              >
                <Save className="w-3.5 h-3.5 text-amber-500" />
                Save
              </button>
              <button
                type="button"
                onClick={handleExportJsonFile}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
                title="Download current game progress as a .json save file"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
            title="Restore room, inventory, and quest progress from a .json save file"
          >
            <Upload className="w-3.5 h-3.5" />
            Load JSON
          </button>

          {phase !== 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={() => setShowJsonInspector((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showJsonInspector
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-500'
                    : subtleBtn
                }`}
                title="Inspect live JSON save structure"
              >
                <FileJson className="w-3.5 h-3.5" />
                Save Data
              </button>

              <button
                type="button"
                onClick={handleRestartToMenu}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
                title="Return to Title Menu to restart or restore your saved game"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${subtleBtn}`}
            title={isMuted ? 'Unmute audio feedback' : 'Mute audio feedback'}
            aria-label={isMuted ? 'Unmute audio feedback' : 'Mute audio feedback'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {!isModal && onExpandFullscreen && (
            <button
              type="button"
              onClick={onExpandFullscreen}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
              title="Open fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fullscreen
            </button>
          )}

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${subtleBtn}`}
              title="Close adventure window"
              aria-label="Close adventure window"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Transient Notification Strip */}
      {statusNotice && (
        <div
          role="status"
          className={`px-5 py-2.5 text-xs font-medium border-b flex items-center justify-between gap-3 ${dividerClass} ${
            statusNotice.kind === 'error'
              ? isDarkMode
                ? 'bg-red-950/50 text-red-200'
                : 'bg-red-50 text-red-800'
              : statusNotice.kind === 'success'
                ? isDarkMode
                  ? 'bg-emerald-950/40 text-emerald-200'
                  : 'bg-emerald-50 text-emerald-800'
                : isDarkMode
                  ? 'bg-amber-950/40 text-amber-200'
                  : 'bg-amber-50 text-amber-900'
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Live JSON Save File Inspector */}
      {showJsonInspector && phase !== 'TITLE_MENU' && (
        <div
          className={`px-5 py-4 border-b ${dividerClass} ${
            isDarkMode ? 'bg-slate-900/90' : 'bg-stone-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <div>
              <h3 className="text-xs font-semibold">Live JSON Save Payload</h3>
              <p className={`text-xs ${mutedText}`}>
                Stores current room, carried and room inventory, completed quests, and world flags.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyJson}
                className={`px-2.5 py-1 rounded-md border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${subtleBtn}`}
              >
                {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedJson ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleExportJsonFile}
                className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download .json
              </button>
            </div>
          </div>
          <pre
            className={`text-xs font-mono p-3.5 rounded-lg border overflow-x-auto max-h-56 overflow-y-auto leading-relaxed ${
              isDarkMode
                ? 'bg-slate-950 border-slate-800 text-slate-300'
                : 'bg-white border-stone-200 text-slate-800'
            }`}
          >
            {liveJsonPreview}
          </pre>
        </div>
      )}

      {/* PHASE 1: TITLE MENU / RESTART SCREEN */}
      {phase === 'TITLE_MENU' && (
        <div className="flex-1 overflow-y-auto">
          <div className="relative min-h-[440px] flex flex-col justify-end p-6 sm:p-10">
            {!brokenImages[ADVENTURE_ART.observatory] ? (
              <img
                src={ADVENTURE_ART.observatory}
                alt="Twilight view of The Meridian Archive astronomical observatory and reading hall"
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [ADVENTURE_ART.observatory]: true }))
                }
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-amber-950/50" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/25" />

            <div className="relative z-10 max-w-2xl space-y-5 text-slate-100">
              <p className="text-xs font-medium tracking-wide text-amber-400">
                Interactive Text Adventure · Inventory & JSON Save System
              </p>
              <h1 className="font-editorial text-3xl sm:text-5xl font-semibold leading-tight text-balance">
                The Meridian Archive
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Explore eight interconnected chambers of a twilight astronomical archive. Collect
                relics and tools into your inventory, assist the archive keepers, solve environmental
                mechanisms, and save or restore your full journey as a JSON file at any moment.
              </p>

              {/* Saved JSON State Restoration Banner */}
              {savedSnapshot && (
                <div className="p-4 rounded-xl bg-slate-900/90 border border-amber-500/40 backdrop-blur-sm space-y-2.5 max-w-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-400">
                      Saved Progress Available · {saveSourceLabel || 'JSON Save'}
                    </span>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {new Date(savedSnapshot.savedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                    <span>
                      Room: <strong>{ADVENTURE_ROOMS[savedSnapshot.playerState.currentRoomId].name}</strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="font-mono tabular-nums">
                      Inventory: {savedSnapshot.inventory.carriedItemIds.length}{' '}
                      {savedSnapshot.inventory.carriedItemIds.length === 1 ? 'item' : 'items'}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="font-mono tabular-nums">
                      Quests: {savedSnapshot.questProgress.completedQuestIds.length}/{totalQuests} completed
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {savedSnapshot ? (
                  <>
                    <button
                      type="button"
                      onClick={handleResumeSavedGame}
                      className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Resume Saved Game
                    </button>
                    <button
                      type="button"
                      onClick={handleStartNewGame}
                      className="px-5 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Start New Game
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartNewGame}
                    className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start Game
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Load Save File (.json)
                </button>
              </div>
            </div>
          </div>

          {/* Concise 3-Column Mechanics Overview */}
          <div className={`grid grid-cols-1 md:grid-cols-3 border-t ${dividerClass}`}>
            <div className={`p-6 border-b md:border-b-0 md:border-r ${dividerClass}`}>
              <h3 className="text-sm font-semibold mb-1.5">Explore & Navigate</h3>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Move between rooms using compass buttons, clickable map nodes, or classic typed
                commands such as <span className="font-mono">north</span>, <span className="font-mono">look</span>,
                and <span className="font-mono">talk vane</span>.
              </p>
            </div>
            <div className={`p-6 border-b md:border-b-0 md:border-r ${dividerClass}`}>
              <h3 className="text-sm font-semibold mb-1.5">Interactive Inventory</h3>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Pick up lanterns, keys, lenses, dossiers, and tonics. Inspect items for clues, drop
                them in any room, or use them directly on characters and room mechanisms.
              </p>
            </div>
            <div className="p-6">
              <h3 className="text-sm font-semibold mb-1.5">JSON Save & Restore</h3>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Save your exact room location, carried and placed inventory, and completed quests
                into a portable JSON file, then restore it seamlessly after restarting.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: ACTIVE GAMEPLAY */}
      {phase === 'PLAYING' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0">
          {/* MAIN STORY & ROOM INTERACTION COLUMN */}
          <div className={`lg:col-span-8 flex flex-col min-h-0 lg:border-r ${dividerClass}`}>
            {/* Room Scene Banner */}
            <div className="relative h-44 sm:h-52 shrink-0 overflow-hidden bg-slate-900">
              {!brokenImages[activeSceneImage] ? (
                <img
                  src={activeSceneImage}
                  alt={currentRoom.name}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [activeSceneImage]: true }))
                  }
                  className="w-full h-full object-cover transition-opacity duration-300"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 to-amber-950/40" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-slate-100">
                <div>
                  <p className="text-xs text-amber-400 font-medium">{currentRoom.region}</p>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-semibold leading-tight">
                    {currentRoom.name}
                  </h3>
                </div>

                {/* Compass Exit Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {DIRECTION_ORDER.map((dir) => {
                    const exit = currentRoom.exits[dir];
                    if (!exit) return null;
                    const isLocked = Boolean(
                      exit.lockedByFlag && !gameState.worldFlags[exit.lockedByFlag]
                    );
                    return (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => handleMove(dir)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isLocked
                            ? 'bg-slate-950/85 border-amber-500/40 text-amber-300 hover:bg-slate-900'
                            : 'bg-slate-950/85 border-slate-700 text-slate-100 hover:border-amber-400 hover:text-amber-300'
                        }`}
                        title={isLocked ? `Locked: ${exit.label}` : `Go ${dir} to ${exit.label}`}
                      >
                        {isLocked ? <Lock className="w-3 h-3" /> : DIRECTION_ICON[dir]}
                        <span className="capitalize">{dir}</span>
                        <span className="text-slate-400 hidden xl:inline">· {exit.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Item Selection Helper Strip */}
            {selectedItemId && (
              <div
                className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${dividerClass} ${
                  isDarkMode ? 'bg-amber-500/10 text-amber-200' : 'bg-amber-50 text-amber-950'
                }`}
              >
                <span>
                  Selected item: <strong>{ADVENTURE_ITEMS[selectedItemId].name}</strong> — choose a
                  character or environment below to use it.
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedItemId(null)}
                  className="underline font-medium whitespace-nowrap cursor-pointer"
                >
                  Cancel Selection
                </button>
              </div>
            )}

            {/* Room Interactive Zone: Objects to Pick Up, Characters, Environment */}
            <div className={`px-5 py-4 border-b space-y-4 ${dividerClass} ${panelBg}`}>
              <p className="text-[15px] leading-relaxed">
                {currentRoom.description}
              </p>

              {/* Dynamic contextual room notes */}
              {currentRoom.dynamicNotes
                .filter((n) => Boolean(gameState.worldFlags[n.flag]) === n.requireTrue)
                .map((note, idx) => (
                  <p key={idx} className={`text-sm leading-relaxed ${mutedText}`}>
                    {note.text}
                  </p>
                ))}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {/* Pickable Objects in Room */}
                <div className="space-y-2">
                  <div className={`text-xs font-semibold ${mutedText}`}>
                    Objects in Room ({visibleRoomItems.length})
                  </div>
                  {visibleRoomItems.length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>
                      No loose objects visible here right now.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {visibleRoomItems.map((itemId) => {
                        const item = ADVENTURE_ITEMS[itemId];
                        return (
                          <div
                            key={itemId}
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border ${dividerClass} ${
                              isDarkMode ? 'bg-slate-950/70' : 'bg-stone-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{item.name}</div>
                              <div className={`text-xs truncate ${mutedText}`}>
                                {item.category} · {item.description}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleTake(itemId)}
                              className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Hand className="w-3.5 h-3.5" />
                              Pick Up
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Characters & Environment Targets */}
                <div className="space-y-2">
                  <div className={`text-xs font-semibold ${mutedText}`}>
                    Characters & Environment ({allTargetsInRoom.length})
                  </div>
                  {allTargetsInRoom.length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>
                      Nothing special to interact with here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {roomCharacters.map((char) => {
                        const helped = Boolean(gameState.worldFlags[char.helpedFlag]);
                        return (
                          <div
                            key={char.id}
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border ${dividerClass} ${
                              isDarkMode ? 'bg-slate-950/70' : 'bg-stone-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {char.name}
                              </div>
                              <div className={`text-xs truncate ${mutedText}`}>
                                {char.role} · {helped ? 'Assisted' : 'Waiting'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleTalk(char.id)}
                                className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${subtleBtn}`}
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                Talk
                              </button>
                              {selectedItemId && (
                                <button
                                  type="button"
                                  onClick={() => handleUseItem(selectedItemId, char.id)}
                                  className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  Use {ADVENTURE_ITEMS[selectedItemId].shortName}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {roomFeatures.map((feature) => {
                        const resolved = feature.resolvedFlag
                          ? Boolean(gameState.worldFlags[feature.resolvedFlag])
                          : false;
                        return (
                          <div
                            key={feature.id}
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border ${dividerClass} ${
                              isDarkMode ? 'bg-slate-950/70' : 'bg-stone-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {feature.name}
                              </div>
                              <div className={`text-xs truncate ${mutedText}`}>
                                Environment · {resolved ? 'Active' : 'Inspectable'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleExamine(feature.id)}
                                className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${subtleBtn}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Examine
                              </button>
                              {selectedItemId && (
                                <button
                                  type="button"
                                  onClick={() => handleUseItem(selectedItemId, feature.id)}
                                  className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  Use {ADVENTURE_ITEMS[selectedItemId].shortName}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Story Chronicle */}
            <div
              ref={logContainerRef}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-[210px] max-h-[340px]"
            >
              {gameState.narrativeLog.map((entry) => {
                if (entry.kind === 'command') {
                  return (
                    <div
                      key={entry.id}
                      className={`text-xs font-mono pt-1 ${
                        isDarkMode ? 'text-amber-400' : 'text-amber-700'
                      }`}
                    >
                      &rsaquo; {entry.text}
                    </div>
                  );
                }

                const labelMap: Record<Exclude<typeof entry.kind, 'command'>, string | null> = {
                  narrative: null,
                  dialogue: 'Dialogue',
                  item: 'Inventory',
                  quest: 'Quest Update',
                  system: 'Archive Note',
                  error: 'Notice',
                };
                const label = labelMap[entry.kind];

                const toneClass =
                  entry.kind === 'quest'
                    ? isDarkMode
                      ? 'text-emerald-300 font-medium'
                      : 'text-emerald-800 font-medium'
                    : entry.kind === 'error'
                      ? isDarkMode
                        ? 'text-rose-300'
                        : 'text-rose-700'
                      : entry.kind === 'dialogue'
                        ? isDarkMode
                          ? 'text-amber-100 italic'
                          : 'text-slate-900 italic'
                        : entry.kind === 'item'
                          ? isDarkMode
                            ? 'text-amber-300'
                            : 'text-amber-900'
                          : isDarkMode
                            ? 'text-slate-200'
                            : 'text-slate-800';

                return (
                  <div key={entry.id} className="text-[14.5px] leading-relaxed">
                    {label && (
                      <span className={`text-xs font-semibold mr-2 ${mutedText}`}>
                        {label} ·
                      </span>
                    )}
                    <span className={toneClass}>{entry.text}</span>
                  </div>
                );
              })}
            </div>

            {/* Text Command Parser Input Bar */}
            <form
              onSubmit={handleCommandSubmit}
              className={`px-5 py-3 border-t flex items-center gap-2 shrink-0 ${dividerClass} ${
                isDarkMode ? 'bg-slate-950' : 'bg-white'
              }`}
            >
              <input
                type="text"
                value={commandText}
                onChange={(e) => setCommandText(e.target.value)}
                placeholder='Type a command (e.g., "north", "take lantern", "use dossier on vane", "inventory")...'
                className={`flex-1 px-3.5 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                  isDarkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                    : 'bg-stone-50 border-stone-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Run
              </button>
              <button
                type="button"
                onClick={() => applyResult(executeTextCommand(gameState, 'help'))}
                className={`p-2 rounded-lg border shrink-0 cursor-pointer ${subtleBtn}`}
                title="Show command help"
                aria-label="Show command help"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* RIGHT SIDEBAR: INVENTORY, QUESTS & INTERACTIVE MAP */}
          <aside className="lg:col-span-4 flex flex-col min-h-0">
            {/* Segmented Tab Controls */}
            <div className={`p-3 border-b ${dividerClass}`}>
              <div
                className={`grid grid-cols-3 gap-1 p-1 rounded-lg ${
                  isDarkMode ? 'bg-slate-900' : 'bg-stone-200/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSidebarTab('inventory')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    sidebarTab === 'inventory'
                      ? isDarkMode
                        ? 'bg-slate-800 text-amber-400'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  <Backpack className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Items ({gameState.inventory.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('quests')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    sidebarTab === 'quests'
                      ? isDarkMode
                        ? 'bg-slate-800 text-amber-400'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    Quests ({completedCount}/{totalQuests})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('map')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    sidebarTab === 'map'
                      ? isDarkMode
                        ? 'bg-slate-800 text-amber-400'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Map</span>
                </button>
              </div>
            </div>

            {/* Sidebar Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* TAB 1: INVENTORY */}
              {sidebarTab === 'inventory' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Carried Inventory</h3>
                    <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
                      {gameState.inventory.length} / {Object.keys(ADVENTURE_ITEMS).length}
                    </span>
                  </div>

                  {gameState.inventory.length === 0 ? (
                    <div className={`p-5 rounded-lg border text-center space-y-1.5 ${dividerClass}`}>
                      <p className="text-xs font-medium">Your satchel is empty.</p>
                      <p className={`text-xs ${mutedText}`}>
                        Pick up objects from the room panel or type{' '}
                        <span className="font-mono">take lantern</span> to collect items.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {gameState.inventory.map((itemId) => {
                        const item = ADVENTURE_ITEMS[itemId];
                        const isSelected = selectedItemId === itemId;
                        return (
                          <div
                            key={itemId}
                            className={`p-3 rounded-lg border transition-colors space-y-2.5 ${
                              isSelected
                                ? isDarkMode
                                  ? 'bg-amber-500/10 border-amber-500/60'
                                  : 'bg-amber-50 border-amber-400'
                                : `${panelBg}`
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold leading-snug">
                                  {item.name}
                                </div>
                                <div className={`text-xs mt-0.5 ${mutedText}`}>
                                  {item.category}
                                  {item.consumable ? ' · Single-use' : ' · Reusable'}
                                </div>
                              </div>
                            </div>

                            <p className={`text-xs leading-relaxed ${mutedText}`}>
                              {item.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedItemId(isSelected ? null : itemId)
                                }
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-500 text-slate-950'
                                    : isDarkMode
                                      ? 'bg-slate-800 hover:bg-slate-700 text-amber-400'
                                      : 'bg-amber-100 hover:bg-amber-200 text-amber-950'
                                }`}
                              >
                                <Sparkles className="w-3 h-3" />
                                {isSelected ? 'Using Item' : 'Use'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleInspect(itemId)}
                                className={`px-2.5 py-1 rounded-md border text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${subtleBtn}`}
                              >
                                <Eye className="w-3 h-3" />
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDrop(itemId)}
                                className={`px-2.5 py-1 rounded-md border text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${subtleBtn}`}
                              >
                                <Trash2 className="w-3 h-3" />
                                Drop
                              </button>
                            </div>

                            {/* Direct Target Picker when item is selected */}
                            {isSelected && (
                              <div className={`pt-2.5 mt-1 border-t space-y-1.5 ${dividerClass}`}>
                                <div className={`text-xs font-medium ${mutedText}`}>
                                  Use {item.shortName} on:
                                </div>
                                {allTargetsInRoom.length === 0 ? (
                                  <p className={`text-xs ${mutedText}`}>
                                    No interactive characters or objects in {currentRoom.name}.
                                  </p>
                                ) : (
                                  <div className="flex flex-col gap-1.5">
                                    {allTargetsInRoom.map((target) => (
                                      <button
                                        key={target.id}
                                        type="button"
                                        onClick={() => handleUseItem(itemId, target.id)}
                                        className={`w-full text-left px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                          isDarkMode
                                            ? 'bg-slate-950 border-slate-700 hover:border-amber-400 text-slate-100'
                                            : 'bg-white border-stone-300 hover:border-amber-500 text-slate-900'
                                        }`}
                                      >
                                        <span className="truncate">{target.name}</span>
                                        <span className={`text-[11px] shrink-0 ${mutedText}`}>
                                          {target.kind}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: QUEST LOG */}
              {sidebarTab === 'quests' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Archive Progress</span>
                      <span className="font-mono tabular-nums">
                        {completedCount} of {totalQuests} Completed
                      </span>
                    </div>
                    <div
                      className={`h-2 rounded-full overflow-hidden ${
                        isDarkMode ? 'bg-slate-800' : 'bg-stone-200'
                      }`}
                    >
                      <div
                        className="h-full bg-amber-500 transition-all duration-300"
                        style={{
                          width: `${Math.round((completedCount / totalQuests) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {ADVENTURE_QUESTS.map((quest) => {
                      const isDone = gameState.completedQuestIds.includes(quest.id);
                      const hintVisible = showQuestHintId === quest.id;
                      return (
                        <div
                          key={quest.id}
                          className={`p-3 rounded-lg border space-y-1.5 ${panelBg}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold leading-snug">
                              {quest.title}
                            </span>
                            <span
                              className={`text-xs font-medium flex items-center gap-1 shrink-0 ${
                                isDone
                                  ? 'text-emerald-500'
                                  : isDarkMode
                                    ? 'text-amber-400'
                                    : 'text-amber-700'
                              }`}
                            >
                              {isDone && <Check className="w-3.5 h-3.5" />}
                              {isDone ? 'Completed' : 'Active'}
                            </span>
                          </div>
                          <p className={`text-xs leading-relaxed ${mutedText}`}>
                            {quest.summary}
                          </p>
                          {!isDone && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setShowQuestHintId(hintVisible ? null : quest.id)
                                }
                                className="text-xs font-medium text-amber-500 hover:underline cursor-pointer"
                              >
                                {hintVisible ? 'Hide Hint' : 'Show Hint'}
                              </button>
                              {hintVisible && (
                                <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                                  {quest.hint}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: INTERACTIVE ARCHIVE MAP */}
              {sidebarTab === 'map' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Archive Floorplan</h3>
                    <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
                      {gameState.visitedRoomIds.length}/{VALID_ROOM_IDS.length} Visited
                    </span>
                  </div>

                  <div className={`p-3 rounded-lg border ${panelBg}`}>
                    <svg
                      viewBox="0 0 360 260"
                      className="w-full h-auto"
                      role="img"
                      aria-label="Interactive floorplan map of The Meridian Archive"
                    >
                      {/* Room Connection Lines */}
                      {VALID_ROOM_IDS.map((roomId) => {
                        const room = ADVENTURE_ROOMS[roomId];
                        return Object.entries(room.exits).map(([dir, exit]) => {
                          if (!exit) return null;
                          // Draw each undirected edge once (north or east)
                          if (dir !== 'north' && dir !== 'east') return null;
                          const target = ADVENTURE_ROOMS[exit.to];
                          const x1 = 48 + room.mapX * 88;
                          const y1 = 46 + room.mapY * 82;
                          const x2 = 48 + target.mapX * 88;
                          const y2 = 46 + target.mapY * 82;
                          const locked = Boolean(
                            exit.lockedByFlag && !gameState.worldFlags[exit.lockedByFlag]
                          );
                          return (
                            <line
                              key={`${roomId}-${exit.to}`}
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke={locked ? '#f59e0b' : isDarkMode ? '#475569' : '#94a3b8'}
                              strokeWidth={locked ? 2 : 1.75}
                              strokeDasharray={locked ? '4 4' : undefined}
                            />
                          );
                        });
                      })}

                      {/* Room Nodes */}
                      {VALID_ROOM_IDS.map((roomId) => {
                        const room = ADVENTURE_ROOMS[roomId];
                        const cx = 48 + room.mapX * 88;
                        const cy = 46 + room.mapY * 82;
                        const isCurrent = roomId === gameState.currentRoomId;
                        const isVisited = gameState.visitedRoomIds.includes(roomId);
                        const isAdjacent = DIRECTION_ORDER.some(
                          (dir) => currentRoom.exits[dir]?.to === roomId
                        );
                        const hasItems = getVisibleRoomItems(gameState, roomId).length > 0;

                        return (
                          <g
                            key={roomId}
                            onClick={() => handleMapRoomClick(roomId)}
                            className={isAdjacent ? 'cursor-pointer' : 'cursor-default'}
                          >
                            <rect
                              x={cx - 34}
                              y={cy - 20}
                              width={68}
                              height={40}
                              rx={6}
                              fill={
                                isCurrent
                                  ? '#f59e0b'
                                  : isVisited
                                    ? isDarkMode
                                      ? '#1e293b'
                                      : '#f1f5f9'
                                    : isDarkMode
                                      ? '#0f172a'
                                      : '#e7e5e4'
                              }
                              stroke={
                                isCurrent
                                  ? '#fbbf24'
                                  : isAdjacent
                                    ? '#f59e0b'
                                    : isDarkMode
                                      ? '#334155'
                                      : '#cbd5e1'
                              }
                              strokeWidth={isCurrent || isAdjacent ? 2 : 1}
                            />
                            <text
                              x={cx}
                              y={cy - 2}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight={isCurrent ? '700' : '600'}
                              fill={
                                isCurrent
                                  ? '#020617'
                                  : isDarkMode
                                    ? '#e2e8f0'
                                    : '#0f172a'
                              }
                            >
                              {room.name.split(' ')[0]}
                            </text>
                            <text
                              x={cx}
                              y={cy + 10}
                              textAnchor="middle"
                              fontSize="7.5"
                              fill={
                                isCurrent
                                  ? '#1e293b'
                                  : isDarkMode
                                    ? '#94a3b8'
                                    : '#475569'
                              }
                            >
                              {room.name.split(' ').slice(1).join(' ') || room.region}
                            </text>
                            {hasItems && !isCurrent && (
                              <circle cx={cx + 26} cy={cy - 12} r={3.5} fill="#f59e0b" />
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div className={`text-xs space-y-1 ${mutedText}`}>
                    <p>Click any adjacent highlighted room on the floorplan to travel there.</p>
                    <p>Dashed links mark locked passages; amber markers indicate visible items.</p>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* PHASE 3: VICTORY SUMMARY */}
      {phase === 'VICTORY' && (
        <div className="flex-1 overflow-y-auto">
          <div className="relative min-h-[420px] flex flex-col justify-end p-6 sm:p-10">
            {!brokenImages[ADVENTURE_ART.orrery] ? (
              <img
                src={ADVENTURE_ART.orrery}
                alt="The open Meridian Vault inside the Grand Orrery Chamber"
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [ADVENTURE_ART.orrery]: true }))
                }
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-amber-950/60" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-slate-950/30" />

            <div className="relative z-10 max-w-2xl space-y-5 text-slate-100">
              <p className="text-xs font-semibold text-emerald-400">
                Archive Restored · Story Complete
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-balance">
                The Meridian Star Chronicle Recovered
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                With the third meridian decoded, the harmonic vault aligned, and the Council passcode
                verified, you claimed the gilded Star Chronicle from the sealed vault.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700">
                  <div className="text-xs text-slate-400">Turns Taken</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">
                    {gameState.turnCount}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700">
                  <div className="text-xs text-slate-400">Quests Completed</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5 text-emerald-400">
                    {completedCount}/{totalQuests}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700">
                  <div className="text-xs text-slate-400">Items Carried</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">
                    {gameState.inventory.length}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700">
                  <div className="text-xs text-slate-400">Rooms Explored</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">
                    {gameState.visitedRoomIds.length}/{VALID_ROOM_IDS.length}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartNewGame}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('PLAYING')}
                  className="px-4 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium whitespace-nowrap cursor-pointer"
                >
                  Continue Exploring
                </button>
                <button
                  type="button"
                  onClick={handleExportJsonFile}
                  className="px-4 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export Save (.json)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );

  if (isModal) {
    return (
      <div
        id="text-adventure-fullscreen-modal"
        className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      >
        {innerContent}
      </div>
    );
  }

  return innerContent;
}
