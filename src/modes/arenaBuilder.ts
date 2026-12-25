import * as THREE from 'three';
import { GameModeId } from '../types/game';
import { GAME_MODE_MAP } from '../data/catalog';
import {
  createSignTexture,
  createSkyGradientTexture,
  getBouncePadTexture,
  getCheckerTexture,
  getCottageWallTexture,
  getGrassTexture,
  getIceTexture,
  getLavaTexture,
  getRoofShingleTexture,
  getStripeTexture,
  getTileBumpTexture,
  getWoodTexture,
} from '../assets/proceduralTextures';
import { ArenaPhysicsData, ChaosBall, CoinPickup, HazardSpinner, PlatformBox } from '../physics/partyPhysics';

export interface BuiltArena {
  group: THREE.Group;
  physics: ArenaPhysicsData;
  skyMesh: THREE.Mesh;
  bgColor: string;
  fogColor: string;
  decorSpinners: THREE.Object3D[];
}

// Sculpted hot-air balloon teardrop silhouette
const _balloonProfile = [
  new THREE.Vector2(0.45, -1.6),
  new THREE.Vector2(0.95, -0.9),
  new THREE.Vector2(1.75, -0.1),
  new THREE.Vector2(2.2, 0.8),
  new THREE.Vector2(2.15, 1.55),
  new THREE.Vector2(1.7, 2.2),
  new THREE.Vector2(0.95, 2.6),
  new THREE.Vector2(0.0, 2.75),
];
const _balloonGeo = new THREE.LatheGeometry(_balloonProfile, 22);

function addSkyAndDecor(
  group: THREE.Group,
  topHex: string,
  horizonHex: string,
  cloudCount = 12,
  includeBalloons = true
): { skyMesh: THREE.Mesh; decorSpinners: THREE.Object3D[] } {
  const skyGeo = new THREE.SphereGeometry(185, 28, 18);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyGradientTexture(topHex, horizonHex),
    side: THREE.BackSide,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Warm stylized sun glow sphere high in sky
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#FFFBEB', fog: false })
  );
  sunDisc.position.set(60, 62, -95);
  group.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(14, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.25, fog: false })
  );
  sunHalo.position.copy(sunDisc.position);
  group.add(sunHalo);

  const decorSpinners: THREE.Object3D[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.14,
  });

  // Layered fluffy cumulus clouds
  for (let i = 0; i < cloudCount; i++) {
    const cg = new THREE.Group();
    const ang = (i / cloudCount) * Math.PI * 2;
    const dist = 48 + (i % 3) * 18;
    cg.position.set(Math.cos(ang) * dist, 14 + (i % 4) * 6, Math.sin(ang) * dist);
    const puffs = [
      { x: -3.4, y: -0.2, z: 0, r: 2.3 },
      { x: -1.4, y: 0.7, z: 0.4, r: 3.1 },
      { x: 0.8, y: 1.2, z: -0.2, r: 3.6 },
      { x: 3.1, y: 0.3, z: 0.3, r: 2.7 },
      { x: 0.2, y: -0.4, z: 1.3, r: 2.2 },
    ];
    puffs.forEach((pf) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pf.r, 14, 10), cloudMat);
      puff.scale.set(1.15, 0.78, 1.0);
      puff.position.set(pf.x, pf.y, pf.z);
      cg.add(puff);
    });
    group.add(cg);
    decorSpinners.push(cg);
  }

  // Sculpted striped hot-air balloons
  if (includeBalloons) {
    const balloonPairs: [string, string][] = [
      ['#FF5D73', '#FEF08A'],
      ['#38BDF8', '#FFFFFF'],
      ['#A855F7', '#F472B6'],
      ['#22C55E', '#FEF08A'],
      ['#FF9F1C', '#FFFFFF'],
      ['#EC4899', '#38BDF8'],
    ];
    const woodMat = new THREE.MeshStandardMaterial({
      map: getWoodTexture('#B45309', '#78350F', 1, 1),
      roughness: 0.82,
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.3;
      const bg = new THREE.Group();
      bg.position.set(Math.cos(ang) * 38, 10 + (i % 3) * 5.5, Math.sin(ang) * 38);
      const [c1, c2] = balloonPairs[i % balloonPairs.length];

      const env = new THREE.Mesh(
        _balloonGeo,
        new THREE.MeshPhysicalMaterial({
          map: getStripeTexture(c1, c2, 4, 1),
          roughness: 0.42,
          clearcoat: 0.25,
        })
      );
      env.scale.setScalar(1.05);
      bg.add(env);

      // Gold equatorial accent band
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.09, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.65 })
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.05;
      bg.add(band);

      // Rigging cables
      [-0.4, 0.4].forEach((rx) => {
        [-0.4, 0.4].forEach((rz) => {
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), ropeMat);
          rope.position.set(rx, -2.25, rz);
          bg.add(rope);
        });
      });

      const basket = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 1.15), woodMat);
      basket.position.y = -3.3;
      bg.add(basket);
      group.add(bg);
    }
  }

  // Distant floating toy islands with emerald grass caps
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, metalness: 0 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.78, metalness: 0 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const isl = new THREE.Group();
    const r = 10 + (i % 3) * 4;
    const h = 22 + (i % 4) * 7;
    isl.position.set(Math.cos(a) * 98, -14 + (i % 3) * 4, Math.sin(a) * 98);
    const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), cliffMat);
    body.rotation.x = Math.PI;
    body.position.y = -h / 2;
    isl.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 0.98, 2.4, 12), capMat);
    top.position.y = 1.0;
    isl.add(top);
    group.add(isl);
  }

  return { skyMesh, decorSpinners };
}

