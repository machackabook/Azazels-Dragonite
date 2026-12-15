import {
  ADVENTURE_CHARACTERS,
  ADVENTURE_FEATURES,
  ADVENTURE_ITEMS,
  ADVENTURE_QUESTS,
  ADVENTURE_ROOMS,
  AdventureGameState,
  AdventureLogEntry,
  CharacterId,
  Direction,
  FeatureId,
  InteractionTargetId,
  ItemId,
  QuestId,
  RoomId,
} from '../data/textAdventureData';

export type SoundCue = 'step' | 'pickup' | 'use' | 'quest' | 'locked' | 'save' | 'victory';

export interface EngineActionResult {
  nextState: AdventureGameState;
  sound?: SoundCue;
  questCompleted?: string;
}

function makeLog(
  turn: number,
  kind: AdventureLogEntry['kind'],
  text: string
): AdventureLogEntry {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    turn,
    kind,
    text,
  };
}

function appendLogs(
  state: AdventureGameState,
  entries: AdventureLogEntry[]
): AdventureLogEntry[] {
  return [...state.narrativeLog, ...entries].slice(-70);
}

function syncQuests(
  worldFlags: Record<string, boolean>,
  existingCompleted: QuestId[]
): { completedQuestIds: QuestId[]; newlyCompleted: string[] } {
  const next = new Set<QuestId>(existingCompleted);
  const newlyCompleted: string[] = [];

  for (const quest of ADVENTURE_QUESTS) {
    if (worldFlags[quest.completionFlag] && !next.has(quest.id)) {
      next.add(quest.id);
      newlyCompleted.push(quest.title);
    }
  }

  return {
    completedQuestIds: Array.from(next),
    newlyCompleted,
  };
}

/**
 * Returns the items currently visible and collectable in a room.
 * In the Flooded Cistern, the Silver Tuning Fork only becomes visible
 * once the cistern is illuminated and the iron sluice grate is raised.
 */
export function getVisibleRoomItems(state: AdventureGameState, roomId: RoomId): ItemId[] {
  const items = [...(state.roomItems[roomId] || [])];
  if (
    roomId === 'flooded_cistern' &&
    state.worldFlags.cistern_lit &&
    state.worldFlags.cistern_grate_open &&
    !state.worldFlags.tuning_fork_found &&
    !state.inventory.includes('tuning_fork') &&
    !items.includes('tuning_fork')
  ) {
    items.push('tuning_fork');
  }
  return items;
}

export function getRoomCharacters(roomId: RoomId) {
  return Object.values(ADVENTURE_CHARACTERS).filter((c) => c.roomId === roomId);
}

export function getRoomFeatures(roomId: RoomId) {
  return Object.values(ADVENTURE_FEATURES).filter((f) => f.roomId === roomId);
}

export function movePlayer(
  state: AdventureGameState,
  direction: Direction
): EngineActionResult {
  const currentRoom = ADVENTURE_ROOMS[state.currentRoomId];
  const exit = currentRoom.exits[direction];
  const nextTurn = state.turnCount + 1;

  if (!exit) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', `There is no passage leading ${direction} from ${currentRoom.name}.`),
        ]),
      },
      sound: 'locked',
    };
  }

  if (exit.lockedByFlag && !state.worldFlags[exit.lockedByFlag]) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', `Go ${direction}`),
          makeLog(
            state.turnCount,
            'error',
            exit.lockedMessage || `The way ${direction} is locked.`
          ),
        ]),
      },
      sound: 'locked',
    };
  }

  const targetRoom = ADVENTURE_ROOMS[exit.to];
  const visitedRoomIds = state.visitedRoomIds.includes(exit.to)
    ? state.visitedRoomIds
    : [...state.visitedRoomIds, exit.to];

  const entries: AdventureLogEntry[] = [
    makeLog(nextTurn, 'command', `Go ${direction} → ${targetRoom.name}`),
    makeLog(nextTurn, 'narrative', targetRoom.description),
  ];

  // Add contextual room notes
  for (const note of targetRoom.dynamicNotes) {
    const val = Boolean(state.worldFlags[note.flag]);
    if (val === note.requireTrue) {
      entries.push(makeLog(nextTurn, 'narrative', note.text));
    }
  }

  const nextStateBase: AdventureGameState = {
    ...state,
    currentRoomId: exit.to,
    visitedRoomIds,
    turnCount: nextTurn,
    narrativeLog: appendLogs(state, entries),
  };

  const visibleItems = getVisibleRoomItems(nextStateBase, exit.to);
  if (visibleItems.length > 0) {
    const names = visibleItems.map((id) => ADVENTURE_ITEMS[id].name).join(', ');
    nextStateBase.narrativeLog = appendLogs(nextStateBase, [
      makeLog(nextTurn, 'item', `Visible here: ${names}.`),
    ]);
  }

  return { nextState: nextStateBase, sound: 'step' };
}

