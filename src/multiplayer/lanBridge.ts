import { CosmeticLoadout, DiscoveredHost, EmoteId, GameModeId, LanStatus } from '../types/game';

/**
 * Native Capacitor plugin interface implemented in:
 * android/app/src/main/java/com/gaureshgames/lolrush/LolRushLanPlugin.kt
 */
interface LolRushLanNativePlugin {
  startHost(opts: { hostName: string; playerId: string; roomCode: string; maxPlayers: number; loadoutJson: string }): Promise<{ roomCode: string; port: number; localIp: string }>;
  stopHost(): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  joinHost(opts: { roomCode: string; hostAddress: string; port: number; playerId: string; playerName: string; loadoutJson: string }): Promise<{ connected: boolean; error?: string }>;
  disconnect(): Promise<void>;
  sendMessage(opts: { json: string }): Promise<void>;
  kickPlayer(opts: { playerId: string }): Promise<void>;
  openHotspotSettings(): Promise<void>;
  checkNetworkInfo(): Promise<{ wifiConnected: boolean; localIp: string; isHotspotLikely: boolean }>;
  addListener(eventName: string, listener: (data: Record<string, unknown>) => void): Promise<{ remove: () => void }>;
}

export type LanPacket =
  | { type: 'emote'; playerId: string; emoteId: EmoteId; ts: number }
  | { type: 'state'; playerId: string; x: number; y: number; z: number; yaw: number; state: string; ts: number }
  | { type: 'slap'; playerId: string; x: number; z: number; ts: number }
  | { type: 'vote'; playerId: string; modeId: GameModeId; ts: number }
  | { type: 'start_match'; modeId: GameModeId; isTournament: boolean; roundNumber?: number; tournamentTotal?: number; ts: number }
  | { type: 'chaos'; eventId: string; ts: number }
  | { type: 'round_qualify'; playerId: string; order: number; finishTime: number; ts: number }
  | { type: 'round_eliminate'; playerId: string; order: number; aliveTime: number; reason: string; ts: number }
  | { type: 'round_timer'; timeRemaining: number; qualifiedCount: number; aliveCount: number; ts: number }
  | { type: 'round_end'; modeId: GameModeId; winnerAnnouncement?: string | null; winningTeam?: 0 | 1 | -1; results: { id: string; rank: number; roundScore: number; roundPointsEarned: number; tournamentPoints: number; roundVictories: number; bestPlacement: number; statusTag: string; finishTime: number; qualificationOrder: number; eliminated: boolean; qualified: boolean; finished: boolean; aliveTime: number }[]; ts: number }
  | { type: 'tournament_standings'; standings: { id: string; name: string; tournamentPoints: number; roundVictories: number; bestPlacement: number }[]; ts: number }
  | { type: 'roster'; players: { id: string; name: string; isHost: boolean; connected: boolean; loadout?: CosmeticLoadout }[]; ts: number };

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

class LanBridge {
  private plugin: LolRushLanNativePlugin | null = null;
  private status: LanStatus = {
    nativeAvailable: false,
    role: 'none',
    roomCode: '',
    connected: false,
    players: [],
    discoveredHosts: [],
    error: null,
    hotspotHint: null,
  };
  private listeners = new Set<(s: LanStatus) => void>();
  private packetListeners = new Set<(p: LanPacket) => void>();
  private initialized = false;
  private lastSendMs = 0;

  constructor() {
    this.detectNative();
  }

