export type Direction = 'north' | 'south' | 'east' | 'west';

export type RoomId =
  | 'observatory_atrium'
  | 'archive_wing'
  | 'glass_conservatory'
  | 'catacomb_landing'
  | 'flooded_cistern'
  | 'grand_orrery'
  | 'meridian_vault';

export type ItemId =
  | 'courier_dossier'
  | 'herbal_vial'
  | 'amber_lantern'
  | 'brass_key'
  | 'cipher_lens'
  | 'tuning_fork'
  | 'passcode_tablet'
  | 'meridian_chronicle';

export type CharacterId = 'archivist_vane' | 'keeper_maren';

export type FeatureId =
  | 'cistern_darkness'
  | 'cistern_grate'
  | 'orrery_door'
  | 'star_chart_pedestal'
  | 'vault_resonance_lock'
  | 'vault_console';

export type InteractionTargetId = CharacterId | FeatureId;

export type QuestId =
  | 'quest_vane'
  | 'quest_maren'
  | 'quest_orrery'
  | 'quest_meridian'
  | 'open_meridian_vault';

export interface AdventureExit {
  to: RoomId;
  label: string;
  lockedByFlag?: string;
  lockedMessage?: string;
}

export interface RoomDynamicNote {
  flag: string;
  requireTrue: boolean;
  text: string;
}

export interface AdventureRoom {
  id: RoomId;
  name: string;
  region: string;
  subtitle?: string;
  description: string;
  image?: string;
  mapX: number;
  mapY: number;
  exits: Partial<Record<Direction, AdventureExit>>;
  dynamicNotes: RoomDynamicNote[];
}

export interface AdventureItem {
  id: ItemId;
  name: string;
  shortName: string;
  category: 'key' | 'tool' | 'document' | 'relic' | 'consumable';
  consumable?: boolean;
  description: string;
  inspectText: string;
  usableHint: string;
}

export interface AdventureCharacter {
  id: CharacterId;
  name: string;
  role: string;
  roomId: RoomId;
  helpedFlag: string;
  dialogueBefore: string;
  dialogueAfter: string;
}

export interface AdventureFeature {
  id: FeatureId;
  name: string;
  roomId: RoomId;
  description: string;
  resolvedFlag?: string;
  resolvedDescription?: string;
}

export interface AdventureQuest {
  id: QuestId;
  title: string;
  summary: string;
  description: string;
  hint: string;
  completionFlag: string;
}

export interface AdventureLogEntry {
  id: string;
  turn: number;
  kind: 'command' | 'narrative' | 'dialogue' | 'item' | 'quest' | 'error' | 'system';
  text: string;
}

export interface AdventureGameState {
  currentRoomId: RoomId;
  visitedRoomIds: RoomId[];
  inventory: ItemId[];
  usedItemIds: ItemId[];
  roomItems: Record<RoomId, ItemId[]>;
  worldFlags: Record<string, boolean>;
  completedQuestIds: QuestId[];
  turnCount: number;
  victoryAchieved: boolean;
  narrativeLog: AdventureLogEntry[];
}

export interface AdventureSaveData {
  schemaVersion: string;
  savedAt: string;
  playerState: {
    currentRoomId: RoomId;
    visitedRoomIds: RoomId[];
    turnCount: number;
    victoryAchieved: boolean;
  };
  inventory: {
    carriedItemIds: ItemId[];
    usedItemIds: ItemId[];
  };
  questProgress: {
    completedQuestIds: QuestId[];
    totalQuests: number;
  };
  worldState: {
    roomItems: Record<RoomId, ItemId[]>;
    worldFlags: Record<string, boolean>;
    usedItemIds: ItemId[];
  };
  narrativeLog: AdventureLogEntry[];
}

export const ADVENTURE_ART = {
  observatory: '/assets/aistudio/79785_cec43b98.webp',
  orrery: '/assets/aistudio/79785_cec43b98.webp',
};

export const VALID_ROOM_IDS: RoomId[] = [
  'observatory_atrium',
  'archive_wing',
  'glass_conservatory',
  'catacomb_landing',
  'flooded_cistern',
  'grand_orrery',
  'meridian_vault',
];

