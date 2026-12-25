import {
  AbilityDef,
  AbilityId,
  AchievementDef,
  ChaosEventDef,
  ChaosEventId,
  DailyRewardDef,
  EmoteDef,
  EmoteId,
  GameModeDef,
  GameModeId,
  ShopItemDef,
} from '../types/game';

export const GAME_MODES: GameModeDef[] = [
  {
    id: GameModeId.CRAZY_RACE,
    name: 'Crazy Race',
    shortTag: 'Obstacle Course',
    description: 'Sprint across spinners, swinging hammers, ice bridges, and bumpers to the finish arch.',
    instructions: 'Reach the checkered finish line first! Watch out for sweepers and swinging hammers.',
    durationSec: 95,
    accent: '#FF6B35',
    skyTop: '#2E9BFF',
    skyHorizon: '#FFE8B6',
    fogColor: '#DCEEFF',
    supportsChaos: true,
    isSurvival: false,
    isTeam: false,
  },
  {
    id: GameModeId.BOMB_TAG,
    name: 'Bomb Tag',
    shortTag: 'Hot Potato',
    description: 'Pass the ticking mega-bomb before it blasts someone sky-high!',
    instructions: 'If you hold the bomb, tag or slap another player to pass it before BOOM!',
    durationSec: 75,
    accent: '#FF3B5C',
    skyTop: '#4A2C7A',
    skyHorizon: '#FF8E62',
    fogColor: '#F3B4A0',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.KING_OF_PLATFORM,
    name: 'King of the Platform',
    shortTag: 'Knockback Brawl',
    description: 'Claim the golden crown dais and shove rivals off the shrinking sky citadel.',
    instructions: 'Stay on the platform and earn bonus points inside the golden crown ring!',
    durationSec: 70,
    accent: '#FFB703',
    skyTop: '#1D74F5',
    skyHorizon: '#A8F0FF',
    fogColor: '#CFEFFF',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.FLOOR_IS_LAVA,
    name: 'Floor Is Lava',
    shortTag: 'Survival Tiles',
    description: 'Magma rises beneath glowing hexagonal stepping tiles that wobble and vanish.',
    instructions: 'Keep jumping! Tiles flash orange before dropping into the bubbling lava.',
    durationSec: 75,
    accent: '#FF5722',
    skyTop: '#6A1B2E',
    skyHorizon: '#FF9B42',
    fogColor: '#D47B55',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.LAST_MAN_STANDING,
    name: 'Last Man Standing',
    shortTag: 'Sweeper Survival',
    description: 'Twin windmill arms and wrecking balls sweep a collapsing sky arena.',
    instructions: 'Jump over low arms, dodge wrecking balls, and outlast everyone!',
    durationSec: 80,
    accent: '#8B5CF6',
    skyTop: '#243B82',
    skyHorizon: '#A5C8FF',
    fogColor: '#B8CFFF',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.SLAP_ARENA,
    name: 'Slap Arena',
    shortTag: 'Foam Brawl',
    description: 'Bouncy pillow-ring stadium where giant slaps and shockwaves send rivals flying.',
    instructions: 'Slap opponents over the bouncy ropes for knockouts! Last player standing wins.',
    durationSec: 70,
    accent: '#EC4899',
    skyTop: '#1F6ED4',
    skyHorizon: '#FFD1E8',
    fogColor: '#EBD9F0',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.HIDE_AND_SEEK,
    name: 'Hide & Seek',
    shortTag: 'Village Stealth',
    description: 'Duck behind cottages, hedges, crates, and giant flowerpots before seekers tag you.',
    instructions: 'Hiders survive until time runs out. Seekers spot & tag hidden rivals!',
    durationSec: 70,
    accent: '#10B981',
    skyTop: '#2188A6',
    skyHorizon: '#D4F5CE',
    fogColor: '#CBECD4',
    supportsChaos: false,
    isSurvival: false,
    isTeam: false,
  },
  {
    id: GameModeId.COIN_RUSH,
    name: 'Coin Rush',
    shortTag: 'Loot Grab',
    description: 'Bronze coins, gold stacks, and diamond gems pop across a two-tier treasure coliseum.',
    instructions: 'Grab the highest value coins before time runs out! Gems are worth 5 points.',
    durationSec: 65,
    accent: '#F59E0B',
    skyTop: '#0E9AD6',
    skyHorizon: '#FFF1A8',
    fogColor: '#E7F5DC',
    supportsChaos: true,
    isSurvival: false,
    isTeam: false,
  },
  {
    id: GameModeId.SURVIVAL_CHAOS,
    name: 'Survival Chaos',
    shortTag: 'Disaster Dome',
    description: 'Non-stop randomized disasters: giant balls, gusts, low gravity, tiny mode, and fog!',
    instructions: 'Survive back-to-back Chaos Moments until the final whistle!',
    durationSec: 80,
    accent: '#06B6D4',
    skyTop: '#2A3E7A',
    skyHorizon: '#9CEBFF',
    fogColor: '#B5DCE8',
    supportsChaos: true,
    isSurvival: true,
    isTeam: false,
  },
  {
    id: GameModeId.TEAM_BATTLE,
    name: 'Team Battle',
    shortTag: 'Red vs Blue',
    description: 'Two squads clash for the center capture crown and knockback bonus zones.',
    instructions: 'Hold the glowing center zone & slap opposing team players to rack up points!',
    durationSec: 75,
    accent: '#EF4444',
    skyTop: '#246BCE',
    skyHorizon: '#E0F2FE',
    fogColor: '#CDE4F7',
    supportsChaos: true,
    isSurvival: false,
    isTeam: true,
  },
];

