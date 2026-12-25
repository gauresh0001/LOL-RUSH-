export enum GameModeId {
  CRAZY_RACE = 'crazy_race',
  BOMB_TAG = 'bomb_tag',
  KING_OF_PLATFORM = 'king_of_platform',
  FLOOR_IS_LAVA = 'floor_is_lava',
  LAST_MAN_STANDING = 'last_man_standing',
  SLAP_ARENA = 'slap_arena',
  HIDE_AND_SEEK = 'hide_and_seek',
  COIN_RUSH = 'coin_rush',
  SURVIVAL_CHAOS = 'survival_chaos',
  TEAM_BATTLE = 'team_battle',
}

export enum AppScreen {
  MENU = 'menu',
  PLAY_SELECT = 'play_select',
  LOCAL_PLAY = 'local_play',
  LOBBY = 'lobby',
  MATCH_PLAY = 'match_play',
  VOTING = 'voting',
  RESULTS = 'results',
  TOURNAMENT_FINAL = 'tournament_final',
  PROFILE = 'profile',
  SETTINGS = 'settings',
  SHOP = 'shop',
  DAILY_REWARDS = 'daily_rewards',
  ACHIEVEMENTS = 'achievements',
  CUSTOMIZE = 'customize',
}

export enum EmoteId {
  DANCE = 'dance',
  LAUGH = 'laugh',
  WAVE = 'wave',
  AIR_SLAP = 'air_slap',
  FACEPALM = 'facepalm',
  COOL_POSE = 'cool_pose',
  FUNNY_JUMP = 'funny_jump',
  DRAMATIC_DEATH = 'dramatic_death',
  CELEBRATION = 'celebration',
  CHICKEN_DANCE = 'chicken_dance',
}

export enum ChaosEventId {
  LOW_GRAVITY = 'low_gravity',
  SLIPPERY_FLOOR = 'slippery_floor',
  GIANT_BALL = 'giant_ball',
  SUDDEN_WIND = 'sudden_wind',
  SPEED_BOOST = 'speed_boost',
  TINY_MODE = 'tiny_mode',
  PLATFORM_SHAKE = 'platform_shake',
  RANDOM_BOUNCE = 'random_bounce',
  FOG_MOMENT = 'fog_moment',
  DOUBLE_TROUBLE = 'double_trouble',
}

export enum AbilityId {
  SLAP = 'slap',
  SHOCKWAVE = 'shockwave',
  SPEED_DASH = 'speed_dash',
  FAKE_STEPS = 'fake_steps',
  STUMBLE_BUMP = 'stumble_bump',
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type LanguageCode = 'en' | 'es' | 'hi' | 'fr';

export interface CosmeticLoadout {
  colorId: string;
  costumeId: string;
  headId: string;
  bodyId: string;
  faceId: string;
  effectId: string;
  equippedEmotes: EmoteId[];
}

export interface PlayerSettings {
  graphics: GraphicsQuality;
  fpsTarget: 30 | 60;
  masterVolume: number; // 0-1
  musicVolume: number; // 0-1
  sfxVolume: number; // 0-1
  touchSensitivity: number; // 0.5 - 2.0
  cameraSensitivity: number; // 0.5 - 2.0
  buttonScale: number; // 0.85 - 1.25
  handedness: 'right' | 'left';
  vibration: boolean;
  language: LanguageCode;
}

export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  eliminations: number;
  falls: number;
  coinsCollected: number;
  slapsLanded: number;
  jumps: number;
  tournamentsWon: number;
  perfectTournaments: number;
  chaosSurvived: number;
  totalPlaySeconds: number;
}

export interface SaveData {
  version: number;
  playerId: string;
  playerName: string;
  coins: number;
  xp: number;
  level: number;
  loadout: CosmeticLoadout;
  ownedCostumes: string[];
  ownedColors: string[];
  ownedHeads: string[];
  ownedBodies: string[];
  ownedFaces: string[];
  ownedEffects: string[];
  ownedEmotes: EmoteId[];
  achievements: string[];
  dailyLastClaimDate: string | null; // YYYY-MM-DD
  dailyStreak: number; // 1..7
  stats: PlayerStats;
  settings: PlayerSettings;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortTag: string;
  description: string;
  instructions: string;
  durationSec: number;
  accent: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  supportsChaos: boolean;
  isSurvival: boolean;
  isTeam: boolean;
}

export interface ShopItemDef {
  id: string;
  category: 'color' | 'costume' | 'head' | 'body' | 'face' | 'effect' | 'emote';
  name: string;
  price: number;
  hex?: string;
  secondaryHex?: string;
  description: string;
  unlockHint?: string;
}