export const ADVENTURE_ROOMS: Record<RoomId, AdventureRoom> = {
  observatory_atrium: {
    id: 'observatory_atrium',
    name: 'Observatory Atrium',
    region: 'Central Dome',
    subtitle: 'Central Dome Hall',
    description:
      'Brass meridians trace across the dark slate floor beneath the domed skylight. Passages branch north to the Archive Wing, west to the Glass Conservatory, south to the Catacomb Landing, and east toward the locked Brass Orrery Door.',
    image: ADVENTURE_ART.observatory,
    mapX: 2,
    mapY: 1,
    exits: {
      north: { to: 'archive_wing', label: 'Archive Wing' },
      west: { to: 'glass_conservatory', label: 'Glass Conservatory' },
      south: { to: 'catacomb_landing', label: 'Catacomb Landing' },
      east: {
        to: 'grand_orrery',
        label: 'Grand Orrery Chamber',
        lockedByFlag: 'orrery_unlocked',
        lockedMessage: 'The heavy Brass Orrery Door is sealed by a trefoil lock.',
      },
    },
    dynamicNotes: [
      {
        flag: 'orrery_unlocked',
        requireTrue: true,
        text: 'The Brass Orrery Door stands unlatched, letting golden light spill from the east.',
      },
    ],
  },
  archive_wing: {
    id: 'archive_wing',
    name: 'Archive Wing',
    region: 'North Folio Gallery',
    subtitle: 'North Folio Gallery',
    description:
      'Towering mahogany stacks hold celestial ledgers and brass cylinders. Archivist Vane examines manuscripts beside a shaded reading lamp.',
    image: ADVENTURE_ART.observatory,
    mapX: 2,
    mapY: 0,
    exits: { south: { to: 'observatory_atrium', label: 'Observatory Atrium' } },
    dynamicNotes: [],
  },
  glass_conservatory: {
    id: 'glass_conservatory',
    name: 'Glass Conservatory',
    region: 'West Botanical Dome',
    subtitle: 'West Botanical Dome',
    description:
      'Warm mist clings to ribbed iron panes and medicinal ferns. Keeper Maren rests beside a counterweight sluice lever.',
    image: ADVENTURE_ART.observatory,
    mapX: 1,
    mapY: 1,
    exits: { east: { to: 'observatory_atrium', label: 'Observatory Atrium' } },
    dynamicNotes: [],
  },
  catacomb_landing: {
    id: 'catacomb_landing',
    name: 'Catacomb Landing',
    region: 'Lower Masonry',
    subtitle: 'Lower Masonry Steps',
    description:
      'Cool drafts rise from the subterranean aqueduct below. A stone stairwell descends south into the Flooded Cistern.',
    image: ADVENTURE_ART.observatory,
    mapX: 2,
    mapY: 2,
    exits: {
      north: { to: 'observatory_atrium', label: 'Observatory Atrium' },
      south: { to: 'flooded_cistern', label: 'Flooded Cistern' },
    },
    dynamicNotes: [],
  },
  flooded_cistern: {
    id: 'flooded_cistern',
    name: 'Flooded Cistern',
    region: 'Subterranean Aqueduct',
    subtitle: 'Subterranean Aqueduct',
    description:
      'Black water laps quietly against vaulted granite piers. An iron sluice grate guards a dry alcove along the far wall.',
    image: ADVENTURE_ART.observatory,
    mapX: 2,
    mapY: 3,
    exits: { north: { to: 'catacomb_landing', label: 'Catacomb Landing' } },
    dynamicNotes: [
      {
        flag: 'cistern_lit',
        requireTrue: true,
        text: 'Your Amber Oil Lantern illuminates the arched masonry and sluice alcove.',
      },
    ],
  },
  grand_orrery: {
    id: 'grand_orrery',
    name: 'Grand Orrery Chamber',
    region: 'East Rotunda',
    subtitle: 'East Astrolabe Rotunda',
    description:
      'Concentric planetary rings turn silently above a Star-Chart Pedestal. On the eastern wall sit the Harmonic Vault Ring and Meridian Cipher Console.',
    image: ADVENTURE_ART.orrery,
    mapX: 3,
    mapY: 1,
    exits: {
      west: { to: 'observatory_atrium', label: 'Observatory Atrium' },
      east: {
        to: 'meridian_vault',
        label: 'The Meridian Vault',
        lockedByFlag: 'vault_unlocked',
        lockedMessage: 'The circular astrolabe vault door remains bolted shut.',
      },
    },
    dynamicNotes: [
      {
        flag: 'vault_unlocked',
        requireTrue: true,
        text: 'The massive astrolabe vault door stands rolled open to the east.',
      },
    ],
  },
  meridian_vault: {
    id: 'meridian_vault',
    name: 'The Meridian Vault',
    region: 'Inner Sanctum',
    subtitle: 'Sanctum of the Archive',
    description:
      'Golden starlight refracts through the aligned chronometer lens at the center of the sanctum. The Meridian Chronicle rests upon the plinth.',
    image: ADVENTURE_ART.orrery,
    mapX: 4,
    mapY: 1,
    exits: { west: { to: 'grand_orrery', label: 'Grand Orrery Chamber' } },
    dynamicNotes: [],
  },
};