export const GAME_MODE_MAP: Record<GameModeId, GameModeDef> = GAME_MODES.reduce(
  (acc, m) => ({ ...acc, [m.id]: m }),
  {} as Record<GameModeId, GameModeDef>
);

export const CHAOS_EVENTS: ChaosEventDef[] = [
  { id: ChaosEventId.LOW_GRAVITY, name: 'LOW GRAVITY', banner: 'Float like a feather!', duration: 10, color: '#38BDF8' },
  { id: ChaosEventId.SLIPPERY_FLOOR, name: 'SLIPPERY FLOOR', banner: 'Arena turned to butter!', duration: 10, color: '#93C5FD' },
  { id: ChaosEventId.GIANT_BALL, name: 'GIANT BALL', banner: 'Watch out for mega bouncy balls!', duration: 11, color: '#F97316' },
  { id: ChaosEventId.SUDDEN_WIND, name: 'SUDDEN WIND', banner: 'Strong gale pushing everyone!', duration: 9, color: '#2DD4BF' },
  { id: ChaosEventId.SPEED_BOOST, name: 'SPEED BOOST', banner: 'Turbo sneakers activated!', duration: 9, color: '#FACC15' },
  { id: ChaosEventId.TINY_MODE, name: 'TINY MODE', banner: 'Everybody shrunk!', duration: 10, color: '#E879F9' },
  { id: ChaosEventId.PLATFORM_SHAKE, name: 'PLATFORM SHAKE', banner: 'Whoa, who brought the earthquake?!', duration: 8, color: '#FB7185' },
  { id: ChaosEventId.RANDOM_BOUNCE, name: 'RANDOM BOUNCE', banner: 'Trampoline floors engaged!', duration: 9, color: '#A3E635' },
  { id: ChaosEventId.FOG_MOMENT, name: 'FOG MOMENT', banner: 'Mystery mist rolls in!', duration: 9, color: '#94A3B8' },
  { id: ChaosEventId.DOUBLE_TROUBLE, name: 'DOUBLE TROUBLE', banner: 'Two chaos events at once!', duration: 10, color: '#EF4444' },
];

export const ABILITIES: AbilityDef[] = [
  { id: AbilityId.SLAP, name: 'Mega Slap', cooldown: 1.6, range: 2.9, description: 'Quick comical slap that bonks rivals backward.', color: '#EC4899' },
  { id: AbilityId.SHOCKWAVE, name: 'Bump Wave', cooldown: 5.5, range: 4.5, description: 'Radial belly-flop shockwave pushing everyone nearby.', color: '#3B82F6' },
  { id: AbilityId.SPEED_DASH, name: 'Turbo Dash', cooldown: 4.5, range: 0, description: 'Burst forward with goofy speed lines.', color: '#F59E0B' },
  { id: AbilityId.FAKE_STEPS, name: 'Decoy Step', cooldown: 6.0, range: 5.0, description: 'Toss fake footsteps & decoy dust to trick rivals.', color: '#10B981' },
  { id: AbilityId.STUMBLE_BUMP, name: 'Banana Trip', cooldown: 5.0, range: 3.4, description: 'Spin-bump that sends the nearest rival stumbling.', color: '#FACC15' },
];

