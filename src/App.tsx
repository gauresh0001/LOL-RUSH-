import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Coins,
  Gift,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import {
  AbilityId,
  AppScreen,
  CosmeticLoadout,
  DifficultyLevel,
  EmoteId,
  GameModeId,
  LanStatus,
  MatchHudSnapshot,
  MatchResultSummary,
  ParticipantState,
  PlayerSettings,
  RoundHistoryEntry,
  SaveData,
  ShopItemDef,
  VotingState,
} from './types/game';
import { GAME_MODES, TRANSLATIONS } from './data/catalog';
import {
  applyXpAndAchievements,
  canClaimDailyReward,
  claimDailyReward,
  createDefaultSave,
  flushPendingSave,
  loadSaveData,
  persistSaveData,
} from './storage/saveSystem';
import { soundEngine } from './audio/soundEngine';
import { lanBridge } from './multiplayer/lanBridge';
import { LolRushEngine } from './game/engine';
import { TouchControls } from './components/TouchControls';
import { EmoteWheel } from './components/EmoteWheel';
import {
  AchievementsScreen,
  DailyRewardsScreen,
  LocalPlayScreen,
  PlaySelectScreen,
  ProfileScreen,
  ResultsScreen,
  SettingsScreen,
  ShopAndCustomizeScreen,
  TournamentFinalScreen,
  VotingScreen,
} from './components/Menus';

