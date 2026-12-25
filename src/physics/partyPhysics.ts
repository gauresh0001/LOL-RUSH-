import * as THREE from 'three';

export interface PlatformBox {
  id: string;
  mesh: THREE.Object3D;
  x: number;
  y: number; // top surface Y
  z: number;
  halfW: number;
  height: number;
  halfD: number;
  shape?: 'box' | 'cylinder';
  radius?: number;
  vx: number;
  vy: number;
  vz: number;
  slippery?: boolean;
  bounce?: number;
  isWall?: boolean;
  isLavaTile?: boolean;
  tileState?: 'safe' | 'warn' | 'gone';
  tileTimer?: number;
  origY: number;
  origX: number;
  origZ: number;
  moveAmp?: { x?: number; y?: number; z?: number; freq?: number; phase?: number };
  shrinkStart?: number;
}

export interface HazardSpinner {
  mesh: THREE.Object3D;
  cx: number;
  cy: number;
  cz: number;
  length: number;
  thickness: number;
  angle: number;
  speed: number;
  knockback: number;
  kind: 'spinner' | 'pendulum' | 'bumper';
  radius?: number;
  phase?: number;
  amp?: number;
}

export interface ChaosBall {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  active: boolean;
}

export interface CoinPickup {
  id: string;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  value: number;
  collected: boolean;
  respawnTimer: number;
}

export interface CheckpointZone {
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfD: number;
}

export interface ActorBody {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  radius: number;
  grounded: boolean;
  groundDist: number;
  onSlippery: boolean;
  ragdollTimer: number;
  stumbleTimer: number;
  getupTimer: number;
  dashTimer: number;
  hitCooldown: number;
  lastHitBy: string | null;
  lastHitTime: number;
  checkpointX: number;
  checkpointY: number;
  checkpointZ: number;
  scaleTarget: number;
  currentScale: number;
}

export interface ArenaPhysicsData {
  platforms: PlatformBox[];
  hazards: HazardSpinner[];
  coins: CoinPickup[];
  chaosBalls: ChaosBall[];
  checkpoints: CheckpointZone[];
  finishZ?: number;
  finishY?: number;
  killY: number;
  crownZone?: { x: number; z: number; radius: number };
  teamZones?: { x: number; z: number; radius: number; team: 0 | 1 }[];
  spawns: { x: number; y: number; z: number }[];
  boundsRadius?: number;
}

export interface ChaosModifiers {
  lowGravity: boolean;
  slipperyFloor: boolean;
  windX: number;
  windZ: number;
  speedBoost: boolean;
  tinyMode: boolean;
  platformShake: boolean;
  randomBounce: boolean;
}

export function createActorBody(id: string, x: number, y: number, z: number): ActorBody {
  return {
    id,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    radius: 0.56,
    grounded: true,
    groundDist: 0,
    onSlippery: false,
    ragdollTimer: 0,
    stumbleTimer: 0,
    getupTimer: 0,
    dashTimer: 0,
    hitCooldown: 0,
    lastHitBy: null,
    lastHitTime: 0,
    checkpointX: x,
    checkpointY: y,
    checkpointZ: z,
    scaleTarget: 1,
    currentScale: 1,
  };
}

export function applyKnockback(
  target: ActorBody,
  dirX: number,
  dirZ: number,
  force: number,
  upForce: number,
  ragdollSec: number,
  attackerId?: string,
  nowSec?: number
): void {
  const len = Math.hypot(dirX, dirZ) || 1;
  target.vx = (dirX / len) * force;
  target.vz = (dirZ / len) * force;
  target.vy = Math.max(target.vy, upForce);
  target.grounded = false;
  target.ragdollTimer = Math.max(target.ragdollTimer, ragdollSec);
  target.stumbleTimer = Math.max(target.stumbleTimer, ragdollSec + 0.35);
  if (attackerId) {
    target.lastHitBy = attackerId;
    target.lastHitTime = nowSec ?? 0;
  }
}

