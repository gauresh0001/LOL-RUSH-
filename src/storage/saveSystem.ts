import { EmoteId, PlayerSettings, SaveData } from '../types/game';
import { ACHIEVEMENTS, DAILY_REWARDS, getTodayLocalDate, xpForNextLevel } from '../data/catalog';

const DB_NAME = 'lol_rush_save_db';
const DB_VERSION = 1;
const STORE_NAME = 'player_state';
const SAVE_KEY = 'v1_profile';
const FALLBACK_STORAGE_KEY = 'lol_rush_v1_backup';

export const DEFAULT_SETTINGS: PlayerSettings = {
  graphics: 'medium',
  fpsTarget: 60,
  masterVolume: 0.75,
  musicVolume: 0.45,
  sfxVolume: 0.85,
  touchSensitivity: 1.0,
  cameraSensitivity: 1.0,
  buttonScale: 1.0,
  handedness: 'right',
  vibration: true,
  language: 'en',
};

function makePlayerId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    playerId: makePlayerId(),
    playerName: 'RushPlayer',
    coins: 250,
    xp: 0,
    level: 1,
    loadout: {
      colorId: 'coral',
      costumeId: 'classic',
      headId: 'party_cone',
      bodyId: 'none',
      faceId: 'happy',
      effectId: 'none',
      equippedEmotes: [
        EmoteId.DANCE,
        EmoteId.LAUGH,
        EmoteId.WAVE,
        EmoteId.AIR_SLAP,
        EmoteId.FACEPALM,
        EmoteId.COOL_POSE,
      ],
    },
    ownedCostumes: ['classic'],
    ownedColors: ['coral', 'sky', 'mango', 'mint'],
    ownedHeads: ['none', 'party_cone'],
    ownedBodies: ['none'],
    ownedFaces: ['happy', 'surprised'],
    ownedEffects: ['none'],
    ownedEmotes: [
      EmoteId.DANCE,
      EmoteId.LAUGH,
      EmoteId.WAVE,
      EmoteId.AIR_SLAP,
      EmoteId.FACEPALM,
      EmoteId.COOL_POSE,
    ],
    achievements: [],
    dailyLastClaimDate: null,
    dailyStreak: 0,
    stats: {
      matchesPlayed: 0,
      wins: 0,
      eliminations: 0,
      falls: 0,
      coinsCollected: 0,
      slapsLanded: 0,
      jumps: 0,
      tournamentsWon: 0,
      perfectTournaments: 0,
      chaosSurvived: 0,
      totalPlaySeconds: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function validatePlayerName(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) {
    return { valid: false, cleaned, error: 'Name must be at least 2 characters.' };
  }
  if (cleaned.length > 16) {
    return { valid: false, cleaned: cleaned.slice(0, 16), error: 'Maximum 16 characters allowed.' };
  }
  if (!/^[a-zA-Z0-9 _\-!.]+$/.test(cleaned)) {
    return { valid: false, cleaned, error: 'Use letters, numbers, spaces, or _ - ! .' };
  }
  return { valid: true, cleaned };
}