function pickThreeRandomModes(exclude?: GameModeId): GameModeId[] {
  const pool = GAME_MODES.map((m) => m.id).filter((id) => id !== exclude);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<LolRushEngine | null>(null);
  const dragPointerRef = useRef<{ id: number; lastX: number } | null>(null);

  const [save, setSave] = useState<SaveData>(createDefaultSave);
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<AppScreen>(AppScreen.MENU);
  const screenRef = useRef<AppScreen>(screen);
  screenRef.current = screen;

  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [abilityId, setAbilityId] = useState<AbilityId>(AbilityId.SHOCKWAVE);
  const [hud, setHud] = useState<MatchHudSnapshot | null>(null);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [lanStatus, setLanStatus] = useState<LanStatus>(lanBridge.getStatus());

  const [lastResult, setLastResult] = useState<MatchResultSummary | null>(null);
  const [isTournament, setIsTournament] = useState(false);
  const isTournamentRef = useRef(false);
  isTournamentRef.current = isTournament;
  const [tournamentRound, setTournamentRound] = useState(1);
  const tournamentRoundRef = useRef(1);
  tournamentRoundRef.current = tournamentRound;
  const [tournamentTotal] = useState(5);
  const [tournamentPoints, setTournamentPoints] = useState<Record<string, number>>({});
  const [tournamentRecords, setTournamentRecords] = useState<
    Record<string, { points: number; victories: number; bestPlacement: number; history: RoundHistoryEntry[] }>
  >({});
  const [tournamentFalls, setTournamentFalls] = useState(0);
  const tournamentFallsRef = useRef(0);
  tournamentFallsRef.current = tournamentFalls;
  const [tournamentStandings, setTournamentStandings] = useState<ParticipantState[]>([]);
  const [voting, setVoting] = useState<VotingState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [splashStage, setSplashStage] = useState<'studio' | 'game' | 'done'>('studio');
  const [pauseOpen, setPauseOpen] = useState(false);
  const [heroQuip, setHeroQuip] = useState<string | null>(null);
  const [activeMatchMode, setActiveMatchMode] = useState<GameModeId>(GameModeId.CRAZY_RACE);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const voteStartTimerRef = useRef<number | null>(null);

  // Brief landscape splash sequence (tap anytime to skip)
  useEffect(() => {
    if (splashStage === 'studio') {
      const t = window.setTimeout(() => setSplashStage('game'), 2200);
      return () => window.clearTimeout(t);
    }
    if (splashStage === 'game') {
      const t = window.setTimeout(() => setSplashStage('done'), 1150);
      return () => window.clearTimeout(t);
    }
  }, [splashStage]);

  // Request landscape orientation lock where supported (Android native manifest enforces it permanently)
  const tryLockLandscape = useCallback(() => {
    try {
      const orient = window.screen?.orientation as unknown as { lock?: (mode: string) => Promise<void> } | undefined;
      if (orient?.lock) {
        orient.lock('landscape-primary').catch(() => {});
      }
    } catch {
      // ignore unsupported desktop browsers
    }
  }, []);

  useEffect(() => {
    tryLockLandscape();
  }, [tryLockLandscape]);

  // Flush debounced IndexedDB writes when Android backgrounds or closes the WebView
  useEffect(() => {
    const flushNow = () => {
      void flushPendingSave();
    };
    const onVis = () => {
      if (document.hidden) flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVis);
      flushNow();
    };
  }, []);

  // Track window/visualViewport dimensions for native landscape vs. 16:9 portrait preview stage
  useEffect(() => {
    const syncViewport = () => {
      const vv = window.visualViewport;
      const w = Math.max(1, Math.round(vv?.width || window.innerWidth));
      const h = Math.max(1, Math.round(vv?.height || window.innerHeight));
      setViewport((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      engineRef.current?.refreshLayout();
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  const isPortraitViewport = viewport.w < viewport.h;
  const stageW = isPortraitViewport ? viewport.w : viewport.w;
  const stageH = isPortraitViewport ? Math.min(viewport.h, Math.round((viewport.w * 9) / 16)) : viewport.h;
  // In portrait browser preview, render UI inside a true 16:9 960x540 landscape reference scaled to fit cleanly
  const uiVirtualW = 960;
  const uiVirtualH = 540;
  const uiScale = isPortraitViewport ? stageW / uiVirtualW : 1;

  useEffect(() => {
    engineRef.current?.refreshLayout();
  }, [stageW, stageH, isPortraitViewport]);

  const requestFullscreenLandscape = useCallback(() => {
    try {
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen().catch(() => {});
      }
    } catch {
      // ignore unsupported browsers
    }
    tryLockLandscape();
  }, [tryLockLandscape]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  // Load persisted IndexedDB save on boot
  useEffect(() => {
    loadSaveData().then((loaded) => {
      setSave(loaded);
      saveRef.current = loaded;
      soundEngine.applySettings(loaded.settings);
      if (engineRef.current) {
        engineRef.current.applySettings(loaded.settings);
        engineRef.current.setProfile(loaded.playerId, loaded.playerName, loaded.loadout);
      }
    });
  }, []);

  // Subscribe to LAN status
  useEffect(() => lanBridge.subscribeStatus(setLanStatus), []);

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new LolRushEngine(el, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnded: (summary) => {
        const local = summary.participants.find((p) => p.isLocal);
        const curFalls = tournamentFallsRef.current + (local?.falls ?? 0);
        setTournamentFalls(curFalls);

        const nextPts: Record<string, number> = {};
        const nextRecs: Record<
          string,
          { points: number; victories: number; bestPlacement: number; history: RoundHistoryEntry[] }
        > = {};
        summary.participants.forEach((p) => {
          nextPts[p.id] = p.tournamentPoints;
          nextRecs[p.id] = {
            points: p.tournamentPoints,
            victories: p.roundVictories,
            bestPlacement: p.bestPlacement,
            history: [...p.roundHistory],
          };
        });
        setTournamentPoints(nextPts);
        setTournamentRecords(nextRecs);

        // Rank with official 3-tier tiebreaker: Points -> Round Victories -> Best Placement
        const rankedStandings = [...summary.participants].sort((a, b) => {
          if (b.tournamentPoints !== a.tournamentPoints) return b.tournamentPoints - a.tournamentPoints;
          if (b.roundVictories !== a.roundVictories) return b.roundVictories - a.roundVictories;
          return a.bestPlacement - b.bestPlacement;
        });
        setTournamentStandings(rankedStandings);

        if (isTournamentRef.current && tournamentRoundRef.current >= 5 && lanBridge.getStatus().role === 'host') {
          lanBridge.sendPacket({
            type: 'tournament_standings',
            standings: rankedStandings.map((p) => ({
              id: p.id,
              name: p.name,
              tournamentPoints: p.tournamentPoints,
              roundVictories: p.roundVictories,
              bestPlacement: p.bestPlacement,
            })),
            ts: Date.now(),
          });
        }

        const wonTournament =
          isTournamentRef.current &&
          tournamentRoundRef.current >= 5 &&
          rankedStandings[0]?.isLocal;

        setSave((prev) => {
          const stats = {
            ...prev.stats,
            matchesPlayed: prev.stats.matchesPlayed + 1,
            wins: prev.stats.wins + (summary.localRank === 1 ? 1 : 0),
            eliminations: prev.stats.eliminations + (local?.eliminations ?? 0),
            falls: prev.stats.falls + (local?.falls ?? 0),
            coinsCollected: prev.stats.coinsCollected + (local?.coinsCollected ?? 0),
            tournamentsWon: prev.stats.tournamentsWon + (wonTournament ? 1 : 0),
            perfectTournaments: prev.stats.perfectTournaments + (wonTournament && curFalls === 0 ? 1 : 0),
          };
          const res = applyXpAndAchievements({ ...prev, stats }, summary.localXpEarned, summary.localCoinsEarned);
          saveRef.current = res.updated;
          persistSaveData(res.updated);
          setLastResult({
            ...summary,
            leveledUp: res.leveledUp,
            newlyUnlockedAchievements: res.newlyUnlocked,
          });
          return res.updated;
        });
        setScreen(AppScreen.RESULTS);
      },
      onLocalJump: () => {
        updateSave((prev) => ({
          ...prev,
          stats: { ...prev.stats, jumps: prev.stats.jumps + 1 },
        }));
      },
      onLocalSlapHit: () => {
        updateSave((prev) => ({
          ...prev,
          stats: { ...prev.stats, slapsLanded: prev.stats.slapsLanded + 1 },
        }));
      },
      onLocalChaosSurvived: () => {
        updateSave((prev) => ({
          ...prev,
          stats: { ...prev.stats, chaosSurvived: prev.stats.chaosSurvived + 1 },
        }));
      },
    });

    engineRef.current = engine;
    const s = saveRef.current;
    engine.applySettings(s.settings);
    engine.setProfile(s.playerId, s.playerName, s.loadout);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateSave]);

  // Cancel any pending voting transition timer only if the app unmounts
  useEffect(() => {
    return () => {
      if (voteStartTimerRef.current !== null) {
        window.clearTimeout(voteStartTimerRef.current);
        voteStartTimerRef.current = null;
      }
    };
  }, []);

  // Voting countdown timer
  useEffect(() => {
    if (screen !== AppScreen.VOTING || !voting) return;
    const timer = window.setInterval(() => {
      setVoting((prev) => {
        if (!prev) return null;
        if (prev.timeRemaining <= 1) {
          // Pick winner (random tie break)
          const counts: Record<string, number> = {};
          Object.values(prev.votes).forEach((m) => {
            counts[m] = (counts[m] || 0) + 1;
          });
          let max = -1;
          let winners: GameModeId[] = [];
          for (const opt of prev.options) {
            const c = counts[opt] || 0;
            if (c > max) {
              max = c;
              winners = [opt];
            } else if (c === max) {
              winners.push(opt);
            }
          }
          const chosen = winners[Math.floor(Math.random() * winners.length)] || prev.options[0];
          if (voteStartTimerRef.current !== null) window.clearTimeout(voteStartTimerRef.current);
          voteStartTimerRef.current = window.setTimeout(() => {
            voteStartTimerRef.current = null;
            if (screenRef.current !== AppScreen.VOTING) return;
            setActiveMatchMode(chosen);
            engineRef.current?.startMatch(chosen, {
              botCount: 5,
              difficulty,
              tournamentRound,
              tournamentTotal,
              existingPoints: tournamentPoints,
              existingRecords: tournamentRecords,
            });
            setScreen(AppScreen.MATCH_PLAY);
          }, 120);
          return null;
        }
        return { ...prev, timeRemaining: prev.timeRemaining - 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, voting, difficulty, tournamentRound, tournamentTotal, tournamentPoints, tournamentRecords]);

  const openMenu = () => {
    soundEngine.click();
    setPauseOpen(false);
    setEmoteWheelOpen(false);
    engineRef.current?.setPaused(false);
    setScreen(AppScreen.MENU);
    engineRef.current?.loadMenuScene();
  };

  const startQuickMode = (modeId: GameModeId) => {
    soundEngine.click();
    setPauseOpen(false);
    setActiveMatchMode(modeId);
    setIsTournament(false);
    setTournamentRound(0);
    setTournamentPoints({});
    setTournamentRecords({});
    setTournamentFalls(0);
    engineRef.current?.setAbility(abilityId);
    engineRef.current?.startMatch(modeId, { botCount: 5, difficulty });
    setScreen(AppScreen.MATCH_PLAY);
  };

  const startTournament = () => {
    soundEngine.click();
    setIsTournament(true);
    setTournamentRound(1);
    setTournamentPoints({});
    setTournamentRecords({});
    setTournamentFalls(0);
    const options = pickThreeRandomModes();
    const votes: Record<string, GameModeId> = {};
    // AI opponents cast simulated preferences
    for (let i = 0; i < 5; i++) {
      votes[`bot_${i}`] = options[Math.floor(Math.random() * options.length)];
    }
    setVoting({
      options,
      votes,
      timeRemaining: 10,
      selectedByLocal: null,
      winnerMode: null,
    });
    setScreen(AppScreen.VOTING);
  };

  const openLobby = () => {
    soundEngine.click();
    engineRef.current?.loadLobbyScene(6);
    setScreen(AppScreen.LOBBY);
  };

  const handleVote = (modeId: GameModeId) => {
    soundEngine.click();
    setVoting((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        selectedByLocal: modeId,
        votes: { ...prev.votes, [save.playerId]: modeId },
      };
    });
    lanBridge.sendPacket({ type: 'vote', playerId: save.playerId, modeId, ts: Date.now() });
  };

  const handleNextAfterResults = () => {
    soundEngine.click();
    if (isTournament) {
      if (tournamentRound < tournamentTotal) {
        const nextRound = tournamentRound + 1;
        setTournamentRound(nextRound);
        const options = pickThreeRandomModes(lastResult?.modeId);
        const votes: Record<string, GameModeId> = {};
        for (let i = 0; i < 5; i++) {
          votes[`bot_${i}`] = options[Math.floor(Math.random() * options.length)];
        }
        setVoting({
          options,
          votes,
          timeRemaining: 10,
          selectedByLocal: null,
          winnerMode: null,
        });
        setScreen(AppScreen.VOTING);
      } else {
        setScreen(AppScreen.TOURNAMENT_FINAL);
      }
    } else if (lastResult) {
      startQuickMode(lastResult.modeId);
    } else {
      openMenu();
    }
  };

  const handleBuyItem = (item: ShopItemDef) => {
    soundEngine.click();
    if (save.coins < item.price || item.category === 'emote') return;
    updateSave((prev) => {
      const next: SaveData = { ...prev, coins: prev.coins - item.price };
      if (item.category === 'color') {
        next.ownedColors = [...prev.ownedColors, item.id];
        next.loadout = { ...prev.loadout, colorId: item.id };
      } else if (item.category === 'costume') {
        next.ownedCostumes = [...prev.ownedCostumes, item.id];
        next.loadout = { ...prev.loadout, costumeId: item.id };
      } else if (item.category === 'head') {
        next.ownedHeads = [...prev.ownedHeads, item.id];
        next.loadout = { ...prev.loadout, headId: item.id };
      } else if (item.category === 'body') {
        next.ownedBodies = [...prev.ownedBodies, item.id];
        next.loadout = { ...prev.loadout, bodyId: item.id };
      } else if (item.category === 'face') {
        next.ownedFaces = [...prev.ownedFaces, item.id];
        next.loadout = { ...prev.loadout, faceId: item.id };
      } else if (item.category === 'effect') {
        next.ownedEffects = [...prev.ownedEffects, item.id];
        next.loadout = { ...prev.loadout, effectId: item.id };
      }
      engineRef.current?.setProfile(next.playerId, next.playerName, next.loadout);
      return next;
    });
    showToast(`Unlocked ${item.name}!`);
  };

  const handleBuyEmote = (id: EmoteId, price: number) => {
    soundEngine.click();
    if (save.coins < price || save.ownedEmotes.includes(id)) return;
    updateSave((prev) => {
      const equipped =
        prev.loadout.equippedEmotes.length < 8
          ? [...prev.loadout.equippedEmotes, id]
          : prev.loadout.equippedEmotes;
      return {
        ...prev,
        coins: prev.coins - price,
        ownedEmotes: [...prev.ownedEmotes, id],
        loadout: { ...prev.loadout, equippedEmotes: equipped },
      };
    });
    showToast('New Emote unlocked!');
  };

  const handleEquip = (patch: Partial<CosmeticLoadout>) => {
    soundEngine.click();
    updateSave((prev) => {
      const loadout = { ...prev.loadout, ...patch };
      engineRef.current?.setProfile(prev.playerId, prev.playerName, loadout);
      return { ...prev, loadout };
    });
  };

  const handleSettingsChange = (next: PlayerSettings) => {
    engineRef.current?.applySettings(next);
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const handleClaimDaily = () => {
    soundEngine.click();
    const { updated, claimed } = claimDailyReward(saveRef.current);
    if (!claimed) {
      showToast('Already claimed today!');
      return;
    }
    soundEngine.coin();
    setSave(updated);
    saveRef.current = updated;
    persistSaveData(updated);
    showToast(`Claimed Day ${claimed.day}: +${claimed.coins} Coins!`);
  };

  const labels = TRANSLATIONS[save.settings.language] || TRANSLATIONS.en;
  const dailyAvailable = canClaimDailyReward(save).canClaim;

  const isPlayable = screen === AppScreen.MATCH_PLAY || screen === AppScreen.LOBBY;

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${
        isPortraitViewport ? 'flex flex-col items-center justify-center bg-[#070D20]' : 'bg-[#0F1B3D]'
      }`}
    >
      {/* Permanent Landscape Stage: 100% full-bleed on landscape devices; crisp 16:9 viewport in portrait previews */}
      <div
        className={`relative overflow-hidden bg-[#0F1B3D] ${
          isPortraitViewport ? 'shadow-2xl ring-1 ring-white/15' : 'h-full w-full'
        }`}
        style={isPortraitViewport ? { width: stageW, height: stageH } : undefined}
        onPointerDown={(e) => {
          soundEngine.unlock();
          tryLockLandscape();
          if (splashStage !== 'done') return;
          if (screen === AppScreen.MENU) {
            const quip = engineRef.current?.handleHeroTap(e.clientX, e.clientY);
            if (quip) {
              setHeroQuip(quip);
              window.setTimeout(() => {
                setHeroQuip((cur) => (cur === quip ? null : cur));
              }, 1800);
            }
            return;
          }
          if (screen === AppScreen.MATCH_PLAY || screen === AppScreen.LOBBY || screen === AppScreen.CUSTOMIZE) {
            dragPointerRef.current = { id: e.pointerId, lastX: e.clientX };
          }
        }}
        onPointerMove={(e) => {
          if (dragPointerRef.current && dragPointerRef.current.id === e.pointerId) {
            const dx = e.clientX - dragPointerRef.current.lastX;
            dragPointerRef.current.lastX = e.clientX;
            engineRef.current?.adjustCameraYaw(dx * 0.0085);
          }
        }}
        onPointerUp={(e) => {
          if (dragPointerRef.current?.id === e.pointerId) dragPointerRef.current = null;
        }}
        onPointerCancel={() => {
          dragPointerRef.current = null;
        }}
      >
        {/* Isolated WebGL Canvas Container */}
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />

        {/* Landscape UI Containing Block (anchors all fixed overlays inside the landscape stage) */}
        <div
          className="landscape-stage pointer-events-none absolute top-0 left-0"
          style={
            isPortraitViewport
              ? {
                  width: uiVirtualW,
                  height: uiVirtualH,
                  transform: `scale(${uiScale})`,
                  transformOrigin: 'top left',
                }
              : { width: '100%', height: '100%' }
          }
        >

      {/* LANDSCAPE SPLASH SEQUENCE */}
      {splashStage !== 'done' && (
        <div
          onClick={() => setSplashStage(splashStage === 'studio' ? 'game' : 'done')}
          className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1430] via-[#13265A] to-[#0B1430] p-6 safe-top safe-bottom safe-x"
        >
          {splashStage === 'studio' ? (
            <div className="animate-pop-in text-center">
              <div className="font-display text-5xl sm:text-6xl font-black tracking-wide text-white" style={{ textShadow: '0 6px 0 #0A1128' }}>
                GAURESH <span className="text-amber-300">GAMES</span>
              </div>
              <div className="mt-3 text-lg sm:text-xl font-black tracking-[0.35em] text-sky-200 uppercase">
                PRESENT
              </div>
            </div>
          ) : (
            <div className="animate-pop-in flex flex-col items-center text-center">
              <h1
                className="font-display text-6xl sm:text-7xl font-black tracking-tight text-white"
                style={{ textShadow: '0 7px 0 #0F1B3D' }}
              >
                LOL <span className="text-amber-300">RUSH!</span>
              </h1>
              <p className="mt-1 text-sm font-bold text-sky-200">
                Play With Friends. Laugh. Fall. Repeat!
              </p>
              <div className="mt-6 h-3 w-64 max-w-[70vw] overflow-hidden rounded-full bg-white/15 p-0.5">
                <div className="animate-splash-bar h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500" />
              </div>
              <div className="mt-2 text-[11px] font-bold text-sky-200/80">Tap anywhere to continue</div>
            </div>
          )}
        </div>
      )}

      {/* CLEAN LANDSCAPE MAIN MENU OVERLAY */}
      {splashStage === 'done' && screen === AppScreen.MENU && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-2.5 safe-top safe-bottom safe-x">
          {/* TOP BAR: Profile (Left) · Logo (Center) · Coins + Settings (Right) */}
          <div className="flex items-start justify-between gap-3">
            {/* Top Left: Profile Icon, Player Name, Level */}
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setScreen(AppScreen.PROFILE);
              }}
              className="pointer-events-auto btn-arcade flex items-center gap-2.5 rounded-2xl bg-[#0C1735]/80 px-3 py-1.5 text-left shadow-lg"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow">
                <User className="h-5 w-5" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="max-w-[130px] truncate text-sm font-black text-white">{save.playerName}</div>
                <div className="text-[11px] font-bold text-amber-300">Level {save.level}</div>
              </div>
            </button>

            {/* Upper-Center: Clean Party Logo */}
            <div className="animate-float-soft block text-center">
              <h1
                className="font-display text-3xl md:text-4xl font-black tracking-tight text-white leading-none"
                style={{ textShadow: '0 4px 0 #0F1B3D, 0 8px 18px rgba(15,27,61,0.45)' }}
              >
                LOL <span className="text-amber-300">RUSH!</span>
              </h1>
            </div>

            {/* Top Right: Coin Balance + Settings Icon */}
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="font-mono-nums flex items-center gap-1.5 rounded-2xl bg-[#0C1735]/80 px-3.5 py-2 text-sm font-black text-amber-300 shadow-lg">
                <Coins className="h-4 w-4 text-amber-300" />
                <span>{save.coins}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setScreen(AppScreen.SETTINGS);
                }}
                className="btn-arcade flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0C1735]/80 text-white shadow-lg"
                aria-label="Settings"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* CENTER: Unobstructed 3D Hero Character + Tap Reaction Quip */}
          <div className="flex flex-1 flex-col items-center justify-end pb-1.5">
            {heroQuip && (
              <div className="animate-pop-in mb-2 rounded-2xl bg-white px-4 py-1.5 text-sm font-black text-slate-950 shadow-xl">
                {heroQuip}
              </div>
            )}
            <div className="mb-1 text-[11px] font-bold text-white/90" style={{ textShadow: '0 1px 4px rgba(15,27,61,0.85)' }}>
              Tap character for a surprise!
            </div>

            {/* TWO LARGE PRIMARY GAMEPLAY BUTTONS */}
            <div className="pointer-events-auto flex items-center justify-center gap-3.5 w-full max-w-lg">
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setScreen(AppScreen.PLAY_SELECT);
                }}
                className="btn-arcade flex flex-1 items-center justify-center gap-2.5 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-400 to-emerald-500 px-6 py-3.5 font-display text-2xl font-black text-slate-950 shadow-xl whitespace-nowrap"
              >
                <Play className="h-6 w-6 fill-current" />
                <span>PLAY</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setScreen(AppScreen.LOCAL_PLAY);
                }}
                className="btn-arcade flex flex-1 items-center justify-center gap-2.5 rounded-2xl border-b-4 border-blue-900 bg-gradient-to-b from-sky-400 to-blue-500 px-6 py-3.5 font-display text-xl font-black text-white shadow-xl whitespace-nowrap"
              >
                <Wifi className="h-6 w-6" />
                <span>LOCAL PLAY</span>
              </button>
            </div>
          </div>

          {/* BOTTOM SUPPORTING BAR: Shop, Daily Rewards, Achievements, Customize */}
          <div className="pointer-events-auto flex items-center justify-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setScreen(AppScreen.SHOP);
              }}
              className="btn-arcade flex items-center gap-1.5 rounded-xl bg-[#0C1735]/82 px-3.5 py-2 text-xs font-extrabold text-white shadow-md whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              <span>{labels.shop}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setScreen(AppScreen.DAILY_REWARDS);
              }}
              className={`btn-arcade flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-md whitespace-nowrap ${
                dailyAvailable
                  ? 'bg-gradient-to-b from-amber-300 to-amber-400 text-slate-950'
                  : 'bg-[#0C1735]/82 text-white'
              }`}
            >
              <Gift className="h-4 w-4" />
              <span>{labels.daily}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setScreen(AppScreen.ACHIEVEMENTS);
              }}
              className="btn-arcade flex items-center gap-1.5 rounded-xl bg-[#0C1735]/82 px-3.5 py-2 text-xs font-extrabold text-white shadow-md whitespace-nowrap"
            >
              <Award className="h-4 w-4 text-emerald-300" />
              <span>{labels.achievements}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                engineRef.current?.loadCustomizeScene();
                setScreen(AppScreen.CUSTOMIZE);
              }}
              className="btn-arcade flex items-center gap-1.5 rounded-xl bg-[#0C1735]/82 px-3.5 py-2 text-xs font-extrabold text-white shadow-md whitespace-nowrap"
            >
              <Palette className="h-4 w-4 text-pink-400" />
              <span>{labels.customize}</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE MATCH & PARTY LOBBY HUD */}
      {isPlayable && hud && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col items-center gap-2 p-3 safe-top safe-x">
            <div className="flex w-full max-w-5xl items-center justify-between gap-2">
              {/* Left: Mode & Info */}
              <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/20 bg-[#0C1735]/85 px-3.5 py-2 shadow-lg">
                <div>
                  <div className="font-display text-sm font-black text-amber-300 leading-tight">
                    {hud.modeName}
                    {hud.tournamentRound > 0 ? ` · R${hud.tournamentRound}/${hud.tournamentTotal}` : ''}
                  </div>
                  <div className="text-[11px] text-sky-100 leading-tight">
                    {hud.isLobby
                      ? `${hud.lobbyPlayers.length} players in plaza`
                      : hud.modeId === GameModeId.TEAM_BATTLE
                      ? `Red ${hud.teamScores[0]} — Blue ${hud.teamScores[1]}`
                      : hud.modeId === GameModeId.CRAZY_RACE
                      ? `Rank #${hud.playerRank}/${hud.totalPlayers} · ${hud.qualifiedCount}/${hud.aliveCount} Qualified`
                      : hud.modeId === GameModeId.COIN_RUSH
                      ? `Rank #${hud.playerRank}/${hud.totalPlayers} · ${hud.localScore} Coins`
                      : `Alive ${hud.aliveCount}/${hud.totalPlayers} · Score ${hud.localScore}`}
                  </div>
                </div>
              </div>

              {/* Center: Timer */}
              {!hud.isLobby && (
                <div className="font-mono-nums rounded-2xl border border-white/25 bg-[#0C1735]/90 px-4 py-2 text-2xl font-black text-white shadow-lg">
                  {Math.ceil(hud.timeRemaining)}s
                </div>
              )}

              {/* Right: Exit / Lobby Start */}
              <div className="pointer-events-auto flex items-center gap-2">
                {hud.isLobby && (
                  <button
                    type="button"
                    onClick={startTournament}
                    className="btn-arcade flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-lg"
                  >
                    <Play className="h-4 w-4 fill-current" /> Start Match
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    engineRef.current?.setPaused(true);
                    setPauseOpen(true);
                  }}
                  className="btn-arcade flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#0C1735]/85 text-white shadow-lg"
                  aria-label="Pause"
                >
                  <Pause className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Chaos Moment Banner */}
            {hud.activeChaos && (
              <div
                className="rounded-xl px-4 py-1.5 text-center text-sm font-black text-slate-950 shadow-xl"
                style={{ backgroundColor: hud.activeChaos.color }}
              >
                CHAOS: {hud.activeChaos.name} ({Math.ceil(hud.activeChaos.remaining)}s)
              </div>
            )}

            {/* Bomb warning */}
            {hud.localHasBomb && !hud.localEliminated && (
              <div className="rounded-xl bg-rose-600 px-4 py-1.5 text-sm font-black text-white shadow-xl">
                YOU HAVE THE BOMB! Pass it in {hud.bombTimer.toFixed(1)}s!
              </div>
            )}

            {/* Event feed */}
            {hud.eventFeed && (
              <div className="rounded-xl bg-slate-950/80 px-4 py-1 text-xs font-extrabold text-amber-200 border border-white/15">
                {hud.eventFeed}
              </div>
            )}
          </div>

          {/* Lobby Player List Strip */}
          {hud.isLobby && (
            <div className="pointer-events-none fixed left-3 top-20 z-20 hidden w-48 rounded-2xl border border-white/15 bg-[#0C1735]/82 p-3 sm:block">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300 mb-2">
                <Users className="h-3.5 w-3.5" /> Players ({hud.lobbyPlayers.length})
              </div>
              <div className="space-y-1">
                {hud.lobbyPlayers.map((p) => (
                  <div key={p.id} className="truncate text-xs font-bold text-white">
                    {p.isHost ? '★ ' : ''}{p.name}
                    {p.isBot ? <span className="text-sky-300"> (AI)</span> : null}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Match Countdown */}
          {hud.phase === 'countdown' && !hud.isLobby && (
            <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/25">
              <div
                className="font-display text-8xl font-black text-amber-300"
                style={{ textShadow: '0 8px 0 #0F1B3D' }}
              >
                {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
              </div>
              <p className="mt-3 max-w-md rounded-xl bg-[#0C1735]/90 px-4 py-2 text-center text-sm font-bold text-white">
                {hud.instructions}
              </p>
            </div>
          )}

          {/* Qualified notice (local player finished while race continues!) */}
          {hud.localQualified && !hud.isLobby && hud.phase === 'playing' && (
            <div className="pointer-events-none fixed top-24 inset-x-0 z-20 flex justify-center">
              <div className="animate-pop-in rounded-2xl bg-emerald-500 px-5 py-2 text-sm font-black text-slate-950 shadow-xl">
                QUALIFIED (#{hud.localQualificationOrder})! Waiting for remaining racers ({hud.qualifiedCount}/{hud.aliveCount})
              </div>
            </div>
          )}

          {/* Last Man Standing Winner Announcement */}
          {hud.phase === 'winner' && hud.winnerBanner && (
            <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/35">
              <div className="animate-pop-in rounded-3xl border-4 border-amber-300 bg-[#0C1735]/95 px-8 py-5 text-center shadow-2xl">
                <div className="text-xs font-extrabold tracking-widest text-amber-300 uppercase mb-1">
                  Last Man Standing Champion
                </div>
                <div className="font-display text-4xl sm:text-5xl font-black text-white">
                  {hud.winnerBanner}
                </div>
              </div>
            </div>
          )}

          {/* Eliminated notice */}
          {hud.localEliminated && !hud.isLobby && hud.phase === 'playing' && (
            <div className="pointer-events-none fixed top-24 inset-x-0 z-20 flex justify-center">
              <div className="rounded-2xl bg-rose-600/95 px-5 py-2 text-sm font-black text-white shadow-xl">
                Eliminated! Spectating remaining players ({hud.aliveCount} left)
              </div>
            </div>
          )}

          {/* Touch Controls */}
          <TouchControls
            handedness={save.settings.handedness}
            buttonScale={save.settings.buttonScale}
            abilityId={hud.abilityId}
            abilityCooldown={hud.abilityCooldown}
            abilityMaxCooldown={hud.abilityMaxCooldown}
            slapCooldown={hud.slapCooldown}
            slapMaxCooldown={hud.slapMaxCooldown}
            onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
            onJump={() => engineRef.current?.triggerJump()}
            onSprint={(h) => engineRef.current?.setSprint(h)}
            onSlap={() => engineRef.current?.triggerSlap()}
            onAbility={() => engineRef.current?.triggerAbility()}
            onOpenEmotes={() => {
              soundEngine.click();
              setEmoteWheelOpen(true);
            }}
          />

          {/* Subtle desktop keyboard legend */}
          <div className="pointer-events-none fixed bottom-2 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg bg-[#0C1735]/75 px-3 py-1 text-[11px] font-bold text-sky-100 md:block">
            WASD Move · Space Jump · Shift Run · E Slap · Q Power · 1–6 Emotes
          </div>
        </>
      )}

      {/* EMOTE WHEEL */}
      {emoteWheelOpen && (
        <EmoteWheel
          equippedEmotes={save.loadout.equippedEmotes}
          onSelect={(em) => engineRef.current?.triggerEmote(em)}
          onClose={() => setEmoteWheelOpen(false)}
        />
      )}

      {/* SUB-SCREENS */}
      {screen === AppScreen.PLAY_SELECT && (
        <PlaySelectScreen
          difficulty={difficulty}
          abilityId={abilityId}
          onChangeDifficulty={setDifficulty}
          onChangeAbility={(ab) => {
            setAbilityId(ab);
            engineRef.current?.setAbility(ab);
          }}
          onStartQuickMode={startQuickMode}
          onStartTournament={startTournament}
          onOpenBotLobby={openLobby}
          onBack={openMenu}
        />
      )}

      {screen === AppScreen.LOCAL_PLAY && (
        <LocalPlayScreen
          save={save}
          lan={lanStatus}
          onHost={() => lanBridge.hostGame(save.playerId, save.playerName, save.loadout)}
          onScan={() => lanBridge.scanForHosts()}
          onJoinCode={(code) => lanBridge.joinByCode(code, save.playerId, save.playerName, save.loadout)}
          onOpenHotspotSettings={() => lanBridge.openHotspotSettings()}
          onEnterLobby={openLobby}
          onLeave={() => lanBridge.leaveSession()}
          onKick={(pid) => lanBridge.kickPlayer(pid)}
          onBack={openMenu}
        />
      )}

      {screen === AppScreen.PROFILE && (
        <ProfileScreen
          save={save}
          onUpdateName={(name) => {
            updateSave((prev) => {
              engineRef.current?.setProfile(prev.playerId, name, prev.loadout);
              return { ...prev, playerName: name };
            });
            showToast('Profile name saved!');
          }}
          onBack={openMenu}
        />
      )}

      {screen === AppScreen.SETTINGS && (
        <SettingsScreen settings={save.settings} onChange={handleSettingsChange} onBack={openMenu} />
      )}

      {screen === AppScreen.SHOP && (
        <ShopAndCustomizeScreen
          mode="shop"
          save={save}
          onBuy={handleBuyItem}
          onBuyEmote={handleBuyEmote}
          onEquip={handleEquip}
          onPreviewEmote={(em) => engineRef.current?.triggerEmote(em)}
          onBack={openMenu}
        />
      )}

      {screen === AppScreen.CUSTOMIZE && (
        <ShopAndCustomizeScreen
          mode="customize"
          save={save}
          onBuy={handleBuyItem}
          onBuyEmote={handleBuyEmote}
          onEquip={handleEquip}
          onPreviewEmote={(em) => engineRef.current?.triggerEmote(em)}
          onBack={openMenu}
        />
      )}

      {screen === AppScreen.DAILY_REWARDS && (
        <DailyRewardsScreen save={save} onClaim={handleClaimDaily} onBack={openMenu} />
      )}

      {screen === AppScreen.ACHIEVEMENTS && <AchievementsScreen save={save} onBack={openMenu} />}

      {screen === AppScreen.VOTING && voting && (
        <VotingScreen
          voting={voting}
          roundNumber={tournamentRound}
          totalRounds={tournamentTotal}
          onVote={handleVote}
        />
      )}

      {screen === AppScreen.RESULTS && lastResult && (
        <ResultsScreen
          summary={lastResult}
          isTournament={isTournament}
          tournamentRound={tournamentRound}
          tournamentTotal={tournamentTotal}
          onNextAction={handleNextAfterResults}
          onReturnMenu={openMenu}
        />
      )}

      {screen === AppScreen.TOURNAMENT_FINAL && (
        <TournamentFinalScreen
          standings={tournamentStandings}
          onPlayAgain={startTournament}
          onReturnMenu={openMenu}
        />
      )}

      {/* LANDSCAPE PAUSE MENU */}
      {pauseOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 safe-top safe-bottom safe-x"
          role="dialog"
          aria-label="Pause Menu"
        >
          <div className="animate-pop-in w-full max-w-md rounded-3xl border border-white/20 bg-[#0C1735]/96 p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-black text-amber-300 mb-1">Paused</h2>
            <p className="text-xs font-semibold text-sky-200 mb-5">
              {hud?.modeName ?? 'LOL RUSH!'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  engineRef.current?.setPaused(false);
                  setPauseOpen(false);
                }}
                className="btn-arcade flex items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-emerald-500 py-3 font-display text-lg font-black text-slate-950"
              >
                <Play className="h-5 w-5 fill-current" /> Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setPauseOpen(false);
                  engineRef.current?.setPaused(false);
                  if (screen === AppScreen.LOBBY) openLobby();
                  else if (isTournament) {
                    engineRef.current?.setAbility(abilityId);
                    engineRef.current?.startMatch(activeMatchMode, {
                      botCount: 5,
                      difficulty,
                      tournamentRound,
                      tournamentTotal,
                      existingPoints: tournamentPoints,
                      existingRecords: tournamentRecords,
                    });
                    setScreen(AppScreen.MATCH_PLAY);
                  } else {
                    startQuickMode(activeMatchMode);
                  }
                }}
                className="btn-arcade flex items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 py-3 font-display text-lg font-black text-slate-950"
              >
                <RotateCcw className="h-5 w-5" /> Restart
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setPauseOpen(false);
                  engineRef.current?.setPaused(false);
                  setScreen(AppScreen.SETTINGS);
                }}
                className="btn-arcade flex items-center justify-center gap-2 rounded-2xl bg-white/15 py-3 text-sm font-extrabold text-white"
              >
                <Settings className="h-4 w-4" /> Settings
              </button>
              <button
                type="button"
                onClick={openMenu}
                className="btn-arcade flex items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3 text-sm font-extrabold text-white"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-amber-400 px-5 py-2 text-sm font-black text-slate-950 shadow-2xl">
          <Trophy className="inline mr-1.5 h-4 w-4" />
          {toast}
        </div>
      )}
        </div>
      </div>

      {/* Subtle landscape preview chrome shown ONLY inside portrait browser viewports */}
      {isPortraitViewport && (
        <div className="mt-4 flex flex-col items-center gap-2 px-6 text-center">
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-sky-200 uppercase">
            <RotateCw className="h-4 w-4 text-amber-300" />
            <span>16:9 Landscape View</span>
          </div>
          <p className="max-w-xs text-[11px] font-medium text-sky-200/75">
            Rotate your device horizontally or tap below for full-screen landscape. Android APK locks landscape automatically.
          </p>
          <button
            type="button"
            onClick={requestFullscreenLandscape}
            className="btn-arcade mt-1 rounded-xl border-b-2 border-blue-900 bg-sky-500 px-4 py-2 text-xs font-black text-white shadow-lg"
          >
            Fullscreen Landscape
          </button>
        </div>
      )}
    </div>
  );
}