export const EMOTES: EmoteDef[] = [
  { id: EmoteId.DANCE, name: 'Dance', duration: 3.2, price: 0, defaultOwned: true, color: '#FF6B35', effect: 'notes' },
  { id: EmoteId.LAUGH, name: 'Laugh', duration: 2.4, price: 0, defaultOwned: true, color: '#FACC15', effect: 'sweat' },
  { id: EmoteId.WAVE, name: 'Wave', duration: 2.0, price: 0, defaultOwned: true, color: '#38BDF8', effect: 'sparkle' },
  { id: EmoteId.AIR_SLAP, name: 'Air Slap', duration: 1.4, price: 0, defaultOwned: true, color: '#EC4899', effect: 'zap' },
  { id: EmoteId.FACEPALM, name: 'Facepalm', duration: 2.3, price: 0, defaultOwned: true, color: '#A78BFA', effect: 'sweat' },
  { id: EmoteId.COOL_POSE, name: 'Cool Pose', duration: 2.5, price: 0, defaultOwned: true, color: '#10B981', effect: 'sparkle' },
  { id: EmoteId.FUNNY_JUMP, name: 'Funny Jump', duration: 1.8, price: 150, defaultOwned: false, color: '#FB923C', effect: 'confetti' },
  { id: EmoteId.DRAMATIC_DEATH, name: 'Drama Fall', duration: 3.0, price: 220, defaultOwned: false, color: '#EF4444', effect: 'sweat' },
  { id: EmoteId.CELEBRATION, name: 'Celebrate', duration: 3.0, price: 250, defaultOwned: false, color: '#F59E0B', effect: 'confetti' },
  { id: EmoteId.CHICKEN_DANCE, name: 'Chicken Dance', duration: 3.4, price: 320, defaultOwned: false, color: '#EAB308', effect: 'feathers' },
];