function sanitizeCount(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function clampFinite(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

function sanitizeStringArray(raw: unknown, base: string[]): string[] {
  const valid = Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string' && item.length > 0) : [];
  return Array.from(new Set([...base, ...valid]));
}

function migrateSave(raw: Partial<SaveData> | null | undefined): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : ({} as Partial<SaveData['stats']>);
  const rawSet = raw.settings && typeof raw.settings === 'object' ? raw.settings : ({} as Partial<PlayerSettings>);
  return {
    ...base,
    ...raw,
    version: 1,
    playerId: typeof raw.playerId === 'string' && raw.playerId ? raw.playerId : base.playerId,
    playerName:
      typeof raw.playerName === 'string' && validatePlayerName(raw.playerName).valid
        ? raw.playerName.trim()
        : base.playerName,
    coins: sanitizeCount(raw.coins, base.coins),
    xp: sanitizeCount(raw.xp, base.xp),
    level: Math.max(1, sanitizeCount(raw.level, base.level)),
    loadout: {
      ...base.loadout,
      ...(raw.loadout || {}),
      colorId: typeof raw.loadout?.colorId === 'string' && raw.loadout.colorId ? raw.loadout.colorId : base.loadout.colorId,
      costumeId: typeof raw.loadout?.costumeId === 'string' && raw.loadout.costumeId ? raw.loadout.costumeId : base.loadout.costumeId,
      headId: typeof raw.loadout?.headId === 'string' && raw.loadout.headId ? raw.loadout.headId : base.loadout.headId,
      bodyId: typeof raw.loadout?.bodyId === 'string' && raw.loadout.bodyId ? raw.loadout.bodyId : base.loadout.bodyId,
      faceId: typeof raw.loadout?.faceId === 'string' && raw.loadout.faceId ? raw.loadout.faceId : base.loadout.faceId,
      effectId: typeof raw.loadout?.effectId === 'string' && raw.loadout.effectId ? raw.loadout.effectId : base.loadout.effectId,
      equippedEmotes:
        Array.isArray(raw.loadout?.equippedEmotes) && raw.loadout!.equippedEmotes.length >= 4
          ? raw.loadout!.equippedEmotes.slice(0, 8)
          : base.loadout.equippedEmotes,
    },
    ownedCostumes: sanitizeStringArray(raw.ownedCostumes, base.ownedCostumes),
    ownedColors: sanitizeStringArray(raw.ownedColors, base.ownedColors),
    ownedHeads: sanitizeStringArray(raw.ownedHeads, base.ownedHeads),
    ownedBodies: sanitizeStringArray(raw.ownedBodies, base.ownedBodies),
    ownedFaces: sanitizeStringArray(raw.ownedFaces, base.ownedFaces),
    ownedEffects: sanitizeStringArray(raw.ownedEffects, base.ownedEffects),
    ownedEmotes: sanitizeStringArray(raw.ownedEmotes, base.ownedEmotes) as EmoteId[],
    achievements: sanitizeStringArray(raw.achievements, []),
    dailyLastClaimDate: typeof raw.dailyLastClaimDate === 'string' ? raw.dailyLastClaimDate : null,
    dailyStreak: Math.min(7, sanitizeCount(raw.dailyStreak, 0)),
    stats: {
      matchesPlayed: sanitizeCount(rawStats.matchesPlayed),
      wins: sanitizeCount(rawStats.wins),
      eliminations: sanitizeCount(rawStats.eliminations),
      falls: sanitizeCount(rawStats.falls),
      coinsCollected: sanitizeCount(rawStats.coinsCollected),
      slapsLanded: sanitizeCount(rawStats.slapsLanded),
      jumps: sanitizeCount(rawStats.jumps),
      tournamentsWon: sanitizeCount(rawStats.tournamentsWon),
      perfectTournaments: sanitizeCount(rawStats.perfectTournaments),
      chaosSurvived: sanitizeCount(rawStats.chaosSurvived),
      totalPlaySeconds: sanitizeCount(rawStats.totalPlaySeconds),
    },
    settings: {
      graphics: rawSet.graphics === 'low' || rawSet.graphics === 'high' ? rawSet.graphics : 'medium',
      fpsTarget: rawSet.fpsTarget === 30 ? 30 : 60,
      masterVolume: clampFinite(rawSet.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clampFinite(rawSet.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clampFinite(rawSet.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      touchSensitivity: clampFinite(rawSet.touchSensitivity, 0.5, 2.0, DEFAULT_SETTINGS.touchSensitivity),
      cameraSensitivity: clampFinite(rawSet.cameraSensitivity, 0.5, 2.0, DEFAULT_SETTINGS.cameraSensitivity),
      buttonScale: clampFinite(rawSet.buttonScale, 0.85, 1.25, DEFAULT_SETTINGS.buttonScale),
      handedness: rawSet.handedness === 'left' ? 'left' : 'right',
      vibration: typeof rawSet.vibration === 'boolean' ? rawSet.vibration : DEFAULT_SETTINGS.vibration,
      language: rawSet.language === 'es' || rawSet.language === 'hi' || rawSet.language === 'fr' ? rawSet.language : 'en',
    },
  };
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSaveData(): Promise<SaveData> {
  try {
    const db = await openDatabase();
    if (db) {
      const data = await new Promise<SaveData | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(SAVE_KEY);
        getReq.onsuccess = () => resolve((getReq.result as SaveData) || null);
        getReq.onerror = () => resolve(null);
      });
      db.close();
      if (data) return migrateSave(data);
    }
  } catch {
    // Fallback below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) return migrateSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    // Default below
  }

  const created = createDefaultSave();
  await persistSaveData(created);
  return created;
}

let pendingSave: SaveData | null = null;
let flushTimer: number | null = null;

async function writeToIndexedDb(safe: SaveData): Promise<void> {
  try {
    const db = await openDatabase();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(safe, SAVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    }
  } catch {
    // backup already written
  }
}

export async function flushPendingSave(): Promise<void> {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!pendingSave) return;
  const toWrite = pendingSave;
  pendingSave = null;
  await writeToIndexedDb(toWrite);
}

export async function persistSaveData(save: SaveData): Promise<void> {
  const safe = migrateSave(save);
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // ignore quota error
  }

  pendingSave = safe;
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    void flushPendingSave();
  }, 800);
}