export interface EmoteDef {
  id: EmoteId;
  name: string;
  duration: number;
  price: number;
  defaultOwned: boolean;
  color: string;
  effect: 'notes' | 'sweat' | 'sparkle' | 'zap' | 'feathers' | 'confetti' | 'hearts' | 'none';
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  coinReward: number;
  unlockCosmetic?: { category: 'head' | 'costume' | 'emote' | 'effect'; id: string };
  goal: number;
  statKey: keyof PlayerStats | 'wins_check';
}

export interface DailyRewardDef {
  day: number;
  label: string;
  coins: number;
  emoteId?: EmoteId;
  costumeId?: string;
  headId?: string;
  effectId?: string;
}

export interface ChaosEventDef {
  id: ChaosEventId;
  name: string;
  banner: string;
  duration: number;
  color: string;
}

export interface AbilityDef {
  id: AbilityId;
  name: string;
  cooldown: number;
  range: number;
  description: string;
  color: string;
}

export type RoundStatusTag = 'qualified' | 'eliminated' | 'survived' | 'found' | 'active' | 'winner';

export interface RoundHistoryEntry {
  round: number;
  modeId: GameModeId;
  modeName: string;
  rank: number;
  pointsEarned: number;
  status: RoundStatusTag;
}

export interface ParticipantState {
  id: string;
  name: string;
  isLocal: boolean;
  isBot: boolean;
  isHost: boolean;
  team: 0 | 1 | -1;
  loadout: CosmeticLoadout;
  score: number;
  roundScore: number;
  roundPointsEarned: number;
  tournamentPoints: number;
  roundVictories: number;
  bestPlacement: number;
  roundHistory: RoundHistoryEntry[];
  eliminated: boolean;
  eliminatedAt: number;
  eliminationOrder: number;
  finished: boolean;
  qualified: boolean;
  qualificationOrder: number;
  finishTime: number;
  aliveTime: number;
  falls: number;
  eliminations: number;
  slapsLanded: number;
  coinsCollected: number;
  hasBomb: boolean;
  isSeeker: boolean;
  found: boolean;
  connected: boolean;
  rank: number;
  statusTag: RoundStatusTag;
}

export interface MatchHighlight {
  title: string;
  playerName: string;
  detail: string;
  accent: string;
}

export interface MatchResultSummary {
  modeId: GameModeId;
  modeName: string;
  participants: ParticipantState[];
  highlights: MatchHighlight[];
  localRank: number;
  localCoinsEarned: number;
  localXpEarned: number;
  winningTeam?: 0 | 1 | -1;
  winnerAnnouncement?: string | null;
  isLastManStandingWin?: boolean;
  roundNumber?: number;
  tournamentTotal?: number;
  newlyUnlockedAchievements: string[];
  leveledUp: boolean;
}

export interface MatchHudSnapshot {
  phase: 'countdown' | 'playing' | 'winner' | 'ended';
  countdownValue: number;
  modeId: GameModeId;
  modeName: string;
  instructions: string;
  timeRemaining: number;
  playerRank: number;
  totalPlayers: number;
  aliveCount: number;
  qualifiedCount: number;
  localScore: number;
  localEliminated: boolean;
  localFinished: boolean;
  localQualified: boolean;
  localQualificationOrder: number;
  localHasBomb: boolean;
  bombTimer: number;
  localIsSeeker: boolean;
  teamScores: [number, number];
  activeChaos: { name: string; banner: string; color: string; remaining: number } | null;
  abilityId: AbilityId;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  slapCooldown: number;
  slapMaxCooldown: number;
  tournamentRound: number;
  tournamentTotal: number;
  eventFeed: string | null;
  winnerBanner: string | null;
  isLobby: boolean;
  fps: number;
  lobbyPlayers: { id: string; name: string; isHost: boolean; isBot: boolean; connected: boolean }[];
}

export interface DiscoveredHost {
  roomCode: string;
  hostName: string;
  hostAddress: string;
  port: number;
  playerCount: number;
  maxPlayers: number;
  lastSeen: number;
}

export interface LanStatus {
  nativeAvailable: boolean;
  role: 'none' | 'host' | 'guest';
  roomCode: string;
  connected: boolean;
  players: { id: string; name: string; isHost: boolean; connected: boolean; loadout?: CosmeticLoadout }[];
  discoveredHosts: DiscoveredHost[];
  error: string | null;
  hotspotHint: string | null;
}

export interface VotingState {
  options: GameModeId[];
  votes: Record<string, GameModeId>;
  timeRemaining: number;
  selectedByLocal: GameModeId | null;
  winnerMode: GameModeId | null;
}