export function stepPlatformsAndHazards(
  arena: ArenaPhysicsData,
  dt: number,
  elapsed: number,
  progress01: number,
  chaos: ChaosModifiers,
  isLavaMode: boolean
): void {
  for (const p of arena.platforms) {
    const prevX = p.x;
    const prevY = p.y;
    const prevZ = p.z;

    if (p.moveAmp) {
      const f = p.moveAmp.freq ?? 1.2;
      const ph = p.moveAmp.phase ?? 0;
      const s = Math.sin(elapsed * f + ph);
      p.x = p.origX + (p.moveAmp.x ?? 0) * s;
      p.y = p.origY + (p.moveAmp.y ?? 0) * s;
      p.z = p.origZ + (p.moveAmp.z ?? 0) * s;
    }

    if (p.isLavaTile && isLavaMode) {
      if (p.tileState === 'warn') {
        p.tileTimer = (p.tileTimer ?? 0) - dt;
        p.mesh.position.x = p.x + Math.sin(elapsed * 45) * 0.12;
        const m = (p.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m && m.emissive) {
          m.emissive.setHex(Math.sin(elapsed * 24) > 0 ? 0xff4500 : 0xfacc15);
          m.emissiveIntensity = 0.85;
        }
        if ((p.tileTimer ?? 0) <= 0) {
          p.tileState = 'gone';
          p.tileTimer = 5.5 + Math.random() * 2.5;
          p.mesh.visible = false;
        }
      } else if (p.tileState === 'gone') {
        p.tileTimer = (p.tileTimer ?? 0) - dt;
        if ((p.tileTimer ?? 0) <= 0) {
          p.tileState = 'safe';
          p.mesh.visible = true;
          p.mesh.position.set(p.x, p.y - p.height / 2, p.z);
          const m = (p.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && m.emissive) m.emissiveIntensity = 0.05;
        }
      }
    }

    if (p.shrinkStart !== undefined && progress01 > p.shrinkStart) {
      const k = Math.min(1, (progress01 - p.shrinkStart) / 0.25);
      p.y = p.origY - k * 12;
      p.mesh.visible = k < 0.98;
    }

    p.vx = dt > 0.0001 ? (p.x - prevX) / dt : 0;
    p.vy = dt > 0.0001 ? (p.y - prevY) / dt : 0;
    p.vz = dt > 0.0001 ? (p.z - prevZ) / dt : 0;

    if (p.tileState !== 'warn') {
      const shakeX = chaos.platformShake ? Math.sin(elapsed * 32 + p.origX) * 0.1 : 0;
      const shakeZ = chaos.platformShake ? Math.cos(elapsed * 29 + p.origZ) * 0.1 : 0;
      p.mesh.position.set(p.x + shakeX, p.y - p.height / 2, p.z + shakeZ);
    } else {
      p.mesh.position.y = p.y - p.height / 2;
    }
  }

  for (const h of arena.hazards) {
    if (h.kind === 'spinner') {
      h.angle += h.speed * dt;
      h.mesh.rotation.y = h.angle;
    } else if (h.kind === 'pendulum') {
      const swing = Math.sin(elapsed * h.speed + (h.phase ?? 0)) * (h.amp ?? 0.9);
      h.angle = swing;
      h.mesh.rotation.z = swing;
    } else if (h.kind === 'bumper') {
      const s = 1 + Math.sin(elapsed * 4 + (h.phase ?? 0)) * 0.04;
      h.mesh.scale.set(s, 1, s);
    }
  }

  // Coin rotation & respawn
  for (const c of arena.coins) {
    if (c.collected) {
      c.respawnTimer -= dt;
      if (c.respawnTimer <= 0) {
        c.collected = false;
        c.mesh.visible = true;
      }
    } else {
      c.mesh.rotation.y += dt * 2.8;
      c.mesh.position.y = c.y + Math.sin(elapsed * 3 + c.x) * 0.18;
    }
  }

  // Chaos giant bouncing balls
  for (const b of arena.chaosBalls) {
    if (!b.active) {
      b.mesh.visible = false;
      continue;
    }
    b.mesh.visible = true;
    b.vy -= 18 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.mesh.rotation.x += b.vz * dt * 0.45;
    b.mesh.rotation.z -= b.vx * dt * 0.45;

    if (b.y < b.radius + 0.05) {
      b.y = b.radius + 0.05;
      b.vy = Math.abs(b.vy) * 0.88 + 4;
    }
    const maxR = (arena.boundsRadius ?? 22) - 1;
    const dist = Math.hypot(b.x, b.z);
    if (dist > maxR) {
      const nx = b.x / dist;
      const nz = b.z / dist;
      b.x = nx * maxR;
      b.z = nz * maxR;
      const dot = b.vx * nx + b.vz * nz;
      b.vx -= 2 * dot * nx;
      b.vz -= 2 * dot * nz;
    }
    b.mesh.position.set(b.x, b.y, b.z);
  }
}