export function canClaimDailyReward(save: SaveData): { canClaim: boolean; nextDay: number; streakBroken: boolean } {
  const today = getTodayLocalDate();
  if (save.dailyLastClaimDate === today) {
    return { canClaim: false, nextDay: save.dailyStreak || 1, streakBroken: false };
  }
  if (!save.dailyLastClaimDate) {
    return { canClaim: true, nextDay: 1, streakBroken: false };
  }
  const prev = new Date(save.dailyLastClaimDate + 'T00:00:00');
  const now = new Date(today + 'T00:00:00');
  const diffDays = Math.round((now.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (!Number.isFinite(diffDays)) {
    return { canClaim: true, nextDay: 1, streakBroken: false };
  }
  if (diffDays <= 0) {
    return { canClaim: false, nextDay: save.dailyStreak || 1, streakBroken: false };
  }
  if (diffDays === 1) {
    const next = save.dailyStreak >= 7 ? 1 : save.dailyStreak + 1;
    return { canClaim: true, nextDay: next, streakBroken: false };
  }
  return { canClaim: true, nextDay: 1, streakBroken: true };
}

export function claimDailyReward(save: SaveData): { updated: SaveData; claimed: typeof DAILY_REWARDS[number] | null } {
  const check = canClaimDailyReward(save);
  if (!check.canClaim) return { updated: save, claimed: null };

  const reward = DAILY_REWARDS[(check.nextDay - 1) % DAILY_REWARDS.length];
  const updated: SaveData = {
    ...save,
    coins: save.coins + reward.coins,
    dailyLastClaimDate: getTodayLocalDate(),
    dailyStreak: check.nextDay,
    ownedEmotes: reward.emoteId && !save.ownedEmotes.includes(reward.emoteId)
      ? [...save.ownedEmotes, reward.emoteId]
      : save.ownedEmotes,
    ownedCostumes: reward.costumeId && !save.ownedCostumes.includes(reward.costumeId)
      ? [...save.ownedCostumes, reward.costumeId]
      : save.ownedCostumes,
    ownedHeads: reward.headId && !save.ownedHeads.includes(reward.headId)
      ? [...save.ownedHeads, reward.headId]
      : save.ownedHeads,
    ownedEffects: reward.effectId && !save.ownedEffects.includes(reward.effectId)
      ? [...save.ownedEffects, reward.effectId]
      : save.ownedEffects,
  };
  return { updated, claimed: reward };
}

export function applyXpAndAchievements(
  save: SaveData,
  addedXp: number,
  addedCoins: number
): { updated: SaveData; leveledUp: boolean; newlyUnlocked: string[] } {
  let xp = save.xp + Math.max(0, Math.floor(addedXp));
  let level = save.level;
  let leveledUp = false;
  let coins = save.coins + Math.max(0, Math.floor(addedCoins));

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    coins += 50;
    leveledUp = true;
  }

  const ownedEmotes = [...save.ownedEmotes];
  const ownedCostumes = [...save.ownedCostumes];
  const ownedHeads = [...save.ownedHeads];
  const ownedEffects = [...save.ownedEffects];
  const achievements = [...save.achievements];
  const newlyUnlocked: string[] = [];

  for (const ach of ACHIEVEMENTS) {
    if (achievements.includes(ach.id)) continue;
    const val = ach.statKey === 'wins_check' ? save.stats.wins : save.stats[ach.statKey];
    if (val >= ach.goal) {
      achievements.push(ach.id);
      coins += ach.coinReward;
      newlyUnlocked.push(ach.name);
      if (ach.unlockCosmetic) {
        if (ach.unlockCosmetic.category === 'head' && !ownedHeads.includes(ach.unlockCosmetic.id)) {
          ownedHeads.push(ach.unlockCosmetic.id);
        } else if (ach.unlockCosmetic.category === 'costume' && !ownedCostumes.includes(ach.unlockCosmetic.id)) {
          ownedCostumes.push(ach.unlockCosmetic.id);
        } else if (ach.unlockCosmetic.category === 'emote' && !ownedEmotes.includes(ach.unlockCosmetic.id as EmoteId)) {
          ownedEmotes.push(ach.unlockCosmetic.id as EmoteId);
        } else if (ach.unlockCosmetic.category === 'effect' && !ownedEffects.includes(ach.unlockCosmetic.id)) {
          ownedEffects.push(ach.unlockCosmetic.id);
        }
      }
    }
  }

  return {
    updated: {
      ...save,
      coins,
      xp,
      level,
      achievements,
      ownedEmotes,
      ownedCostumes,
      ownedHeads,
      ownedEffects,
    },
    leveledUp,
    newlyUnlocked,
  };
}