function makeBoxPlatform(
  group: THREE.Group,
  platforms: PlatformBox[],
  id: string,
  x: number,
  topY: number,
  z: number,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  extra?: Partial<PlatformBox>
): PlatformBox {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, topY - h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Crisp glossy toy bumper rim along top edge (skip tall walls/cottages & lava tiles)
  if (!extra?.isWall && !extra?.isLavaTile && h >= 0.7) {
    const rimMat = new THREE.MeshStandardMaterial({
      color: extra?.moveAmp ? 0x38bdf8 : extra?.slippery ? 0xe0f2fe : 0xffffff,
      roughness: 0.3,
      metalness: extra?.moveAmp ? 0.3 : 0.05,
    });
    const rimThick = 0.28;
    const rimH = 0.26;
    const rimY = h / 2 - rimH / 2 + 0.02;

    const rFront = new THREE.Mesh(new THREE.BoxGeometry(w + rimThick * 1.8, rimH, rimThick), rimMat);
    rFront.position.set(0, rimY, d / 2);
    const rBack = rFront.clone();
    rBack.position.set(0, rimY, -d / 2);
    const rLeft = new THREE.Mesh(new THREE.BoxGeometry(rimThick, rimH, d + rimThick * 1.8), rimMat);
    rLeft.position.set(-w / 2, rimY, 0);
    const rRight = rLeft.clone();
    rRight.position.set(w / 2, rimY, 0);
    mesh.add(rFront, rBack, rLeft, rRight);

    // Contrasting dark chassis under-lip for solid visual grounding
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, Math.min(0.45, h * 0.35), d * 0.96),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
    );
    lip.position.y = -h / 2 + Math.min(0.22, h * 0.16);
    mesh.add(lip);
  }

  group.add(mesh);

  const pb: PlatformBox = {
    id,
    mesh,
    x,
    y: topY,
    z,
    halfW: w / 2,
    height: h,
    halfD: d / 2,
    shape: 'box',
    vx: 0,
    vy: 0,
    vz: 0,
    origX: x,
    origY: topY,
    origZ: z,
    ...extra,
  };
  platforms.push(pb);
  return pb;
}

function makeCylPlatform(
  group: THREE.Group,
  platforms: PlatformBox[],
  id: string,
  x: number,
  topY: number,
  z: number,
  radius: number,
  h: number,
  material: THREE.Material,
  extra?: Partial<PlatformBox>
): PlatformBox {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.95, h, 36), material);
  mesh.position.set(x, topY - h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Glossy collar rim around circular platforms & glowing neon ring on bounce pads
  if (extra?.bounce) {
    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.96, 0.2, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.65,
      })
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = h / 2;
    mesh.add(padRing);
  } else if (radius >= 2.8) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.08, 0.28, 12, 42),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.05 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = h / 2 - 0.14;
    mesh.add(collar);
  }

  group.add(mesh);

  const pb: PlatformBox = {
    id,
    mesh,
    x,
    y: topY,
    z,
    halfW: radius,
    height: h,
    halfD: radius,
    shape: 'cylinder',
    radius,
    vx: 0,
    vy: 0,
    vz: 0,
    origX: x,
    origY: topY,
    origZ: z,
    ...extra,
  };
  platforms.push(pb);
  return pb;
}

function makeSpinnerHazard(
  group: THREE.Group,
  hazards: HazardSpinner[],
  cx: number,
  cy: number,
  cz: number,
  length: number,
  speed: number,
  color = 0xff3b5c,
  knockback = 13.5
): void {
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  // Heavy chrome base collar
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.42, 0.35, 22),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 })
  );
  basePlate.position.y = -0.82;
  g.add(basePlate);

  // Glossy yellow hazard hub drum
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.04, 2.15, 22),
    new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.45, clearcoat: 0.6 })
  );
  hub.castShadow = true;
  g.add(hub);

  // Warning beacon dome cap
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xff3b5c,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );
  dome.position.y = 1.05;
  g.add(dome);

  // Cushioned cylindrical candy-striped sweeper roller bar
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, length, 20),
    new THREE.MeshPhysicalMaterial({
      map: getStripeTexture('#FFFFFF', color === 0xff3b5c ? '#FF3B5C' : '#F97316', 4, 1),
      roughness: 0.3,
      clearcoat: 0.55,
    })
  );
  bar.rotation.z = Math.PI / 2;
  bar.castShadow = true;
  g.add(bar);

  // Bouncy padded end caps + chrome trim rings
  [-length / 2, length / 2].forEach((ex) => {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 12),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.65 })
    );
    cap.position.x = ex;
    cap.castShadow = true;
    g.add(cap);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.08, 10, 18),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25, metalness: 0.7 })
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = ex * 0.92;
    g.add(ring);
  });

  group.add(g);
  hazards.push({
    mesh: g,
    cx,
    cy,
    cz,
    length,
    thickness: 0.58,
    angle: Math.random() * Math.PI * 2,
    speed,
    knockback,
    kind: 'spinner',
  });
}

