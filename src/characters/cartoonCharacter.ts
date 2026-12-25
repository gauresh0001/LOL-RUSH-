import * as THREE from 'three';
import { CosmeticLoadout, EmoteId } from '../types/game';
import { getColorHex } from '../data/catalog';
import {
  createNameTagTexture,
  getContactShadowTexture,
  getCostumeTexture,
  getStripeTexture,
} from '../assets/proceduralTextures';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'stumble'
  | 'hit'
  | 'knockback'
  | 'ragdoll'
  | 'getup'
  | 'victory'
  | 'defeat'
  | 'slap';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  propeller?: THREE.Object3D;
  cape?: THREE.Object3D;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  bombGroup: THREE.Group;
  bombFuseLight: THREE.Mesh;
  teamRing: THREE.Mesh;
  seekerCone: THREE.Mesh;
  shadow: THREE.Mesh;
  nameSprite: THREE.Sprite;
  animTime: number;
  blinkTimer: number;
  activeEmote: EmoteId | null;
  emoteTimer: number;
  emoteDuration: number;
  slapTimer: number;
  hitFlashTimer: number;
  landSquash: number;
  bodyMat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
}

// Smooth, sculpted shared geometries (zero boxy low-poly edges)
const _sharedSphere = new THREE.SphereGeometry(1, 24, 18);
const _sharedCyl = new THREE.CylinderGeometry(1, 1, 1, 20);
const _sharedCapsule = new THREE.CapsuleGeometry(0.13, 0.24, 8, 16);
const _sharedBox = new THREE.BoxGeometry(1, 1, 1);
const _sharedCone = new THREE.ConeGeometry(1, 1, 20);
const _sharedTorus = new THREE.TorusGeometry(1, 0.24, 14, 28);
const _sharedOct = new THREE.OctahedronGeometry(1, 0);

// Sculpted plump pear-shaped mascot bean torso
const _torsoProfile = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.28, 0.03),
  new THREE.Vector2(0.45, 0.16),
  new THREE.Vector2(0.51, 0.36),
  new THREE.Vector2(0.47, 0.62),
  new THREE.Vector2(0.39, 0.84),
  new THREE.Vector2(0.26, 0.96),
  new THREE.Vector2(0.0, 1.0),
];
const _sharedTorsoGeo = new THREE.LatheGeometry(_torsoProfile, 28);

// Curved horn profile for Viking helmet
const _hornCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0.14, 0.08, 0),
  new THREE.Vector3(0.25, 0.26, 0.03),
  new THREE.Vector3(0.22, 0.42, 0.05),
]);
const _sharedHornGeo = new THREE.TubeGeometry(_hornCurve, 14, 0.058, 10, false);

// Rounded shoe silhouette
const _shoeBodyGeo = new THREE.CapsuleGeometry(0.125, 0.16, 8, 16);

function makeMat(
  color: string | number,
  roughness = 0.42,
  metalness = 0.04,
  clearcoat = 0.15,
  map?: THREE.Texture
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.24,
    map,
  });
}

function makeFabricMat(color: string | number, roughness = 0.72, map?: THREE.Texture): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#FFFFFF'),
    map,
  });
}