export function takeItem(
  state: AdventureGameState,
  itemId: ItemId
): EngineActionResult {
  const visible = getVisibleRoomItems(state, state.currentRoomId);
  if (!visible.includes(itemId)) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'That item is not available to pick up here.'),
        ]),
      },
      sound: 'locked',
    };
  }

  const item = ADVENTURE_ITEMS[itemId];
  const nextTurn = state.turnCount + 1;
  const nextRoomItems = {
    ...state.roomItems,
    [state.currentRoomId]: (state.roomItems[state.currentRoomId] || []).filter(
      (id) => id !== itemId
    ),
  };
  const nextInventory = state.inventory.includes(itemId)
    ? state.inventory
    : [...state.inventory, itemId];

  const nextFlags = { ...state.worldFlags };
  if (itemId === 'tuning_fork') {
    nextFlags.tuning_fork_found = true;
  }
  if (itemId === 'meridian_chronicle') {
    nextFlags.chronicle_claimed = true;
  }

  const { completedQuestIds, newlyCompleted } = syncQuests(
    nextFlags,
    state.completedQuestIds
  );

  const entries: AdventureLogEntry[] = [
    makeLog(nextTurn, 'command', `Take ${item.name}`),
    makeLog(nextTurn, 'item', `Picked up ${item.name}. ${item.description}`),
  ];

  for (const title of newlyCompleted) {
    entries.push(makeLog(nextTurn, 'quest', `Quest Completed: ${title}`));
  }

  const victoryAchieved =
    state.victoryAchieved || completedQuestIds.includes('open_meridian_vault');

  if (victoryAchieved && !state.victoryAchieved) {
    entries.push(
      makeLog(
        nextTurn,
        'quest',
        'You lift The Meridian Star Chronicle from the marble plinth. Its gilded celestial charts are recovered, and the archive is restored.'
      )
    );
  }

  return {
    nextState: {
      ...state,
      inventory: nextInventory,
      roomItems: nextRoomItems,
      worldFlags: nextFlags,
      completedQuestIds,
      turnCount: nextTurn,
      victoryAchieved,
      narrativeLog: appendLogs(state, entries),
    },
    sound: victoryAchieved && !state.victoryAchieved
      ? 'victory'
      : newlyCompleted.length > 0
        ? 'quest'
        : 'pickup',
    questCompleted: newlyCompleted[0],
  };
}

export function dropItem(
  state: AdventureGameState,
  itemId: ItemId
): EngineActionResult {
  if (!state.inventory.includes(itemId)) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'You are not carrying that item.'),
        ]),
      },
      sound: 'locked',
    };
  }

  const item = ADVENTURE_ITEMS[itemId];
  const nextTurn = state.turnCount + 1;
  const nextInventory = state.inventory.filter((id) => id !== itemId);
  const currentRoomList = state.roomItems[state.currentRoomId] || [];
  const nextRoomItems = {
    ...state.roomItems,
    [state.currentRoomId]: currentRoomList.includes(itemId)
      ? currentRoomList
      : [...currentRoomList, itemId],
  };

  return {
    nextState: {
      ...state,
      inventory: nextInventory,
      roomItems: nextRoomItems,
      turnCount: nextTurn,
      narrativeLog: appendLogs(state, [
        makeLog(nextTurn, 'command', `Drop ${item.name}`),
        makeLog(
          nextTurn,
          'item',
          `You set the ${item.name} down in ${ADVENTURE_ROOMS[state.currentRoomId].name}.`
        ),
      ]),
    },
    sound: 'step',
  };
}

