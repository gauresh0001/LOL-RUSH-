import { DifficultyLevel, EmoteId, GameModeId, ParticipantState } from '../types/game';
import { ActorBody, ArenaPhysicsData } from '../physics/partyPhysics';
import { EMOTES } from '../data/catalog';

export interface BotIntent {
  moveX: number;
  moveZ: number;
  jump: boolean;
  sprint: boolean;
  slap: boolean;
  ability: boolean;
  emote?: EmoteId;
}

export function computeBotIntent(
  bot: ParticipantState,
  body: ActorBody,
  modeId: GameModeId | 'lobby',
  arena: ArenaPhysicsData,
  allActors: ActorBody[],
  allStates: ParticipantState[],
  difficulty: DifficultyLevel,
  elapsed: number,
  seed: number
): BotIntent {
  const skill = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.78 : 0.56;
  const wobble = Math.sin(elapsed * 2.1 + seed) * (1.2 - skill * 0.65);

  let targetX = 0;
  let targetZ = 0;
  let wantJump = false;
  let wantSprint = skill > 0.75;
  let wantSlap = false;
  let wantAbility = false;

  // Find nearest rival
  let nearest: ActorBody | null = null;
  let nearestDist = 999;
  for (let i = 0; i < allActors.length; i++) {
    const otherState = allStates[i];
    const otherBody = allActors[i];
    if (!otherState || otherState.id === bot.id || otherState.eliminated || otherState.finished) continue;
    const d = Math.hypot(otherBody.x - body.x, otherBody.z - body.z);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = otherBody;
    }
  }

  if (modeId === 'lobby') {
    const ang = elapsed * 0.45 + seed * 1.7;
    targetX = Math.cos(ang) * 7.5;
    targetZ = Math.sin(ang) * 7.5;
    wantJump = Math.sin(elapsed * 2.5 + seed) > 0.92;
    wantSprint = false;
    const emote = Math.sin(elapsed * 0.35 + seed * 3.1) > 0.992 ? EMOTES[Math.floor((elapsed + seed) % EMOTES.length)].id : undefined;
    return directionIntent(body, targetX, targetZ, wantJump, wantSprint, false, false, emote);
  }

  if (modeId === GameModeId.CRAZY_RACE) {
    targetX = Math.sin(elapsed * 1.1 + seed) * 2.6;
    targetZ = arena.finishZ ?? -127;
    // Jump over spinners & gaps
    if (Math.abs(body.z - -14) < 3.2 || Math.abs(body.z - -24) < 3.2) wantJump = Math.random() < 0.08 * skill;
    if (body.z < -36 && body.z > -62 && body.grounded) wantJump = Math.random() < 0.06 * skill;
    wantSprint = true;
    wantSlap = nearestDist < 2.2 && Math.random() < 0.03 * skill;
  } else if (modeId === GameModeId.BOMB_TAG) {
    if (bot.hasBomb && nearest) {
      targetX = nearest.x;
      targetZ = nearest.z;
      wantSprint = true;
      wantSlap = nearestDist < 2.8;
    } else {
      // Run away from bomb holder
      const holderIdx = allStates.findIndex((s) => s.hasBomb && !s.eliminated);
      const holder = holderIdx >= 0 ? allActors[holderIdx] : null;
      if (holder) {
        const dx = body.x - holder.x;
        const dz = body.z - holder.z;
        const len = Math.hypot(dx, dz) || 1;
        targetX = (dx / len) * 14;
        targetZ = (dz / len) * 14;
        wantSprint = len < 9;
      } else {
        targetX = Math.cos(elapsed + seed) * 10;
        targetZ = Math.sin(elapsed + seed) * 10;
      }
      // Keep away from edge
      if (Math.hypot(body.x, body.z) > 15) {
        targetX *= 0.2;
        targetZ *= 0.2;
      }
    }
  } else if (modeId === GameModeId.KING_OF_PLATFORM) {
    targetX = wobble * 2.2;
    targetZ = Math.cos(elapsed * 1.4 + seed) * 2.2;
    if (nearest && nearestDist < 3.1) {
      wantSlap = Math.random() < 0.08 * skill;
      wantAbility = Math.random() < 0.015 * skill;
    }
    wantSprint = Math.hypot(body.x, body.z) > 5.5;
  } else if (modeId === GameModeId.FLOOR_IS_LAVA) {
    // Move toward nearest safe lava tile
    let bestTile: { x: number; z: number } | null = null;
    let bestScore = -999;
    for (const p of arena.platforms) {
      if (!p.isLavaTile || p.tileState === 'gone') continue;
      const dist = Math.hypot(p.x - body.x, p.z - body.z);
      const safety = p.tileState === 'safe' ? 12 : -5;
      const sc = safety - dist * 0.8 + (Math.random() * 1.5);
      if (sc > bestScore) {
        bestScore = sc;
        bestTile = p;
      }
    }
    if (bestTile) {
      targetX = bestTile.x;
      targetZ = bestTile.z;
      const d = Math.hypot(bestTile.x - body.x, bestTile.z - body.z);
      if (d > 2.6 && d < 6.5) wantJump = true;
    }
    wantSprint = true;
  } else if (modeId === GameModeId.LAST_MAN_STANDING || modeId === GameModeId.SURVIVAL_CHAOS) {
    const orbit = elapsed * 0.55 + seed;
    targetX = Math.cos(orbit) * 8.5;
    targetZ = Math.sin(orbit) * 8.5;
    wantJump = Math.sin(elapsed * 3.8 + seed) > 0.72;
    if (nearest && nearestDist < 2.8) wantSlap = Math.random() < 0.05 * skill;
  } else if (modeId === GameModeId.SLAP_ARENA) {
    if (nearest) {
      targetX = nearest.x;
      targetZ = nearest.z;
      wantSlap = nearestDist < 3.0 && Math.random() < 0.11 * skill;
      wantAbility = nearestDist < 4.2 && Math.random() < 0.02 * skill;
    }
    if (Math.hypot(body.x, body.z) > 9.5) {
      targetX = 0;
      targetZ = 0;
    }
  } else if (modeId === GameModeId.HIDE_AND_SEEK) {
    if (bot.isSeeker) {
      // Hunt nearest unfound hider
      let hider: ActorBody | null = null;
      let hd = 999;
      for (let i = 0; i < allActors.length; i++) {
        const st = allStates[i];
        if (!st || st.isSeeker || st.found || st.eliminated) continue;
        const d = Math.hypot(allActors[i].x - body.x, allActors[i].z - body.z);
        if (d < hd) {
          hd = d;
          hider = allActors[i];
        }
      }
      if (hider) {
        targetX = hider.x;
        targetZ = hider.z;
        wantSprint = hd < 14;
        wantSlap = hd < 2.8;
      }
    } else {
      // Hiders tuck behind corners/cottages away from seeker
      const seekerIdx = allStates.findIndex((s) => s.isSeeker);
      const seeker = seekerIdx >= 0 ? allActors[seekerIdx] : null;
      const spotX = Math.cos(seed * 2.1) * 15.5;
      const spotZ = Math.sin(seed * 2.1) * 15.5;
      if (seeker && Math.hypot(seeker.x - body.x, seeker.z - body.z) < 8.5) {
        targetX = body.x + (body.x - seeker.x);
        targetZ = body.z + (body.z - seeker.z);
        wantSprint = true;
      } else {
        targetX = spotX;
        targetZ = spotZ;
        wantSprint = false;
      }
    }
  } else if (modeId === GameModeId.COIN_RUSH) {
    let bestCoin: { x: number; z: number } | null = null;
    let bestScore = -999;
    for (const c of arena.coins) {
      if (c.collected) continue;
      const d = Math.hypot(c.x - body.x, c.z - body.z);
      const sc = c.value * 4.5 - d * 0.65;
      if (sc > bestScore) {
        bestScore = sc;
        bestCoin = c;
      }
    }
    if (bestCoin) {
      targetX = bestCoin.x;
      targetZ = bestCoin.z;
      wantSprint = true;
    }
  } else if (modeId === GameModeId.TEAM_BATTLE) {
    // Fight for center crown zone
    targetX = wobble * 2.4;
    targetZ = Math.sin(elapsed + seed) * 3.0;
    if (nearest && nearestDist < 3.4) {
      const nState = allStates.find((s) => s.id === nearest!.id);
      if (nState && nState.team !== bot.team) {
        wantSlap = Math.random() < 0.09 * skill;
        wantAbility = Math.random() < 0.02 * skill;
      }
    }
    wantSprint = Math.hypot(body.x, body.z) > 6.5;
  }

  return directionIntent(body, targetX, targetZ, wantJump, wantSprint, wantSlap, wantAbility);
}

function directionIntent(
  body: ActorBody,
  tx: number,
  tz: number,
  jump: boolean,
  sprint: boolean,
  slap: boolean,
  ability: boolean,
  emote?: EmoteId
): BotIntent {
  const dx = tx - body.x;
  const dz = tz - body.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) {
    return { moveX: 0, moveZ: 0, jump, sprint: false, slap, ability, emote };
  }
  return {
    moveX: dx / len,
    moveZ: dz / len,
    jump,
    sprint,
    slap,
    ability,
    emote,
  };
}