export const ADVENTURE_ITEMS: Record<ItemId, AdventureItem> = {
  courier_dossier: {
    id: 'courier_dossier',
    name: 'Sealed Courier Dossier',
    shortName: 'Dossier',
    category: 'document',
    consumable: true,
    description: 'A wax-sealed dispatch bearing the Council of Archivists crest.',
    inspectText: 'The crimson wax seal is intact and addressed directly to Archivist Vane.',
    usableHint: 'Present to Archivist Vane in the Archive Wing.',
  },
  herbal_vial: {
    id: 'herbal_vial',
    name: 'Herbal Restorative Vial',
    shortName: 'Herbal Vial',
    category: 'consumable',
    consumable: true,
    description: 'A stoppered green glass vial filled with bitterroot tonic.',
    inspectText: 'Warm aromatic vapor rises when tilted; labeled "For Conservatory fatigue."',
    usableHint: 'Offer to Keeper Maren in the Glass Conservatory.',
  },
  amber_lantern: {
    id: 'amber_lantern',
    name: 'Amber Oil Lantern',
    shortName: 'Lantern',
    category: 'tool',
    description: 'A stormproof brass lantern with a steady golden flame.',
    inspectText: 'Enough oil remains to illuminate the darkest underground vault.',
    usableHint: 'Use inside the Flooded Cistern to reveal hidden ledges.',
  },
  brass_key: {
    id: 'brass_key',
    name: 'Brass Observatory Key',
    shortName: 'Brass Key',
    category: 'key',
    description: 'A heavy trefoil-cut brass key engraved with concentric rings.',
    inspectText: 'Its teeth match the eastern orrery lock in the Observatory Atrium.',
    usableHint: 'Use on the Brass Orrery Door in the Observatory Atrium.',
  },
  cipher_lens: {
    id: 'cipher_lens',
    name: 'Tarnished Cipher Lens',
    shortName: 'Cipher Lens',
    category: 'tool',
    description: 'A cobalt optical disc framed in tarnished silver.',
    inspectText: 'Etched micro-prisms resolve blurred engravings under direct light.',
    usableHint: 'Use on the Star-Chart Pedestal in the Grand Orrery Chamber.',
  },
  tuning_fork: {
    id: 'tuning_fork',
    name: 'Silver Tuning Fork',
    shortName: 'Tuning Fork',
    category: 'tool',
    description: 'A precision acoustic fork calibrated to 432 Hz.',
    inspectText: 'Struck lightly, it sustains a crystalline harmonic tone.',
    usableHint: 'Strike against the Harmonic Vault Ring after decoding the meridian.',
  },
  passcode_tablet: {
    id: 'passcode_tablet',
    name: 'Archive Passcode Tablet',
    shortName: 'Passcode Tablet',
    category: 'key',
    description: 'An anodized slate plate punched with meridian coordinates.',
    inspectText: 'Sized precisely for the Meridian Cipher Console slot.',
    usableHint: 'Insert into the Meridian Cipher Console once the resonance lock is aligned.',
  },
  meridian_chronicle: {
    id: 'meridian_chronicle',
    name: 'The Meridian Chronicle',
    shortName: 'Chronicle',
    category: 'relic',
    description: 'The bound celestial ledger preserving the Archive’s master alignment tables.',
    inspectText: 'Brass clasps gleam across vellum star charts untouched for a century.',
    usableHint: 'Taking the Meridian Chronicle completes your expedition.',
  },
};

export const ADVENTURE_CHARACTERS: Record<CharacterId, AdventureCharacter> = {
  archivist_vane: {
    id: 'archivist_vane',
    name: 'Archivist Vane',
    role: 'Chief Keeper of Ledgers',
    roomId: 'archive_wing',
    helpedFlag: 'vane_helped',
    dialogueBefore: '"Without a verified Council dossier, I cannot release the Archive Passcode Tablet."',
    dialogueAfter: '"The tablet is yours. Align the harmonic ring before inserting it into the console."',
  },
  keeper_maren: {
    id: 'keeper_maren',
    name: 'Keeper Maren',
    role: 'Conservatory Warden',
    roomId: 'glass_conservatory',
    helpedFlag: 'maren_helped',
    dialogueBefore: '"My strength has given out; bring me the herbal restorative and I will raise the cistern grate."',
    dialogueAfter: '"The cistern sluice grate stands open below the Catacomb Landing."',
  },
};

