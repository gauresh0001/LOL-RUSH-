import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AbilityId,
  ChaosEventDef,
  ChaosEventId,
  CosmeticLoadout,
  DifficultyLevel,
  EmoteId,
  GameModeId,
  MatchHighlight,
  MatchHudSnapshot,
  MatchResultSummary,
  ParticipantState,
  PlayerSettings,
  RoundHistoryEntry,
  RoundStatusTag,
} from '../types/game';
import { ABILITIES, BOT_NAMES, CHAOS_EVENTS, EMOTES, GAME_MODE_MAP, SHOP_ITEMS } from '../data/catalog';
import {
  AnimState,
  CharacterRig,
  createCartoonCharacter,
  triggerRigEmote,
  updateCharacterAnimation,
} from '../characters/cartoonCharacter';
import {
  ActorBody,
  ChaosModifiers,
  applyKnockback,
  createActorBody,
  resolveActorCollisions,
  stepActorPhysics,
  stepPlatformsAndHazards,
} from '../physics/partyPhysics';
import { BuiltArena, buildArena } from '../modes/arenaBuilder';
import { getCheckerTexture, getTileBumpTexture } from '../assets/proceduralTextures';
import { computeBotIntent } from '../ai/botController';
import { soundEngine } from '../audio/soundEngine';
import { lanBridge } from '../multiplayer/lanBridge';

export type EngineSceneMode = 'menu' | 'customize' | 'lobby' | 'match';

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ActorEntity {
  state: ParticipantState;
  body: ActorBody;
  rig: CharacterRig;
  seed: number;
  slapCooldown: number;
  abilityCooldown: number;
  pendingJump: boolean;
  wasGrounded: boolean;
  animState: AnimState;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: MatchHudSnapshot) => void;
  onMatchEnded: (summary: MatchResultSummary) => void;
  onLocalJump?: () => void;
  onLocalSlapHit?: () => void;
  onLocalChaosSurvived?: () => void;
}