function makeBumper(
  group: THREE.Group,
  hazards: HazardSpinner[],
  cx: number,
  cy: number,
  cz: number,
  radius = 1.45,
  color = 0xec4899
): void {
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  // Chrome pedestal base
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.85, radius * 1.02, 0.38, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.8 })
  );
  plinth.position.y = 0.19;
  g.add(plinth);

  // Candy-striped inflatable bounce ring
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.04, 1.18, 28),
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.75,
    })
  );
  body.position.y = 0.96;
  body.castShadow = true;
  g.add(body);

  // Thick glossy yellow cushion ring
  const cap = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.94, 0.27, 14, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.2, metalness: 0.35, clearcoat: 0.7 })
  );
  cap.rotation.x = Math.PI / 2;
  cap.position.y = 1.52;
  g.add(cap);

  // Domed top star cap
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.76, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.65 })
  );
  dome.scale.y = 0.45;
  dome.position.y = 1.55;
  g.add(dome);

  group.add(g);
  hazards.push({
    mesh: g,
    cx,
    cy,
    cz,
    length: radius * 2,
    thickness: radius,
    angle: 0,
    speed: 0,
    knockback: 14.5,
    kind: 'bumper',
    radius,
    phase: Math.random() * 6,
  });
}

function makePendulum(
  group: THREE.Group,
  hazards: HazardSpinner[],
  cx: number,
  cy: number,
  cz: number,
  length: number,
  speed: number,
  phase = 0
): void {
  // Overhead steel gantry crossbar
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.65, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.75 })
  );
  beam.position.set(cx, cy + 0.32, cz);
  group.add(beam);

  const pivot = new THREE.Group();
  pivot.position.set(cx, cy, cz);

  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.7 })
  );
  pivot.add(hub);

  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, length, 14),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.28, metalness: 0.78 })
  );
  rod.position.y = -length / 2;
  pivot.add(rod);

  // Cushioned giant striped mallet drum
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.22, 2.4, 24),
    new THREE.MeshPhysicalMaterial({
      map: getStripeTexture('#FF6B35', '#FEF08A', 3, 1),
      roughness: 0.28,
      clearcoat: 0.6,
    })
  );
  head.rotation.x = Math.PI / 2;
  head.position.y = -length;
  head.castShadow = true;
  pivot.add(head);

  // End foam rims on mallet
  [-1.2, 1.2].forEach((ez) => {
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(1.28, 1.28, 0.24, 24),
      new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.3, clearcoat: 0.55 })
    );
    face.rotation.x = Math.PI / 2;
    face.position.set(0, -length, ez);
    pivot.add(face);
  });

  group.add(pivot);
  hazards.push({
    mesh: pivot,
    cx,
    cy,
    cz,
    length,
    thickness: 1.4,
    angle: 0,
    speed,
    knockback: 15,
    kind: 'pendulum',
    phase,
    amp: 0.92,
  });
}

function makeArch(
  group: THREE.Group,
  z: number,
  y: number,
  width: number,
  label: string,
  bg: string,
  fg: string
): void {
  const pillarMat = new THREE.MeshPhysicalMaterial({
    map: getStripeTexture('#FFFFFF', bg, 2, 4),
    roughness: 0.32,
    clearcoat: 0.45,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.85 });

  [-width / 2, width / 2].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.85, 18), plinthMat);
    plinth.position.set(px, y + 0.42, z);
    group.add(plinth);

    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 8.2, 18), pillarMat);
    p.position.set(px, y + 4.4, z);
    p.castShadow = true;
    group.add(p);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), goldMat);
    finial.position.set(px, y + 8.8, z);
    group.add(finial);
  });

  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.8, 2.7, 0.72),
    new THREE.MeshPhysicalMaterial({ map: createSignTexture(label, bg, fg), roughness: 0.32, clearcoat: 0.35 })
  );
  banner.position.set(0, y + 7.2, z);
  banner.castShadow = true;
  group.add(banner);

  // Cheerful pennant bunting flags along underside of banner
  const flagColors = [0xff5d73, 0xfacc15, 0x38bdf8, 0x22c55e, 0xa855f7];
  const flagCount = Math.floor(width / 1.5);
  for (let i = 0; i < flagCount; i++) {
    const fx = -width / 2 + 0.9 + (i / Math.max(1, flagCount - 1)) * (width - 1.8);
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.95, 3),
      new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.55 })
    );
    flag.rotation.x = Math.PI;
    flag.position.set(fx, y + 5.4, z + 0.05);
    group.add(flag);
  }
}