export const SHOP_ITEMS: ShopItemDef[] = [
  // Colors
  { id: 'coral', category: 'color', name: 'Bubblegum Coral', price: 0, hex: '#FF5D73', secondaryHex: '#FFE066', description: 'Classic energetic party coat.' },
  { id: 'sky', category: 'color', name: 'Sky Splash', price: 0, hex: '#38BDF8', secondaryHex: '#FFFFFF', description: 'Bright breezy arena blue.' },
  { id: 'mango', category: 'color', name: 'Mango Pop', price: 0, hex: '#FF9F1C', secondaryHex: '#2EC4B6', description: 'Sunny tropical rush.' },
  { id: 'mint', category: 'color', name: 'Mint Fizz', price: 0, hex: '#2DD4BF', secondaryHex: '#FEF08A', description: 'Cool minty freshness.' },
  { id: 'grape', category: 'color', name: 'Berry Bounce', price: 120, hex: '#9B5DE5', secondaryHex: '#F15BB5', description: 'Electric party grape.' },
  { id: 'lime', category: 'color', name: 'Slime Lime', price: 120, hex: '#84CC16', secondaryHex: '#0F172A', description: 'Goofy spring lime.' },
  { id: 'gold', category: 'color', name: 'Champion Gold', price: 380, hex: '#FACC15', secondaryHex: '#92400E', description: 'Shimmering trophy finish.' },
  { id: 'panda', category: 'color', name: 'Mochi Frost', price: 200, hex: '#F8FAFC', secondaryHex: '#334155', description: 'Crisp marshmallow white.' },

  // Costumes
  { id: 'classic', category: 'costume', name: 'Party Tee', price: 0, hex: '#FFFFFF', description: 'Comfy starter jersey.' },
  { id: 'hoodie', category: 'costume', name: 'Turbo Hoodie', price: 180, hex: '#1E293B', description: 'Street-style drawstring hoodie.' },
  { id: 'chef', category: 'costume', name: 'Chaos Chef', price: 240, hex: '#FFFBEB', description: 'Ready to toss rivals like pancakes.' },
  { id: 'astronaut', category: 'costume', name: 'Orbital Bean', price: 320, hex: '#E2E8F0', description: 'Built for low-gravity chaos.' },
  { id: 'ninja', category: 'costume', name: 'Sneaky Ninja', price: 350, hex: '#0F172A', description: 'Perfect for Hide & Seek!' },
  { id: 'royalty', category: 'costume', name: 'Party Royal', price: 450, hex: '#B91C1C', description: 'Velvet cloak trim & golden sash.' },

  // Head Accessories
  { id: 'none', category: 'head', name: 'Natural Top', price: 0, description: 'Sleek aerodynamic noggin.' },
  { id: 'party_cone', category: 'head', name: 'Party Cone', price: 100, hex: '#FF5D73', description: 'Festive polka-dot birthday cone.' },
  { id: 'propeller', category: 'head', name: 'Propeller Cap', price: 180, hex: '#38BDF8', description: 'Spinning rainbow beanie.' },
  { id: 'bunny', category: 'head', name: 'Boing Ears', price: 220, hex: '#F9A8D4', description: 'Floppy pastel bunny ears.' },
  { id: 'viking', category: 'head', name: 'Horned Helm', price: 260, hex: '#94A3B8', description: 'Tiny fearless Viking horns.' },
  { id: 'wizard', category: 'head', name: 'Oops Wizard', price: 290, hex: '#4F46E5', description: 'Pointy starry spell hat.' },
  { id: 'crown', category: 'head', name: 'Mini Crown', price: 420, hex: '#FACC15', description: 'Reserved for true platform kings.' },
  { id: 'halo', category: 'head', name: 'Innocent Halo', price: 350, hex: '#FDE047', description: 'I definitely did not slap them.' },

  // Body Accessories
  { id: 'none', category: 'body', name: 'Light Pack', price: 0, description: 'Nothing holding you back.' },
  { id: 'lifering', category: 'body', name: 'Pool Ring', price: 150, hex: '#F43F5E', description: 'Zero help in actual lava.' },
  { id: 'backpack', category: 'body', name: 'Snack Pack', price: 160, hex: '#F59E0B', description: 'Carries emergency giggles.' },
  { id: 'cape', category: 'body', name: 'Hero Cape', price: 240, hex: '#EF4444', description: 'Flutters dramatically when falling.' },
  { id: 'wings', category: 'body', name: 'Tiny Wings', price: 300, hex: '#E0F2FE', description: 'Cute wings, normal gravity.' },
  { id: 'jetpack', category: 'body', name: 'Fizz Jetpack', price: 390, hex: '#64748B', description: 'Twin soda-bottle thrusters.' },

  // Faces / Expressions
  { id: 'happy', category: 'face', name: 'Goofy Grin', price: 0, description: 'Always smiling before disaster.' },
  { id: 'surprised', category: 'face', name: 'Big Oops', price: 0, description: 'Perpetually shocked eyes.' },
  { id: 'wink', category: 'face', name: 'Cheeky Wink', price: 120, description: 'Planning a sneaky slap.' },
  { id: 'angry', category: 'face', name: 'Tiny Rage', price: 140, description: 'Fiercely adorable eyebrows.' },
  { id: 'cool', category: 'face', name: 'Sun Shades', price: 220, description: 'Unbothered by explosions.' },
  { id: 'derp', category: 'face', name: 'Silly Derp', price: 160, description: 'One eye left, one eye right!' },

  // Effects
  { id: 'none', category: 'effect', name: 'No Trail', price: 0, description: 'Clean jump dust.' },
  { id: 'sparkles', category: 'effect', name: 'Star Sparkles', price: 220, hex: '#FDE047', description: 'Golden twinkle bursts.' },
  { id: 'confetti', category: 'effect', name: 'Party Pop', price: 260, hex: '#EC4899', description: 'Paper confetti puffs.' },
  { id: 'bubbles', category: 'effect', name: 'Soap Bubbles', price: 240, hex: '#7DD3FC', description: 'Floaty bubble pops.' },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, label: 'Day 1', coins: 120 },
  { day: 2, label: 'Day 2', coins: 180 },
  { day: 3, label: 'Day 3', coins: 100, emoteId: EmoteId.FUNNY_JUMP },
  { day: 4, label: 'Day 4', coins: 240 },
  { day: 5, label: 'Day 5', coins: 120, costumeId: 'chef' },
  { day: 6, label: 'Day 6', coins: 320 },
  { day: 7, label: 'Day 7', coins: 500, headId: 'crown', effectId: 'confetti' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_match', name: 'First Match', description: 'Complete your first match in LOL RUSH!.', coinReward: 100, goal: 1, statKey: 'matchesPlayed' },
  { id: 'first_win', name: 'First Victory', description: 'Claim 1st place in any game mode.', coinReward: 180, goal: 1, statKey: 'wins' },
  { id: 'five_wins', name: 'Five Victories', description: 'Win 5 matches against rivals or bots.', coinReward: 320, goal: 5, statKey: 'wins', unlockCosmetic: { category: 'effect', id: 'sparkles' } },
  { id: 'ten_matches', name: 'Ten Matches', description: 'Play 10 matches of pure chaos.', coinReward: 220, goal: 10, statKey: 'matchesPlayed' },
  { id: 'master_jumper', name: 'Master Jumper', description: 'Jump 100 times across arenas.', coinReward: 160, goal: 100, statKey: 'jumps' },
  { id: 'survivor', name: 'Survivor', description: 'Survive 10 Chaos Moments.', coinReward: 240, goal: 10, statKey: 'chaosSurvived' },
  { id: 'ultimate_champion', name: 'Ultimate Champion', description: 'Win a 5-round Tournament.', coinReward: 420, goal: 1, statKey: 'tournamentsWon', unlockCosmetic: { category: 'head', id: 'halo' } },
  { id: 'perfect_tournament', name: 'Perfect Tournament', description: 'Win a tournament with zero falls.', coinReward: 500, goal: 1, statKey: 'perfectTournaments' },
  { id: 'chaos_master', name: 'Chaos Master', description: 'Land 25 slaps on opponents.', coinReward: 280, goal: 25, statKey: 'slapsLanded', unlockCosmetic: { category: 'emote', id: EmoteId.CHICKEN_DANCE } },
];