  private detectNative(): void {
    if (typeof window === 'undefined') return;
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { LolRushLan?: LolRushLanNativePlugin } } }).Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.LolRushLan) {
      this.plugin = cap.Plugins.LolRushLan;
      this.status.nativeAvailable = true;
      this.setupListeners();
    } else {
      this.status.nativeAvailable = false;
      this.status.hotspotHint =
        'Running in Web Preview. Real offline hotspot LAN multiplayer activates automatically inside the compiled Android APK (LolRushLanPlugin.kt). You can still play Solo, vs AI, and 5-Round Tournaments right here!';
    }
  }

  private async setupListeners(): Promise<void> {
    if (!this.plugin || this.initialized) return;
    this.initialized = true;

    await this.plugin.addListener('hostDiscovered', (data) => {
      const host: DiscoveredHost = {
        roomCode: String(data.roomCode || ''),
        hostName: String(data.hostName || 'Host'),
        hostAddress: String(data.hostAddress || ''),
        port: Number(data.port || 45455),
        playerCount: Number(data.playerCount || 1),
        maxPlayers: Number(data.maxPlayers || 8),
        lastSeen: Date.now(),
      };
      if (!host.roomCode || !host.hostAddress) return;
      const existing = this.status.discoveredHosts.filter((h) => h.roomCode !== host.roomCode);
      this.status.discoveredHosts = [host, ...existing].slice(0, 12);
      this.emit();
    });

    await this.plugin.addListener('packetReceived', (data) => {
      try {
        const raw = String(data.json || '');
        if (!raw || raw.length > 8192) return;
        const parsed = JSON.parse(raw) as LanPacket;
        if (!parsed || typeof parsed.type !== 'string') return;
        if (parsed.type === 'roster' && Array.isArray(parsed.players)) {
          this.status.players = parsed.players;
          this.emit();
        }
        this.packetListeners.forEach((cb) => cb(parsed));
      } catch {
        // Ignore malformed packet
      }
    });

    await this.plugin.addListener('connectionLost', (data) => {
      this.status.connected = false;
      this.status.role = 'none';
      this.status.players = [];
      this.status.error = String(data.reason || 'Host disconnected from the local session.');
      this.emit();
    });
  }

  public getStatus(): LanStatus {
    return { ...this.status, discoveredHosts: [...this.status.discoveredHosts], players: [...this.status.players] };
  }

  public subscribeStatus(cb: (s: LanStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.getStatus());
    return () => this.listeners.delete(cb);
  }

  public subscribePackets(cb: (p: LanPacket) => void): () => void {
    this.packetListeners.add(cb);
    return () => this.packetListeners.delete(cb);
  }

  private emit(): void {
    const snap = this.getStatus();
    this.listeners.forEach((cb) => cb(snap));
  }

  public async hostGame(hostId: string, hostName: string, loadout: CosmeticLoadout): Promise<boolean> {
    this.status.error = null;
    const roomCode = generateRoomCode();

    if (!this.plugin) this.detectNative();
    if (!this.plugin) {
      this.status.error =
        'Offline Android hotspot hosting requires the LOL RUSH! Android APK. Use "Play vs Computers" or "Party Lobby (Bots)" to test gameplay in browser preview.';
      this.emit();
      return false;
    }

    try {
      const info = await this.plugin.checkNetworkInfo();
      const res = await this.plugin.startHost({
        hostName,
        playerId: hostId,
        roomCode,
        maxPlayers: 8,
        loadoutJson: JSON.stringify(loadout),
      });
      this.status.role = 'host';
      this.status.roomCode = res.roomCode;
      this.status.connected = true;
      this.status.players = [{ id: hostId, name: hostName, isHost: true, connected: true, loadout }];
      this.status.hotspotHint = info.isHotspotLikely
        ? `Hosting at ${res.localIp}:${res.port}. Share room code ${res.roomCode} with up to 7 friends!`
        : `Server started (${res.localIp}). Make sure Android Mobile Hotspot is ON so friends can connect.`;
      this.emit();
      return true;
    } catch (err) {
      this.status.error = err instanceof Error ? err.message : 'Unable to start local LAN host server.';
      this.emit();
      return false;
    }
  }

  public async scanForHosts(): Promise<void> {
    this.status.error = null;
    if (!this.plugin) {
      this.status.error = 'LAN UDP discovery requires the Android APK connected to a host hotspot.';
      this.emit();
      return;
    }
    try {
      this.status.discoveredHosts = [];
      await this.plugin.startDiscovery();
      this.emit();
    } catch (err) {
      this.status.error = err instanceof Error ? err.message : 'Could not scan local network.';
      this.emit();
    }
  }

  public async joinByCode(
    roomCode: string,
    playerId: string,
    playerName: string,
    loadout: CosmeticLoadout
  ): Promise<boolean> {
    this.status.error = null;
    const normalized = roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      this.status.error = 'Enter a valid 6-character room code.';
      this.emit();
      return false;
    }

    if (!this.plugin) {
      this.status.error =
        'Joining a real 6-character LAN room code requires the Android APK connected to the host hotspot.';
      this.emit();
      return false;
    }

    const match = this.status.discoveredHosts.find((h) => h.roomCode.toUpperCase() === normalized);
    if (!match) {
      this.status.error = `No host found for room ${normalized} on this hotspot. Tap "Scan Hotspot" and confirm both phones are on the same network.`;
      this.emit();
      return false;
    }

    try {
      const res = await this.plugin.joinHost({
        roomCode: normalized,
        hostAddress: match.hostAddress,
        port: match.port,
        playerId,
        playerName,
        loadoutJson: JSON.stringify(loadout),
      });
      if (!res.connected) {
        this.status.error = res.error || 'Host rejected the connection.';
        this.emit();
        return false;
      }
      this.status.role = 'guest';
      this.status.roomCode = normalized;
      this.status.connected = true;
      this.emit();
      return true;
    } catch (err) {
      this.status.error = err instanceof Error ? err.message : 'Failed to connect to host.';
      this.emit();
      return false;
    }
  }

  public async sendPacket(packet: LanPacket): Promise<void> {
    if (!this.plugin || !this.status.connected) return;
    // Simple client rate limiter (max ~20hz for state packets)
    if (packet.type === 'state') {
      const now = performance.now();
      if (now - this.lastSendMs < 48) return;
      this.lastSendMs = now;
    }
    const json = JSON.stringify(packet);
    if (json.length > 8192) return;
    await this.plugin.sendMessage({ json });
  }

  public async kickPlayer(playerId: string): Promise<void> {
    if (!this.plugin || this.status.role !== 'host') return;
    await this.plugin.kickPlayer({ playerId });
    this.status.players = this.status.players.filter((p) => p.id !== playerId);
    this.emit();
  }

  public async openHotspotSettings(): Promise<void> {
    if (!this.plugin) {
      this.status.error = 'Open Settings → Connections → Mobile Hotspot on your Android device.';
      this.emit();
      return;
    }
    await this.plugin.openHotspotSettings();
  }

  public async leaveSession(): Promise<void> {
    if (this.plugin) {
      try {
        if (this.status.role === 'host') await this.plugin.stopHost();
        else await this.plugin.disconnect();
        await this.plugin.stopDiscovery();
      } catch {
        // ignore
      }
    }
    this.status.role = 'none';
    this.status.roomCode = '';
    this.status.connected = false;
    this.status.players = [];
    this.status.discoveredHosts = [];
    this.status.error = null;
    this.emit();
  }
}

export const lanBridge = new LanBridge();