// Reusable math objects (Zero GC inside render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class LolRushEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private pmrem: THREE.PMREMGenerator;

  private sceneMode: EngineSceneMode = 'menu';
  private activeModeId: GameModeId | 'lobby' = 'lobby';
  private arena: BuiltArena | null = null;
  private actors: ActorEntity[] = [];
  private particles: BurstParticle[] = [];
  private particleGroup = new THREE.Group();

  private localPlayerId = 'local';
  private localName = 'RushPlayer';
  private localLoadout: CosmeticLoadout = {
    colorId: 'coral',
    costumeId: 'classic',
    headId: 'party_cone',
    bodyId: 'none',
    faceId: 'happy',
    effectId: 'none',
    equippedEmotes: [EmoteId.DANCE, EmoteId.LAUGH, EmoteId.WAVE, EmoteId.AIR_SLAP, EmoteId.FACEPALM, EmoteId.COOL_POSE],
  };
  private settings: PlayerSettings = {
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
  private difficulty: DifficultyLevel = 'medium';
  private activeAbility: AbilityId = AbilityId.SHOCKWAVE;
  private tournamentRound = 0;
  private tournamentTotal = 0;

  // Input state
  private moveX = 0;
  private moveZ = 0;
  private sprintHeld = false;
  private jumpBuffer = 0;
  private slapRequested = false;
  private abilityRequested = false;
  private camYaw = 0;
  private camPitch = 0.56;
  private previewYaw = 0.4;
  private keyMap = new Set<string>();

  // Match state
  private phase: 'countdown' | 'playing' | 'winner' | 'ended' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownBeep = 4;
  private matchTimeRemaining = 60;
  private matchDuration = 60;
  private elapsed = 0;
  private bombTimer = 11;
  private chaosTimer = 12;
  private roundAwarded = false;
  private qualificationCounter = 0;
  private eliminationCounter = 0;
  private winnerBanner: string | null = null;
  private winnerHoldTimer = 0;
  private lastSurvivorWrapTimer = -1;
  private lanTimerAccum = 0;
  private activeChaos: { def: ChaosEventDef; remaining: number; second?: ChaosEventDef } | null = null;
  private chaosMods: ChaosModifiers = {
    lowGravity: false,
    slipperyFloor: false,
    windX: 0,
    windZ: 0,
    speedBoost: false,
    tinyMode: false,
    platformShake: false,
    randomBounce: false,
  };
  private eventFeed: string | null = null;
  private eventFeedTimer = 0;
  private paused = false;
  private menuBgProps: THREE.Object3D[] = [];
  private menuReactionTimer = 0;

  // Loop management
  private frameId = 0;
  private lastFrameMs = 0;
  private hudAccum = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private disposed = false;
  private callbacks: EngineCallbacks;
  private unsubLan: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeTimers: number[] = [];
  private lanStateAccum = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.setSize(w, h, false);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#87CEEB');
    this.scene.fog = new THREE.Fog('#D8F3FF', 45, 165);

    this.camera = new THREE.PerspectiveCamera(this.computeLandscapeFov(w / h), w / h, 0.1, 320);

    // Studio RoomEnvironment IBL
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    // 3-point warm/cool outdoor studio rig for glossy vinyl pop
    this.hemiLight = new THREE.HemisphereLight(0xe0f7ff, 0x8fa37a, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.72);
    this.keyLight.position.set(22, 36, 20);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const d = 28;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    this.rimLight.position.set(-20, 18, -24);
    this.scene.add(this.rimLight);

    this.scene.add(this.particleGroup);
    this.initParticlePool();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // Listen to LAN packets for emote & host-authoritative round synchronization
    this.unsubLan = lanBridge.subscribePackets((pkt) => {
      if (pkt.type === 'emote') {
        const ent = this.actors.find((a) => a.state.id === pkt.playerId);
        if (ent) {
          const def = EMOTES.find((e) => e.id === pkt.emoteId);
          triggerRigEmote(ent.rig, pkt.emoteId, def?.duration ?? 2.4);
          this.spawnBurst(ent.body.x, ent.body.y + 1.8, ent.body.z, def?.color ?? '#FACC15', 8);
        }
      } else if (pkt.type === 'state') {
        const ent = this.actors.find((a) => a.state.id === pkt.playerId && !a.state.isLocal);
        if (ent && !ent.state.eliminated) {
          ent.body.x = pkt.x;
          ent.body.y = pkt.y;
          ent.body.z = pkt.z;
          ent.body.yaw = pkt.yaw;
        }
      } else if (pkt.type === 'slap') {
        const ent = this.actors.find((a) => a.state.id === pkt.playerId && !a.state.isLocal);
        if (ent && !ent.state.eliminated) {
          ent.rig.slapTimer = 0.28;
          this.spawnBurst(pkt.x, ent.body.y + 1.0, pkt.z, '#F472B6', 7);
        }
      } else if (lanBridge.getStatus().role === 'guest') {
        if (pkt.type === 'chaos') {
          const ev = CHAOS_EVENTS.find((c) => c.id === pkt.eventId);
          if (ev) {
            this.showEvent(`CHAOS: ${ev.name}!`, 3.0);
            soundEngine.chaosAlarm();
          }
        } else if (pkt.type === 'round_qualify') {
          const ent = this.actors.find((a) => a.state.id === pkt.playerId);
          if (ent && !ent.state.finished) {
            ent.state.finished = true;
            ent.state.qualified = true;
            ent.state.qualificationOrder = pkt.order;
            ent.state.finishTime = pkt.finishTime;
            ent.state.statusTag = 'qualified';
            this.qualificationCounter = Math.max(this.qualificationCounter, pkt.order);
            this.showEvent(`${ent.state.name} QUALIFIED! (#${pkt.order})`);
            this.spawnBurst(ent.body.x, ent.body.y + 1.8, ent.body.z, '#10B981', 16);
          }
        } else if (pkt.type === 'round_eliminate') {
          const ent = this.actors.find((a) => a.state.id === pkt.playerId);
          if (ent && !ent.state.eliminated) {
            ent.state.eliminated = true;
            ent.state.eliminationOrder = pkt.order;
            ent.state.eliminatedAt = pkt.aliveTime;
            ent.state.statusTag = 'eliminated';
            ent.rig.root.visible = false;
            this.eliminationCounter = Math.max(this.eliminationCounter, pkt.order);
            this.showEvent(pkt.reason);
          }
        } else if (pkt.type === 'round_timer') {
          this.matchTimeRemaining = pkt.timeRemaining;
        } else if (pkt.type === 'round_end' && !this.roundAwarded) {
          this.applyAuthoritativeRoundEnd(pkt);
        }
      }
    });

    this.loadMenuScene();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameMs = performance.now();
    this.loop();
  }

  private initParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.particleGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count = 10): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(colorHex);
      p.mesh.position.set(x, y, z);
      p.mesh.visible = true;
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.8);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.5;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.5 + Math.random() * 5.5;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.45 + Math.random() * 0.4;
      p.life = p.maxLife;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public setProfile(id: string, name: string, loadout: CosmeticLoadout): void {
    this.localPlayerId = id;
    this.localName = name;
    this.localLoadout = { ...loadout };
    if (this.sceneMode === 'menu') this.loadMenuScene();
    else if (this.sceneMode === 'customize') this.loadCustomizeScene();
  }

  public applySettings(s: PlayerSettings): void {
    this.settings = { ...s };
    soundEngine.applySettings(s);
    if (!this.isSoftwareGl) {
      if (s.graphics === 'low') {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
        this.renderer.shadowMap.enabled = false;
        this.keyLight.castShadow = false;
      } else if (s.graphics === 'medium') {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        this.renderer.shadowMap.enabled = true;
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
      } else {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(2048, 2048);
      }
    }
  }

  public setAbility(ability: AbilityId): void {
    this.activeAbility = ability;
  }

  public setDifficulty(diff: DifficultyLevel): void {
    this.difficulty = diff;
  }

  public setTouchMove(x: number, y: number): void {
    this.moveX = x;
    this.moveZ = y;
  }

  public setSprint(held: boolean): void {
    this.sprintHeld = held;
  }

  public triggerJump(): void {
    this.jumpBuffer = 0.16;
  }

  public triggerSlap(): void {
    this.slapRequested = true;
  }

  public triggerAbility(): void {
    this.abilityRequested = true;
  }

  public adjustCameraYaw(deltaRad: number): void {
    if (this.sceneMode === 'customize') {
      this.previewYaw += deltaRad * this.settings.cameraSensitivity;
    } else {
      this.camYaw -= deltaRad * this.settings.cameraSensitivity;
    }
  }

  public triggerEmote(emoteId: EmoteId): void {
    const local = this.actors.find((a) => a.state.isLocal);
    if (!local) return;
    const def = EMOTES.find((e) => e.id === emoteId);
    triggerRigEmote(local.rig, emoteId, def?.duration ?? 2.4);
    soundEngine.emote(emoteId);
    this.spawnBurst(local.body.x, local.body.y + 1.8, local.body.z, def?.color ?? '#FACC15', 10);
    lanBridge.sendPacket({ type: 'emote', playerId: local.state.id, emoteId, ts: Date.now() });
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public handleHeroTap(clientX: number, clientY: number): string | null {
    if (this.sceneMode !== 'menu') return null;
    const hero = this.actors.find((a) => a.state.isLocal);
    if (!hero) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = _raycaster.intersectObject(hero.rig.root, true);
    if (hits.length === 0) return null;

    const reactions: { emote: EmoteId; quip: string; color: string }[] = [
      { emote: EmoteId.LAUGH, quip: 'Hehehe!', color: '#FACC15' },
      { emote: EmoteId.WAVE, quip: 'Ready to fall!', color: '#38BDF8' },
      { emote: EmoteId.FUNNY_JUMP, quip: 'BOING!', color: '#FB923C' },
      { emote: EmoteId.CHICKEN_DANCE, quip: 'Cluck yeah!', color: '#EAB308' },
      { emote: EmoteId.CELEBRATION, quip: 'WOOHOO!', color: '#EC4899' },
      { emote: EmoteId.COOL_POSE, quip: 'Too cool!', color: '#10B981' },
      { emote: EmoteId.DANCE, quip: 'Party time!', color: '#A855F7' },
    ];
    const pick = reactions[Math.floor(Math.random() * reactions.length)];
    triggerRigEmote(hero.rig, pick.emote, 2.4);
    hero.rig.landSquash = 1.0;
    this.menuReactionTimer = 2.5;
    soundEngine.emote(pick.emote);
    this.spawnBurst(hero.body.x, hero.body.y + 1.6, hero.body.z, pick.color, 16);
    return pick.quip;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
  }

  private clearArenaAndActors(): void {
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.disposeObjectTree(this.arena.group);
      this.arena = null;
    }
    for (const a of this.actors) {
      this.scene.remove(a.rig.root);
      this.disposeObjectTree(a.rig.root);
    }
    this.actors = [];
    for (const p of this.menuBgProps) {
      this.scene.remove(p);
      this.disposeObjectTree(p);
    }
    this.menuBgProps = [];
    this.paused = false;
    this.activeChaos = null;
    this.resetChaosMods();
    this.eventFeed = null;
    this.eventFeedTimer = 0;
  }

  private resetChaosMods(): void {
    this.chaosMods.lowGravity = false;
    this.chaosMods.slipperyFloor = false;
    this.chaosMods.windX = 0;
    this.chaosMods.windZ = 0;
    this.chaosMods.speedBoost = false;
    this.chaosMods.tinyMode = false;
    this.chaosMods.platformShake = false;
    this.chaosMods.randomBounce = false;
    if (this.arena) {
      for (const b of this.arena.physics.chaosBalls) b.active = false;
      this.scene.fog = new THREE.Fog(this.arena.fogColor, 48, 175);
    }
  }

  private makeRandomBotLoadout(seed: number): CosmeticLoadout {
    const colors = SHOP_ITEMS.filter((i) => i.category === 'color');
    const costumes = SHOP_ITEMS.filter((i) => i.category === 'costume');
    const heads = SHOP_ITEMS.filter((i) => i.category === 'head');
    const bodies = SHOP_ITEMS.filter((i) => i.category === 'body');
    const faces = SHOP_ITEMS.filter((i) => i.category === 'face');
    return {
      colorId: colors[seed % colors.length].id,
      costumeId: costumes[(seed * 3) % costumes.length].id,
      headId: heads[(seed * 5) % heads.length].id,
      bodyId: bodies[(seed * 2) % bodies.length].id,
      faceId: faces[(seed * 7) % faces.length].id,
      effectId: 'none',
      equippedEmotes: [EmoteId.DANCE, EmoteId.LAUGH, EmoteId.WAVE, EmoteId.CELEBRATION],
    };
  }

  private spawnActor(
    state: ParticipantState,
    x: number,
    y: number,
    z: number,
    seed: number,
    showNameTag = true
  ): ActorEntity {
    const body = createActorBody(state.id, x, y, z);
    const rig = createCartoonCharacter(state.name, state.loadout, {
      isHost: state.isHost,
      team: state.team,
      showNameTag,
    });
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);
    const ent: ActorEntity = {
      state,
      body,
      rig,
      seed,
      slapCooldown: 0,
      abilityCooldown: 0,
      pendingJump: false,
      wasGrounded: true,
      animState: 'idle',
    };
    this.actors.push(ent);
    return ent;
  }

  public loadMenuScene(): void {
    this.clearArenaAndActors();
    this.sceneMode = 'menu';
    this.activeModeId = 'lobby';
    this.arena = buildArena('lobby', this.maxAnisotropy);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color('#6ECBFF');
    this.scene.fog = new THREE.Fog('#D8F3FF', 42, 160);
    soundEngine.setTrack('menu');

    // Showcase local hero prominently center-stage on elevated stage podium
    const heroState: ParticipantState = {
      id: this.localPlayerId,
      name: this.localName,
      isLocal: true,
      isBot: false,
      isHost: true,
      team: -1,
      loadout: { ...this.localLoadout },
      score: 0,
      roundScore: 0,
      roundPointsEarned: 0,
      tournamentPoints: 0,
      roundVictories: 0,
      bestPlacement: 99,
      roundHistory: [],
      eliminated: false,
      eliminatedAt: 0,
      eliminationOrder: 0,
      finished: false,
      qualified: false,
      qualificationOrder: 0,
      finishTime: 0,
      aliveTime: 0,
      falls: 0,
      eliminations: 0,
      slapsLanded: 0,
      coinsCollected: 0,
      hasBomb: false,
      isSeeker: false,
      found: false,
      connected: true,
      rank: 1,
      statusTag: 'active',
    };
    const hero = this.spawnActor(heroState, 0, 1.15, -10.4, 1, false);
    hero.rig.root.rotation.y = 0;
    hero.body.yaw = 0;

    // Decorative animated friends dancing playfully on left/right background flanks
    const flankSpots = [
      { x: -6.4, y: 0.42, z: -12.6, yaw: 0.45, emote: EmoteId.DANCE },
      { x: 6.4, y: 0.42, z: -12.6, yaw: -0.45, emote: EmoteId.CHICKEN_DANCE },
      { x: -9.5, y: 0.05, z: -16.8, yaw: 0.35, emote: EmoteId.CELEBRATION },
    ];
    for (let i = 0; i < flankSpots.length; i++) {
      const f = flankSpots[i];
      const bs: ParticipantState = {
        ...heroState,
        id: `menu_bot_${i}`,
        name: BOT_NAMES[i],
        isLocal: false,
        isBot: true,
        isHost: false,
        loadout: this.makeRandomBotLoadout(i + 2),
      };
      const b = this.spawnActor(bs, f.x, f.y, f.z, i + 3, false);
      b.rig.root.rotation.y = f.yaw;
      triggerRigEmote(b.rig, f.emote, 999);
    }

    // Gleaming hero podium disc on the center stage
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.95, 0.22, 32),
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, metalness: 0.82, roughness: 0.2, clearcoat: 0.7 })
    );
    podium.position.set(0, 1.06, -10.4);
    podium.receiveShadow = true;
    this.scene.add(podium);
    this.menuBgProps.push(podium);

    // Colorful floating obstacle-course background platforms with cushion tiles & bumper trim
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 });
    const platMatA = new THREE.MeshPhysicalMaterial({
      map: getCheckerTexture('#FF9F1C', '#FF5D73', 2, 1, this.maxAnisotropy),
      bumpMap: getTileBumpTexture(2, 1, this.maxAnisotropy),
      bumpScale: 0.04,
      roughness: 0.36,
      clearcoat: 0.35,
    });
    const platMatB = new THREE.MeshPhysicalMaterial({
      map: getCheckerTexture('#7DD3FC', '#0EA5E9', 2, 1, this.maxAnisotropy),
      bumpMap: getTileBumpTexture(2, 1, this.maxAnisotropy),
      bumpScale: 0.04,
      roughness: 0.36,
      clearcoat: 0.35,
    });
    const platMatC = new THREE.MeshPhysicalMaterial({
      map: getCheckerTexture('#FEF08A', '#F59E0B', 2, 1, this.maxAnisotropy),
      roughness: 0.28,
      clearcoat: 0.45,
    });

    const floaters = [
      { x: -12.5, y: 3.6, z: -20, w: 5.5, h: 1.0, d: 3.2, mat: platMatA },
      { x: 12.5, y: 4.4, z: -21, w: 5.5, h: 1.0, d: 3.2, mat: platMatB },
      { x: -7.5, y: 6.2, z: -26, w: 4.2, h: 0.9, d: 3.2, mat: platMatC },
      { x: 8.5, y: 6.8, z: -27, w: 4.2, h: 0.9, d: 3.2, mat: platMatA },
    ];
    floaters.forEach((fp) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(fp.w, fp.h, fp.d), fp.mat);
      m.position.set(fp.x, fp.y, fp.z);
      m.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(fp.w + 0.34, 0.24, fp.d + 0.34), rimMat);
      trim.position.y = fp.h / 2 - 0.1;
      m.add(trim);
      this.scene.add(m);
      this.menuBgProps.push(m);
    });

    // Subtle spinning golden arch halo behind stage with orbiting star gems
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 4.1, -18.5);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.5, 0.28, 16, 48),
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.88, clearcoat: 0.7 })
    );
    haloGroup.add(haloRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshPhysicalMaterial({
          color: i % 2 === 0 ? 0xff5d73 : 0x38bdf8,
          emissive: i % 2 === 0 ? 0xe11d48 : 0x0284c7,
          emissiveIntensity: 0.45,
          roughness: 0.15,
          clearcoat: 0.9,
        })
      );
      gem.position.set(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 0);
      haloGroup.add(gem);
    }
    this.scene.add(haloGroup);
    this.menuBgProps.push(haloGroup);
  }

  public loadCustomizeScene(): void {
    this.clearArenaAndActors();
    this.sceneMode = 'customize';
    this.activeModeId = 'lobby';
    this.arena = buildArena('lobby', this.maxAnisotropy);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color(this.arena.bgColor);
    this.scene.fog = new THREE.Fog(this.arena.fogColor, 48, 175);

    const heroState: ParticipantState = {
      id: this.localPlayerId,
      name: this.localName,
      isLocal: true,
      isBot: false,
      isHost: true,
      team: -1,
      loadout: { ...this.localLoadout },
      score: 0,
      roundScore: 0,
      roundPointsEarned: 0,
      tournamentPoints: 0,
      roundVictories: 0,
      bestPlacement: 99,
      roundHistory: [],
      eliminated: false,
      eliminatedAt: 0,
      eliminationOrder: 0,
      finished: false,
      qualified: false,
      qualificationOrder: 0,
      finishTime: 0,
      aliveTime: 0,
      falls: 0,
      eliminations: 0,
      slapsLanded: 0,
      coinsCollected: 0,
      hasBomb: false,
      isSeeker: false,
      found: false,
      connected: true,
      rank: 1,
      statusTag: 'active',
    };
    this.spawnActor(heroState, 0, 1.15, -11.5, 1, false);
  }

  public loadLobbyScene(playerCount = 6): void {
    this.clearArenaAndActors();
    this.sceneMode = 'lobby';
    this.activeModeId = 'lobby';
    this.phase = 'playing';
    this.camYaw = 0;
    this.arena = buildArena('lobby', this.maxAnisotropy);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color(this.arena.bgColor);
    this.scene.fog = new THREE.Fog(this.arena.fogColor, 48, 175);
    soundEngine.setTrack('lobby');

    const spawns = this.arena.physics.spawns;
    const localState: ParticipantState = {
      id: this.localPlayerId,
      name: this.localName,
      isLocal: true,
      isBot: false,
      isHost: true,
      team: -1,
      loadout: { ...this.localLoadout },
      score: 0,
      roundScore: 0,
      roundPointsEarned: 0,
      tournamentPoints: 0,
      roundVictories: 0,
      bestPlacement: 99,
      roundHistory: [],
      eliminated: false,
      eliminatedAt: 0,
      eliminationOrder: 0,
      finished: false,
      qualified: false,
      qualificationOrder: 0,
      finishTime: 0,
      aliveTime: 0,
      falls: 0,
      eliminations: 0,
      slapsLanded: 0,
      coinsCollected: 0,
      hasBomb: false,
      isSeeker: false,
      found: false,
      connected: true,
      rank: 1,
      statusTag: 'active',
    };
    this.spawnActor(localState, spawns[0].x, spawns[0].y, spawns[0].z, 1, true);

    const bots = Math.max(0, Math.min(7, playerCount - 1));
    for (let i = 0; i < bots; i++) {
      const sp = spawns[(i + 1) % spawns.length];
      this.spawnActor(
        {
          ...localState,
          id: `bot_${i}`,
          name: BOT_NAMES[i % BOT_NAMES.length],
          isLocal: false,
          isBot: true,
          isHost: false,
          loadout: this.makeRandomBotLoadout(i + 1),
          roundHistory: [],
        },
        sp.x,
        sp.y,
        sp.z,
        i + 2.3,
        true
      );
    }
    this.pushHud();
  }

  public startMatch(
    modeId: GameModeId,
    options?: {
      botCount?: number;
      difficulty?: DifficultyLevel;
      tournamentRound?: number;
      tournamentTotal?: number;
      existingPoints?: Record<string, number>;
      existingRecords?: Record<
        string,
        { points: number; victories: number; bestPlacement: number; history: RoundHistoryEntry[] }
      >;
    }
  ): void {
    this.clearArenaAndActors();
    this.sceneMode = 'match';
    this.activeModeId = modeId;
    this.difficulty = options?.difficulty ?? this.difficulty;
    this.tournamentRound = options?.tournamentRound ?? 0;
    this.tournamentTotal = options?.tournamentTotal ?? 0;
    this.roundAwarded = false;
    this.qualificationCounter = 0;
    this.eliminationCounter = 0;
    this.winnerBanner = null;
    this.winnerHoldTimer = 0;
    this.lastSurvivorWrapTimer = -1;
    this.lanTimerAccum = 0;

    const def = GAME_MODE_MAP[modeId];
    this.arena = buildArena(modeId, this.maxAnisotropy);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color(this.arena.bgColor);
    this.scene.fog = new THREE.Fog(this.arena.fogColor, 48, 175);

    this.matchDuration = def.durationSec;
    this.matchTimeRemaining = def.durationSec;
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownBeep = 4;
    this.camYaw = 0;
    this.chaosTimer = modeId === GameModeId.SURVIVAL_CHAOS ? 5.5 : 14;
    this.bombTimer = 10.5;
    soundEngine.setTrack('match');

    const total = Math.max(2, Math.min(8, 1 + (options?.botCount ?? 5)));
    const spawns = this.arena.physics.spawns;
    const prevPts = options?.existingPoints ?? {};
    const prevRecs = options?.existingRecords ?? {};

    for (let i = 0; i < total; i++) {
      const isLocal = i === 0;
      const id = isLocal ? this.localPlayerId : `bot_${i}`;
      const name = isLocal ? this.localName : BOT_NAMES[(i - 1) % BOT_NAMES.length];
      const sp = spawns[i % spawns.length];
      const team: 0 | 1 | -1 = def.isTeam ? (i % 2 === 0 ? 0 : 1) : -1;
      const rec = prevRecs[id];
      const st: ParticipantState = {
        id,
        name,
        isLocal,
        isBot: !isLocal,
        isHost: isLocal,
        team,
        loadout: isLocal ? { ...this.localLoadout } : this.makeRandomBotLoadout(i + 3),
        score: 0,
        roundScore: 0,
        roundPointsEarned: 0,
        tournamentPoints: rec?.points ?? prevPts[id] ?? 0,
        roundVictories: rec?.victories ?? 0,
        bestPlacement: rec?.bestPlacement ?? 99,
        roundHistory: rec?.history ? [...rec.history] : [],
        eliminated: false,
        eliminatedAt: 0,
        eliminationOrder: 0,
        finished: false,
        qualified: false,
        qualificationOrder: 0,
        finishTime: 0,
        aliveTime: 0,
        falls: 0,
        eliminations: 0,
        slapsLanded: 0,
        coinsCollected: 0,
        hasBomb: false,
        isSeeker: false,
        found: false,
        connected: true,
        rank: i + 1,
        statusTag: 'active',
      };
      this.spawnActor(st, sp.x, sp.y, sp.z, i * 1.7 + 0.5, true);
    }

    // Mode-specific role assignment
    if (modeId === GameModeId.BOMB_TAG && this.actors.length > 1) {
      const idx = Math.floor(Math.random() * this.actors.length);
      this.actors[idx].state.hasBomb = true;
      this.showEvent(`${this.actors[idx].state.name} has the BOMB!`);
    } else if (modeId === GameModeId.HIDE_AND_SEEK && this.actors.length > 1) {
      const seekerIdx = Math.floor(Math.random() * this.actors.length);
      this.actors[seekerIdx].state.isSeeker = true;
      this.actors[seekerIdx].rig.seekerCone.visible = true;
      this.showEvent(`${this.actors[seekerIdx].state.name} is the SEEKER!`);
    }

    this.pushHud();
  }

  private showEvent(msg: string, duration = 2.6): void {
    this.eventFeed = msg;
    this.eventFeedTimer = duration;
  }

  private triggerChaosEvent(): void {
    if (!this.arena) return;
    this.resetChaosMods();
    const chosen = CHAOS_EVENTS[Math.floor(Math.random() * CHAOS_EVENTS.length)];
    let second: ChaosEventDef | undefined;

    const applySingle = (ev: ChaosEventDef) => {
      if (ev.id === ChaosEventId.LOW_GRAVITY) this.chaosMods.lowGravity = true;
      else if (ev.id === ChaosEventId.SLIPPERY_FLOOR) this.chaosMods.slipperyFloor = true;
      else if (ev.id === ChaosEventId.GIANT_BALL) {
        this.arena!.physics.chaosBalls.forEach((b, i) => {
          b.active = true;
          b.x = (i - 1) * 6;
          b.y = 14 + i * 3;
          b.z = (i % 2 === 0 ? -1 : 1) * 6;
        });
      } else if (ev.id === ChaosEventId.SUDDEN_WIND) {
        const a = Math.random() * Math.PI * 2;
        this.chaosMods.windX = Math.cos(a) * 14;
        this.chaosMods.windZ = Math.sin(a) * 14;
      } else if (ev.id === ChaosEventId.SPEED_BOOST) this.chaosMods.speedBoost = true;
      else if (ev.id === ChaosEventId.TINY_MODE) this.chaosMods.tinyMode = true;
      else if (ev.id === ChaosEventId.PLATFORM_SHAKE) this.chaosMods.platformShake = true;
      else if (ev.id === ChaosEventId.RANDOM_BOUNCE) this.chaosMods.randomBounce = true;
      else if (ev.id === ChaosEventId.FOG_MOMENT) {
        this.scene.fog = new THREE.Fog('#94A3B8', 8, 28);
      }
    };

    if (chosen.id === ChaosEventId.DOUBLE_TROUBLE) {
      const pool = CHAOS_EVENTS.filter((e) => e.id !== ChaosEventId.DOUBLE_TROUBLE);
      const a = pool[Math.floor(Math.random() * pool.length)];
      const b = pool.filter((e) => e.id !== a.id)[Math.floor(Math.random() * (pool.length - 1))];
      applySingle(a);
      applySingle(b);
      second = b;
      this.activeChaos = { def: a, second: b, remaining: chosen.duration };
      this.showEvent(`DOUBLE TROUBLE: ${a.name} + ${b.name}!`, 3.2);
    } else {
      applySingle(chosen);
      this.activeChaos = { def: chosen, remaining: chosen.duration };
      this.showEvent(`CHAOS: ${chosen.name}!`, 3.0);
    }

    soundEngine.chaosAlarm();
    const localActor = this.actors.find((a) => a.state.isLocal);
    if (localActor && !localActor.state.eliminated && this.callbacks.onLocalChaosSurvived) {
      this.callbacks.onLocalChaosSurvived();
    }
    if (lanBridge.getStatus().role === 'host') {
      lanBridge.sendPacket({ type: 'chaos', eventId: chosen.id, ts: Date.now() });
    }
    void second;
  }

  private performSlap(attacker: ActorEntity): void {
    if (attacker.state.eliminated || attacker.state.finished) return;
    if (attacker.slapCooldown > 0 || attacker.body.ragdollTimer > 0) return;
    attacker.slapCooldown = 1.1;
    attacker.rig.slapTimer = 0.28;
    soundEngine.slap();
    const hitX = attacker.body.x + Math.sin(attacker.body.yaw) * 1.4;
    const hitZ = attacker.body.z + Math.cos(attacker.body.yaw) * 1.4;
    this.spawnBurst(hitX, attacker.body.y + 1.0, hitZ, '#F472B6', 7);
    if (attacker.state.isLocal && lanBridge.getStatus().connected) {
      lanBridge.sendPacket({ type: 'slap', playerId: attacker.state.id, x: hitX, z: hitZ, ts: Date.now() });
    }

    const range = 3.1;
    for (const other of this.actors) {
      if (other.state.id === attacker.state.id || other.state.eliminated || other.state.finished) continue;
      if (this.activeModeId === GameModeId.TEAM_BATTLE && other.state.team === attacker.state.team) continue;
      const dx = other.body.x - attacker.body.x;
      const dz = other.body.z - attacker.body.z;
      const d = Math.hypot(dx, dz);
      if (d <= range && Math.abs(other.body.y - attacker.body.y) < 1.9) {
        applyKnockback(other.body, dx, dz, 14.5, 6.2, 0.55, attacker.state.id, this.elapsed);
        other.rig.hitFlashTimer = 0.25;
        attacker.state.slapsLanded += 1;
        if (attacker.state.isLocal && this.callbacks.onLocalSlapHit) this.callbacks.onLocalSlapHit();

        // Bomb Tag pass with cooldown on both actors so it cannot immediately bounce back
        if (this.activeModeId === GameModeId.BOMB_TAG && attacker.state.hasBomb && !other.state.hasBomb) {
          attacker.state.hasBomb = false;
          other.state.hasBomb = true;
          attacker.body.hitCooldown = 0.85;
          other.body.hitCooldown = 0.85;
          this.showEvent(`${other.state.name} got the BOMB!`);
        }

        // Hide & Seek tag routed through eliminateActor for proper hiding, order, and LAN sync
        if (this.activeModeId === GameModeId.HIDE_AND_SEEK && attacker.state.isSeeker && !other.state.found) {
          other.state.found = true;
          attacker.state.eliminations += 1;
          attacker.state.roundScore += 25;
          this.eliminateActor(other, `${attacker.state.name} tagged ${other.state.name}!`, 'found');
        }

        if (this.activeModeId === GameModeId.TEAM_BATTLE) {
          attacker.state.roundScore += 5;
        }
      }
    }
  }

  private performAbility(attacker: ActorEntity): void {
    if (attacker.state.eliminated || attacker.state.finished) return;
    const ab = ABILITIES.find((a) => a.id === this.activeAbility) ?? ABILITIES[1];
    if (attacker.abilityCooldown > 0 || attacker.body.ragdollTimer > 0) return;
    attacker.abilityCooldown = ab.cooldown;
    soundEngine.bump();

    if (ab.id === AbilityId.SPEED_DASH) {
      attacker.body.dashTimer = 1.1;
      attacker.body.vx += Math.sin(attacker.body.yaw) * 14;
      attacker.body.vz += Math.cos(attacker.body.yaw) * 14;
      this.spawnBurst(attacker.body.x, attacker.body.y + 0.6, attacker.body.z, '#FACC15', 14);
    } else if (ab.id === AbilityId.FAKE_STEPS) {
      this.spawnBurst(attacker.body.x + 2, attacker.body.y + 0.5, attacker.body.z + 2, '#10B981', 12);
      attacker.body.dashTimer = 0.65;
    } else {
      // Shockwave / Stumble Bump / Mega Slap
      const range = ab.id === AbilityId.SHOCKWAVE ? 4.8 : 3.5;
      this.spawnBurst(attacker.body.x, attacker.body.y + 0.8, attacker.body.z, ab.color, 18);
      for (const other of this.actors) {
        if (other.state.id === attacker.state.id || other.state.eliminated || other.state.finished) continue;
        if (this.activeModeId === GameModeId.TEAM_BATTLE && other.state.team === attacker.state.team) continue;
        const dx = other.body.x - attacker.body.x;
        const dz = other.body.z - attacker.body.z;
        const d = Math.hypot(dx, dz);
        if (d <= range) {
          applyKnockback(other.body, dx, dz, ab.id === AbilityId.SHOCKWAVE ? 17.5 : 15, 7.8, 0.8, attacker.state.id, this.elapsed);
          other.rig.hitFlashTimer = 0.3;
          attacker.state.slapsLanded += 1;
          if (attacker.state.isLocal && this.callbacks.onLocalSlapHit) this.callbacks.onLocalSlapHit();
        }
      }
    }
  }

  private qualifyActor(ent: ActorEntity): void {
    // Prevent duplicate qualification
    if (ent.state.finished || ent.state.qualified || ent.state.eliminated) return;
    this.qualificationCounter += 1;
    ent.state.finished = true;
    ent.state.qualified = true;
    ent.state.qualificationOrder = this.qualificationCounter;
    ent.state.finishTime = Math.max(0.1, this.matchDuration - this.matchTimeRemaining);
    ent.state.roundScore = Math.max(20, Math.round(120 - ent.state.finishTime));
    ent.state.statusTag = 'qualified';

    // Park qualified player off the racing lane so they never interfere with unfinished players
    ent.body.vx = 0;
    ent.body.vz = 0;
    ent.body.vy = 0;
    const laneOffset = ((this.qualificationCounter % 2 === 0 ? 1 : -1) * (2.6 + this.qualificationCounter * 0.6));
    ent.body.x = laneOffset;
    if (this.arena?.physics.finishZ !== undefined) {
      ent.body.z = this.arena.physics.finishZ - 5.5;
    }

    this.spawnBurst(ent.body.x, ent.body.y + 1.8, ent.body.z, '#10B981', 20);
    this.showEvent(`${ent.state.name} QUALIFIED! (#${ent.state.qualificationOrder})`, 2.8);
    if (ent.state.isLocal) {
      soundEngine.victory();
    }

    if (lanBridge.getStatus().role === 'host') {
      lanBridge.sendPacket({
        type: 'round_qualify',
        playerId: ent.state.id,
        order: ent.state.qualificationOrder,
        finishTime: ent.state.finishTime,
        ts: Date.now(),
      });
    }
  }

  private eliminateActor(ent: ActorEntity, reason: string, statusTag: RoundStatusTag = 'eliminated'): void {
    if (ent.state.eliminated) return;
    this.eliminationCounter += 1;
    ent.state.eliminated = true;
    ent.state.eliminationOrder = this.eliminationCounter;
    ent.state.eliminatedAt = ent.state.aliveTime;
    ent.state.statusTag = statusTag;
    ent.state.falls += 1;
    ent.rig.root.visible = false;
    soundEngine.fall();
    this.showEvent(reason);

    // If a Bomb Tag holder falls off and is eliminated, immediately reassign the bomb
    if (this.activeModeId === GameModeId.BOMB_TAG && ent.state.hasBomb) {
      ent.state.hasBomb = false;
      const alive = this.actors.filter((a) => !a.state.eliminated);
      if (alive.length > 1) {
        const next = alive[Math.floor(Math.random() * alive.length)];
        next.state.hasBomb = true;
        this.bombTimer = 10.5;
        this.showEvent(`${next.state.name} got the BOMB!`);
      }
    }

    if (ent.body.lastHitBy && this.elapsed - ent.body.lastHitTime < 5.0) {
      const killer = this.actors.find((a) => a.state.id === ent.body.lastHitBy);
      if (killer) {
        killer.state.eliminations += 1;
        killer.state.roundScore += 20;
      }
    }

    if (lanBridge.getStatus().role === 'host') {
      lanBridge.sendPacket({
        type: 'round_eliminate',
        playerId: ent.state.id,
        order: ent.state.eliminationOrder,
        aliveTime: ent.state.aliveTime,
        reason,
        ts: Date.now(),
      });
    }
  }

  private applyAuthoritativeRoundEnd(pkt: {
    modeId: GameModeId;
    winnerAnnouncement?: string | null;
    winningTeam?: 0 | 1 | -1;
    results: {
      id: string;
      rank: number;
      roundScore: number;
      roundPointsEarned: number;
      tournamentPoints: number;
      roundVictories: number;
      bestPlacement: number;
      statusTag: string;
      finishTime: number;
      qualificationOrder: number;
      eliminated: boolean;
      qualified: boolean;
      finished: boolean;
      aliveTime: number;
    }[];
  }): void {
    if (this.roundAwarded) return;
    this.roundAwarded = true;
    this.phase = 'ended';
    const def = GAME_MODE_MAP[pkt.modeId];
    const map = new Map(pkt.results.map((r) => [r.id, r]));
    const sorted = this.actors
      .map((ent) => {
        const auth = map.get(ent.state.id);
        if (auth) {
          ent.state.rank = auth.rank;
          ent.state.roundScore = auth.roundScore;
          ent.state.roundPointsEarned = auth.roundPointsEarned;
          ent.state.tournamentPoints = auth.tournamentPoints;
          ent.state.roundVictories = auth.roundVictories;
          ent.state.bestPlacement = auth.bestPlacement;
          ent.state.statusTag = auth.statusTag as RoundStatusTag;
          ent.state.finishTime = auth.finishTime;
          ent.state.qualificationOrder = auth.qualificationOrder;
          ent.state.eliminated = auth.eliminated;
          ent.state.qualified = auth.qualified;
          ent.state.finished = auth.finished;
          ent.state.aliveTime = auth.aliveTime;
          if (this.tournamentRound > 0) {
            ent.state.roundHistory.push({
              round: this.tournamentRound,
              modeId: def.id,
              modeName: def.name,
              rank: auth.rank,
              pointsEarned: auth.roundPointsEarned,
              status: auth.statusTag as RoundStatusTag,
            });
          }
        }
        return ent;
      })
      .sort((a, b) => a.state.rank - b.state.rank);

    const local = sorted.find((a) => a.state.isLocal) ?? sorted[0];
    const isWin = def.isTeam ? local.state.team === (pkt.winningTeam ?? -1) : local.state.rank === 1;
    const localCoins = isWin ? 120 : Math.max(30, 95 - local.state.rank * 10);
    const localXp = isWin ? 90 : Math.max(25, 70 - local.state.rank * 7);
    if (isWin) soundEngine.victory();
    else soundEngine.defeat();

    this.callbacks.onMatchEnded({
      modeId: def.id,
      modeName: def.name,
      participants: sorted.map((a) => ({ ...a.state, roundHistory: [...a.state.roundHistory] })),
      highlights: this.buildHighlights(sorted, def, pkt.winningTeam ?? -1),
      localRank: local.state.rank,
      localCoinsEarned: localCoins,
      localXpEarned: localXp,
      winningTeam: pkt.winningTeam ?? -1,
      winnerAnnouncement: pkt.winnerAnnouncement ?? null,
      isLastManStandingWin: def.id === GameModeId.LAST_MAN_STANDING,
      roundNumber: this.tournamentRound || undefined,
      tournamentTotal: this.tournamentTotal || undefined,
      newlyUnlockedAchievements: [],
      leveledUp: false,
    });
  }

  private buildHighlights(
    sorted: ActorEntity[],
    def: (typeof GAME_MODE_MAP)[GameModeId],
    winningTeam: 0 | 1 | -1
  ): MatchHighlight[] {
    const highlights: MatchHighlight[] = [];
    if (sorted.length === 0) return highlights;

    highlights.push({
      title: def.id === GameModeId.LAST_MAN_STANDING ? 'Last Survivor' : 'Round Winner',
      playerName: sorted[0].state.name,
      detail: def.isTeam
        ? `${winningTeam === 0 ? 'Red' : 'Blue'} Team Victory!`
        : def.id === GameModeId.CRAZY_RACE && sorted[0].state.finished
        ? `Finished 1st in ${sorted[0].state.finishTime.toFixed(1)}s`
        : `Rank #1 in ${def.name}`,
      accent: '#FACC15',
    });

    const slapper = [...this.actors].sort((a, b) => b.state.slapsLanded - a.state.slapsLanded)[0];
    if (slapper && slapper.state.slapsLanded > 0) {
      highlights.push({
        title: 'Slap Champion',
        playerName: slapper.state.name,
        detail: `${slapper.state.slapsLanded} goofy slaps landed`,
        accent: '#EC4899',
      });
    }

    const faller = [...this.actors].sort((a, b) => b.state.falls - a.state.falls)[0];
    if (faller && faller.state.falls > 0) {
      highlights.push({
        title: 'Funniest Gravity Check',
        playerName: faller.state.name,
        detail: `Fell ${faller.state.falls} time${faller.state.falls === 1 ? '' : 's'}`,
        accent: '#FF6B35',
      });
    }

    if (def.id === GameModeId.COIN_RUSH) {
      const rich = [...this.actors].sort((a, b) => b.state.coinsCollected - a.state.coinsCollected)[0];
      highlights.push({
        title: 'Loot Magnet',
        playerName: rich.state.name,
        detail: `${rich.state.coinsCollected} coin points grabbed`,
        accent: '#F59E0B',
      });
    } else if (def.id === GameModeId.HIDE_AND_SEEK) {
      const topSeeker = this.actors.find((a) => a.state.isSeeker);
      if (topSeeker) {
        highlights.push({
          title: 'Eagle-Eyed Seeker',
          playerName: topSeeker.state.name,
          detail: `Found ${topSeeker.state.eliminations} hidden player${topSeeker.state.eliminations === 1 ? '' : 's'}`,
          accent: '#10B981',
        });
      }
    } else {
      const surv = [...this.actors].sort((a, b) => b.state.aliveTime - a.state.aliveTime)[0];
      highlights.push({
        title: 'Longest Survival',
        playerName: surv.state.name,
        detail: `${surv.state.aliveTime.toFixed(1)}s on the arena`,
        accent: '#10B981',
      });
    }
    return highlights;
  }

  private finishMatch(): void {
    // Hard guard against duplicate round completion / double point awards
    if (this.roundAwarded || this.phase === 'ended' || this.activeModeId === 'lobby') return;
    this.roundAwarded = true;
    this.phase = 'ended';

    const def = GAME_MODE_MAP[this.activeModeId];

    // Team totals for Team Battle
    let team0 = 0;
    let team1 = 0;
    if (def.isTeam) {
      for (const a of this.actors) {
        if (a.state.team === 0) team0 += a.state.roundScore;
        if (a.state.team === 1) team1 += a.state.roundScore;
      }
    }
    const winningTeam: 0 | 1 | -1 = def.isTeam ? (team0 >= team1 ? 0 : 1) : -1;

    // Award bonus to unfound hiders in Hide & Seek
    if (def.id === GameModeId.HIDE_AND_SEEK) {
      for (const a of this.actors) {
        if (!a.state.isSeeker && !a.state.found && !a.state.eliminated) {
          a.state.roundScore += 50;
          a.state.statusTag = 'survived';
        }
      }
    }

    // Mode-specific accurate rankings
    const sorted = [...this.actors].sort((a, b) => {
      if (def.id === GameModeId.CRAZY_RACE) {
        if (a.state.qualified && b.state.qualified) return a.state.qualificationOrder - b.state.qualificationOrder;
        if (a.state.qualified) return -1;
        if (b.state.qualified) return 1;
        return a.body.z - b.body.z; // further toward -Z wins tiebreak
      }
      if (def.id === GameModeId.COIN_RUSH) {
        if (b.state.coinsCollected !== a.state.coinsCollected) return b.state.coinsCollected - a.state.coinsCollected;
        return b.state.roundScore - a.state.roundScore;
      }
      if (def.id === GameModeId.LAST_MAN_STANDING) {
        // Surviving player always ranks 1st; eliminated rank in reverse elimination order
        if (!a.state.eliminated && b.state.eliminated) return -1;
        if (a.state.eliminated && !b.state.eliminated) return 1;
        if (a.state.eliminated && b.state.eliminated) {
          return b.state.eliminationOrder - a.state.eliminationOrder;
        }
        return b.state.aliveTime - a.state.aliveTime;
      }
      if (def.id === GameModeId.TEAM_BATTLE) {
        const aWon = a.state.team === winningTeam ? 1 : 0;
        const bWon = b.state.team === winningTeam ? 1 : 0;
        if (bWon !== aWon) return bWon - aWon;
        return b.state.roundScore - a.state.roundScore;
      }
      if (def.id === GameModeId.HIDE_AND_SEEK) {
        const aSafe = !a.state.eliminated ? 1 : 0;
        const bSafe = !b.state.eliminated ? 1 : 0;
        if (bSafe !== aSafe) return bSafe - aSafe;
        return b.state.roundScore - a.state.roundScore;
      }
      if (def.isSurvival) {
        if (!a.state.eliminated && b.state.eliminated) return -1;
        if (a.state.eliminated && !b.state.eliminated) return 1;
        if (def.id === GameModeId.KING_OF_PLATFORM && b.state.roundScore !== a.state.roundScore) {
          return b.state.roundScore - a.state.roundScore;
        }
        if (b.state.eliminationOrder !== a.state.eliminationOrder) {
          return b.state.eliminationOrder - a.state.eliminationOrder;
        }
        if (b.state.aliveTime !== a.state.aliveTime) return b.state.aliveTime - a.state.aliveTime;
        return b.state.roundScore - a.state.roundScore;
      }
      return b.state.roundScore - a.state.roundScore;
    });

    // Exact 5-round point system: 1st=10, 2nd=7, 3rd=5, 4th=3, remaining=1
    const basePtsTable = [10, 7, 5, 3];
    const teamWinRanks = new Map<string, number>();
    const teamLoseRanks = new Map<string, number>();
    if (def.isTeam) {
      sorted.filter((a) => a.state.team === winningTeam).forEach((a, i) => teamWinRanks.set(a.state.id, i));
      sorted.filter((a) => a.state.team !== winningTeam).forEach((a, i) => teamLoseRanks.set(a.state.id, i));
    }

    sorted.forEach((ent, idx) => {
      const rank = idx + 1;
      ent.state.rank = rank;

      let earned = 1;
      if (def.isTeam) {
        if (ent.state.team === winningTeam) {
          const tIdx = teamWinRanks.get(ent.state.id) ?? 9;
          earned = Math.min(10, 7 + Math.max(0, 3 - tIdx));
        } else {
          const tIdx = teamLoseRanks.get(ent.state.id) ?? 9;
          earned = 1 + Math.max(0, 2 - tIdx);
        }
      } else {
        earned = idx < basePtsTable.length ? basePtsTable[idx] : 1;
      }

      // Status tag clarity for Round Results
      let statusTag: RoundStatusTag = 'active';
      if (def.id === GameModeId.LAST_MAN_STANDING) {
        statusTag = !ent.state.eliminated && rank === 1 ? 'winner' : 'eliminated';
      } else if (def.id === GameModeId.CRAZY_RACE) {
        statusTag = ent.state.qualified ? 'qualified' : 'eliminated';
      } else if (def.id === GameModeId.HIDE_AND_SEEK) {
        statusTag = ent.state.found ? 'found' : ent.state.isSeeker ? (ent.state.eliminations > 0 ? 'qualified' : 'active') : 'survived';
      } else if (def.isSurvival) {
        statusTag = ent.state.eliminated ? 'eliminated' : 'survived';
      } else if (def.isTeam) {
        statusTag = ent.state.team === winningTeam ? 'qualified' : 'active';
      } else {
        statusTag = rank <= Math.ceil(sorted.length / 2) ? 'qualified' : 'active';
      }

      ent.state.roundPointsEarned = earned;
      ent.state.tournamentPoints += earned;
      if (rank === 1) ent.state.roundVictories += 1;
      ent.state.bestPlacement = Math.min(ent.state.bestPlacement, rank);
      ent.state.statusTag = statusTag;
      ent.state.score += Math.round(ent.state.roundScore);

      if (this.tournamentRound > 0) {
        ent.state.roundHistory.push({
          round: this.tournamentRound,
          modeId: def.id,
          modeName: def.name,
          rank,
          pointsEarned: earned,
          status: statusTag,
        });
      }
    });

    const local = sorted.find((a) => a.state.isLocal) ?? sorted[0];
    const localRank = local.state.rank;
    const isWin = def.isTeam ? local.state.team === winningTeam : localRank === 1;
    const localCoins = isWin ? 120 : Math.max(30, 95 - localRank * 10);
    const localXp = isWin ? 90 : Math.max(25, 70 - localRank * 7);

    if (isWin) soundEngine.victory();
    else soundEngine.defeat();

    const winnerAnnouncement =
      def.id === GameModeId.LAST_MAN_STANDING
        ? this.winnerBanner ?? `${sorted[0].state.name} is the LAST ONE STANDING!`
        : null;

    // Broadcast host-authoritative round results over LAN
    if (lanBridge.getStatus().role === 'host') {
      lanBridge.sendPacket({
        type: 'round_end',
        modeId: def.id,
        winnerAnnouncement,
        winningTeam,
        results: sorted.map((a) => ({
          id: a.state.id,
          rank: a.state.rank,
          roundScore: a.state.roundScore,
          roundPointsEarned: a.state.roundPointsEarned,
          tournamentPoints: a.state.tournamentPoints,
          roundVictories: a.state.roundVictories,
          bestPlacement: a.state.bestPlacement,
          statusTag: a.state.statusTag,
          finishTime: a.state.finishTime,
          qualificationOrder: a.state.qualificationOrder,
          eliminated: a.state.eliminated,
          qualified: a.state.qualified,
          finished: a.state.finished,
          aliveTime: a.state.aliveTime,
        })),
        ts: Date.now(),
      });
    }

    this.callbacks.onMatchEnded({
      modeId: def.id,
      modeName: def.name,
      participants: sorted.map((a) => ({ ...a.state, roundHistory: [...a.state.roundHistory] })),
      highlights: this.buildHighlights(sorted, def, winningTeam),
      localRank,
      localCoinsEarned: localCoins,
      localXpEarned: localXp,
      winningTeam,
      winnerAnnouncement,
      isLastManStandingWin: def.id === GameModeId.LAST_MAN_STANDING,
      roundNumber: this.tournamentRound || undefined,
      tournamentTotal: this.tournamentTotal || undefined,
      newlyUnlockedAchievements: [],
      leveledUp: false,
    });
  }

  private stepSimulation(dt: number): void {
    if (this.paused && (this.sceneMode === 'match' || this.sceneMode === 'lobby')) {
      return;
    }
    this.elapsed += dt;
    if (!this.arena) return;

    // Spin decorative sky clouds & lobby trophy
    for (let i = 0; i < this.arena.decorSpinners.length; i++) {
      const o = this.arena.decorSpinners[i];
      if (i === 0 && this.activeModeId === 'lobby' && o instanceof THREE.Mesh) {
        o.rotation.y += dt * 1.1;
      } else {
        o.position.y += Math.sin(this.elapsed * 0.7 + i) * dt * 0.25;
      }
    }

    if (this.sceneMode === 'menu' || this.sceneMode === 'customize') {
      if (this.menuReactionTimer > 0) this.menuReactionTimer -= dt;
      for (const a of this.actors) {
        updateCharacterAnimation(a.rig, dt, 'idle', 0, 0, false, 0);
        if (this.sceneMode === 'customize') {
          a.rig.root.rotation.y = this.previewYaw;
        } else if (a.state.isLocal && this.menuReactionTimer <= 0) {
          a.rig.root.rotation.y = Math.sin(this.elapsed * 0.75) * 0.14;
        }
      }
      // Subtle floating obstacle-course background animations
      this.menuBgProps.forEach((prop, idx) => {
        if (idx === 0) return; // keep hero podium planted solidly
        if (idx === this.menuBgProps.length - 1) {
          prop.rotation.z += dt * 0.35;
        } else {
          prop.position.y += Math.sin(this.elapsed * 1.2 + idx * 1.4) * dt * 0.35;
        }
      });
      // Update burst particles on menu (tap reaction confetti!)
      for (const p of this.particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
        p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      }
      return;
    }

    // Event feed timer
    if (this.eventFeedTimer > 0) {
      this.eventFeedTimer -= dt;
      if (this.eventFeedTimer <= 0) this.eventFeed = null;
    }

    // Match countdown
    if (this.sceneMode === 'match' && this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceil = Math.ceil(this.countdownTimer);
      if (ceil !== this.lastCountdownBeep && ceil >= 0 && ceil <= 3) {
        this.lastCountdownBeep = ceil;
        soundEngine.countdownBeep(ceil === 0);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
      }
      for (const a of this.actors) {
        updateCharacterAnimation(a.rig, dt, 'idle', 0, 0, a.state.hasBomb, 0);
      }
      return;
    }

    if (this.sceneMode === 'match' && this.phase === 'winner') {
      this.winnerHoldTimer -= dt;
      for (const a of this.actors) {
        if (!a.state.eliminated) {
          updateCharacterAnimation(a.rig, dt, 'victory', 0, 0, false, 0);
        }
      }
      // Keep celebratory confetti particles animating during the winner banner!
      for (const p of this.particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
        p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      }
      if (this.winnerHoldTimer <= 0) {
        this.finishMatch();
      }
      return;
    }

    if (this.sceneMode === 'match' && this.phase === 'ended') {
      for (const a of this.actors) {
        updateCharacterAnimation(a.rig, dt, a.state.rank === 1 ? 'victory' : 'defeat', 0, 0, false, 0);
      }
      return;
    }

    // Match timer & chaos scheduling
    const progress01 =
      this.sceneMode === 'match' ? 1 - Math.max(0, this.matchTimeRemaining) / Math.max(1, this.matchDuration) : 0;

    if (this.sceneMode === 'match') {
      this.matchTimeRemaining -= dt;

      if (this.activeModeId !== 'lobby' && GAME_MODE_MAP[this.activeModeId].supportsChaos) {
        if (this.activeChaos) {
          this.activeChaos.remaining -= dt;
          if (this.activeChaos.remaining <= 0) {
            this.activeChaos = null;
            this.resetChaosMods();
          }
        } else {
          this.chaosTimer -= dt;
          if (this.chaosTimer <= 0) {
            this.triggerChaosEvent();
            this.chaosTimer = this.activeModeId === GameModeId.SURVIVAL_CHAOS ? 11.5 : 19;
          }
        }
      }

      // Bomb Tag ticking countdown (only tick while >= 2 players remain)
      if (this.activeModeId === GameModeId.BOMB_TAG) {
        const aliveNow = this.actors.filter((a) => !a.state.eliminated);
        if (aliveNow.length > 1) {
          this.bombTimer -= dt;
          if (this.bombTimer < 3.5 && Math.floor((this.bombTimer + dt) * 3) !== Math.floor(this.bombTimer * 3)) {
            soundEngine.tick();
          }
          if (this.bombTimer <= 0) {
            const holder = this.actors.find((a) => a.state.hasBomb && !a.state.eliminated);
            if (holder) {
              soundEngine.explosion();
              this.spawnBurst(holder.body.x, holder.body.y + 1.2, holder.body.z, '#FF5D73', 28);
              holder.state.hasBomb = false;
              this.eliminateActor(holder, `BOOM! ${holder.state.name} exploded!`);
            }
            const alive = this.actors.filter((a) => !a.state.eliminated);
            if (alive.length > 1) {
              const next = alive[Math.floor(Math.random() * alive.length)];
              next.state.hasBomb = true;
              this.bombTimer = 10.5;
              this.showEvent(`${next.state.name} now has the BOMB!`);
            }
          }
        } else {
          this.actors.forEach((a) => (a.state.hasBomb = false));
        }
      }

      // Host broadcasts authoritative timer once every 0.5s
      if (lanBridge.getStatus().role === 'host') {
        this.lanTimerAccum += dt;
        if (this.lanTimerAccum >= 0.5) {
          this.lanTimerAccum = 0;
          lanBridge.sendPacket({
            type: 'round_timer',
            timeRemaining: Math.max(0, this.matchTimeRemaining),
            qualifiedCount: this.actors.filter((a) => a.state.qualified).length,
            aliveCount: this.actors.filter((a) => !a.state.eliminated).length,
            ts: Date.now(),
          });
        }
      }
    }

    stepPlatformsAndHazards(
      this.arena.physics,
      dt,
      this.elapsed,
      progress01,
      this.chaosMods,
      this.activeModeId === GameModeId.FLOOR_IS_LAVA
    );

    // Keyboard input merging for desktop play
    let kbX = 0;
    let kbZ = 0;
    if (this.keyMap.has('KeyA') || this.keyMap.has('ArrowLeft')) kbX -= 1;
    if (this.keyMap.has('KeyD') || this.keyMap.has('ArrowRight')) kbX += 1;
    if (this.keyMap.has('KeyW') || this.keyMap.has('ArrowUp')) kbZ -= 1;
    if (this.keyMap.has('KeyS') || this.keyMap.has('ArrowDown')) kbZ += 1;
    const rawMoveX = kbX !== 0 ? kbX : this.moveX * this.settings.touchSensitivity;
    const rawMoveZ = kbZ !== 0 ? kbZ : this.moveZ * this.settings.touchSensitivity;
    const sprint = this.sprintHeld || this.keyMap.has('ShiftLeft') || this.keyMap.has('ShiftRight');

    // Transform local move relative to camera yaw
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const worldMoveX = rawMoveX * cosY + rawMoveZ * sinY;
    const worldMoveZ = -rawMoveX * sinY + rawMoveZ * cosY;

    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    const allBodies = this.actors.map((a) => a.body);
    const allStates = this.actors.map((a) => a.state);

    for (const ent of this.actors) {
      if (ent.state.eliminated) continue;
      ent.slapCooldown = Math.max(0, ent.slapCooldown - dt);
      ent.abilityCooldown = Math.max(0, ent.abilityCooldown - dt);
      ent.state.aliveTime += dt;

      let mx = 0;
      let mz = 0;
      let wantJump = false;
      let wantSprint = false;

      if (ent.state.isLocal && !ent.state.finished) {
        mx = worldMoveX;
        mz = worldMoveZ;
        wantSprint = sprint;
        if (this.jumpBuffer > 0 && ent.body.grounded) {
          wantJump = true;
          this.jumpBuffer = 0;
          soundEngine.jump();
          if (this.callbacks.onLocalJump) this.callbacks.onLocalJump();
        }
        if (this.slapRequested) {
          this.slapRequested = false;
          this.performSlap(ent);
        }
        if (this.abilityRequested) {
          this.abilityRequested = false;
          this.performAbility(ent);
        }
      } else if (ent.state.isBot && !ent.state.finished) {
        const intent = computeBotIntent(
          ent.state,
          ent.body,
          this.activeModeId,
          this.arena.physics,
          allBodies,
          allStates,
          this.difficulty,
          this.elapsed,
          ent.seed
        );
        mx = intent.moveX;
        mz = intent.moveZ;
        wantJump = intent.jump;
        wantSprint = intent.sprint;
        if (intent.slap) this.performSlap(ent);
        if (intent.ability) this.performAbility(ent);
        if (intent.emote) {
          const def = EMOTES.find((e) => e.id === intent.emote);
          triggerRigEmote(ent.rig, intent.emote, def?.duration ?? 2.4);
        }
      }

      ent.wasGrounded = ent.body.grounded;
      stepActorPhysics(
        ent.body,
        mx,
        mz,
        wantJump,
        wantSprint,
        this.arena.physics,
        this.chaosMods,
        dt,
        this.elapsed,
        () => {
          ent.rig.landSquash = 1.0;
          if (ent.state.isLocal) soundEngine.land();
        },
        () => {
          ent.rig.landSquash = 1.2;
          if (ent.state.isLocal) soundEngine.jump();
        },
        () => {
          ent.rig.hitFlashTimer = 0.28;
          if (ent.state.isLocal) soundEngine.bump();
        },
        this.activeModeId === GameModeId.FLOOR_IS_LAVA
      );

      // Kill plane / fall check (never eliminate qualified finishers or Hide & Seek seeker!)
      if (!ent.state.finished && ent.body.y < this.arena.physics.killY) {
        if (
          this.activeModeId === 'lobby' ||
          this.activeModeId === GameModeId.CRAZY_RACE ||
          this.activeModeId === GameModeId.COIN_RUSH ||
          this.activeModeId === GameModeId.TEAM_BATTLE ||
          (this.activeModeId === GameModeId.HIDE_AND_SEEK && ent.state.isSeeker)
        ) {
          ent.body.x = ent.body.checkpointX;
          ent.body.y = ent.body.checkpointY + 1.2;
          ent.body.z = ent.body.checkpointZ;
          ent.body.vx = 0;
          ent.body.vy = 0;
          ent.body.vz = 0;
          ent.body.ragdollTimer = 0;
          ent.state.falls += 1;
          if (ent.state.isLocal) soundEngine.fall();
        } else {
          this.eliminateActor(ent, `${ent.state.name} fell off!`);
        }
      }

      // Crazy Race finish line qualification — NEVER ends immediately on first finisher!
      if (
        this.activeModeId === GameModeId.CRAZY_RACE &&
        !ent.state.finished &&
        this.arena.physics.finishZ !== undefined &&
        ent.body.z <= this.arena.physics.finishZ
      ) {
        this.qualifyActor(ent);
      }

      // King of the Platform & Team Battle crown scoring
      if (
        (this.activeModeId === GameModeId.KING_OF_PLATFORM || this.activeModeId === GameModeId.TEAM_BATTLE) &&
        this.arena.physics.crownZone
      ) {
        const cz = this.arena.physics.crownZone;
        if (Math.hypot(ent.body.x - cz.x, ent.body.z - cz.z) <= cz.radius && ent.body.y >= -0.5) {
          ent.state.roundScore += dt * 4.5;
        }
      }

      // Coin Rush pickups
      if (this.activeModeId === GameModeId.COIN_RUSH) {
        for (const c of this.arena.physics.coins) {
          if (c.collected) continue;
          if (Math.hypot(ent.body.x - c.x, ent.body.y + 0.7 - c.y, ent.body.z - c.z) < 1.35) {
            c.collected = true;
            c.respawnTimer = 6.5;
            c.mesh.visible = false;
            ent.state.coinsCollected += c.value;
            ent.state.roundScore += c.value;
            this.spawnBurst(c.x, c.y, c.z, c.value >= 5 ? '#38BDF8' : '#FACC15', 8);
            if (ent.state.isLocal) soundEngine.coin();
          }
        }
      }

      // Hide & Seek proximity auto-tag for seekers
      if (this.activeModeId === GameModeId.HIDE_AND_SEEK && ent.state.isSeeker) {
        for (const other of this.actors) {
          if (other.state.isSeeker || other.state.found || other.state.eliminated) continue;
          if (Math.hypot(other.body.x - ent.body.x, other.body.z - ent.body.z) < 1.9) {
            other.state.found = true;
            ent.state.eliminations += 1;
            ent.state.roundScore += 25;
            this.spawnBurst(other.body.x, other.body.y + 1, other.body.z, '#10B981', 14);
            this.eliminateActor(other, `${ent.state.name} found ${other.state.name}!`, 'found');
          }
        }
      }

      // Sync visual transform & animation state
      const speed = Math.hypot(ent.body.vx, ent.body.vz);
      const state: AnimState = ent.state.finished
        ? 'victory'
        : ent.body.ragdollTimer > 0
        ? 'ragdoll'
        : ent.body.getupTimer > 0
        ? 'getup'
        : ent.body.stumbleTimer > 0
        ? 'stumble'
        : !ent.body.grounded
        ? ent.body.vy > 0.5
          ? 'jump'
          : 'fall'
        : speed > 9.0
        ? 'sprint'
        : speed > 3.6
        ? 'run'
        : speed > 0.4
        ? 'walk'
        : 'idle';

      ent.animState = state;
      ent.rig.root.position.set(ent.body.x, ent.body.y, ent.body.z);
      ent.rig.root.rotation.y = ent.body.yaw;
      ent.rig.root.scale.setScalar(ent.body.currentScale);
      updateCharacterAnimation(
        ent.rig,
        dt,
        state,
        Math.min(1, speed / 11),
        ent.body.groundDist,
        ent.state.hasBomb,
        THREE.MathUtils.clamp(1 - this.bombTimer / 10.5, 0, 1)
      );
    }

    // Broadcast throttled local player state over LAN when connected
    if (lanBridge.getStatus().connected && (this.sceneMode === 'match' || this.sceneMode === 'lobby')) {
      this.lanStateAccum += dt;
      if (this.lanStateAccum >= 0.06) {
        this.lanStateAccum = 0;
        const localEnt = this.actors.find((a) => a.state.isLocal);
        if (localEnt && !localEnt.state.eliminated) {
          lanBridge.sendPacket({
            type: 'state',
            playerId: localEnt.state.id,
            x: Number(localEnt.body.x.toFixed(2)),
            y: Number(localEnt.body.y.toFixed(2)),
            z: Number(localEnt.body.z.toFixed(2)),
            yaw: Number(localEnt.body.yaw.toFixed(2)),
            state: localEnt.animState,
            ts: Date.now(),
          });
        }
      }
    }

    // Player-to-player elastic collision (exclude qualified & eliminated actors so they never interfere!)
    const activeBodies = this.actors.filter((a) => !a.state.eliminated && !a.state.finished).map((a) => a.body);
    resolveActorCollisions(activeBodies, (a, b) => {
      if (this.activeModeId === GameModeId.BOMB_TAG) {
        const ea = this.actors.find((x) => x.state.id === a.id);
        const eb = this.actors.find((x) => x.state.id === b.id);
        if (ea && eb) {
          if (ea.state.hasBomb && !eb.state.hasBomb && eb.body.hitCooldown <= 0) {
            ea.state.hasBomb = false;
            eb.state.hasBomb = true;
            eb.body.hitCooldown = 0.8;
            this.showEvent(`${eb.state.name} got the BOMB!`);
            soundEngine.bump();
          } else if (eb.state.hasBomb && !ea.state.hasBomb && ea.body.hitCooldown <= 0) {
            eb.state.hasBomb = false;
            ea.state.hasBomb = true;
            ea.body.hitCooldown = 0.8;
            this.showEvent(`${ea.state.name} got the BOMB!`);
            soundEngine.bump();
          }
        }
      }
    });

    // Update particles
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }

    // Mode-specific round end conditions
    if (this.sceneMode === 'match' && this.activeModeId !== 'lobby' && lanBridge.getStatus().role !== 'guest') {
      const def = GAME_MODE_MAP[this.activeModeId];
      const alive = this.actors.filter((a) => !a.state.eliminated);
      const unfinished = this.actors.filter((a) => !a.state.eliminated && !a.state.finished);

      if (this.matchTimeRemaining <= 0) {
        this.finishMatch();
      } else if (def.id === GameModeId.LAST_MAN_STANDING) {
        // SPECIAL EXCEPTION: Last Man Standing immediately declares the final survivor winner!
        if (alive.length <= 1) {
          const champ = alive[0];
          if (champ) {
            this.winnerBanner = `${champ.state.name} WINS!`;
            this.spawnBurst(champ.body.x, champ.body.y + 2.0, champ.body.z, '#FACC15', 28);
            soundEngine.victory();
          }
          this.phase = 'winner';
          this.winnerHoldTimer = 2.1;
        }
      } else if (def.id === GameModeId.CRAZY_RACE) {
        // End Crazy Race ONLY when all active racers have qualified or timer expires
        if (unfinished.length === 0) {
          this.finishMatch();
        }
      } else if (def.id === GameModeId.HIDE_AND_SEEK) {
        // End Hide & Seek when all hiders are found or timer expires
        const hiddenLeft = this.actors.filter((a) => !a.state.isSeeker && !a.state.found && !a.state.eliminated).length;
        if (hiddenLeft === 0) this.finishMatch();
      } else if (def.id === GameModeId.TEAM_BATTLE) {
        // End Team Battle when timer expires OR a team reaches 250 target score
        let t0 = 0;
        let t1 = 0;
        for (const a of this.actors) {
          if (a.state.team === 0) t0 += a.state.roundScore;
          if (a.state.team === 1) t1 += a.state.roundScore;
        }
        if (t0 >= 250 || t1 >= 250) {
          this.finishMatch();
        }
      } else if (def.id === GameModeId.COIN_RUSH) {
        // Coin Rush ALWAYS runs until timer expires (handled above)
      } else if (def.isSurvival) {
        // Other survival modes (Bomb Tag, King of Platform, Floor Is Lava, Slap Arena, Survival Chaos):
        // Never abruptly cut off after 1st elimination; only finish if 0 remain or timer expires,
        // or do a short 3s victory wrap-up when literally 1 lone survivor remains.
        if (alive.length === 0) {
          this.finishMatch();
        } else if (alive.length === 1) {
          if (this.lastSurvivorWrapTimer < 0) {
            this.lastSurvivorWrapTimer = 3.0;
            this.showEvent(`${alive[0].state.name} is the last survivor! Finishing...`, 3.0);
          } else {
            this.lastSurvivorWrapTimer -= dt;
            if (this.lastSurvivorWrapTimer <= 0) this.finishMatch();
          }
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.sceneMode === 'menu') {
      // Clean landscape framing: hero prominently centered above the two primary buttons!
      const sway = Math.sin(this.elapsed * 0.35) * 0.75;
      this.camera.position.set(sway, 3.05, -4.3);
      this.camera.lookAt(0, 2.05, -10.6);
      return;
    }

    if (this.sceneMode === 'customize') {
      this.previewYaw += dt * 0.22;
      this.camera.position.set(0, 2.35, -7.2);
      this.camera.lookAt(0, 2.05, -11.5);
      return;
    }

    // Automatically spectate an unfinished/active player if local player is eliminated OR already qualified!
    const local =
      this.actors.find((a) => a.state.isLocal && !a.state.eliminated && !a.state.finished) ??
      this.actors.find((a) => !a.state.eliminated && !a.state.finished) ??
      this.actors.find((a) => !a.state.eliminated) ??
      this.actors[0];
    if (!local) return;

    const dist = this.activeModeId === GameModeId.CRAZY_RACE ? 12.5 : 13.8;
    const height = Math.sin(this.camPitch) * dist + 1.8;
    const hDist = Math.cos(this.camPitch) * dist;

    _camTarget.set(local.body.x, local.body.y + 1.6, local.body.z);
    _camDesired.set(
      local.body.x + Math.sin(this.camYaw) * hDist,
      local.body.y + height,
      local.body.z + Math.cos(this.camYaw) * hDist
    );

    const k = this.isSoftwareGl ? 10 : 7.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, k, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, k, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, k, dt);

    _lookAtPos.copy(_camTarget);
    this.camera.lookAt(_lookAtPos);

    // Keep shadow camera centered around active player for crisp mobile shadows
    this.keyLight.position.set(local.body.x + 20, local.body.y + 34, local.body.z + 18);
    this.keyLight.target.position.copy(_camTarget);
  }

  private pushHud(): void {
    if (this.sceneMode !== 'match' && this.sceneMode !== 'lobby') return;
    const local = this.actors.find((a) => a.state.isLocal) ?? this.actors[0];
    if (!local) return;
    const aliveCount = this.actors.filter((a) => !a.state.eliminated).length;
    let team0 = 0;
    let team1 = 0;
    for (const a of this.actors) {
      if (a.state.team === 0) team0 += a.state.roundScore;
      if (a.state.team === 1) team1 += a.state.roundScore;
    }

    const modeDef = this.activeModeId === 'lobby' ? GAME_MODE_MAP[GameModeId.CRAZY_RACE] : GAME_MODE_MAP[this.activeModeId];
    const ab = ABILITIES.find((a) => a.id === this.activeAbility) ?? ABILITIES[1];

    // Live rough rank calculation
    const qualifiedCount = this.actors.filter((a) => a.state.qualified).length;
    let rank = 1;
    if (this.activeModeId === GameModeId.CRAZY_RACE && local.state.qualified) {
      rank = local.state.qualificationOrder;
    } else {
      for (const other of this.actors) {
        if (other.state.id === local.state.id) continue;
        if (this.activeModeId === GameModeId.CRAZY_RACE) {
          if (other.state.qualified || (!local.state.qualified && other.body.z < local.body.z)) rank++;
        } else if (this.activeModeId === GameModeId.COIN_RUSH) {
          if (other.state.coinsCollected > local.state.coinsCollected) rank++;
        } else {
          if (other.state.roundScore > local.state.roundScore) rank++;
        }
      }
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      modeId: modeDef.id,
      modeName: this.activeModeId === 'lobby' ? 'Party Lobby Plaza' : modeDef.name,
      instructions: this.activeModeId === 'lobby' ? 'Run, bounce & tap Emote to party while waiting!' : modeDef.instructions,
      timeRemaining: Math.max(0, this.matchTimeRemaining),
      playerRank: rank,
      totalPlayers: this.actors.length,
      aliveCount,
      qualifiedCount,
      localScore: this.activeModeId === GameModeId.COIN_RUSH ? local.state.coinsCollected : Math.round(local.state.roundScore),
      localEliminated: local.state.eliminated,
      localFinished: local.state.finished,
      localQualified: local.state.qualified,
      localQualificationOrder: local.state.qualificationOrder,
      localHasBomb: local.state.hasBomb,
      bombTimer: Math.max(0, this.bombTimer),
      localIsSeeker: local.state.isSeeker,
      teamScores: [Math.round(team0), Math.round(team1)],
      activeChaos: this.activeChaos
        ? {
            name: this.activeChaos.second
              ? `${this.activeChaos.def.name} + ${this.activeChaos.second.name}`
              : this.activeChaos.def.name,
            banner: this.activeChaos.def.banner,
            color: this.activeChaos.def.color,
            remaining: this.activeChaos.remaining,
          }
        : null,
      abilityId: ab.id,
      abilityCooldown: Math.max(0, local.abilityCooldown),
      abilityMaxCooldown: ab.cooldown,
      slapCooldown: Math.max(0, local.slapCooldown),
      slapMaxCooldown: 1.1,
      tournamentRound: this.tournamentRound,
      tournamentTotal: this.tournamentTotal,
      eventFeed: this.eventFeed,
      winnerBanner: this.winnerBanner,
      isLobby: this.activeModeId === 'lobby',
      fps: this.currentFps,
      lobbyPlayers: this.actors.map((a) => ({
        id: a.state.id,
        name: a.state.name,
        isHost: a.state.isHost,
        isBot: a.state.isBot,
        connected: a.state.connected,
      })),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const minInterval = this.settings.fpsTarget === 30 ? 31 : 0;
    const elapsedMs = now - this.lastFrameMs;

    if (!this.isSoftwareGl && minInterval > 0 && elapsedMs < minInterval) {
      this.frameId = requestAnimationFrame(this.loop);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.008, elapsedMs / 1000));
    this.lastFrameMs = now;

    this.fpsSamples++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.6) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    this.stepSimulation(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.pushHud();
    }

    if (this.isSoftwareGl) this.afterDraw(this.loop);
    else this.frameId = requestAnimationFrame(this.loop);
  };

  private computeLandscapeFov(aspect: number): number {
    // Reference 16:9 landscape FOV = 56°. Preserve vertical FOV on ultra-wide (20:9/21:9);
    // widen vertical FOV smoothly on narrower landscape ratios (4:3/16:10) so hazards never clip.
    const baseFov = 56;
    const refAspect = 16 / 9;
    if (aspect >= refAspect) return baseFov;
    const safeAspect = Math.max(0.75, aspect);
    const rad = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov * 0.5)) * (refAspect / safeAspect));
    return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(rad), baseFov, 70);
  }

  public refreshLayout(): void {
    this.handleResize();
    this.resizeTimers.forEach((id) => window.clearTimeout(id));
    this.resizeTimers = [
      window.setTimeout(() => this.handleResize(), 80),
      window.setTimeout(() => this.handleResize(), 260),
    ];
  }

  private handleOrientationChange = (): void => {
    this.refreshLayout();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || this.container.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || this.container.clientHeight || window.innerHeight));
    const aspect = w / h;
    const gfx = this.settings.graphics;
    const maxPr = this.isSoftwareGl ? 1 : gfx === 'low' ? 1 : gfx === 'high' ? 2 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    this.camera.fov = this.computeLandscapeFov(aspect);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keyMap.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyE' || e.code === 'KeyF') {
      this.triggerSlap();
    } else if (e.code === 'KeyQ') {
      this.triggerAbility();
    } else if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      const emote = this.localLoadout.equippedEmotes[idx];
      if (emote && (this.sceneMode === 'lobby' || this.sceneMode === 'match')) {
        this.triggerEmote(emote);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keyMap.delete(e.code);
  };

  private handleVisibilityChange = (): void => {
    if (!document.hidden) {
      this.lastFrameMs = performance.now();
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeTimers.forEach((id) => window.clearTimeout(id));
    this.resizeTimers = [];
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.unsubLan) this.unsubLan();
    this.clearArenaAndActors();
    this.disposeObjectTree(this.particleGroup);
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