export const BOT_NAMES = [
  'Bloopie',
  'WobbleMax',
  'TacoBonk',
  'JellyBean',
  'FizzPop',
  'SplatKid',
  'NoodleBoop',
  'ZigZag',
  'Pudding',
  'GiggleBot',
  'Snicker',
  'BonkHero',
];

export function getColorHex(colorId: string): { primary: string; secondary: string } {
  const item = SHOP_ITEMS.find((i) => i.category === 'color' && i.id === colorId);
  return {
    primary: item?.hex || '#FF5D73',
    secondary: item?.secondaryHex || '#FFE066',
  };
}

export function getTodayLocalDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function xpForNextLevel(level: number): number {
  return 150 + (level - 1) * 90;
}

export const TRANSLATIONS: Record<string, Record<string, string>> = {
  en: {
    play: 'Play',
    localPlay: 'Local Play',
    profile: 'Profile',
    settings: 'Settings',
    shop: 'Shop',
    daily: 'Daily Rewards',
    achievements: 'Achievements',
    customize: 'Customize',
  },
  es: {
    play: 'Jugar',
    localPlay: 'Red Local',
    profile: 'Perfil',
    settings: 'Ajustes',
    shop: 'Tienda',
    daily: 'Premios',
    achievements: 'Logros',
    customize: 'Estilo',
  },
  hi: {
    play: 'खेलें',
    localPlay: 'लोकल प्ले',
    profile: 'प्रोफ़ाइल',
    settings: 'सेटिंग्स',
    shop: 'दुकान',
    daily: 'दैनिक इनाम',
    achievements: 'उपलब्धियां',
    customize: 'कस्टमाइज़',
  },
  fr: {
    play: 'Jouer',
    localPlay: 'Local LAN',
    profile: 'Profil',
    settings: 'Réglages',
    shop: 'Boutique',
    daily: 'Bonus',
    achievements: 'Succès',
    customize: 'Look',
  },
};