function buildHeadAccessory(headId: string, accentHex: string): { group: THREE.Group; propeller?: THREE.Object3D } {
  const g = new THREE.Group();
  let propeller: THREE.Object3D | undefined;

  if (headId === 'party_cone') {
    const cone = new THREE.Mesh(
      _sharedCone,
      makeMat('#FFFFFF', 0.36, 0.04, 0.35, getStripeTexture(accentHex, '#FEF08A', 2, 2))
    );
    cone.scale.set(0.24, 0.54, 0.24);
    cone.position.set(0, 0.56, -0.02);
    cone.rotation.z = -0.15;
    cone.castShadow = true;
    g.add(cone);

    // Ruffled base trim collar
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const puff = new THREE.Mesh(_sharedSphere, makeFabricMat('#FFFFFF', 0.85));
      puff.scale.setScalar(0.068);
      puff.position.set(Math.cos(a) * 0.2 - 0.03, 0.32, Math.sin(a) * 0.2 - 0.02);
      g.add(puff);
    }

    // Fluffy golden pom-pom on tip
    const pom = new THREE.Mesh(_sharedSphere, makeFabricMat('#FEF08A', 0.88));
    pom.scale.setScalar(0.115);
    pom.position.set(0.05, 0.83, -0.02);
    pom.castShadow = true;
    g.add(pom);
  } else if (headId === 'propeller') {
    const cap = new THREE.Mesh(
      _sharedSphere,
      makeMat('#FFFFFF', 0.38, 0.04, 0.35, getStripeTexture('#2563EB', '#38BDF8', 2, 1))
    );
    cap.scale.set(0.41, 0.25, 0.41);
    cap.position.set(0, 0.25, 0);
    cap.castShadow = true;
    g.add(cap);

    const brim = new THREE.Mesh(_sharedCyl, makeMat('#FACC15', 0.35, 0.05, 0.4));
    brim.scale.set(0.29, 0.055, 0.22);
    brim.position.set(0, 0.21, 0.27);
    brim.rotation.x = 0.08;
    g.add(brim);

    const button = new THREE.Mesh(_sharedSphere, makeMat('#EF4444', 0.25, 0.1, 0.6));
    button.scale.setScalar(0.07);
    button.position.set(0, 0.48, 0);
    g.add(button);

    const mast = new THREE.Mesh(_sharedCyl, makeMat('#E2E8F0', 0.2, 0.88, 0.5));
    mast.scale.set(0.032, 0.18, 0.032);
    mast.position.set(0, 0.54, 0);
    g.add(mast);

    const propGroup = new THREE.Group();
    propGroup.position.set(0, 0.63, 0);
    const bladeColors = ['#FF477E', '#22C55E', '#FACC15', '#38BDF8'];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const blade = new THREE.Mesh(_sharedSphere, makeMat(bladeColors[i], 0.25, 0.1, 0.5));
      blade.scale.set(0.22, 0.025, 0.072);
      blade.position.set(Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19);
      blade.rotation.y = -a;
      blade.rotation.x = 0.18;
      propGroup.add(blade);
    }
    const spinner = new THREE.Mesh(_sharedSphere, makeMat('#FACC15', 0.2, 0.8, 0.7));
    spinner.scale.setScalar(0.055);
    propGroup.add(spinner);
    g.add(propGroup);
    propeller = propGroup;
  } else if (headId === 'bunny') {
    const earMat = makeFabricMat('#FCE7F3', 0.85);
    const innerMat = makeFabricMat('#F472B6', 0.78);
    const band = new THREE.Mesh(_sharedTorus, makeMat('#EC4899', 0.35, 0.05, 0.4));
    band.scale.set(0.39, 0.39, 0.16);
    band.position.set(0, 0.04, 0.02);
    band.rotation.z = Math.PI / 2;
    g.add(band);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.18, 0.34, -0.02);
      ear.rotation.z = side * -0.18;
      ear.rotation.x = side === 1 ? 0.15 : -0.05;
      const outer = new THREE.Mesh(_sharedSphere, earMat);
      outer.scale.set(0.115, 0.36, 0.075);
      outer.position.y = 0.25;
      outer.castShadow = true;
      ear.add(outer);
      const inner = new THREE.Mesh(_sharedSphere, innerMat);
      inner.scale.set(0.068, 0.24, 0.032);
      inner.position.set(0, 0.24, 0.052);
      ear.add(inner);
      g.add(ear);
    });
  } else if (headId === 'viking') {
    const helm = new THREE.Mesh(_sharedSphere, makeMat('#64748B', 0.28, 0.78, 0.45));
    helm.scale.set(0.42, 0.26, 0.42);
    helm.position.set(0, 0.23, 0);
    helm.castShadow = true;
    g.add(helm);

    const ridge = new THREE.Mesh(_sharedTorus, makeMat('#94A3B8', 0.25, 0.85, 0.5));
    ridge.scale.set(0.37, 0.25, 0.18);
    ridge.position.set(0, 0.22, 0);
    ridge.rotation.y = Math.PI / 2;
    g.add(ridge);

    const band = new THREE.Mesh(_sharedTorus, makeMat('#F59E0B', 0.25, 0.82, 0.5));
    band.scale.set(0.39, 0.39, 0.22);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.16, 0);
    g.add(band);

    [-1, 1].forEach((side) => {
      const collar = new THREE.Mesh(_sharedTorus, makeMat('#F59E0B', 0.25, 0.82));
      collar.scale.set(0.085, 0.085, 0.14);
      collar.position.set(side * 0.37, 0.28, 0);
      collar.rotation.y = Math.PI / 2;
      g.add(collar);

      const horn = new THREE.Mesh(_sharedHornGeo, makeMat('#FEF3C7', 0.38, 0.05, 0.3));
      horn.scale.set(side, 1, 1);
      horn.position.set(side * 0.37, 0.28, 0);
      horn.castShadow = true;
      g.add(horn);
    });
  } else if (headId === 'wizard') {
    const brim = new THREE.Mesh(_sharedCyl, makeFabricMat('#3730A3', 0.65));
    brim.scale.set(0.62, 0.055, 0.62);
    brim.position.set(0, 0.3, 0);
    brim.castShadow = true;
    g.add(brim);

    const hat = new THREE.Mesh(_sharedCone, makeFabricMat('#4F46E5', 0.62));
    hat.scale.set(0.35, 0.72, 0.35);
    hat.position.set(0, 0.64, -0.04);
    hat.rotation.x = -0.14;
    hat.castShadow = true;
    g.add(hat);

    const tip = new THREE.Mesh(_sharedCone, makeFabricMat('#4338CA', 0.62));
    tip.scale.set(0.11, 0.24, 0.11);
    tip.position.set(0.06, 0.94, -0.16);
    tip.rotation.x = -0.75;
    tip.rotation.z = -0.35;
    g.add(tip);

    const band = new THREE.Mesh(_sharedTorus, makeMat('#FACC15', 0.25, 0.85, 0.5));
    band.scale.set(0.34, 0.34, 0.2);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.34, 0);
    g.add(band);

    // Sparkling stars pinned to wizard hat
    const starMat = new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#FACC15',
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    [
      [0.14, 0.58, 0.22],
      [-0.18, 0.48, 0.2],
      [0.02, 0.76, 0.11],
    ].forEach(([sx, sy, sz]) => {
      const star = new THREE.Mesh(_sharedOct, starMat);
      star.scale.setScalar(0.058);
      star.position.set(sx, sy, sz);
      g.add(star);
    });
  } else if (headId === 'crown') {
    const gold = makeMat('#FACC15', 0.18, 0.92, 0.7);
    const velvet = makeFabricMat('#DC2626', 0.78);
    const base = new THREE.Mesh(_sharedCyl, gold);
    base.scale.set(0.31, 0.16, 0.31);
    base.position.set(0, 0.38, 0);
    base.castShadow = true;
    g.add(base);

    const cushion = new THREE.Mesh(_sharedSphere, velvet);
    cushion.scale.set(0.26, 0.15, 0.26);
    cushion.position.set(0, 0.44, 0);
    g.add(cushion);

    const rim = new THREE.Mesh(_sharedTorus, gold);
    rim.scale.set(0.3, 0.3, 0.14);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.32, 0);
    g.add(rim);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(_sharedCone, gold);
      spike.scale.set(0.075, 0.23, 0.075);
      spike.position.set(Math.cos(a) * 0.26, 0.53, Math.sin(a) * 0.26);
      g.add(spike);

      const orb = new THREE.Mesh(_sharedSphere, gold);
      orb.scale.setScalar(0.036);
      orb.position.set(Math.cos(a) * 0.26, 0.65, Math.sin(a) * 0.26);
      g.add(orb);

      const gem = new THREE.Mesh(
        _sharedOct,
        makeMat(i % 2 === 0 ? '#EF4444' : '#38BDF8', 0.1, 0.2, 0.95)
      );
      gem.scale.setScalar(0.055);
      gem.position.set(Math.cos(a) * 0.32, 0.38, Math.sin(a) * 0.32);
      g.add(gem);
    }
  } else if (headId === 'halo') {
    const halo = new THREE.Mesh(
      _sharedTorus,
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#FACC15',
        emissiveIntensity: 1.1,
        roughness: 0.18,
        metalness: 0.85,
      })
    );
    halo.scale.set(0.35, 0.35, 0.19);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.62, 0);
    g.add(halo);
  }
  return { group: g, propeller };
}

