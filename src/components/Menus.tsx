import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Gift,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  AbilityId,
  CosmeticLoadout,
  DifficultyLevel,
  EmoteId,
  GameModeId,
  LanguageCode,
  LanStatus,
  MatchResultSummary,
  ParticipantState,
  PlayerSettings,
  SaveData,
  ShopItemDef,
  VotingState,
} from '../types/game';
import {
  ABILITIES,
  ACHIEVEMENTS,
  DAILY_REWARDS,
  EMOTES,
  GAME_MODES,
  GAME_MODE_MAP,
  SHOP_ITEMS,
  xpForNextLevel,
} from '../data/catalog';
import { canClaimDailyReward, DEFAULT_SETTINGS, validatePlayerName } from '../storage/saveSystem';

const PanelShell: React.FC<{
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
  compact?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, onBack, rightSlot, compact, children }) => (
  <div className={`fixed inset-0 z-30 flex flex-col ${compact ? 'pointer-events-none justify-end' : 'pointer-events-auto bg-[#0C1735]/92'} safe-top safe-bottom safe-x`}>
    {!compact && (
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 border-b border-white/15">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="btn-arcade flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display truncate text-2xl font-black text-white">{title}</h2>
            {subtitle && <p className="truncate text-xs text-sky-200">{subtitle}</p>}
          </div>
        </div>
        <div className="shrink-0">{rightSlot}</div>
      </div>
    )}
    <div className={compact ? 'pointer-events-auto mx-auto w-full max-w-4xl px-3 pb-3' : 'game-scroll mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-4 py-4'}>
      {children}
    </div>
  </div>
);