export const ADVENTURE_FEATURES: Record<FeatureId, AdventureFeature> = {
  orrery_door: {
    id: 'orrery_door',
    name: 'Brass Orrery Door',
    roomId: 'observatory_atrium',
    description: 'A tall double door inlaid with brass constellations and a trefoil keyhole.',
    resolvedFlag: 'orrery_unlocked',
    resolvedDescription: 'The Brass Orrery Door stands open to the east.',
  },
  cistern_darkness: {
    id: 'cistern_darkness',
    name: 'Cistern Darkness',
    roomId: 'flooded_cistern',
    description: 'Heavy shadows swallow the vaulted piers and water edge.',
    resolvedFlag: 'cistern_lit',
    resolvedDescription: 'Warm amber lantern light reflects across the tranquil water.',
  },
  cistern_grate: {
    id: 'cistern_grate',
    name: 'Iron Sluice Grate',
    roomId: 'flooded_cistern',
    description: 'A thick iron grate linked by counterweight chains to the Conservatory above.',
    resolvedFlag: 'cistern_grate_open',
    resolvedDescription: 'The iron grate is hauled clear, exposing the stone alcove shelf.',
  },
  star_chart_pedestal: {
    id: 'star_chart_pedestal',
    name: 'Star-Chart Pedestal',
    roomId: 'grand_orrery',
    description: 'Blurred bronze arcs spiral across the pedestal surface—too fine to read unaided.',
    resolvedFlag: 'meridian_decoded',
    resolvedDescription: 'Decoded inscription: "Harmonic Alignment: 432 Hz — Third Meridian."',
  },
  vault_resonance_lock: {
    id: 'vault_resonance_lock',
    name: 'Harmonic Vault Ring',
    roomId: 'grand_orrery',
    description: 'A suspended bronze acoustic ring mounted beside the vault seam.',
    resolvedFlag: 'resonance_aligned',
    resolvedDescription: 'The bronze ring hums softly at 432 Hz with its tumblers disengaged.',
  },
  vault_console: {
    id: 'vault_console',
    name: 'Meridian Cipher Console',
    roomId: 'grand_orrery',
    description: 'A brass reader slot designed for an Archive Passcode Tablet.',
    resolvedFlag: 'vault_unlocked',
    resolvedDescription: 'The console glows emerald; the Meridian Vault stands open to the east.',
  },
};

export const ADVENTURE_QUESTS: AdventureQuest[] = [
  {
    id: 'quest_vane',
    title: 'Verify Credentials with Archivist Vane',
    summary: 'Deliver the Sealed Courier Dossier to obtain the Archive Passcode Tablet.',
    description: 'Deliver the Sealed Courier Dossier to obtain the Archive Passcode Tablet.',
    hint: 'Pick up the courier dossier in the Atrium and give it to Archivist Vane in the Archive Wing.',
    completionFlag: 'vane_helped',
  },
  {
    id: 'quest_maren',
    title: 'Raise the Cistern Sluice Grate',
    summary: 'Assist Keeper Maren in the Glass Conservatory.',
    description: 'Assist Keeper Maren in the Glass Conservatory.',
    hint: 'Bring the Herbal Restorative Vial from the Archive Wing to Keeper Maren.',
    completionFlag: 'maren_helped',
  },
  {
    id: 'quest_orrery',
    title: 'Unlock the Grand Orrery Chamber',
    summary: 'Open the sealed eastern doors from the Observatory Atrium.',
    description: 'Open the sealed eastern doors from the Observatory Atrium.',
    hint: 'Use the Brass Observatory Key on the Brass Orrery Door.',
    completionFlag: 'orrery_unlocked',
  },
  {
    id: 'quest_meridian',
    title: 'Decode the Third Meridian',
    summary: 'Resolve the Star-Chart Pedestal and align the Harmonic Vault Ring.',
    description: 'Resolve the Star-Chart Pedestal and align the Harmonic Vault Ring.',
    hint: 'Use the Cipher Lens on the Star-Chart Pedestal, then strike the ring with the Silver Tuning Fork.',
    completionFlag: 'resonance_aligned',
  },
  {
    id: 'open_meridian_vault',
    title: 'Recover the Meridian Chronicle',
    summary: 'Activate the Meridian Cipher Console and claim the Chronicle.',
    description: 'Activate the Meridian Cipher Console and claim the Meridian Chronicle inside the Vault.',
    hint: 'Use the Archive Passcode Tablet on the Meridian Cipher Console, then enter the Vault.',
    completionFlag: 'vault_unlocked',
  },
];