function buildBodyAccessory(bodyId: string): { group: THREE.Group; cape?: THREE.Object3D } {
  const g = new THREE.Group();
  let cape: THREE.Object3D | undefined;

  if (bodyId === 'lifering') {
    const ring = new THREE.Mesh(
      _sharedTorus,
      makeMat('#FFFFFF', 0.24, 0.04, 0.72, getStripeTexture('#F43F5E', '#FFFFFF', 4, 1))
    );
    ring.scale.set(0.58, 0.58, 0.62);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.22, 0);
    ring.castShadow = true;
    g.add(ring);
  } else if (bodyId === 'backpack') {
    const pack = new THREE.Mesh(_sharedCapsule, makeFabricMat('#F59E0B', 0.58));
    pack.scale.set(2.3, 1.85, 1.25);
    pack.position.set(0, 0.48, -0.44);
    pack.castShadow = true;
    g.add(pack);
    const pocket = new THREE.Mesh(_sharedCapsule, makeFabricMat('#FEF3C7', 0.65));
    pocket.scale.set(1.6, 0.9, 0.72);
    pocket.position.set(0, 0.34, -0.57);
    g.add(pocket);
    const handle = new THREE.Mesh(_sharedTorus, makeFabricMat('#B45309', 0.65));
    handle.scale.set(0.14, 0.11, 0.16);
    handle.position.set(0, 0.84, -0.42);
    g.add(handle);
    // Straps wrapping over shoulders
    [-0.24, 0.24].forEach((sx) => {
      const strap = new THREE.Mesh(_sharedTorus, makeFabricMat('#B45309', 0.65));
      strap.scale.set(0.24, 0.32, 0.16);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(sx, 0.58, -0.14);
      g.add(strap);
    });
  } else if (bodyId === 'cape') {
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.78, -0.34);
    const cloth = new THREE.Mesh(_sharedSphere, makeFabricMat('#DC2626', 0.72));
    cloth.scale.set(0.42, 0.54, 0.045);
    cloth.position.set(0, -0.46, -0.09);
    cloth.rotation.x = 0.22;
    cloth.castShadow = true;
    capePivot.add(cloth);
    const trim = new THREE.Mesh(_sharedSphere, makeMat('#FACC15', 0.28, 0.75, 0.45));
    trim.scale.set(0.43, 0.07, 0.055);
    trim.position.set(0, -0.92, -0.18);
    capePivot.add(trim);
    const clasp = new THREE.Mesh(_sharedSphere, makeMat('#FACC15', 0.2, 0.9, 0.6));
    clasp.scale.setScalar(0.085);
    clasp.position.set(0, 0.04, 0.08);
    capePivot.add(clasp);
    g.add(capePivot);
    cape = capePivot;
  } else if (bodyId === 'wings') {
    const wingMat = makeMat('#F8FAFC', 0.38, 0.04, 0.45);
    const goldEdge = makeMat('#FEF08A', 0.25, 0.4, 0.5);
    [-1, 1].forEach((side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.36, 0.62, -0.3);
      wg.rotation.y = side * -0.4;
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(_sharedSphere, f === 0 ? goldEdge : wingMat);
        feather.scale.set(0.38 - f * 0.07, 0.14 - f * 0.015, 0.055);
        feather.position.set(side * (0.28 - f * 0.05), 0.12 - f * 0.16, -0.02 * f);
        feather.rotation.z = side * (0.48 - f * 0.28);
        feather.castShadow = true;
        wg.add(feather);
      }
      g.add(wg);
    });
  } else if (bodyId === 'jetpack') {
    const tankMat = makeMat('#38BDF8', 0.2, 0.72, 0.7);
    const ringMat = makeMat('#E2E8F0', 0.18, 0.9, 0.6);
    const capMat = makeMat('#EF4444', 0.32, 0.25, 0.5);
    const flameMat = new THREE.MeshBasicMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.85 });

    const plate = new THREE.Mesh(_sharedBox, ringMat);
    plate.scale.set(0.56, 0.36, 0.12);
    plate.position.set(0, 0.5, -0.38);
    g.add(plate);

    [-0.19, 0.19].forEach((ox) => {
      const tank = new THREE.Mesh(_sharedCapsule, tankMat);
      tank.scale.set(1.0, 1.35, 1.0);
      tank.position.set(ox, 0.48, -0.48);
      tank.castShadow = true;
      g.add(tank);

      const collar = new THREE.Mesh(_sharedTorus, ringMat);
      collar.scale.set(0.14, 0.14, 0.14);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(ox, 0.56, -0.48);
      g.add(collar);

      const nozzle = new THREE.Mesh(_sharedCone, capMat);
      nozzle.scale.set(0.125, 0.18, 0.125);
      nozzle.rotation.x = Math.PI;
      nozzle.position.set(ox, 0.15, -0.48);
      g.add(nozzle);

      const flame = new THREE.Mesh(_sharedCone, flameMat);
      flame.scale.set(0.08, 0.26, 0.08);
      flame.rotation.x = Math.PI;
      flame.position.set(ox, -0.02, -0.48);
      g.add(flame);
    });
  }
  return { group: g, cape };
}