export function inspectItem(
  state: AdventureGameState,
  itemId: ItemId
): EngineActionResult {
  const item = ADVENTURE_ITEMS[itemId];
  if (!item || !state.inventory.includes(itemId)) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'Item not found in your inventory.'),
        ]),
      },
    };
  }

  return {
    nextState: {
      ...state,
      narrativeLog: appendLogs(state, [
        makeLog(state.turnCount, 'command', `Inspect ${item.name}`),
        makeLog(state.turnCount, 'narrative', `${item.inspectText} (${item.usableHint})`),
      ]),
    },
  };
}

export function talkToCharacter(
  state: AdventureGameState,
  characterId: CharacterId
): EngineActionResult {
  const char = ADVENTURE_CHARACTERS[characterId];
  if (!char || char.roomId !== state.currentRoomId) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'That character is not in this room.'),
        ]),
      },
      sound: 'locked',
    };
  }

  const nextTurn = state.turnCount + 1;
  const helped = Boolean(state.worldFlags[char.helpedFlag]);
  const line = helped ? char.dialogueAfter : char.dialogueBefore;

  return {
    nextState: {
      ...state,
      turnCount: nextTurn,
      narrativeLog: appendLogs(state, [
        makeLog(nextTurn, 'command', `Talk to ${char.name}`),
        makeLog(nextTurn, 'dialogue', `${char.name}: ${line}`),
      ]),
    },
    sound: 'step',
  };
}

export function examineFeature(
  state: AdventureGameState,
  featureId: FeatureId
): EngineActionResult {
  const feature = ADVENTURE_FEATURES[featureId];
  if (!feature || feature.roomId !== state.currentRoomId) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'You do not see that feature here.'),
        ]),
      },
    };
  }

  const isResolved = feature.resolvedFlag
    ? Boolean(state.worldFlags[feature.resolvedFlag])
    : false;
  const text =
    isResolved && feature.resolvedDescription
      ? feature.resolvedDescription
      : feature.description;

  return {
    nextState: {
      ...state,
      narrativeLog: appendLogs(state, [
        makeLog(state.turnCount, 'command', `Examine ${feature.name}`),
        makeLog(state.turnCount, 'narrative', text),
      ]),
    },
  };
}