function makeTree(group: THREE.Group, x: number, y: number, z: number, scale = 1, leafColor = 0x22c55e): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const barkMat = new THREE.MeshStandardMaterial({
    map: getWoodTexture('#92400E', '#78350F', 1, 2),
    roughness: 0.88,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 2.4, 12), barkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMain = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.68 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.68 });
  const puffs = [
    { x: 0, y: 3.1, z: 0, r: 1.55, mat: leafMain },
    { x: -0.95, y: 2.55, z: 0.4, r: 1.05, mat: leafLight },
    { x: 0.9, y: 2.6, z: -0.35, r: 1.1, mat: leafMain },
    { x: 0.15, y: 4.1, z: 0.2, r: 0.98, mat: leafLight },
  ];
  puffs.forEach((pf) => {
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(pf.r, 1), pf.mat);
    foliage.position.set(pf.x, pf.y, pf.z);
    foliage.castShadow = true;
    g.add(foliage);
  });
  group.add(g);
}

function makeChaosBalls(group: THREE.Group, count = 3): ChaosBall[] {
  const balls: ChaosBall[] = [];
  const colors = ['#FF5D73', '#FACC15', '#38BDF8'];
  for (let i = 0; i < count; i++) {
    const r = 2.1;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 18),
      new THREE.MeshPhysicalMaterial({
        map: getStripeTexture('#FFFFFF', colors[i % colors.length], 3, 1),
        roughness: 0.22,
        clearcoat: 0.75,
      })
    );
    mesh.castShadow = true;
    mesh.visible = false;
    group.add(mesh);
    balls.push({
      mesh,
      x: (i - 1) * 7,
      y: 12 + i * 3,
      z: (i % 2 === 0 ? -1 : 1) * 6,
      vx: (i % 2 === 0 ? 1 : -1) * 7.5,
      vy: 0,
      vz: (i === 1 ? -1 : 1) * 6.5,
      radius: r,
      active: false,
    });
  }
  return balls;
}

function makeCoins(
  group: THREE.Group,
  list: CoinPickup[],
  positions: { x: number; y: number; z: number; value: number }[]
): void {
  positions.forEach((p, idx) => {
    const isGem = p.value >= 5;
    const isGold = p.value >= 3;
    const geo = isGem
      ? new THREE.OctahedronGeometry(0.65, 0)
      : new THREE.CylinderGeometry(isGold ? 0.58 : 0.46, isGold ? 0.58 : 0.46, 0.16, 22);
    const mat = new THREE.MeshPhysicalMaterial({
      color: isGem ? 0x38bdf8 : isGold ? 0xfacc15 : 0xf97316,
      emissive: isGem ? 0x0ea5e9 : isGold ? 0xd97706 : 0x9a3412,
      emissiveIntensity: 0.4,
      metalness: isGem ? 0.35 : 0.9,
      roughness: 0.15,
      clearcoat: 0.8,
    });
    const mesh = new THREE.Mesh(geo, mat);
    if (!isGem) {
      mesh.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(isGold ? 0.54 : 0.42, 0.06, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.9, roughness: 0.12 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.08;
      mesh.add(rim);
    }
    mesh.position.set(p.x, p.y, p.z);
    mesh.castShadow = true;
    group.add(mesh);
    list.push({
      id: `coin_${idx}`,
      mesh,
      x: p.x,
      y: p.y,
      z: p.z,
      value: p.value,
      collected: false,
      respawnTimer: 0,
    });
  });
}

function circleSpawns(radius: number, y: number, count = 8): { x: number; y: number; z: number }[] {
  const arr: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    arr.push({ x: Math.cos(a) * radius, y, z: Math.sin(a) * radius });
  }
  return arr;
}