export function createCartoonCharacter(
  name: string,
  loadout: CosmeticLoadout,
  options?: { isHost?: boolean; team?: 0 | 1 | -1; showNameTag?: boolean }
): CharacterRig {
  const { primary, secondary } = getColorHex(loadout.colorId);
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Soft contact shadow directly on ground plane
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Team ring (Team Battle)
  const teamColor = options?.team === 0 ? '#EF4444' : options?.team === 1 ? '#3B82F6' : '#FFFFFF';
  const teamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 32),
    new THREE.MeshBasicMaterial({
      color: teamColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: options?.team === 0 || options?.team === 1 ? 0.92 : 0,
      depthWrite: false,
    })
  );
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.045;
  root.add(teamRing);

  // Seeker searchlight cone (Hide & Seek)
  const seekerCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 5.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#FEF08A',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  seekerCone.rotation.x = Math.PI / 2;
  seekerCone.position.set(0, 0.9, 2.7);
  seekerCone.visible = false;
  root.add(seekerCone);

  const costumeTex = getCostumeTexture(loadout.costumeId, primary, secondary);
  const baseColor = new THREE.Color('#FFFFFF');
  const bodyMat = makeMat('#FFFFFF', 0.36, 0.04, 0.45, costumeTex);
  const limbColor =
    loadout.costumeId === 'ninja'
      ? '#111827'
      : loadout.costumeId === 'hoodie'
      ? '#1E293B'
      : loadout.costumeId === 'chef'
      ? '#FFFBEB'
      : loadout.costumeId === 'astronaut'
      ? '#E2E8F0'
      : loadout.costumeId === 'royalty'
      ? '#991B1B'
      : primary;
  const limbMat = makeMat(limbColor, 0.38, 0.04, 0.42);
  const headMat = makeMat(primary, 0.34, 0.04, 0.48);
  const skinMat = makeMat('#FFE4C9', 0.56, 0.02, 0.12);
  const shoeMat = makeMat('#0F172A', 0.26, 0.14, 0.55);
  const shoeAccentMat = makeMat(secondary, 0.32, 0.08, 0.45);
  const gloveMat = makeFabricMat('#FFFFFF', 0.62);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.48;
  bodyPivot.add(torso);

  // Sculpted pear-shaped bean torso
  const belly = new THREE.Mesh(_sharedTorsoGeo, bodyMat);
  belly.scale.set(0.95, 0.98, 0.88);
  belly.castShadow = true;
  belly.receiveShadow = true;
  torso.add(belly);

  // Padded neck collar / scarf trim
  const collarColor =
    loadout.costumeId === 'chef'
      ? '#EF4444'
      : loadout.costumeId === 'royalty'
      ? '#FFFBEB'
      : loadout.costumeId === 'astronaut'
      ? '#94A3B8'
      : secondary;
  const collar = new THREE.Mesh(
    _sharedTorus,
    loadout.costumeId === 'astronaut' ? makeMat(collarColor, 0.22, 0.82, 0.6) : makeFabricMat(collarColor, 0.65)
  );
  collar.scale.set(0.32, 0.32, 0.24);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.89, 0.01);
  torso.add(collar);

  // Glossy waist belt + golden buckle
  const belt = new THREE.Mesh(_sharedTorus, makeMat('#1E293B', 0.32, 0.28, 0.4));
  belt.scale.set(0.45, 0.42, 0.22);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 0.2, 0);
  torso.add(belt);

  const buckle = new THREE.Mesh(_sharedBox, makeMat('#FACC15', 0.2, 0.88, 0.6));
  buckle.scale.set(0.18, 0.14, 0.06);
  buckle.position.set(0, 0.2, 0.44);
  torso.add(buckle);

  // Chef bow tie or Royalty medallion or Ninja headband tails
  if (loadout.costumeId === 'chef') {
    const bowMat = makeFabricMat('#EF4444', 0.68);
    [-0.08, 0.08].forEach((bx) => {
      const wing = new THREE.Mesh(_sharedSphere, bowMat);
      wing.scale.set(0.085, 0.055, 0.04);
      wing.position.set(bx, 0.84, 0.34);
      torso.add(wing);
    });
  } else if (loadout.costumeId === 'royalty') {
    const med = new THREE.Mesh(_sharedOct, makeMat('#38BDF8', 0.12, 0.3, 0.9));
    med.scale.setScalar(0.08);
    med.position.set(0, 0.78, 0.38);
    torso.add(med);
  }

  // Body accessory
  const bodyAcc = buildBodyAccessory(loadout.bodyId);
  torso.add(bodyAcc.group);

  // Head group (cute oversized cartoon head)
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.02);
  torso.add(head);

  const cranium = new THREE.Mesh(_sharedSphere, headMat);
  cranium.scale.set(0.43, 0.4, 0.4);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  head.add(cranium);

  // Cute sculpted ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(_sharedSphere, headMat);
    ear.scale.set(0.09, 0.11, 0.065);
    ear.position.set(side * 0.41, 0.02, 0);
    ear.rotation.z = side * -0.15;
    head.add(ear);
    const inner = new THREE.Mesh(_sharedSphere, skinMat);
    inner.scale.set(0.05, 0.065, 0.03);
    inner.position.set(side * 0.415, 0.02, 0.04);
    head.add(inner);
  });

  // Soft rounded cartoon face plate
  const facePlate = new THREE.Mesh(_sharedSphere, skinMat);
  facePlate.scale.set(0.32, 0.27, 0.15);
  facePlate.position.set(0, -0.02, 0.3);
  head.add(facePlate);

  // Ninja headband wrap on forehead
  if (loadout.costumeId === 'ninja') {
    const hband = new THREE.Mesh(_sharedTorus, makeFabricMat('#EF4444', 0.68));
    hband.scale.set(0.4, 0.38, 0.22);
    hband.rotation.x = Math.PI / 2;
    hband.position.set(0, 0.16, 0);
    head.add(hband);
    [-0.1, 0.08].forEach((tx, idx) => {
      const tail = new THREE.Mesh(_sharedBox, makeFabricMat('#EF4444', 0.68));
      tail.scale.set(0.075, 0.34, 0.02);
      tail.position.set(tx, 0.04 - idx * 0.04, -0.44);
      tail.rotation.x = 0.55;
      tail.rotation.z = idx === 0 ? -0.25 : 0.22;
      head.add(tail);
    });
  }

  // Cute tiny button nose
  const nose = new THREE.Mesh(_sharedSphere, makeMat('#FFB4A2', 0.45, 0.02, 0.25));
  nose.scale.set(0.048, 0.036, 0.035);
  nose.position.set(0, -0.03, 0.44);
  head.add(nose);

  // Rosy airbrushed cheeks
  const cheekMat = makeMat('#FF8FA3', 0.72, 0, 0.1);
  [-0.185, 0.185].forEach((cx) => {
    const cheek = new THREE.Mesh(_sharedSphere, cheekMat);
    cheek.scale.set(0.072, 0.045, 0.022);
    cheek.position.set(cx, -0.075, 0.405);
    head.add(cheek);
  });

  // Expressive Glossy 3D Eyes with Dual Specular Catchlights
  const eyeWhiteMat = makeMat('#FFFFFF', 0.14, 0, 0.85);
  const pupilMat = makeMat('#0F172A', 0.08, 0.08, 1.0);
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const eyeL = new THREE.Mesh(_sharedSphere, pupilMat);
  const eyeR = new THREE.Mesh(_sharedSphere, pupilMat);

  if (loadout.faceId === 'cool') {
    const frameMat = makeMat('#0F172A', 0.1, 0.88, 1.0);
    const lensMat = makeMat('#38BDF8', 0.08, 0.92, 1.0);
    const bridge = new THREE.Mesh(_sharedBox, frameMat);
    bridge.scale.set(0.5, 0.04, 0.05);
    bridge.position.set(0, 0.08, 0.435);
    head.add(bridge);
    [-0.125, 0.125].forEach((sx) => {
      const frame = new THREE.Mesh(_sharedSphere, frameMat);
      frame.scale.set(0.118, 0.088, 0.045);
      frame.position.set(sx, 0.04, 0.42);
      head.add(frame);
      const lens = new THREE.Mesh(_sharedSphere, lensMat);
      lens.scale.set(0.1, 0.07, 0.032);
      lens.position.set(sx, 0.04, 0.44);
      head.add(lens);
      const glint = new THREE.Mesh(_sharedBox, catchlightMat);
      glint.scale.set(0.03, 0.09, 0.01);
      glint.position.set(sx - 0.03, 0.045, 0.468);
      glint.rotation.z = -0.35;
      head.add(glint);
    });
    eyeL.visible = false;
    eyeR.visible = false;
  } else {
    [-0.115, 0.115].forEach((ex, i) => {
      const white = new THREE.Mesh(_sharedSphere, eyeWhiteMat);
      white.scale.set(0.085, loadout.faceId === 'surprised' ? 0.105 : 0.09, 0.042);
      white.position.set(ex, 0.045, 0.402);
      head.add(white);

      const pupil = i === 0 ? eyeL : eyeR;
      const isWinked = i === 1 && loadout.faceId === 'wink';
      pupil.scale.set(0.052, isWinked ? 0.014 : 0.062, 0.032);
      const derpOff = loadout.faceId === 'derp' ? (i === 0 ? -0.025 : 0.028) : 0;
      pupil.position.set(ex + derpOff, 0.045 + (loadout.faceId === 'derp' && i === 1 ? 0.02 : 0), 0.432);
      head.add(pupil);

      if (!isWinked) {
        const sparkBig = new THREE.Mesh(_sharedSphere, catchlightMat);
        sparkBig.scale.setScalar(0.022);
        sparkBig.position.set(ex + derpOff + 0.018, 0.072, 0.462);
        head.add(sparkBig);

        const sparkSmall = new THREE.Mesh(_sharedSphere, catchlightMat);
        sparkSmall.scale.setScalar(0.011);
        sparkSmall.position.set(ex + derpOff - 0.016, 0.026, 0.46);
        head.add(sparkSmall);
      }

      // Soft expressive eyebrows
      const brow = new THREE.Mesh(_sharedCapsule, pupilMat);
      brow.scale.set(0.18, 0.25, 0.12);
      brow.rotation.z =
        loadout.faceId === 'angry'
          ? i === 0
            ? -1.1
            : 1.1
          : loadout.faceId === 'surprised'
          ? i === 0
            ? 1.45
            : -1.45
          : Math.PI / 2;
      brow.position.set(ex, loadout.faceId === 'surprised' ? 0.185 : 0.155, 0.415);
      head.add(brow);
    });
  }

  // Sculpted expressive curved mouth
  if (loadout.faceId === 'surprised') {
    const oMouth = new THREE.Mesh(_sharedTorus, pupilMat);
    oMouth.scale.set(0.056, 0.076, 0.05);
    oMouth.position.set(0, -0.115, 0.422);
    head.add(oMouth);
  } else if (loadout.faceId === 'angry') {
    const frown = new THREE.Mesh(_sharedTorus, pupilMat);
    frown.scale.set(0.075, 0.055, 0.045);
    frown.rotation.z = 0;
    frown.position.set(0, -0.145, 0.418);
    // Half arc frown via clipping behind faceplate
    frown.rotation.x = 0.25;
    head.add(frown);
  } else {
    // Joyful curved smile arc
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 10, 18, Math.PI),
      pupilMat
    );
    smile.rotation.z = Math.PI;
    smile.position.set(loadout.faceId === 'wink' ? 0.015 : 0, -0.095, 0.428);
    head.add(smile);
  }

  // Head accessory
  const headAcc = buildHeadAccessory(loadout.headId, secondary);
  head.add(headAcc.group);

  // Arms + Wrist Cuffs + Plump Mitten Hands
  const buildArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.5, 0.72, 0);

    const upper = new THREE.Mesh(_sharedCapsule, limbMat);
    upper.scale.set(0.95, 1.05, 0.95);
    upper.position.set(side * 0.07, -0.2, 0);
    upper.rotation.z = side * 0.24;
    upper.castShadow = true;
    shoulder.add(upper);

    const cuff = new THREE.Mesh(_sharedTorus, makeFabricMat(secondary, 0.65));
    cuff.scale.set(0.115, 0.115, 0.14);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.13, -0.36, 0.01);
    shoulder.add(cuff);

    const hand = new THREE.Mesh(_sharedSphere, gloveMat);
    hand.scale.set(0.145, 0.14, 0.135);
    hand.position.set(side * 0.15, -0.46, 0.02);
    hand.castShadow = true;
    shoulder.add(hand);

    const thumb = new THREE.Mesh(_sharedSphere, gloveMat);
    thumb.scale.setScalar(0.065);
    thumb.position.set(side * 0.06, -0.44, 0.11);
    shoulder.add(thumb);

    return shoulder;
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);
  torso.add(armL, armR);

  // Legs + Chunky Two-Tone Cartoon Sneakers
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.21, 0.5, 0);

    const thigh = new THREE.Mesh(_sharedCapsule, limbMat);
    thigh.scale.set(1.02, 0.85, 1.02);
    thigh.position.set(0, -0.18, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const sock = new THREE.Mesh(_sharedTorus, gloveMat);
    sock.scale.set(0.125, 0.125, 0.15);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(0, -0.33, 0);
    hip.add(sock);

    const shoe = new THREE.Mesh(_shoeBodyGeo, shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.18, 1.05, 0.92);
    shoe.position.set(0, -0.4, 0.08);
    shoe.castShadow = true;
    hip.add(shoe);

    // Colorful sneaker stripe & white toe cap
    const lace = new THREE.Mesh(_sharedTorus, shoeAccentMat);
    lace.scale.set(0.115, 0.08, 0.16);
    lace.position.set(0, -0.36, 0.09);
    hip.add(lace);

    const toeCap = new THREE.Mesh(_sharedSphere, gloveMat);
    toeCap.scale.set(0.125, 0.075, 0.11);
    toeCap.position.set(0, -0.425, 0.22);
    hip.add(toeCap);

    const sole = new THREE.Mesh(_shoeBodyGeo, gloveMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.22, 1.08, 0.34);
    sole.position.set(0, -0.465, 0.08);
    hip.add(sole);

    return hip;
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  bodyPivot.add(legL, legR);

  // Bomb prop (Bomb Tag)
  const bombGroup = new THREE.Group();
  bombGroup.position.set(0, 2.48, 0);
  const bombSphere = new THREE.Mesh(_sharedSphere, makeMat('#111827', 0.22, 0.78, 0.7));
  bombSphere.scale.setScalar(0.39);
  bombGroup.add(bombSphere);
  const bombBand = new THREE.Mesh(_sharedTorus, makeMat('#EF4444', 0.35, 0.2));
  bombBand.scale.set(0.36, 0.36, 0.16);
  bombBand.rotation.x = Math.PI / 2;
  bombGroup.add(bombBand);
  const bombCap = new THREE.Mesh(_sharedCyl, makeMat('#EF4444', 0.32, 0.35));
  bombCap.scale.set(0.13, 0.14, 0.13);
  bombCap.position.y = 0.38;
  bombGroup.add(bombCap);
  const bombFuseLight = new THREE.Mesh(
    _sharedSphere,
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  bombFuseLight.scale.setScalar(0.16);
  bombFuseLight.position.set(0, 0.56, 0);
  bombGroup.add(bombFuseLight);
  bombGroup.visible = false;
  root.add(bombGroup);

  // Name Tag Sprite
  const nameTex = createNameTagTexture(name, primary, !!options?.isHost);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false })
  );
  nameSprite.scale.set(2.45, 0.56, 1);
  nameSprite.position.set(0, 2.6, 0);
  nameSprite.visible = options?.showNameTag !== false;
  root.add(nameSprite);

  return {
    root,
    bodyPivot,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    propeller: headAcc.propeller,
    cape: bodyAcc.cape,
    eyeL,
    eyeR,
    bombGroup,
    bombFuseLight,
    teamRing,
    seekerCone,
    shadow,
    nameSprite,
    animTime: Math.random() * 10,
    blinkTimer: 1.5 + Math.random() * 3,
    activeEmote: null,
    emoteTimer: 0,
    emoteDuration: 0,
    slapTimer: 0,
    hitFlashTimer: 0,
    landSquash: 0,
    bodyMat,
    baseColor,
  };
}