export const PlaySelectScreen: React.FC<{
  difficulty: DifficultyLevel;
  abilityId: AbilityId;
  onChangeDifficulty: (d: DifficultyLevel) => void;
  onChangeAbility: (a: AbilityId) => void;
  onStartQuickMode: (modeId: GameModeId) => void;
  onStartTournament: () => void;
  onOpenBotLobby: () => void;
  onBack: () => void;
}> = ({
  difficulty,
  abilityId,
  onChangeDifficulty,
  onChangeAbility,
  onStartQuickMode,
  onStartTournament,
  onOpenBotLobby,
  onBack,
}) => (
  <PanelShell
    title="Play"
    subtitle="Choose Practice or Play with Computers, then jump straight into the chaos!"
    onBack={onBack}
  >
    {/* Primary two options: Practice & Play with Computers */}
    <div className="grid grid-cols-2 gap-3 mb-4">
      <button
        type="button"
        onClick={onOpenBotLobby}
        className="btn-arcade flex items-center gap-4 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 p-4 text-left text-white shadow-lg border-b-4 border-blue-900"
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
          <Users className="h-8 w-8 text-white" />
        </div>
        <div>
          <div className="font-display text-2xl font-black leading-tight">Practice</div>
          <div className="mt-0.5 text-xs font-semibold text-sky-100">
            Free-roam Party Plaza, bounce pads & test all emotes solo
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={onStartTournament}
        className="btn-arcade flex items-center gap-4 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 p-4 text-left text-slate-950 shadow-lg border-b-4 border-orange-800"
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-950/15">
          <Crown className="h-8 w-8 text-slate-950" />
        </div>
        <div>
          <div className="font-display text-2xl font-black leading-tight">Play with Computers</div>
          <div className="mt-0.5 text-xs font-bold text-slate-900/85">
            5-Round AI Tournament with mode voting & rewards
          </div>
        </div>
      </button>
    </div>

    {/* Compact Difficulty & Ability Bar */}
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900/90 px-4 py-3 border border-white/15">
      <div className="flex items-center gap-2">
        <span className="text-xs font-extrabold text-sky-200 whitespace-nowrap">AI Difficulty</span>
        <div className="flex gap-1">
          {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangeDifficulty(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold capitalize transition-colors ${
                difficulty === d ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs font-extrabold text-sky-200 whitespace-nowrap">Ability</span>
        <select
          value={abilityId}
          onChange={(e) => onChangeAbility(e.target.value as AbilityId)}
          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white border border-white/20 focus:outline-none"
        >
          {ABILITIES.map((ab) => (
            <option key={ab.id} value={ab.id}>
              {ab.name} ({ab.cooldown}s cd)
            </option>
          ))}
        </select>
      </div>
    </div>

    {/* All 10 Game Modes */}
    <h3 className="font-display mb-3 text-lg font-black text-amber-300">All 10 Game Modes</h3>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {GAME_MODES.map((m, i) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onStartQuickMode(m.id)}
          className="btn-arcade flex flex-col justify-between rounded-2xl border border-white/15 bg-slate-900/90 p-4 text-left hover:border-white/40"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold text-sky-200">
                {String(i + 1).padStart(2, '0')}. {m.shortTag}
              </span>
              <span className="font-mono-nums text-xs text-slate-300">{m.durationSec}s</span>
            </div>
            <div className="font-display text-lg font-black" style={{ color: m.accent }}>
              {m.name}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">{m.description}</p>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-extrabold text-white">
            <span>{m.supportsChaos ? 'Chaos Moments ON' : 'Classic Mode'}</span>
            <span className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-slate-950" style={{ backgroundColor: m.accent }}>
              <Play className="h-3.5 w-3.5 fill-current" /> Play
            </span>
          </div>
        </button>
      ))}
    </div>
  </PanelShell>
);

export const LocalPlayScreen: React.FC<{
  save: SaveData;
  lan: LanStatus;
  onHost: () => void;
  onScan: () => void;
  onJoinCode: (code: string) => void;
  onOpenHotspotSettings: () => void;
  onEnterLobby: () => void;
  onLeave: () => void;
  onKick: (playerId: string) => void;
  onBack: () => void;
}> = ({
  lan,
  onHost,
  onScan,
  onJoinCode,
  onOpenHotspotSettings,
  onEnterLobby,
  onLeave,
  onKick,
  onBack,
}) => {
  const [code, setCode] = useState('');

  return (
    <PanelShell
      title="Local Play — Offline LAN"
      subtitle="2 to 8 players over Android Mobile Hotspot. Zero internet required."
      onBack={onBack}
    >
      <div className="rounded-2xl border border-amber-300/40 bg-amber-500/15 p-4 text-xs text-amber-100 mb-5">
        <div className="flex items-center gap-2 font-extrabold text-amber-300 mb-1">
          <Wifi className="h-4 w-4" />
          {lan.nativeAvailable ? 'Android Native LAN Plugin Active' : 'Web Preview Mode Notice'}
        </div>
        <p>{lan.hotspotHint}</p>
      </div>

      {lan.error && (
        <div className="mb-4 rounded-xl border border-rose-400/60 bg-rose-500/20 px-4 py-3 text-xs font-bold text-rose-100">
          {lan.error}
        </div>
      )}

      {lan.connected ? (
        <div className="rounded-2xl border border-emerald-400/50 bg-slate-900/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-xs font-bold text-emerald-300">{lan.role === 'host' ? 'Hosting Local Session' : 'Connected to Host'}</div>
              <div className="font-mono-nums text-3xl font-black tracking-widest text-yellow-300">{lan.roomCode}</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onEnterLobby}
                className="btn-arcade rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950"
              >
                Enter Party Lobby
              </button>
              <button
                type="button"
                onClick={onLeave}
                className="btn-arcade rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"
              >
                Leave
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {lan.players.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-2.5">
                <span className="text-sm font-bold text-white">
                  {p.isHost ? '★ ' : ''}{p.name}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-emerald-300">{p.connected ? 'Connected' : 'Reconnecting'}</span>
                  {lan.role === 'host' && !p.isHost && (
                    <button
                      type="button"
                      onClick={() => onKick(p.id)}
                      className="rounded-lg bg-rose-500/80 px-2.5 py-1 text-xs font-bold text-white"
                    >
                      Kick
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {/* Host */}
          <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-5">
            <h3 className="font-display text-xl font-black text-amber-300 mb-2">Host Game</h3>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200 mb-4">
              <li>Turn on your Android Mobile Hotspot.</li>
              <li>Return to LOL RUSH! and start hosting.</li>
              <li>Share your 6-character room code with up to 7 friends.</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenHotspotSettings}
                className="btn-arcade rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white"
              >
                Open Hotspot Settings
              </button>
              <button
                type="button"
                onClick={onHost}
                className="btn-arcade rounded-xl bg-[#FF6B35] px-5 py-2.5 text-sm font-black text-white"
              >
                Start Host Room
              </button>
            </div>
          </div>

          {/* Guest */}
          <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-5">
            <h3 className="font-display text-xl font-black text-sky-300 mb-2">Join Game</h3>
            <p className="text-xs text-slate-200 mb-3">
              Connect to the host phone&apos;s Wi-Fi hotspot, scan, and enter the 6-character room code.
            </p>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ROOM CODE"
                maxLength={6}
                className="font-mono-nums flex-1 rounded-xl border border-white/25 bg-slate-800 px-3 py-2.5 text-center text-lg font-black tracking-widest text-white uppercase focus:border-sky-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onJoinCode(code)}
                className="btn-arcade rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-black text-slate-950"
              >
                Join
              </button>
            </div>
            <button
              type="button"
              onClick={onScan}
              className="btn-arcade flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-4 w-4" /> Scan Hotspot for Hosts ({lan.discoveredHosts.length})
            </button>
            {lan.discoveredHosts.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {lan.discoveredHosts.map((h) => (
                  <button
                    key={h.roomCode}
                    type="button"
                    onClick={() => {
                      setCode(h.roomCode);
                      onJoinCode(h.roomCode);
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-sky-500/20 px-3 py-2 text-xs font-bold text-white hover:bg-sky-500/35"
                  >
                    <span>{h.hostName}</span>
                    <span className="font-mono-nums text-yellow-300">
                      {h.roomCode} · {h.playerCount}/{h.maxPlayers}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </PanelShell>
  );
};

export const ProfileScreen: React.FC<{
  save: SaveData;
  onUpdateName: (name: string) => void;
  onBack: () => void;
}> = ({ save, onUpdateName, onBack }) => {
  const [nameInput, setNameInput] = useState(save.playerName);
  const [feedback, setFeedback] = useState<string | null>(null);
  const nextXp = xpForNextLevel(save.level);
  const pct = Math.min(100, Math.round((save.xp / nextXp) * 100));

  const submitName = () => {
    const check = validatePlayerName(nameInput);
    if (!check.valid) {
      setFeedback(check.error || 'Invalid name');
      return;
    }
    onUpdateName(check.cleaned);
    setFeedback('Name saved!');
  };

  return (
    <PanelShell title="Player Profile" subtitle={`Level ${save.level} Party Contender`} onBack={onBack}>
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-5">
          <div className="text-xs font-bold text-sky-200 mb-1">Display Name (2–16 chars)</div>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={nameInput}
              maxLength={16}
              onChange={(e) => {
                setNameInput(e.target.value);
                setFeedback(null);
              }}
              className="flex-1 rounded-xl border border-white/25 bg-slate-800 px-3 py-2 text-base font-bold text-white focus:border-amber-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={submitName}
              className="btn-arcade rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-slate-950"
            >
              Save
            </button>
          </div>
          {feedback && <p className="text-xs font-bold text-amber-300 mb-3">{feedback}</p>}

          <div className="mt-4">
            <div className="flex justify-between text-xs font-bold text-slate-200 mb-1">
              <span>Level {save.level}</span>
              <span className="font-mono-nums">{save.xp} / {nextXp} XP</span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            ['Matches Played', save.stats.matchesPlayed],
            ['Victories', save.stats.wins],
            ['Eliminations', save.stats.eliminations],
            ['Slaps Landed', save.stats.slapsLanded],
            ['Tournaments Won', save.stats.tournamentsWon],
            ['Achievements', `${save.achievements.length}/${ACHIEVEMENTS.length}`],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-2xl border border-white/15 bg-slate-900/90 p-3.5">
              <div className="text-xs text-sky-200">{label}</div>
              <div className="font-mono-nums mt-1 text-2xl font-black text-white">{val}</div>
            </div>
          ))}
        </div>
      </div>
    </PanelShell>
  );
};

export const SettingsScreen: React.FC<{
  settings: PlayerSettings;
  onChange: (next: PlayerSettings) => void;
  onBack: () => void;
}> = ({ settings, onChange, onBack }) => {
  const [infoTab, setInfoTab] = useState<'none' | 'privacy' | 'credits'>('none');
  const set = <K extends keyof PlayerSettings>(k: K, v: PlayerSettings[K]) => onChange({ ...settings, [k]: v });

  return (
    <PanelShell title="Settings" subtitle="Graphics, Performance, Audio, Touch Controls & Preferences" onBack={onBack}>
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-5 space-y-4">
          <h3 className="font-display text-lg font-black text-amber-300">Graphics & Performance</h3>
          <div>
            <div className="text-xs text-sky-200 mb-1.5">Quality Preset</div>
            <div className="flex gap-2">
              {(['low', 'medium', 'high'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => set('graphics', g)}
                  className={`flex-1 rounded-xl py-2 text-xs font-extrabold capitalize ${
                    settings.graphics === g ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-sky-200 mb-1.5">Frame Rate Cap</div>
            <div className="flex gap-2">
              {([30, 60] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => set('fpsTarget', f)}
                  className={`flex-1 rounded-xl py-2 text-xs font-extrabold ${
                    settings.fpsTarget === f ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  {f} FPS
                </button>
              ))}
            </div>
          </div>

          <h3 className="font-display pt-2 text-lg font-black text-sky-300">Audio</h3>
          {(
            [
              ['Master Volume', 'masterVolume'],
              ['Music Volume', 'musicVolume'],
              ['SFX Volume', 'sfxVolume'],
            ] as const
          ).map(([label, key]) => (
            <div key={key}>
              <div className="flex justify-between text-xs text-slate-200 mb-1">
                <span>{label}</span>
                <span className="font-mono-nums">{Math.round(settings[key] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings[key]}
                onChange={(e) => set(key, parseFloat(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-5 space-y-4">
          <h3 className="font-display text-lg font-black text-pink-300">Controls</h3>
          {(
            [
              ['Touch Sensitivity', 'touchSensitivity', 0.6, 1.8],
              ['Camera Sensitivity', 'cameraSensitivity', 0.5, 2.0],
              ['Button Scale', 'buttonScale', 0.85, 1.2],
            ] as const
          ).map(([label, key, min, max]) => (
            <div key={key}>
              <div className="flex justify-between text-xs text-slate-200 mb-1">
                <span>{label}</span>
                <span className="font-mono-nums">{settings[key].toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={0.05}
                value={settings[key]}
                onChange={(e) => set(key, parseFloat(e.target.value))}
                className="w-full accent-pink-400"
              />
            </div>
          ))}

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Button Layout</span>
            <div className="flex gap-1.5">
              {(['right', 'left'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => set('handedness', h)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                    settings.handedness === h ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Vibration</span>
            <button
              type="button"
              onClick={() => set('vibration', !settings.vibration)}
              className={`rounded-lg px-4 py-1.5 text-xs font-black ${
                settings.vibration ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 text-white'
              }`}
            >
              {settings.vibration ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Language</span>
            <select
              value={settings.language}
              onChange={(e) => set('language', e.target.value as LanguageCode)}
              className="rounded-lg border border-white/20 bg-slate-800 px-3 py-1.5 text-xs font-bold text-white"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="hi">हिन्दी</option>
              <option value="fr">Français</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={() => setInfoTab(infoTab === 'privacy' ? 'none' : 'privacy')}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setInfoTab(infoTab === 'credits' ? 'none' : 'credits')}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
            >
              Credits
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_SETTINGS })}
              className="flex items-center gap-1 rounded-lg bg-rose-600/85 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Settings
            </button>
          </div>

          {infoTab === 'privacy' && (
            <p className="rounded-xl bg-slate-800 p-3 text-xs text-slate-200">
              <Shield className="inline mr-1 h-3.5 w-3.5 text-emerald-400" />
              LOL RUSH! V1.0 stores profile, coins, cosmetics, and settings locally on your device. Local LAN multiplayer uses only your mobile hotspot network with zero external data collection.
            </p>
          )}
          {infoTab === 'credits' && (
            <p className="rounded-xl bg-slate-800 p-3 text-xs text-slate-200">
              LOL RUSH! V1.0 — Created by Gauresh Games. Play With Friends. Laugh. Fall. Repeat! Built with Three.js, TypeScript, React, Tailwind CSS, and Capacitor Android.
            </p>
          )}
        </div>
      </div>
    </PanelShell>
  );
};

export const ShopAndCustomizeScreen: React.FC<{
  mode: 'shop' | 'customize';
  save: SaveData;
  onBuy: (item: ShopItemDef) => void;
  onBuyEmote: (id: EmoteId, price: number) => void;
  onEquip: (patch: Partial<CosmeticLoadout>) => void;
  onPreviewEmote: (id: EmoteId) => void;
  onBack: () => void;
}> = ({ mode, save, onBuy, onBuyEmote, onEquip, onPreviewEmote, onBack }) => {
  const [tab, setTab] = useState<'color' | 'costume' | 'head' | 'body' | 'face' | 'effect' | 'emote'>('head');
  const ownedMap = {
    color: save.ownedColors,
    costume: save.ownedCostumes,
    head: save.ownedHeads,
    body: save.ownedBodies,
    face: save.ownedFaces,
    effect: save.ownedEffects,
  };

  const isOwned = (item: ShopItemDef) => {
    if (item.category === 'emote') return false;
    return ownedMap[item.category].includes(item.id);
  };

  const isEquipped = (item: ShopItemDef) => {
    const l = save.loadout;
    if (item.category === 'color') return l.colorId === item.id;
    if (item.category === 'costume') return l.costumeId === item.id;
    if (item.category === 'head') return l.headId === item.id;
    if (item.category === 'body') return l.bodyId === item.id;
    if (item.category === 'face') return l.faceId === item.id;
    if (item.category === 'effect') return l.effectId === item.id;
    return false;
  };

  const equipItem = (item: ShopItemDef) => {
    if (item.category === 'color') onEquip({ colorId: item.id });
    else if (item.category === 'costume') onEquip({ costumeId: item.id });
    else if (item.category === 'head') onEquip({ headId: item.id });
    else if (item.category === 'body') onEquip({ bodyId: item.id });
    else if (item.category === 'face') onEquip({ faceId: item.id });
    else if (item.category === 'effect') onEquip({ effectId: item.id });
  };

  const content = (
    <div className={mode === 'customize' ? 'rounded-2xl border border-white/20 bg-[#0C1735]/90 p-3 shadow-2xl' : ''}>
      {mode === 'customize' && (
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="btn-arcade flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Done
          </button>
          <span className="font-display text-sm font-black text-amber-300">Drag screen to spin hero</span>
          <span className="font-mono-nums flex items-center gap-1 text-xs font-black text-yellow-300">
            <Coins className="h-4 w-4" /> {save.coins}
          </span>
        </div>
      )}

      <div className="game-scroll flex gap-1.5 overflow-x-auto pb-2 mb-2">
        {(['color', 'costume', 'head', 'body', 'face', 'effect', 'emote'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold capitalize ${
              tab === t ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
            }`}
          >
            {t}s
          </button>
        ))}
      </div>

      {tab === 'emote' ? (
        <div className={`grid gap-2.5 ${mode === 'customize' ? 'grid-cols-3 sm:grid-cols-5 max-h-40 overflow-y-auto game-scroll' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'}`}>
          {EMOTES.map((em) => {
            const owned = save.ownedEmotes.includes(em.id);
            const eq = save.loadout.equippedEmotes.includes(em.id);
            return (
              <div key={em.id} className="rounded-xl border border-white/15 bg-slate-900/90 p-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: em.color }} />
                  <span className="truncate text-xs font-black text-white">{em.name}</span>
                </div>
                {owned ? (
                  <button
                    type="button"
                    onClick={() => {
                      onPreviewEmote(em.id);
                      const cur = save.loadout.equippedEmotes;
                      if (eq && cur.length > 4) onEquip({ equippedEmotes: cur.filter((x) => x !== em.id) });
                      else if (!eq && cur.length < 8) onEquip({ equippedEmotes: [...cur, em.id] });
                    }}
                    className={`btn-arcade mt-2 rounded-lg py-1.5 text-[11px] font-extrabold ${
                      eq ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 text-white'
                    }`}
                  >
                    {eq ? 'Equipped' : 'Equip'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onBuyEmote(em.id, em.price)}
                    disabled={save.coins < em.price}
                    className="btn-arcade mt-2 flex items-center justify-center gap-1 rounded-lg bg-amber-400 py-1.5 text-[11px] font-black text-slate-950 disabled:opacity-40"
                  >
                    <Coins className="h-3 w-3" /> {em.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`grid gap-2.5 ${mode === 'customize' ? 'grid-cols-3 sm:grid-cols-5 max-h-40 overflow-y-auto game-scroll' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'}`}>
          {SHOP_ITEMS.filter((i) => i.category === tab).map((item) => {
            const owned = isOwned(item);
            const eq = isEquipped(item);
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-2.5 flex flex-col justify-between ${
                  eq ? 'border-emerald-400 bg-emerald-500/20' : 'border-white/15 bg-slate-900/90'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {item.hex && (
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: item.hex }}
                      />
                    )}
                    <span className="truncate text-xs font-black text-white">{item.name}</span>
                  </div>
                  {mode === 'shop' && <p className="text-[11px] text-slate-300 leading-snug">{item.description}</p>}
                </div>
                {owned ? (
                  <button
                    type="button"
                    onClick={() => equipItem(item)}
                    className={`btn-arcade mt-2 flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold ${
                      eq ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 text-white'
                    }`}
                  >
                    {eq ? <><Check className="h-3 w-3" /> Worn</> : 'Equip'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onBuy(item)}
                    disabled={save.coins < item.price}
                    className="btn-arcade mt-2 flex items-center justify-center gap-1 rounded-lg bg-amber-400 py-1.5 text-[11px] font-black text-slate-950 disabled:opacity-40"
                  >
                    <Coins className="h-3 w-3" /> {item.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (mode === 'customize') {
    return (
      <PanelShell title="Customize" onBack={onBack} compact>
        {content}
      </PanelShell>
    );
  }

  return (
    <PanelShell
      title="Party Shop"
      subtitle="Zero pay-to-win! Unlock silly costumes, hats, faces & emotes with coins earned by playing."
      onBack={onBack}
      rightSlot={
        <div className="font-mono-nums flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-sm font-black text-slate-950">
          <Coins className="h-4 w-4" /> {save.coins}
        </div>
      }
    >
      {content}
    </PanelShell>
  );
};

export const DailyRewardsScreen: React.FC<{
  save: SaveData;
  onClaim: () => void;
  onBack: () => void;
}> = ({ save, onClaim, onBack }) => {
  const check = canClaimDailyReward(save);

  return (
    <PanelShell title="Daily Rewards" subtitle="Works 100% offline using your device calendar date." onBack={onBack}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 mb-5">
        {DAILY_REWARDS.map((r) => {
          const claimed = r.day <= save.dailyStreak && !(check.canClaim && r.day === check.nextDay);
          const isToday = check.canClaim && r.day === check.nextDay;
          return (
            <div
              key={r.day}
              className={`rounded-2xl border p-3.5 text-center ${
                isToday
                  ? 'border-amber-300 bg-amber-400/25 shadow-lg'
                  : claimed
                  ? 'border-emerald-400/50 bg-emerald-500/15'
                  : 'border-white/15 bg-slate-900/90'
              }`}
            >
              <div className="text-xs font-extrabold text-sky-200 mb-2">{r.label}</div>
              <Gift className={`mx-auto mb-2 h-8 w-8 ${isToday ? 'text-amber-300' : claimed ? 'text-emerald-300' : 'text-slate-400'}`} />
              <div className="font-mono-nums text-sm font-black text-white">+{r.coins}</div>
              {r.emoteId && <div className="text-[11px] font-bold text-pink-300 mt-0.5">+ Emote</div>}
              {r.costumeId && <div className="text-[11px] font-bold text-amber-200 mt-0.5">+ Chef Suit</div>}
              {r.headId && <div className="text-[11px] font-bold text-yellow-300 mt-0.5">+ Crown</div>}
              {claimed && <div className="mt-2 text-[11px] font-black text-emerald-300">Claimed</div>}
            </div>
          );
        })}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onClaim}
          disabled={!check.canClaim}
          className="btn-arcade rounded-2xl bg-amber-400 px-8 py-3.5 font-display text-xl font-black text-slate-950 shadow-xl disabled:opacity-45"
        >
          {check.canClaim ? `Claim Day ${check.nextDay} Reward!` : 'Already Claimed Today — Come Back Tomorrow!'}
        </button>
      </div>
    </PanelShell>
  );
};

export const AchievementsScreen: React.FC<{
  save: SaveData;
  onBack: () => void;
}> = ({ save, onBack }) => (
  <PanelShell title="Achievements" subtitle={`${save.achievements.length} of ${ACHIEVEMENTS.length} unlocked`} onBack={onBack}>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {ACHIEVEMENTS.map((a) => {
        const done = save.achievements.includes(a.id);
        const val = a.statKey === 'wins_check' ? save.stats.wins : save.stats[a.statKey];
        const pct = Math.min(100, Math.round((val / a.goal) * 100));
        return (
          <div
            key={a.id}
            className={`rounded-2xl border p-4 ${
              done ? 'border-amber-300 bg-amber-400/15' : 'border-white/15 bg-slate-900/90'
            }`}
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <div className="font-display text-lg font-black text-white">{a.name}</div>
              {done ? <Trophy className="h-5 w-5 shrink-0 text-amber-300" /> : <Lock className="h-4 w-4 shrink-0 text-slate-400" />}
            </div>
            <p className="text-xs text-slate-200 mb-3">{a.description}</p>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800 mb-1.5">
              <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex justify-between text-xs font-bold">
              <span className="font-mono-nums text-sky-200">{Math.min(val, a.goal)} / {a.goal}</span>
              <span className="text-yellow-300">+{a.coinReward} coins{a.unlockCosmetic ? ' + Item' : ''}</span>
            </div>
          </div>
        );
      })}
    </div>
  </PanelShell>
);

export const VotingScreen: React.FC<{
  voting: VotingState;
  roundNumber: number;
  totalRounds: number;
  onVote: (modeId: GameModeId) => void;
}> = ({ voting, roundNumber, totalRounds, onVote }) => {
  const counts: Record<string, number> = {};
  Object.values(voting.votes).forEach((m) => {
    counts[m] = (counts[m] || 0) + 1;
  });

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0C1735]/94 p-4 safe-top safe-bottom">
      <div className="text-center mb-5">
        <div className="text-xs font-extrabold text-amber-300 mb-1">
          Tournament Round {roundNumber} of {totalRounds}
        </div>
        <h2 className="font-display text-3xl font-black text-white">Vote Next Game Mode!</h2>
        <div className="font-mono-nums mt-1 text-lg font-black text-sky-300">
          {Math.ceil(voting.timeRemaining)}s remaining
        </div>
      </div>

      <div className="grid w-full max-w-4xl grid-cols-3 gap-4">
        {voting.options.map((modeId) => {
          const m = GAME_MODE_MAP[modeId];
          const picked = voting.selectedByLocal === modeId;
          const cnt = counts[modeId] || 0;
          return (
            <button
              key={modeId}
              type="button"
              onClick={() => onVote(modeId)}
              className={`btn-arcade flex flex-col justify-between rounded-2xl border-2 p-5 text-left transition-all ${
                picked ? 'border-amber-300 bg-amber-400/20 scale-[1.02]' : 'border-white/15 bg-slate-900/90'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-sky-200 mb-1">{m.shortTag}</div>
                <div className="font-display text-2xl font-black" style={{ color: m.accent }}>{m.name}</div>
                <p className="mt-2 text-xs text-slate-200 leading-relaxed">{m.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
                <span className="font-mono-nums text-sm font-black text-white">{cnt} vote{cnt === 1 ? '' : 's'}</span>
                <span className="text-xs font-extrabold text-amber-300">{picked ? 'Your Pick!' : 'Tap to Vote'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ResultsScreen: React.FC<{
  summary: MatchResultSummary;
  isTournament: boolean;
  tournamentRound: number;
  tournamentTotal: number;
  onNextAction: () => void;
  onReturnMenu: () => void;
}> = ({ summary, isTournament, tournamentRound, tournamentTotal, onNextAction, onReturnMenu }) => {
  const statusBadge = (tag: ParticipantState['statusTag']) => {
    switch (tag) {
      case 'winner':
        return { label: 'WINNER', cls: 'bg-amber-400 text-slate-950' };
      case 'qualified':
        return { label: 'QUALIFIED', cls: 'bg-emerald-500 text-slate-950' };
      case 'survived':
        return { label: 'SURVIVED', cls: 'bg-sky-400 text-slate-950' };
      case 'found':
        return { label: 'FOUND', cls: 'bg-orange-500 text-white' };
      case 'eliminated':
        return { label: 'ELIMINATED', cls: 'bg-rose-600 text-white' };
      default:
        return { label: 'FINISHED', cls: 'bg-white/15 text-sky-100' };
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col bg-[#0C1735]/94 safe-top safe-bottom safe-x">
      <div className="game-scroll mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-4 py-5">
        <div className="text-center mb-4">
          <div className="text-xs font-extrabold text-sky-300 mb-1">
            {summary.modeName}{isTournament ? ` · Round ${tournamentRound} of ${tournamentTotal}` : ''}
          </div>
          {summary.isLastManStandingWin && summary.winnerAnnouncement ? (
            <h2 className="font-display text-3xl sm:text-4xl font-black text-amber-300">
              {summary.winnerAnnouncement}
            </h2>
          ) : (
            <h2 className="font-display text-3xl sm:text-4xl font-black text-amber-300">
              {summary.localRank === 1 ? 'Round #1 Place!' : `Round Placement: #${summary.localRank}`}
            </h2>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-sm font-extrabold">
            <span className="text-yellow-300">+{summary.localCoinsEarned} Coins</span>
            <span className="text-emerald-300">+{summary.localXpEarned} XP</span>
            {summary.leveledUp && <span className="text-pink-300">LEVEL UP!</span>}
          </div>
          {summary.newlyUnlockedAchievements.length > 0 && (
            <div className="mt-2 text-xs font-bold text-amber-200">
              <Sparkles className="inline mr-1 h-4 w-4" /> Unlocked: {summary.newlyUnlockedAchievements.join(', ')}
            </div>
          )}
        </div>

        {/* Real Highlights */}
        <div
          className={`grid gap-2.5 mb-4 ${
            summary.highlights.length <= 2
              ? 'grid-cols-2'
              : summary.highlights.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-4'
          }`}
        >
          {summary.highlights.map((h) => (
            <div key={h.title} className="rounded-2xl border border-white/15 bg-slate-900/90 p-3">
              <div className="text-[11px] font-extrabold" style={{ color: h.accent }}>{h.title}</div>
              <div className="font-display text-base font-black text-white mt-0.5 truncate">{h.playerName}</div>
              <div className="text-[11px] text-slate-300">{h.detail}</div>
            </div>
          ))}
        </div>

        {/* Round Standings (never declares overall tournament champion here!) */}
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 overflow-hidden mb-5">
          {summary.participants.map((p) => {
            const badge = statusBadge(p.statusTag);
            return (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 last:border-b-0 ${
                  p.isLocal ? 'bg-amber-400/20' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-nums w-7 text-sm font-black text-amber-300">#{p.rank}</span>
                  <span className="truncate text-sm font-extrabold text-white">
                    {p.name}{p.team === 0 ? ' (Red)' : p.team === 1 ? ' (Blue)' : ''}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-black tracking-wide ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="font-mono-nums flex items-center gap-3 text-xs text-sky-200">
                  {summary.modeId === GameModeId.CRAZY_RACE && p.finished ? (
                    <span className="text-emerald-300">{p.finishTime.toFixed(1)}s</span>
                  ) : summary.modeId === GameModeId.COIN_RUSH ? (
                    <span className="text-amber-300">{p.coinsCollected} coins</span>
                  ) : (
                    <span>{Math.round(p.roundScore)} score</span>
                  )}
                  <span className="font-black text-emerald-300">+{p.roundPointsEarned} pts</span>
                  {isTournament && (
                    <span className="font-black text-amber-300">{p.tournamentPoints} total</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onNextAction}
            className="btn-arcade rounded-2xl bg-[#FF6B35] px-8 py-3 font-display text-lg font-black text-white shadow-lg"
          >
            {isTournament
              ? tournamentRound < tournamentTotal
                ? 'Continue'
                : 'Continue to Final Standings'
              : 'Play Again'}
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="btn-arcade rounded-2xl bg-white/15 px-6 py-3 font-display text-lg font-black text-white"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

export const TournamentFinalScreen: React.FC<{
  standings: ParticipantState[];
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}> = ({ standings, onPlayAgain, onReturnMenu }) => {
  // Official 3-tier tiebreaker: totalPoints -> roundVictories -> bestPlacement
  const sorted = [...standings].sort((a, b) => {
    if (b.tournamentPoints !== a.tournamentPoints) return b.tournamentPoints - a.tournamentPoints;
    if (b.roundVictories !== a.roundVictories) return b.roundVictories - a.roundVictories;
    return a.bestPlacement - b.bestPlacement;
  });
  const champ = sorted[0];

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0C1735]/96 p-4 safe-top safe-bottom safe-x">
      <div className="game-scroll flex w-full max-w-3xl flex-col items-center overflow-y-auto py-3">
        <div className="animate-float-soft mb-1">
          <Crown className="h-14 w-14 text-amber-300" />
        </div>
        <div className="text-xs font-extrabold tracking-widest text-sky-300 uppercase mb-1">
          5-Round Tournament Champion
        </div>
        <h2
          className="animate-pop-in font-display text-4xl sm:text-5xl font-black text-amber-300 mb-1"
          style={{ textShadow: '0 4px 0 #0F172A' }}
        >
          {champ?.name ?? 'Champion'}
        </h2>
        {champ && (
          <div className="mb-4 text-xs font-bold text-emerald-300">
            {champ.tournamentPoints} Total Points · {champ.roundVictories} Round Win{champ.roundVictories === 1 ? '' : 's'} · Best Rank #{champ.bestPlacement}
          </div>
        )}

        <div className="w-full rounded-2xl border border-white/15 bg-slate-900/90 overflow-hidden mb-5">
          {sorted.map((p, i) => (
            <div
              key={p.id}
              className={`border-b border-white/10 last:border-b-0 px-4 py-2.5 ${
                i === 0 ? 'bg-amber-400/20' : p.isLocal ? 'bg-sky-500/15' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-nums w-7 text-sm font-black text-amber-300">#{i + 1}</span>
                  <span className="font-extrabold text-white">{p.name}</span>
                  <span className="text-[11px] font-bold text-sky-300">
                    ({p.roundVictories}W · Best #{p.bestPlacement === 99 ? p.rank : p.bestPlacement})
                  </span>
                </div>
                <span className="font-mono-nums text-sm font-black text-amber-300">{p.tournamentPoints} pts</span>
              </div>
              {p.roundHistory.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 pl-9">
                  {p.roundHistory.map((h) => (
                    <span
                      key={`${p.id}_r${h.round}`}
                      className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-100"
                    >
                      R{h.round}: #{h.rank} (+{h.pointsEarned})
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="btn-arcade rounded-2xl bg-[#FF6B35] px-6 py-3 font-display text-lg font-black text-white"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="btn-arcade rounded-2xl bg-white/15 px-6 py-3 font-display text-lg font-black text-white"
          >
            Return to Menu
          </button>
        </div>
      </div>
    </div>
  );
};