export function useItemOnTarget(
  state: AdventureGameState,
  itemId: ItemId,
  targetId: InteractionTargetId
): EngineActionResult {
  if (!state.inventory.includes(itemId)) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', 'You do not have that item in your inventory.'),
        ]),
      },
      sound: 'locked',
    };
  }

  const item = ADVENTURE_ITEMS[itemId];
  const charTarget = ADVENTURE_CHARACTERS[targetId as CharacterId];
  const featureTarget = ADVENTURE_FEATURES[targetId as FeatureId];
  const targetName = charTarget?.name || featureTarget?.name || targetId;
  const targetRoom = charTarget?.roomId || featureTarget?.roomId;

  if (!targetRoom || targetRoom !== state.currentRoomId) {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'error', `${targetName} is not present in this room.`),
        ]),
      },
      sound: 'locked',
    };
  }

  const nextTurn = state.turnCount + 1;
  const nextFlags = { ...state.worldFlags };
  let nextInventory = [...state.inventory];
  const nextUsed = state.usedItemIds.includes(itemId)
    ? [...state.usedItemIds]
    : [...state.usedItemIds, itemId];
  const entries: AdventureLogEntry[] = [
    makeLog(nextTurn, 'command', `Use ${item.name} on ${targetName}`),
  ];

  // 1. Sealed Courier Dossier -> Archivist Vane
  if (itemId === 'courier_dossier' && targetId === 'archivist_vane') {
    nextFlags.vane_helped = true;
    nextInventory = nextInventory.filter((id) => id !== 'courier_dossier');
    if (!nextInventory.includes('passcode_tablet')) {
      nextInventory.push('passcode_tablet');
    }
    entries.push(
      makeLog(
        nextTurn,
        'dialogue',
        'Archivist Vane breaks the crimson Council seal, reads the dispatch twice, and unlocks his desk drawer. "Verified. Take the Archive Passcode Tablet—you will need it at the Meridian Vault console."'
      ),
      makeLog(nextTurn, 'item', 'Received Archive Passcode Tablet into your inventory.')
    );
  }
  // 2. Herbal Restorative Vial -> Keeper Maren
  else if (itemId === 'herbal_vial' && targetId === 'keeper_maren') {
    nextFlags.maren_helped = true;
    nextFlags.cistern_grate_open = true;
    nextInventory = nextInventory.filter((id) => id !== 'herbal_vial');
    entries.push(
      makeLog(
        nextTurn,
        'dialogue',
        'Keeper Maren drinks the bitterroot tonic slowly. Color returns to her cheeks as she rises and throws the iron counterweight lever on the rear wall. Deep below the stones, heavy chains rattle upward.'
      ),
      makeLog(
        nextTurn,
        'narrative',
        '"The Flooded Cistern sluice grate is open now," Maren says. "Take a lantern down through the Catacomb Landing to recover the Silver Tuning Fork."'
      )
    );
  }
  // 3. Amber Oil Lantern -> Flooded Cistern Darkness or Grate
  else if (
    itemId === 'amber_lantern' &&
    (targetId === 'cistern_darkness' || targetId === 'cistern_grate')
  ) {
    if (nextFlags.cistern_lit) {
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'You raise the Amber Oil Lantern higher—the vaulted cistern pier and sluice grate are already brightly illuminated.'
        )
      );
    } else {
      nextFlags.cistern_lit = true;
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'You set the Amber Oil Lantern onto the damp masonry ledge. Golden light washes across the arched aqueduct and mirrors cleanly in the black water.'
        )
      );
      if (nextFlags.cistern_grate_open && !nextFlags.tuning_fork_found) {
        entries.push(
          makeLog(
            nextTurn,
            'item',
            'Inside the raised sluice alcove, a Silver Tuning Fork gleams on the dry stone shelf! You can pick it up now.'
          )
        );
      } else if (!nextFlags.cistern_grate_open) {
        entries.push(
          makeLog(
            nextTurn,
            'narrative',
            'Behind the locked iron sluice grate you spot the glint of a Silver Tuning Fork. Thick counterweight chains rise from the grate toward the Glass Conservatory.'
          )
        );
      }
    }
  }
  // 4. Brass Observatory Key -> Locked Brass Orrery Door
  else if (itemId === 'brass_key' && targetId === 'orrery_door') {
    if (nextFlags.orrery_unlocked) {
      entries.push(
        makeLog(nextTurn, 'narrative', 'The Brass Orrery Door is already unlocked.')
      );
    } else {
      nextFlags.orrery_unlocked = true;
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'The Brass Observatory Key turns cleanly in the trefoil lock with a heavy chime. The mahogany doors swing inward, opening the eastern passage to the Grand Orrery Chamber.'
        )
      );
    }
  }
  // 5. Tarnished Cipher Lens -> Star-Chart Pedestal
  else if (itemId === 'cipher_lens' && targetId === 'star_chart_pedestal') {
    if (nextFlags.meridian_decoded) {
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'Through the cobalt Cipher Lens, the pedestal continues to display the alignment: "432 Hz — Third Meridian."'
        )
      );
    } else {
      nextFlags.meridian_decoded = true;
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'You align the Tarnished Cipher Lens over the blurred bronze arcs. Refracted sunlight snaps the hidden engraving into sharp focus: "Harmonic Alignment: 432 Hz — Third Meridian."'
        )
      );
    }
  }
  // 6. Silver Tuning Fork -> Harmonic Vault Ring
  else if (itemId === 'tuning_fork' && targetId === 'vault_resonance_lock') {
    if (!nextFlags.meridian_decoded) {
      return {
        nextState: {
          ...state,
          turnCount: nextTurn,
          narrativeLog: appendLogs(state, [
            ...entries,
            makeLog(
              nextTurn,
              'error',
              'The bronze ring hums briefly, then falls silent. Without decoding the Star-Chart Pedestal first, you cannot dampen the ring to the exact meridian harmonic.'
            ),
          ]),
        },
        sound: 'locked',
      };
    }
    if (nextFlags.resonance_aligned) {
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'The Harmonic Vault Ring is already singing cleanly at 432 Hz with its tumblers disengaged.'
        )
      );
    } else {
      nextFlags.resonance_aligned = true;
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'Following the decoded Third Meridian alignment, you strike the Silver Tuning Fork against the Harmonic Vault Ring. A pure 432 Hz tone swells across the chamber as three heavy acoustic tumblers click open.'
        )
      );
    }
  }
  // 7. Archive Passcode Tablet -> Meridian Cipher Console
  else if (itemId === 'passcode_tablet' && targetId === 'vault_console') {
    if (!nextFlags.resonance_aligned) {
      return {
        nextState: {
          ...state,
          turnCount: nextTurn,
          narrativeLog: appendLogs(state, [
            ...entries,
            makeLog(
              nextTurn,
              'error',
              'You slot the Archive Passcode Tablet into the console, but the main deadbolt refuses to budge until the Harmonic Vault Ring is resonating in alignment.'
            ),
          ]),
        },
        sound: 'locked',
      };
    }
    if (nextFlags.vault_unlocked) {
      entries.push(
        makeLog(nextTurn, 'narrative', 'The Meridian Vault is already open to the east.')
      );
    } else {
      nextFlags.vault_unlocked = true;
      entries.push(
        makeLog(
          nextTurn,
          'narrative',
          'The Archive Passcode Tablet seats flush into the Meridian Cipher Console. Counterweights grind deep inside the wall as the massive circular astrolabe vault door rolls aside, revealing The Meridian Vault to the east!'
        )
      );
    }
  }
  // Fallback for mismatched item/target combinations
  else {
    return {
      nextState: {
        ...state,
        turnCount: nextTurn,
        narrativeLog: appendLogs(state, [
          ...entries,
          makeLog(
            nextTurn,
            'error',
            `Using ${item.name} on ${targetName} has no effect here. (${item.usableHint})`
          ),
        ]),
      },
      sound: 'locked',
    };
  }

  const { completedQuestIds, newlyCompleted } = syncQuests(
    nextFlags,
    state.completedQuestIds
  );

  for (const title of newlyCompleted) {
    entries.push(makeLog(nextTurn, 'quest', `Quest Completed: ${title}`));
  }

  return {
    nextState: {
      ...state,
      inventory: nextInventory,
      usedItemIds: nextUsed,
      worldFlags: nextFlags,
      completedQuestIds,
      turnCount: nextTurn,
      narrativeLog: appendLogs(state, entries),
    },
    sound: newlyCompleted.length > 0 ? 'quest' : 'use',
    questCompleted: newlyCompleted[0],
  };
}