export function stepActorPhysics(
  actor: ActorBody,
  moveX: number,
  moveZ: number,
  wantJump: boolean,
  wantSprint: boolean,
  arena: ArenaPhysicsData,
  chaos: ChaosModifiers,
  dt: number,
  elapsed: number,
  onLand?: () => void,
  onBounce?: () => void,
  onHazardHit?: () => void,
  isLavaMode?: boolean
): void {
  actor.hitCooldown = Math.max(0, actor.hitCooldown - dt);
  actor.dashTimer = Math.max(0, actor.dashTimer - dt);
  actor.scaleTarget = chaos.tinyMode ? 0.58 : 1.0;
  actor.currentScale = THREE.MathUtils.damp(actor.currentScale, actor.scaleTarget, 8, dt);

  if (actor.ragdollTimer > 0) {
    actor.ragdollTimer = Math.max(0, actor.ragdollTimer - dt);
    if (actor.ragdollTimer === 0) actor.getupTimer = 0.25;
  }
  if (actor.getupTimer > 0) actor.getupTimer = Math.max(0, actor.getupTimer - dt);
  if (actor.stumbleTimer > 0) actor.stumbleTimer = Math.max(0, actor.stumbleTimer - dt);

  const canControl = actor.ragdollTimer <= 0;
  const slippery = actor.onSlippery || chaos.slipperyFloor;
  const speedMult = (chaos.speedBoost ? 1.38 : 1.0) * (actor.dashTimer > 0 ? 1.85 : 1.0);
  const maxSpeed = (wantSprint ? 11.4 : 8.2) * speedMult;

  const inputLen = Math.hypot(moveX, moveZ);
  const nX = inputLen > 0.05 ? moveX / Math.max(1, inputLen) : 0;
  const nZ = inputLen > 0.05 ? moveZ / Math.max(1, inputLen) : 0;

  if (canControl) {
    const accel = actor.grounded ? (slippery ? 12 : 44) : 16;
    const targetVx = nX * maxSpeed;
    const targetVz = nZ * maxSpeed;
    actor.vx = THREE.MathUtils.damp(actor.vx, targetVx, accel * 0.28, dt);
    actor.vz = THREE.MathUtils.damp(actor.vz, targetVz, accel * 0.28, dt);
    if (inputLen > 0.12) {
      const targetYaw = Math.atan2(nX, nZ);
      let diff = targetYaw - actor.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.yaw += diff * Math.min(1, dt * 13);
    }
  } else {
    // Gentle air/ground friction during ragdoll
    actor.vx *= Math.pow(0.28, dt);
    actor.vz *= Math.pow(0.28, dt);
  }

  // Wind chaos impulse
  actor.vx += chaos.windX * dt;
  actor.vz += chaos.windZ * dt;

  // Jump
  const gravity = chaos.lowGravity ? 15.5 : 32.0;
  const jumpVel = chaos.lowGravity ? 14.5 : 12.6;
  if (wantJump && actor.grounded && canControl) {
    actor.vy = jumpVel;
    actor.grounded = false;
  }

  // Integrate
  const prevY = actor.y;
  actor.vy -= gravity * dt;
  actor.x += actor.vx * dt;
  actor.y += actor.vy * dt;
  actor.z += actor.vz * dt;

  const wasGrounded = actor.grounded;
  actor.grounded = false;
  actor.onSlippery = false;
  let nearestGroundY = -999;

  // Collide against platforms
  for (const p of arena.platforms) {
    if (p.tileState === 'gone' || !p.mesh.visible) continue;

    if (p.isWall) {
      const dx = actor.x - p.x;
      const dz = actor.z - p.z;
      const overlapX = p.halfW + actor.radius - Math.abs(dx);
      const overlapZ = p.halfD + actor.radius - Math.abs(dz);
      if (overlapX > 0 && overlapZ > 0 && actor.y < p.y && actor.y + 1.5 > p.y - p.height) {
        if (overlapX < overlapZ) {
          actor.x += dx >= 0 ? overlapX : -overlapX;
          actor.vx = dx >= 0 ? Math.max(actor.vx, 2.2) : Math.min(actor.vx, -2.2);
        } else {
          actor.z += dz >= 0 ? overlapZ : -overlapZ;
          actor.vz = dz >= 0 ? Math.max(actor.vz, 2.2) : Math.min(actor.vz, -2.2);
        }
      }
      continue;
    }

    let inside = false;
    if (p.shape === 'cylinder' && p.radius) {
      const d = Math.hypot(actor.x - p.x, actor.z - p.z);
      inside = d <= p.radius + actor.radius * 0.48;
    } else {
      inside =
        Math.abs(actor.x - p.x) <= p.halfW + actor.radius * 0.42 &&
        Math.abs(actor.z - p.z) <= p.halfD + actor.radius * 0.42;
    }

    if (inside) {
      if (p.y <= actor.y + 0.15 && p.y > nearestGroundY) {
        nearestGroundY = p.y;
      }
      // Landing check
      if (actor.vy <= 0 && prevY >= p.y - 0.85 && actor.y <= p.y + 0.12) {
        actor.y = p.y;
        actor.vy = 0;
        actor.grounded = true;
        actor.onSlippery = !!p.slippery;
        actor.x += p.vx * dt;
        actor.z += p.vz * dt;

        // Bounce pad or random bounce chaos
        const bouncePow = p.bounce ?? (chaos.randomBounce && Math.sin(elapsed * 2 + p.x) > 0.25 ? 16.5 : 0);
        if (bouncePow > 0) {
          actor.vy = bouncePow;
          actor.grounded = false;
          if (onBounce) onBounce();
        } else if (!wasGrounded && onLand) {
          onLand();
        }

        // Lava tile warning trigger
        if (isLavaMode && p.isLavaTile && p.tileState === 'safe') {
          p.tileState = 'warn';
          p.tileTimer = 1.15;
        }
      }
    }
  }

  actor.groundDist = nearestGroundY > -500 ? Math.max(0, actor.y - nearestGroundY) : 6;

  // Collide against hazards
  for (const h of arena.hazards) {
    if (h.kind === 'spinner') {
      if (actor.y > h.cy + 1.15 || actor.y + 1.4 < h.cy - 0.8) continue;
      const cos = Math.cos(-h.angle);
      const sin = Math.sin(-h.angle);
      const lx = actor.x - h.cx;
      const lz = actor.z - h.cz;
      const rx = lx * cos - lz * sin;
      const rz = lx * sin + lz * cos;
      if (Math.abs(rx) <= h.length / 2 + actor.radius * 0.5 && Math.abs(rz) <= h.thickness + actor.radius * 0.5) {
        if (actor.hitCooldown <= 0) {
          actor.hitCooldown = 0.55;
          const pushSign = rz >= 0 ? 1 : -1;
          const dirX = -Math.sin(h.angle) * pushSign + (h.speed > 0 ? Math.cos(h.angle) * 0.5 : -Math.cos(h.angle) * 0.5);
          const dirZ = Math.cos(h.angle) * pushSign + (h.speed > 0 ? Math.sin(h.angle) * 0.5 : -Math.sin(h.angle) * 0.5);
          applyKnockback(actor, dirX, dirZ, h.knockback, 7.2, 0.7);
          if (onHazardHit) onHazardHit();
        }
      }
    } else if (h.kind === 'bumper' && h.radius) {
      const dx = actor.x - h.cx;
      const dz = actor.z - h.cz;
      const d = Math.hypot(dx, dz);
      const minD = h.radius + actor.radius;
      if (d < minD && actor.y < h.cy + 2.4 && actor.y + 1.4 > h.cy - 0.5) {
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        actor.x = h.cx + nx * (minD + 0.08);
        actor.z = h.cz + nz * (minD + 0.08);
        if (actor.hitCooldown <= 0) {
          actor.hitCooldown = 0.28;
          applyKnockback(actor, nx, nz, h.knockback, 5.2, 0.35);
          if (onBounce) onBounce();
        }
      }
    } else if (h.kind === 'pendulum') {
      const armLen = h.length;
      const bx = h.cx + Math.sin(h.angle) * armLen;
      const by = h.cy - Math.cos(h.angle) * armLen;
      const bz = h.cz;
      const dist = Math.hypot(actor.x - bx, actor.y + 0.7 - by, actor.z - bz);
      if (dist < (h.thickness + actor.radius) && actor.hitCooldown <= 0) {
        actor.hitCooldown = 0.55;
        const pushDir = Math.cos(h.angle) >= 0 ? 1 : -1;
        applyKnockback(actor, pushDir * 1.1, (actor.z - bz) * 0.4, h.knockback, 7.5, 0.75);
        if (onHazardHit) onHazardHit();
      }
    }
  }

  // Collide against Chaos Giant Balls
  for (const b of arena.chaosBalls) {
    if (!b.active) continue;
    const dx = actor.x - b.x;
    const dy = actor.y + 0.7 - b.y;
    const dz = actor.z - b.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < b.radius + actor.radius && actor.hitCooldown <= 0) {
      actor.hitCooldown = 0.6;
      applyKnockback(actor, dx, dz, 17, 9.5, 0.9);
      if (onHazardHit) onHazardHit();
    }
  }

  // Checkpoints (Crazy Race)
  for (const cp of arena.checkpoints) {
    if (
      Math.abs(actor.x - cp.x) <= cp.halfW &&
      Math.abs(actor.z - cp.z) <= cp.halfD &&
      Math.abs(actor.y - cp.y) <= 3.0
    ) {
      actor.checkpointX = cp.x;
      actor.checkpointY = cp.y + 0.4;
      actor.checkpointZ = cp.z;
    }
  }
}

export function resolveActorCollisions(
  actors: ActorBody[],
  onPairBump?: (a: ActorBody, b: ActorBody) => void
): void {
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const a = actors[i];
      const b = actors[j];
      if (Math.abs(a.y - b.y) > 1.35) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minD = (a.radius * a.currentScale + b.radius * b.currentScale) * 1.05;
      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const push = (minD - dist) * 0.52;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;

        // Subtle bouncy impulse
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const rel = rvx * nx + rvz * nz;
        if (rel < -0.5) {
          const imp = -rel * 0.65;
          a.vx -= nx * imp;
          a.vz -= nz * imp;
          b.vx += nx * imp;
          b.vz += nz * imp;
        }
        if (onPairBump) onPairBump(a, b);
      }
    }
  }
}