export function buildArena(modeId: GameModeId | 'lobby', maxAnisotropy = 4): BuiltArena {
  const group = new THREE.Group();
  const platforms: PlatformBox[] = [];
  const hazards: HazardSpinner[] = [];
  const coins: CoinPickup[] = [];
  const checkpoints: { x: number; y: number; z: number; halfW: number; halfD: number }[] = [];
  let spawns: { x: number; y: number; z: number }[] = [];
  let finishZ: number | undefined;
  let finishY: number | undefined;
  let killY = -14;
  let crownZone: { x: number; z: number; radius: number } | undefined;
  let teamZones: { x: number; z: number; radius: number; team: 0 | 1 }[] | undefined;
  let boundsRadius = 24;

  const isLobby = modeId === 'lobby';
  const def = isLobby ? null : GAME_MODE_MAP[modeId];
  const skyTop = def?.skyTop ?? '#279AF1';
  const skyHorizon = def?.skyHorizon ?? '#E0F7FA';
  const fogColor = def?.fogColor ?? '#D8F3FF';

  const { skyMesh, decorSpinners } = addSkyAndDecor(group, skyTop, skyHorizon, 10, true);
  const chaosBalls = makeChaosBalls(group, 3);
  const bouncePadMat = new THREE.MeshPhysicalMaterial({
    map: getBouncePadTexture(maxAnisotropy),
    roughness: 0.25,
    clearcoat: 0.65,
  });

  if (modeId === 'lobby') {
    boundsRadius = 20;
    const floorMat = new THREE.MeshStandardMaterial({
      map: getCheckerTexture('#FFF7ED', '#FDE68A', 8, 8, maxAnisotropy),
      bumpMap: getTileBumpTexture(8, 8, maxAnisotropy),
      bumpScale: 0.05,
      roughness: 0.44,
    });
    makeCylPlatform(group, platforms, 'lobby_base', 0, 0, 0, 19, 3, floorMat);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(19.1, 0.72, 16, 56),
      new THREE.MeshPhysicalMaterial({
        map: getStripeTexture('#FF5D73', '#FFFFFF', 16, 1),
        roughness: 0.28,
        clearcoat: 0.55,
      })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.2;
    group.add(rim);

    // Center tiered fountain monument
    const fountBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.0, 0.9, 28),
      new THREE.MeshPhysicalMaterial({ color: 0xfffbeb, roughness: 0.35, clearcoat: 0.35 })
    );
    fountBase.position.set(0, 0.45, 0);
    group.add(fountBase);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(3.05, 3.05, 0.2, 28),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.1, clearcoat: 0.95 })
    );
    water.position.set(0, 0.85, 0);
    group.add(water);
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.35, 1.4, 20),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 })
    );
    ped.position.set(0, 1.45, 0);
    group.add(ped);
    const trophy = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.05, 0.29, 56, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14, clearcoat: 0.7 })
    );
    trophy.position.set(0, 3.25, 0);
    trophy.castShadow = true;
    group.add(trophy);
    decorSpinners.push(trophy);

    // Trampoline bounce pads around plaza
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      makeCylPlatform(
        group,
        platforms,
        `pad_${i}`,
        Math.cos(a) * 11,
        0.4,
        Math.sin(a) * 11,
        2.1,
        0.5,
        bouncePadMat,
        { bounce: 16.5 }
      );
    }

    // Elevated royal dance stage
    makeBoxPlatform(
      group,
      platforms,
      'lobby_stage',
      0,
      1.1,
      -12,
      11.5,
      1.1,
      5.8,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#A78BFA', '#7C3AED', 4, 2, maxAnisotropy),
        bumpMap: getTileBumpTexture(4, 2, maxAnisotropy),
        bumpScale: 0.04,
        roughness: 0.35,
      })
    );
    makeArch(group, -14.2, 1.1, 10.5, 'LOL RUSH! PLAZA', '#FF5D73', '#FFFFFF');

    // Decorative lush trees around edge
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (Math.abs(Math.cos(a)) < 0.35 && Math.sin(a) < 0) continue;
      makeTree(group, Math.cos(a) * 16.5, 0, Math.sin(a) * 16.5, 0.92 + (i % 2) * 0.22);
    }
    spawns = circleSpawns(6.8, 0.4, 8);
  } else if (modeId === GameModeId.CRAZY_RACE) {
    boundsRadius = 60;
    const deckMat = new THREE.MeshStandardMaterial({
      map: getCheckerTexture('#FFFFFF', '#93C5FD', 4, 5, maxAnisotropy),
      bumpMap: getTileBumpTexture(4, 5, maxAnisotropy),
      bumpScale: 0.05,
      roughness: 0.42,
    });
    const orangeMat = new THREE.MeshStandardMaterial({
      map: getCheckerTexture('#FF9F1C', '#FF6B35', 4, 6, maxAnisotropy),
      bumpMap: getTileBumpTexture(4, 6, maxAnisotropy),
      bumpScale: 0.05,
      roughness: 0.42,
    });
    const iceMat = new THREE.MeshPhysicalMaterial({
      map: getIceTexture(2, 6, maxAnisotropy),
      roughness: 0.06,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const purpleMat = new THREE.MeshStandardMaterial({
      map: getCheckerTexture('#C4B5FD', '#8B5CF6', 2, 2, maxAnisotropy),
      roughness: 0.38,
    });

    makeBoxPlatform(group, platforms, 'start', 0, 0, 0, 18, 2.2, 12, deckMat);
    makeArch(group, 4, 0, 15, 'START!', '#10B981', '#FFFFFF');
    checkpoints.push({ x: 0, y: 0, z: 0, halfW: 9, halfD: 6 });

    makeBoxPlatform(group, platforms, 's1', 0, 0, -18, 14, 2.2, 24, orangeMat);
    makeSpinnerHazard(group, hazards, 0, 1.0, -14, 12.2, 1.65, 0xff3b5c, 13.5);
    makeSpinnerHazard(group, hazards, 0, 1.0, -24, 12.2, -1.85, 0xfacc15, 13.5);

    makeBoxPlatform(group, platforms, 'cp1', 0, 0.5, -35, 14, 2.2, 8, deckMat);
    checkpoints.push({ x: 0, y: 0.5, z: -35, halfW: 7, halfD: 4 });
    makeBoxPlatform(group, platforms, 'mv1', -4, 0.8, -45, 7, 1.2, 7, purpleMat, {
      moveAmp: { x: 5.5, freq: 1.4, phase: 0 },
    });
    makeBoxPlatform(group, platforms, 'mv2', 4, 1.1, -55, 7, 1.2, 7, purpleMat, {
      moveAmp: { x: -5.5, freq: 1.5, phase: 1.2 },
    });

    makeBoxPlatform(group, platforms, 'cp2', 0, 1.2, -65, 14, 2.2, 8, deckMat);
    checkpoints.push({ x: 0, y: 1.2, z: -65, halfW: 7, halfD: 4 });
    makeBoxPlatform(group, platforms, 'ice', 0, 1.2, -84, 11, 1.8, 30, iceMat, { slippery: true });
    makeBumper(group, hazards, -3.2, 1.2, -77, 1.35, 0xec4899);
    makeBumper(group, hazards, 3.2, 1.2, -85, 1.35, 0x38bdf8);
    makeBumper(group, hazards, 0, 1.2, -93, 1.45, 0xfacc15);

    makeBoxPlatform(group, platforms, 's4', 0, 1.4, -110, 13, 2.2, 22, deckMat);
    makePendulum(group, hazards, 0, 9.2, -104, 7.6, 2.0, 0);
    makePendulum(group, hazards, 0, 9.2, -113, 7.6, 2.3, 1.7);

    makeBoxPlatform(
      group,
      platforms,
      'finish',
      0,
      1.8,
      -131,
      18,
      2.6,
      16,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#111827', '#FFFFFF', 6, 4, maxAnisotropy),
        roughness: 0.34,
      })
    );
    makeArch(group, -128, 1.8, 16, 'FINISH LINE!', '#FACC15', '#111827');
    finishZ = -127;
    finishY = 1.8;

    spawns = [];
    for (let i = 0; i < 8; i++) {
      spawns.push({ x: ((i % 4) - 1.5) * 3.1, y: 0.4, z: i < 4 ? 2.2 : -1.5 });
    }
  } else if (modeId === GameModeId.BOMB_TAG) {
    boundsRadius = 21;
    makeCylPlatform(
      group,
      platforms,
      'bomb_arena',
      0,
      0,
      0,
      20,
      3,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#312E81', '#4F46E5', 6, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(6, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.42,
      })
    );
    makeCylPlatform(
      group,
      platforms,
      'bomb_mid',
      0,
      1.0,
      0,
      5.2,
      1.2,
      new THREE.MeshStandardMaterial({
        map: getStripeTexture('#FF3B5C', '#F43F5E', 3, 2),
        roughness: 0.35,
      })
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      makeBumper(group, hazards, Math.cos(a) * 10.5, 0, Math.sin(a) * 10.5, 1.6, 0xff9f1c);
      makeCylPlatform(
        group,
        platforms,
        `bomb_pad_${i}`,
        Math.cos(a + Math.PI / 4) * 14,
        0.35,
        Math.sin(a + Math.PI / 4) * 14,
        1.9,
        0.5,
        bouncePadMat,
        { bounce: 15.5 }
      );
    }
    spawns = circleSpawns(11.5, 0.4, 8);
  } else if (modeId === GameModeId.KING_OF_PLATFORM) {
    boundsRadius = 18;
    makeCylPlatform(
      group,
      platforms,
      'king_center',
      0,
      0,
      0,
      9.2,
      3.5,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#FEF08A', '#F59E0B', 4, 4, maxAnisotropy),
        bumpMap: getTileBumpTexture(4, 4, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.32,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.9, 36),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);
    crownZone = { x: 0, z: 0, radius: 4.8 };

    const ringPairs: [string, string][] = [
      ['#FF8FA3', '#FF5D73'],
      ['#7DD3FC', '#0EA5E9'],
      ['#D8B4FE', '#9333EA'],
      ['#86EFAC', '#16A34A'],
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const [c1, c2] = ringPairs[i % 4];
      makeBoxPlatform(
        group,
        platforms,
        `king_outer_${i}`,
        Math.cos(a) * 12.2,
        -0.1,
        Math.sin(a) * 12.2,
        6.8,
        2.2,
        6.8,
        new THREE.MeshStandardMaterial({ map: getCheckerTexture(c1, c2, 2, 2, maxAnisotropy), roughness: 0.42 }),
        { shrinkStart: 0.35 + (i % 2) * 0.2 }
      );
    }
    spawns = circleSpawns(7.5, 0.5, 8);
  } else if (modeId === GameModeId.FLOOR_IS_LAVA) {
    boundsRadius = 21;
    killY = -3.8;
    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(165, 165),
      new THREE.MeshStandardMaterial({
        map: getLavaTexture(maxAnisotropy),
        emissive: 0xff4500,
        emissiveIntensity: 0.9,
        roughness: 0.35,
      })
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -3.4;
    group.add(lava);

    const tileColors = [0xfef08a, 0x38bdf8, 0xf472b6, 0x4ade80, 0xfb923c];
    let idx = 0;
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        const yOff = (Math.abs(gx) + Math.abs(gz)) % 2 === 0 ? 0.4 : 0;
        makeBoxPlatform(
          group,
          platforms,
          `lava_tile_${idx++}`,
          gx * 5.2,
          yOff,
          gz * 5.2,
          4.4,
          1.2,
          4.4,
          new THREE.MeshPhysicalMaterial({
            color: tileColors[(gx + gz + 10) % tileColors.length],
            bumpMap: getTileBumpTexture(1, 1, maxAnisotropy),
            bumpScale: 0.04,
            emissive: 0x000000,
            roughness: 0.34,
            clearcoat: 0.4,
          }),
          { isLavaTile: true, tileState: 'safe', tileTimer: 0 }
        );
      }
    }
    spawns = [
      { x: -5.2, y: 0.9, z: -5.2 },
      { x: 5.2, y: 0.9, z: -5.2 },
      { x: -5.2, y: 0.9, z: 5.2 },
      { x: 5.2, y: 0.9, z: 5.2 },
      { x: 0, y: 1.0, z: 0 },
      { x: 0, y: 0.8, z: -5.2 },
      { x: 0, y: 0.8, z: 5.2 },
      { x: 5.2, y: 0.8, z: 0 },
    ];
  } else if (modeId === GameModeId.LAST_MAN_STANDING) {
    boundsRadius = 18;
    makeCylPlatform(
      group,
      platforms,
      'lms_core',
      0,
      0,
      0,
      14.5,
      3.5,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#E2E8F0', '#8B5CF6', 6, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(6, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.4,
      })
    );
    makeSpinnerHazard(group, hazards, 0, 1.0, 0, 26.5, 1.45, 0xff3b5c, 15.5);
    makeSpinnerHazard(group, hazards, 0, 2.35, 0, 22.0, -1.9, 0xfacc15, 14.0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      makeBumper(group, hazards, Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5, 1.35, 0x38bdf8);
    }
    spawns = circleSpawns(11.0, 0.5, 8);
  } else if (modeId === GameModeId.SLAP_ARENA) {
    boundsRadius = 17;
    makeBoxPlatform(
      group,
      platforms,
      'slap_ring',
      0,
      0,
      0,
      24,
      3.0,
      24,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#FCE7F3', '#EC4899', 6, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(6, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.4,
      })
    );
    [
      [-11, -11],
      [11, -11],
      [-11, 11],
      [11, 11],
    ].forEach(([px, pz], i) => {
      makeBumper(group, hazards, px, 0, pz, 1.5, i % 2 === 0 ? 0xfacc15 : 0x38bdf8);
      makeBoxPlatform(
        group,
        platforms,
        `crate_${i}`,
        px * 0.65,
        1.1,
        pz * 0.65,
        3.2,
        1.2,
        3.2,
        new THREE.MeshStandardMaterial({ map: getWoodTexture('#F59E0B', '#D97706', 1, 1), roughness: 0.52 }),
        { bounce: 15.5 }
      );
    });
    spawns = circleSpawns(7.5, 0.5, 8);
  } else if (modeId === GameModeId.HIDE_AND_SEEK) {
    boundsRadius = 23;
    makeBoxPlatform(
      group,
      platforms,
      'village_ground',
      0,
      0,
      0,
      44,
      2.5,
      44,
      new THREE.MeshStandardMaterial({ map: getGrassTexture('#4ADE80', '#22C55E', maxAnisotropy), roughness: 0.8 })
    );

    const cottageColors = ['#FF5D73', '#38BDF8', '#FACC15', '#A855F7'];
    const houseSpots = [
      [-13, -12],
      [13, -12],
      [-13, 12],
      [13, 12],
    ];
    const wallTex = getCottageWallTexture(maxAnisotropy);
    houseSpots.forEach(([hx, hz], idx) => {
      makeBoxPlatform(
        group,
        platforms,
        `house_${idx}`,
        hx,
        3.8,
        hz,
        5.8,
        3.8,
        5.8,
        new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.68 }),
        { isWall: true }
      );
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(4.95, 3.4, 4),
        new THREE.MeshStandardMaterial({
          map: getRoofShingleTexture(cottageColors[idx], maxAnisotropy),
          roughness: 0.52,
        })
      );
      roof.position.set(hx, 5.5, hz);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      group.add(roof);

      // Cozy chimney on roof
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.8, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78 })
      );
      chimney.position.set(hx + 1.4, 5.9, hz - 1.1);
      group.add(chimney);
    });

    const hedges = [
      [0, -10, 8, 2.2, 1.8],
      [0, 10, 8, 2.2, 1.8],
      [-9, 0, 1.8, 2.2, 8],
      [9, 0, 1.8, 2.2, 8],
      [0, 0, 3.4, 2.8, 3.4],
    ];
    hedges.forEach(([x, z, w, h, d], idx) => {
      makeBoxPlatform(
        group,
        platforms,
        `hedge_${idx}`,
        x,
        h,
        z,
        w,
        h,
        d,
        idx === 4
          ? new THREE.MeshStandardMaterial({ map: getWoodTexture('#D97706', '#92400E', 1, 1), roughness: 0.65 })
          : new THREE.MeshStandardMaterial({ map: getGrassTexture('#16A34A', '#15803D', maxAnisotropy), roughness: 0.8 }),
        { isWall: true }
      );
    });

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      makeTree(group, Math.cos(a) * 18.5, 0, Math.sin(a) * 18.5, 1.05);
    }
    spawns = circleSpawns(14, 0.4, 8);
  } else if (modeId === GameModeId.COIN_RUSH) {
    boundsRadius = 21;
    makeCylPlatform(
      group,
      platforms,
      'coin_floor',
      0,
      0,
      0,
      20,
      2.6,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#FEF3C7', '#F59E0B', 6, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(6, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.38,
      })
    );
    makeCylPlatform(
      group,
      platforms,
      'coin_upper',
      0,
      3.0,
      0,
      6.4,
      1.0,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#CFFAFE', '#06B6D4', 3, 3, maxAnisotropy),
        roughness: 0.3,
      })
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      makeCylPlatform(
        group,
        platforms,
        `coin_pad_${i}`,
        Math.cos(a) * 10.2,
        0.35,
        Math.sin(a) * 10.2,
        1.8,
        0.5,
        bouncePadMat,
        { bounce: 15.2 }
      );
    }
    makeSpinnerHazard(group, hazards, 0, 1.0, 0, 29, 0.9, 0xff6b35, 11);

    const coinPts: { x: number; y: number; z: number; value: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      coinPts.push({ x: Math.cos(a) * 14.5, y: 1.0, z: Math.sin(a) * 14.5, value: 1 });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      coinPts.push({ x: Math.cos(a) * 7.8, y: 1.1, z: Math.sin(a) * 7.8, value: 3 });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      coinPts.push({ x: Math.cos(a) * 3.2, y: 4.1, z: Math.sin(a) * 3.2, value: 5 });
    }
    makeCoins(group, coins, coinPts);
    spawns = circleSpawns(12.5, 0.5, 8);
  } else if (modeId === GameModeId.SURVIVAL_CHAOS) {
    boundsRadius = 19;
    makeCylPlatform(
      group,
      platforms,
      'chaos_dome',
      0,
      0,
      0,
      18,
      3.2,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#CFFAFE', '#06B6D4', 6, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(6, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.38,
      })
    );
    makeSpinnerHazard(group, hazards, 0, 1.0, 0, 24, 1.35, 0xff5d73, 14);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      makeBoxPlatform(
        group,
        platforms,
        `chaos_refuge_${i}`,
        Math.cos(a) * 11.5,
        1.5,
        Math.sin(a) * 11.5,
        4.6,
        1.5,
        4.6,
        new THREE.MeshStandardMaterial({
          map: getCheckerTexture('#FEF08A', '#F59E0B', 2, 2, maxAnisotropy),
          roughness: 0.35,
        }),
        { moveAmp: { y: 1.4, freq: 1.2, phase: i * 1.4 } }
      );
    }
    spawns = circleSpawns(9.5, 0.5, 8);
  } else if (modeId === GameModeId.TEAM_BATTLE) {
    boundsRadius = 22;
    makeBoxPlatform(
      group,
      platforms,
      'team_red',
      -10.5,
      0,
      0,
      20,
      2.6,
      24,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#FCA5A5', '#EF4444', 5, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(5, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.42,
      })
    );
    makeBoxPlatform(
      group,
      platforms,
      'team_blue',
      10.5,
      0,
      0,
      20,
      2.6,
      24,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#93C5FD', '#3B82F6', 5, 6, maxAnisotropy),
        bumpMap: getTileBumpTexture(5, 6, maxAnisotropy),
        bumpScale: 0.05,
        roughness: 0.42,
      })
    );
    makeBoxPlatform(
      group,
      platforms,
      'team_mid',
      0,
      0.25,
      0,
      6.4,
      2.8,
      10,
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture('#FEF08A', '#F59E0B', 2, 3, maxAnisotropy),
        roughness: 0.32,
      })
    );
    const midRing = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.7, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    midRing.rotation.x = -Math.PI / 2;
    midRing.position.set(0, 0.3, 0);
    group.add(midRing);

    crownZone = { x: 0, z: 0, radius: 3.8 };
    teamZones = [
      { x: -13, z: 0, radius: 3.8, team: 0 },
      { x: 13, z: 0, radius: 3.8, team: 1 },
    ];
    makeBumper(group, hazards, 0, 0, -8.5, 1.5, 0xfacc15);
    makeBumper(group, hazards, 0, 0, 8.5, 1.5, 0xfacc15);

    spawns = [
      { x: -14, y: 0.4, z: -4 },
      { x: 14, y: 0.4, z: -4 },
      { x: -14, y: 0.4, z: 0 },
      { x: 14, y: 0.4, z: 0 },
      { x: -14, y: 0.4, z: 4 },
      { x: 14, y: 0.4, z: 4 },
      { x: -10, y: 0.4, z: -6 },
      { x: 10, y: 0.4, z: 6 },
    ];
  }

  return {
    group,
    physics: {
      platforms,
      hazards,
      coins,
      chaosBalls,
      checkpoints,
      finishZ,
      finishY,
      killY,
      crownZone,
      teamZones,
      spawns,
      boundsRadius,
    },
    skyMesh,
    bgColor: skyHorizon,
    fogColor,
    decorSpinners,
  };
}