function matchItemId(query: string, pool: ItemId[]): ItemId | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  for (const id of pool) {
    const item = ADVENTURE_ITEMS[id];
    if (
      id === q ||
      item.name.toLowerCase().includes(q) ||
      item.shortName.toLowerCase().includes(q)
    ) {
      return id;
    }
  }
  return null;
}

function matchTargetId(query: string, roomId: RoomId): InteractionTargetId | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const chars = getRoomCharacters(roomId);
  for (const c of chars) {
    if (c.name.toLowerCase().includes(q) || c.id.includes(q)) return c.id;
  }
  const features = getRoomFeatures(roomId);
  for (const f of features) {
    if (f.name.toLowerCase().includes(q) || f.id.includes(q)) return f.id;
  }
  return null;
}

export function executeTextCommand(
  state: AdventureGameState,
  rawInput: string
): EngineActionResult {
  const cleaned = rawInput.trim();
  if (!cleaned) return { nextState: state };
  const lower = cleaned.toLowerCase();

  // Direction shortcuts
  const dirMap: Record<string, Direction> = {
    n: 'north',
    north: 'north',
    s: 'south',
    south: 'south',
    e: 'east',
    east: 'east',
    w: 'west',
    west: 'west',
  };

  if (dirMap[lower]) {
    return movePlayer(state, dirMap[lower]);
  }
  if (lower.startsWith('go ') || lower.startsWith('walk ') || lower.startsWith('move ')) {
    const dirToken = lower.split(/\s+/)[1];
    if (dirToken && dirMap[dirToken]) {
      return movePlayer(state, dirMap[dirToken]);
    }
  }

  // Look
  if (lower === 'look' || lower === 'l') {
    const room = ADVENTURE_ROOMS[state.currentRoomId];
    const items = getVisibleRoomItems(state, state.currentRoomId);
    const chars = getRoomCharacters(state.currentRoomId);
    const lines: AdventureLogEntry[] = [
      makeLog(state.turnCount, 'command', 'Look'),
      makeLog(state.turnCount, 'narrative', `${room.name}: ${room.description}`),
    ];
    if (chars.length > 0) {
      lines.push(
        makeLog(
          state.turnCount,
          'dialogue',
          `Present here: ${chars.map((c) => `${c.name} (${c.role})`).join(', ')}.`
        )
      );
    }
    if (items.length > 0) {
      lines.push(
        makeLog(
          state.turnCount,
          'item',
          `Items here: ${items.map((id) => ADVENTURE_ITEMS[id].name).join(', ')}.`
        )
      );
    }
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, lines),
      },
    };
  }

  // Inventory
  if (lower === 'inventory' || lower === 'inv' || lower === 'i') {
    const summary =
      state.inventory.length === 0
        ? 'Your satchel is empty.'
        : `Carrying (${state.inventory.length}): ${state.inventory
            .map((id) => ADVENTURE_ITEMS[id].name)
            .join(', ')}.`;
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', 'Inventory'),
          makeLog(state.turnCount, 'item', summary),
        ]),
      },
    };
  }

  // Quests
  if (lower === 'quests' || lower === 'journal' || lower === 'q') {
    const done = state.completedQuestIds.length;
    const total = ADVENTURE_QUESTS.length;
    const active = ADVENTURE_QUESTS.filter((q) => !state.completedQuestIds.includes(q.id));
    const msg =
      active.length === 0
        ? `All ${total} quests completed.`
        : `Completed ${done}/${total}. Active: ${active.map((q) => q.title).join(', ')}.`;
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', 'Quests'),
          makeLog(state.turnCount, 'quest', msg),
        ]),
      },
    };
  }

  // Help
  if (lower === 'help' || lower === '?') {
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', 'Help'),
          makeLog(
            state.turnCount,
            'system',
            'Commands: north/south/east/west (or n/s/e/w), look, inventory (i), take <item>, drop <item>, inspect <item>, talk <name>, examine <feature>, use <item> on <target>, quests.'
          ),
        ]),
      },
    };
  }

  // Take / Get / Pick up
  const takeMatch = lower.match(/^(?:take|get|grab|pick up)\s+(.+)$/);
  if (takeMatch) {
    const visible = getVisibleRoomItems(state, state.currentRoomId);
    const found = matchItemId(takeMatch[1], visible);
    if (found) return takeItem(state, found);
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', cleaned),
          makeLog(state.turnCount, 'error', `No item matching "${takeMatch[1]}" can be picked up here.`),
        ]),
      },
      sound: 'locked',
    };
  }

  // Drop
  const dropMatch = lower.match(/^drop\s+(.+)$/);
  if (dropMatch) {
    const found = matchItemId(dropMatch[1], state.inventory);
    if (found) return dropItem(state, found);
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', cleaned),
          makeLog(state.turnCount, 'error', `You are not carrying "${dropMatch[1]}".`),
        ]),
      },
      sound: 'locked',
    };
  }

  // Use <item> on/with/to <target>  OR  Give <item> to <target>
  const useMatch = lower.match(/^(?:use|give)\s+(.+?)\s+(?:on|with|to)\s+(.+)$/);
  if (useMatch) {
    const itemId = matchItemId(useMatch[1], state.inventory);
    if (!itemId) {
      return {
        nextState: {
          ...state,
          narrativeLog: appendLogs(state, [
            makeLog(state.turnCount, 'command', cleaned),
            makeLog(state.turnCount, 'error', `You are not carrying "${useMatch[1]}".`),
          ]),
        },
        sound: 'locked',
      };
    }
    const targetId = matchTargetId(useMatch[2], state.currentRoomId);
    if (!targetId) {
      return {
        nextState: {
          ...state,
          narrativeLog: appendLogs(state, [
            makeLog(state.turnCount, 'command', cleaned),
            makeLog(state.turnCount, 'error', `Could not find "${useMatch[2]}" in this room.`),
          ]),
        },
        sound: 'locked',
      };
    }
    return useItemOnTarget(state, itemId, targetId);
  }

  // Talk
  const talkMatch = lower.match(/^(?:talk|speak)(?:\s+to)?\s+(.+)$/);
  if (talkMatch) {
    const chars = getRoomCharacters(state.currentRoomId);
    const char = chars.find(
      (c) =>
        c.name.toLowerCase().includes(talkMatch[1].trim()) ||
        c.id.includes(talkMatch[1].trim())
    );
    if (char) return talkToCharacter(state, char.id);
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', cleaned),
          makeLog(state.turnCount, 'error', `There is no one named "${talkMatch[1]}" here.`),
        ]),
      },
      sound: 'locked',
    };
  }

  // Inspect / Examine
  const inspectMatch = lower.match(/^(?:inspect|examine|read|check)\s+(.+)$/);
  if (inspectMatch) {
    const invItem = matchItemId(inspectMatch[1], state.inventory);
    if (invItem) return inspectItem(state, invItem);
    const features = getRoomFeatures(state.currentRoomId);
    const feature = features.find((f) =>
      f.name.toLowerCase().includes(inspectMatch[1].trim())
    );
    if (feature) return examineFeature(state, feature.id);
    return {
      nextState: {
        ...state,
        narrativeLog: appendLogs(state, [
          makeLog(state.turnCount, 'command', cleaned),
          makeLog(state.turnCount, 'error', `Could not find "${inspectMatch[1]}" to inspect.`),
        ]),
      },
    };
  }

  return {
    nextState: {
      ...state,
      narrativeLog: appendLogs(state, [
        makeLog(state.turnCount, 'command', cleaned),
        makeLog(
          state.turnCount,
          'error',
          `Unrecognized command "${cleaned}". Type "help" for valid commands or use the action buttons below.`
        ),
      ]),
    },
  };
}