export function triggerRigEmote(rig: CharacterRig, emote: EmoteId, duration: number): void {
  rig.activeEmote = emote;
  rig.emoteTimer = duration;
  rig.emoteDuration = duration;
}

export function updateCharacterAnimation(
  rig: CharacterRig,
  dt: number,
  state: AnimState,
  speedRatio: number,
  groundDist: number,
  hasBomb: boolean,
  bombUrgency: number
): void {
  rig.animTime += dt;
  const t = rig.animTime;

  // Spin propeller hat
  if (rig.propeller) rig.propeller.rotation.y += dt * (9 + speedRatio * 12);

  // Blinking eyes
  rig.blinkTimer -= dt;
  if (rig.blinkTimer <= 0) {
    rig.blinkTimer = 2.6 + Math.random() * 2.8;
  }
  const blinking = rig.blinkTimer < 0.12;
  rig.eyeL.scale.y = blinking ? 0.012 : 0.062;
  rig.eyeR.scale.y = blinking ? 0.012 : 0.062;

  // Contact shadow shrinks softly with altitude
  const sFactor = THREE.MathUtils.clamp(1 - groundDist * 0.14, 0.35, 1.0);
  rig.shadow.scale.setScalar(sFactor);
  rig.shadow.position.y = Math.max(0.03, -groundDist + 0.03);
  (rig.shadow.material as THREE.MeshBasicMaterial).opacity = sFactor * 0.6;

  // Bomb prop pulse
  rig.bombGroup.visible = hasBomb;
  if (hasBomb) {
    const pulse = 1 + Math.sin(t * (8 + bombUrgency * 20)) * 0.18;
    rig.bombGroup.scale.setScalar(pulse);
    rig.bombFuseLight.scale.setScalar(0.11 + Math.abs(Math.sin(t * 25)) * 0.14);
    (rig.bombFuseLight.material as THREE.MeshBasicMaterial).color.setHex(
      Math.sin(t * 24) > 0 ? 0xfef08a : 0xff3b5c
    );
  }

  // Hit flash recovery
  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
    rig.bodyMat.emissive.setHex(0xffffff);
    rig.bodyMat.emissiveIntensity = rig.hitFlashTimer * 3.0;
  } else {
    rig.bodyMat.emissiveIntensity = 0;
  }

  // Squash decay
  rig.landSquash = Math.max(0, rig.landSquash - dt * 4.5);

  // Target transforms
  let bodyY = 0;
  let bodyRotX = 0;
  let bodyRotZ = 0;
  let torsoRotX = 0;
  let torsoRotY = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;
  let armLX = 0;
  let armLZ = 0.2;
  let armRX = 0;
  let armRZ = -0.2;
  let legLX = 0;
  let legRX = 0;
  let sx = 1 + rig.landSquash * 0.25;
  let sy = 1 - rig.landSquash * 0.22;
  let sz = 1 + rig.landSquash * 0.25;

  // Emote override when playing on ground
  if (rig.activeEmote && rig.emoteTimer > 0 && state !== 'ragdoll' && state !== 'knockback') {
    rig.emoteTimer -= dt;
    if (rig.emoteTimer <= 0) rig.activeEmote = null;
    const e = rig.activeEmote;
    if (e === EmoteId.DANCE) {
      torsoRotY = Math.sin(t * 7) * 0.5;
      torsoRotZ = Math.sin(t * 14) * 0.16;
      bodyY = Math.abs(Math.sin(t * 7)) * 0.22;
      armLX = -1.6 + Math.sin(t * 14) * 0.8;
      armRX = -1.6 - Math.sin(t * 14) * 0.8;
      legLX = Math.sin(t * 7) * 0.35;
      legRX = -legLX;
    } else if (e === EmoteId.LAUGH) {
      torsoRotX = -0.25 + Math.sin(t * 22) * 0.16;
      bodyY = Math.abs(Math.sin(t * 16)) * 0.08;
      armLX = -0.7;
      armRX = -0.7;
      armLZ = 0.45;
      armRZ = -0.45;
      headRotX = -0.2 + Math.sin(t * 22) * 0.14;
    } else if (e === EmoteId.WAVE) {
      armRX = -2.6;
      armRZ = -0.5 + Math.sin(t * 14) * 0.55;
      headRotZ = 0.12;
      bodyY = Math.abs(Math.sin(t * 6)) * 0.06;
    } else if (e === EmoteId.AIR_SLAP) {
      armRX = -1.7;
      torsoRotY = Math.sin(t * 18) * 0.7;
      armRZ = Math.sin(t * 18) * 0.9;
    } else if (e === EmoteId.FACEPALM) {
      torsoRotX = 0.22;
      headRotX = 0.32;
      armRX = -2.2;
      armRZ = 0.45;
      headRotY = Math.sin(t * 4) * 0.18;
    } else if (e === EmoteId.COOL_POSE) {
      torsoRotY = -0.42;
      headRotY = 0.38;
      headRotZ = -0.14;
      armLX = -0.5;
      armLZ = 0.65;
      armRX = -0.9;
      armRZ = -0.75;
    } else if (e === EmoteId.FUNNY_JUMP) {
      const hop = Math.abs(Math.sin(t * 7));
      bodyY = hop * 0.8;
      armLX = -2.7;
      armRX = -2.7;
      legLX = 0.55;
      legRX = -0.55;
      torsoRotY = t * 5;
    } else if (e === EmoteId.DRAMATIC_DEATH) {
      const p = Math.min(1, 1 - rig.emoteTimer / Math.max(0.1, rig.emoteDuration));
      bodyRotX = Math.min(Math.PI / 2, p * Math.PI * 0.72);
      bodyY = Math.max(0.32, (1 - p) * 0.5);
      armLX = -1.9;
      armRX = -1.9;
    } else if (e === EmoteId.CELEBRATION) {
      bodyY = Math.abs(Math.sin(t * 10)) * 0.34;
      armLX = -2.85 + Math.sin(t * 12) * 0.25;
      armRX = -2.85 - Math.sin(t * 12) * 0.25;
      headRotZ = Math.sin(t * 8) * 0.15;
    } else if (e === EmoteId.CHICKEN_DANCE) {
      armLZ = 1.2 + Math.sin(t * 18) * 0.45;
      armRZ = -1.2 - Math.sin(t * 18) * 0.45;
      armLX = -0.5;
      armRX = -0.5;
      torsoRotZ = Math.sin(t * 9) * 0.18;
      bodyY = Math.abs(Math.sin(t * 9)) * 0.16;
      headRotX = Math.sin(t * 18) * 0.2;
    }
  } else {
    switch (state) {
      case 'idle':
        bodyY = Math.sin(t * 3.1) * 0.045;
        headRotZ = Math.sin(t * 1.4) * 0.06;
        armLX = Math.sin(t * 2.5) * 0.09;
        armRX = -armLX;
        break;
      case 'walk':
      case 'run':
      case 'sprint': {
        const freq = state === 'sprint' ? 17 : state === 'run' ? 13 : 9;
        const amp = state === 'sprint' ? 1.1 : state === 'run' ? 0.85 : 0.55;
        bodyY = Math.abs(Math.sin(t * freq)) * (state === 'sprint' ? 0.16 : 0.11);
        torsoRotX = state === 'sprint' ? 0.26 : 0.14;
        torsoRotZ = Math.sin(t * freq) * 0.09;
        legLX = Math.sin(t * freq) * amp;
        legRX = -legLX;
        armLX = -legLX * 0.9;
        armRX = legLX * 0.9;
        break;
      }
      case 'jump':
        armLX = -2.1;
        armRX = -2.1;
        legLX = -0.45;
        legRX = 0.35;
        sx = 0.92;
        sy = 1.12;
        sz = 0.92;
        break;
      case 'fall':
        armLX = -2.4 + Math.sin(t * 18) * 0.3;
        armRX = -2.4 - Math.sin(t * 18) * 0.3;
        legLX = Math.sin(t * 14) * 0.35;
        legRX = -legLX;
        torsoRotX = 0.18;
        break;
      case 'stumble':
      case 'hit':
        torsoRotX = -0.35;
        torsoRotZ = Math.sin(t * 26) * 0.38;
        armLX = -1.7 + Math.sin(t * 20) * 0.5;
        armRX = -1.5 - Math.sin(t * 20) * 0.5;
        break;
      case 'knockback':
      case 'ragdoll':
        bodyRotX = t * 9.5;
        bodyRotZ = t * 6.2;
        armLX = -2.2 + Math.sin(t * 20) * 0.7;
        armRX = -2.2 - Math.sin(t * 20) * 0.7;
        legLX = Math.sin(t * 22) * 0.8;
        legRX = -legLX;
        bodyY = 0.36;
        break;
      case 'getup':
        bodyRotX = -0.35;
        torsoRotX = 0.25;
        armLX = -0.8;
        armRX = -0.8;
        break;
      case 'victory':
        bodyY = Math.abs(Math.sin(t * 9)) * 0.32;
        armLX = -2.75;
        armRX = -2.75;
        torsoRotY = Math.sin(t * 5) * 0.25;
        break;
      case 'defeat':
        torsoRotX = 0.35;
        headRotX = 0.38;
        headRotY = Math.sin(t * 3) * 0.2;
        armLZ = 0.05;
        armRZ = -0.05;
        break;
      default:
        break;
    }
  }

  // Overlay slap swing
  if (rig.slapTimer > 0) {
    rig.slapTimer = Math.max(0, rig.slapTimer - dt);
    const sp = 1 - rig.slapTimer / 0.28;
    armRX = -1.55;
    armRZ = -1.2 + sp * 2.4;
    torsoRotY = -0.5 + sp * 1.1;
  }

  // Cape flutter
  if (rig.cape) {
    rig.cape.rotation.x = 0.16 + speedRatio * 0.55 + Math.sin(t * 10) * 0.08;
  }

  const damp = 14;
  rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, bodyY, damp, dt);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, bodyRotX, state === 'ragdoll' ? 28 : damp, dt);
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, bodyRotZ, state === 'ragdoll' ? 28 : damp, dt);
  rig.bodyPivot.scale.set(
    THREE.MathUtils.damp(rig.bodyPivot.scale.x, sx, 16, dt),
    THREE.MathUtils.damp(rig.bodyPivot.scale.y, sy, 16, dt),
    THREE.MathUtils.damp(rig.bodyPivot.scale.z, sz, 16, dt)
  );
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoRotX, damp, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoRotY, damp, dt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, torsoRotZ, damp, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headRotX, damp, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headRotY, damp, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, headRotZ, damp, dt);
  rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, armLX, 18, dt);
  rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, armLZ, 18, dt);
  rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, armRX, 18, dt);
  rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, armRZ, 18, dt);
  rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, legLX, 18, dt);
  rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, legRX, 18, dt);
}