export function createInitialGameState(): AdventureGameState {
  return {
    currentRoomId: 'observatory_atrium',
    visitedRoomIds: ['observatory_atrium'],
    inventory: [],
    usedItemIds: [],
    roomItems: {
      observatory_atrium: ['courier_dossier', 'brass_key'],
      archive_wing: ['herbal_vial', 'cipher_lens'],
      glass_conservatory: [],
      catacomb_landing: ['amber_lantern'],
      flooded_cistern: [],
      grand_orrery: [],
      meridian_vault: ['meridian_chronicle'],
    },
    worldFlags: {},
    completedQuestIds: [],
    turnCount: 0,
    victoryAchieved: false,
    narrativeLog: [
      {
        id: 'init-1',
        turn: 0,
        kind: 'narrative',
        text: ADVENTURE_ROOMS.observatory_atrium.description,
      },
    ],
  };
}

export function serializeAdventureState(state: AdventureGameState): AdventureSaveData {
  return {
    schemaVersion: '1.0.0',
    savedAt: new Date().toISOString(),
    playerState: {
      currentRoomId: state.currentRoomId,
      visitedRoomIds: [...state.visitedRoomIds],
      turnCount: state.turnCount,
      victoryAchieved: state.victoryAchieved,
    },
    inventory: {
      carriedItemIds: [...state.inventory],
      usedItemIds: [...state.usedItemIds],
    },
    questProgress: {
      completedQuestIds: [...state.completedQuestIds],
      totalQuests: ADVENTURE_QUESTS.length,
    },
    worldState: {
      roomItems: { ...state.roomItems },
      worldFlags: { ...state.worldFlags },
      usedItemIds: [...state.usedItemIds],
    },
    narrativeLog: state.narrativeLog.slice(-70),
  };
}

export function validateAndParseSaveData(
  raw: unknown
):
  | { ok: true; saveData: AdventureSaveData; gameState: AdventureGameState }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Save payload is not a valid JSON object.' };
  }
  const obj = raw as Partial<AdventureSaveData>;
  if (!obj.playerState || !obj.worldState) {
    return { ok: false, error: 'Save file is missing playerState or worldState.' };
  }
  const roomId = obj.playerState.currentRoomId;
  if (!roomId || !VALID_ROOM_IDS.includes(roomId)) {
    return { ok: false, error: `Unknown room ID in save file: ${String(roomId)}` };
  }

  const base = createInitialGameState();
  const carried = Array.isArray(obj.inventory)
    ? (obj.inventory as ItemId[])
    : Array.isArray(obj.inventory?.carriedItemIds)
    ? obj.inventory.carriedItemIds
    : [];
  const used = Array.isArray(obj.inventory?.usedItemIds)
    ? obj.inventory.usedItemIds
    : Array.isArray(obj.worldState.usedItemIds)
    ? obj.worldState.usedItemIds
    : [];
  const gameState: AdventureGameState = {
    currentRoomId: roomId,
    visitedRoomIds: Array.isArray(obj.playerState.visitedRoomIds)
      ? obj.playerState.visitedRoomIds.filter((r): r is RoomId => VALID_ROOM_IDS.includes(r))
      : [roomId],
    inventory: carried,
    usedItemIds: used,
    roomItems: { ...base.roomItems, ...(obj.worldState.roomItems || {}) },
    worldFlags: { ...(obj.worldState.worldFlags || {}) },
    completedQuestIds: Array.isArray(obj.questProgress?.completedQuestIds)
      ? obj.questProgress.completedQuestIds
      : [],
    turnCount: typeof obj.playerState.turnCount === 'number' ? obj.playerState.turnCount : 0,
    victoryAchieved: Boolean(obj.playerState.victoryAchieved),
    narrativeLog: Array.isArray(obj.narrativeLog) ? obj.narrativeLog : base.narrativeLog,
  };

  return {
    ok: true,
    saveData: serializeAdventureState(gameState),
    gameState,
  };
}