// Gentle synthesized Web Audio cues (muted safely if audio is blocked or disabled)
let sharedAudioCtx: AudioContext | null = null;

export function playAdventureSound(cue: SoundCue, muted: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, gainPeak = 0.045) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = cue === 'locked' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (cue) {
      case 'step':
        playTone(260, 0, 0.09, 0.025);
        break;
      case 'pickup':
        playTone(523.25, 0, 0.12, 0.04);
        playTone(659.25, 0.07, 0.16, 0.04);
        break;
      case 'use':
        playTone(432, 0, 0.24, 0.045);
        playTone(540, 0.09, 0.22, 0.035);
        break;
      case 'quest':
        playTone(440, 0, 0.16, 0.045);
        playTone(554.37, 0.1, 0.16, 0.045);
        playTone(659.25, 0.2, 0.28, 0.05);
        break;
      case 'victory':
        playTone(432, 0, 0.22, 0.05);
        playTone(540, 0.12, 0.22, 0.05);
        playTone(648, 0.24, 0.26, 0.05);
        playTone(864, 0.36, 0.45, 0.055);
        break;
      case 'save':
        playTone(587.33, 0, 0.12, 0.035);
        playTone(880, 0.08, 0.16, 0.035);
        break;
      case 'locked':
        playTone(175, 0, 0.14, 0.04);
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}
