import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function addSubtleGrain(ctx: CanvasRenderingContext2D, size: number, alpha = 0.04, seed = 7): void {
  const rng = seededRand(seed);
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 2.5;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha * 0.9})`;
    ctx.fillRect(x, y, r, r);
  }
}

export function getCheckerTexture(
  colorA: string,
  colorB: string,
  repeatX = 4,
  repeatY = 4,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `checker_v2_${colorA}_${colorB}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const cells = 4;
  const step = size / cells;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft grout base
  ctx.fillStyle = 'rgba(15,23,42,0.16)';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const isA = (x + y) % 2 === 0;
      const base = isA ? colorA : colorB;
      const px = x * step;
      const py = y * step;

      // Grout shadow border
      ctx.fillStyle = 'rgba(15,23,42,0.12)';
      ctx.fillRect(px, py, step, step);

      // Puffy rounded cushion tile
      const pad = 4;
      const tileW = step - pad * 2;
      ctx.fillStyle = base;
      roundRect(ctx, px + pad, py + pad, tileW, tileW, 18);
      ctx.fill();

      // Top-left warm glossy highlight gradient
      const grad = ctx.createLinearGradient(px + pad, py + pad, px + step - pad, py + step - pad);
      grad.addColorStop(0, 'rgba(255,255,255,0.28)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      grad.addColorStop(1, 'rgba(15,23,42,0.12)');
      ctx.fillStyle = grad;
      roundRect(ctx, px + pad, py + pad, tileW, tileW, 18);
      ctx.fill();

      // Inner bevel rim
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 3;
      roundRect(ctx, px + pad + 4, py + pad + 4, tileW - 8, tileW - 8, 14);
      ctx.stroke();

      // Subtle glossy corner dot
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(px + pad + 18, py + pad + 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  addSubtleGrain(ctx, size, 0.025, 19);
  return finalizeTexture(key, c, repeatX, repeatY, maxAnisotropy, true);
}

export function getTileBumpTexture(repeatX = 4, repeatY = 4, maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `tile_bump_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const cells = 4;
  const step = size / cells;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const px = x * step;
      const py = y * step;
      const g = ctx.createRadialGradient(
        px + step / 2,
        py + step / 2,
        4,
        px + step / 2,
        py + step / 2,
        step * 0.6
      );
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.75, '#D4D4D4');
      g.addColorStop(1, '#606060');
      ctx.fillStyle = g;
      roundRect(ctx, px + 3, py + 3, step - 6, step - 6, 10);
      ctx.fill();
    }
  }
  return finalizeTexture(key, c, repeatX, repeatY, maxAnisotropy, false);
}

export function getStripeTexture(
  colorA: string,
  colorB: string,
  repeatX = 2,
  repeatY = 1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `stripe_v2_${colorA}_${colorB}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = colorB;
  const stripeW = 64;
  for (let i = -size; i < size * 2; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW + size, size);
    ctx.lineTo(i + size, size);
    ctx.closePath();
    ctx.fill();

    // Crisp gloss edge inside stripe
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 4 + size, size);
    ctx.stroke();
  }

  // Subtle horizontal sheen band
  const sheen = ctx.createLinearGradient(0, 0, 0, size);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  addSubtleGrain(ctx, size, 0.02, 31);
  return finalizeTexture(key, c, repeatX, repeatY, maxAnisotropy, true);
}

export function getBouncePadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = 'bounce_pad_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
  bg.addColorStop(0, '#FDF2F8');
  bg.addColorStop(0.32, '#F472B6');
  bg.addColorStop(0.68, '#DB2777');
  bg.addColorStop(1, '#831843');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Concentric glowing spring rings
  [215, 162, 108, 56].forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? '#FEF08A' : '#FFFFFF';
    ctx.lineWidth = idx === 0 ? 18 : 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Upward star emblem in middle
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? 44 : 20;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(key, c, 1, 1, maxAnisotropy, true);
}

export function getIceTexture(repeatX = 2, repeatY = 6, maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `ice_v2_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#E0F2FE');
  g.addColorStop(0.5, '#7DD3FC');
  g.addColorStop(1, '#BAE6FD');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const rng = seededRand(42);
  // Translucent faceted ice blocks
  for (let i = 0; i < 24; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 36 + rng() * 68;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(14,165,233,0.16)';
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rng() * 0.4;
      const rr = r * (0.75 + rng() * 0.35);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Glossy diagonal frost streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.lineWidth = 3 + rng() * 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 60 + rng() * 80, y + 60 + rng() * 80);
    ctx.stroke();
  }

  return finalizeTexture(key, c, repeatX, repeatY, maxAnisotropy, true);
}

export function getWoodTexture(
  colorA = '#C2783B',
  colorB = '#9A5B2A',
  repeatX = 2,
  repeatY = 2,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `wood_v2_${colorA}_${colorB}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = seededRand(88);

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  // Horizontal planks
  const planks = 4;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * ph;
    ctx.fillStyle = p % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, py, size, ph);

    // Grain lines
    ctx.strokeStyle = 'rgba(60, 28, 10, 0.16)';
    ctx.lineWidth = 2;
    for (let l = 0; l < 6; l++) {
      const ly = py + 6 + l * (ph / 6);
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.bezierCurveTo(size * 0.3, ly + (rng() - 0.5) * 6, size * 0.7, ly + (rng() - 0.5) * 6, size, ly);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(42, 18, 6, 0.35)';
    ctx.fillRect(0, py + ph - 3, size, 3);
    ctx.fillStyle = 'rgba(255, 224, 178, 0.16)';
    ctx.fillRect(0, py + 2, size, 2);
  }

  return finalizeTexture(key, c, repeatX, repeatY, maxAnisotropy, true);
}

export function getRoofShingleTexture(colorHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `shingle_v2_${colorHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r <= rows; r++) {
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + (r % 2 === 0 ? 0 : rw / 2);
      const y = r * rh;
      ctx.fillStyle = (r + col) % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
      ctx.beginPath();
      ctx.arc(x + rw / 2, y, rw * 0.56, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.28)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  return finalizeTexture(key, c, 2, 2, maxAnisotropy, true);
}

export function getCottageWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = 'cottage_wall_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Warm cream plaster
  ctx.fillStyle = '#FFFBEB';
  ctx.fillRect(0, 0, size, size);
  addSubtleGrain(ctx, size, 0.035, 102);

  // Wooden framing beams
  ctx.fillStyle = '#78350F';
  ctx.fillRect(0, 0, size, 16);
  ctx.fillRect(0, size - 22, size, 22);
  ctx.fillRect(0, 0, 14, size);
  ctx.fillRect(size - 14, 0, 14, size);

  // Cozy lit cartoon window
  ctx.fillStyle = '#78350F';
  roundRect(ctx, 82, 74, 92, 82, 12);
  ctx.fill();
  const wg = ctx.createLinearGradient(88, 80, 168, 150);
  wg.addColorStop(0, '#FEF08A');
  wg.addColorStop(1, '#38BDF8');
  ctx.fillStyle = wg;
  roundRect(ctx, 90, 82, 76, 66, 8);
  ctx.fill();
  ctx.fillStyle = '#78350F';
  ctx.fillRect(125, 82, 6, 66);
  ctx.fillRect(90, 112, 76, 6);

  // Flower box
  ctx.fillStyle = '#9A3412';
  ctx.fillRect(78, 150, 100, 16);
  ['#FF5D73', '#FACC15', '#F472B6', '#FB923C'].forEach((fc, i) => {
    ctx.fillStyle = fc;
    ctx.beginPath();
    ctx.arc(92 + i * 24, 148, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  return finalizeTexture(key, c, 1, 1, maxAnisotropy, true);
}

export function getLavaTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = 'lava_magma_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = seededRand(666);

  // Deep molten orange-red bed
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(0, 0, size, size);

  // Bright magma pools
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 34 + rng() * 58;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, '#FEF9C3');
    g.addColorStop(0.32, '#FACC15');
    g.addColorStop(0.62, '#FF5722');
    g.addColorStop(1, 'rgba(153,27,27,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark cooling basalt crust islands for dramatic contrast
  ctx.fillStyle = 'rgba(42, 12, 12, 0.72)';
  for (let i = 0; i < 18; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 20 + rng() * 34;
    const ry = 14 + rng() * 24;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, c, 6, 6, maxAnisotropy, true);
}

export function getGrassTexture(
  colorA = '#4ADE80',
  colorB = '#22C55E',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `grass_v2_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = seededRand(55);

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  // Soft clover meadow patches
  for (let i = 0; i < 110; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 14 + rng() * 28;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(134, 239, 172, 0.5)' : colorB;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized grass tufts
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y - 10);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 9);
    ctx.stroke();
  }

  // Tiny cheerful wildflowers
  const flowerColors = ['#FFFFFF', '#FEF08A', '#F472B6', '#BAE6FD'];
  for (let i = 0; i < 38; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, c, 6, 6, maxAnisotropy, true);
}

export function getCostumeTexture(
  costumeId: string,
  primary: string,
  secondary: string
): THREE.CanvasTexture {
  const key = `costume_v2_${costumeId}_${primary}_${secondary}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const base =
    costumeId === 'ninja'
      ? '#111827'
      : costumeId === 'hoodie'
      ? '#1E293B'
      : costumeId === 'chef'
      ? '#FFFBEB'
      : costumeId === 'astronaut'
      ? '#E2E8F0'
      : costumeId === 'royalty'
      ? '#991B1B'
      : primary;

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric weave / vinyl soft shading
  const vg = ctx.createLinearGradient(0, 0, 0, size);
  vg.addColorStop(0, 'rgba(255,255,255,0.16)');
  vg.addColorStop(0.5, 'rgba(255,255,255,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, size, size);

  if (costumeId === 'ninja') {
    // Diagonal crossed straps & crimson sash
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size, size);
    ctx.moveTo(size, 0);
    ctx.lineTo(0, size);
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(0, 152, size, 28);
  } else if (costumeId === 'hoodie') {
    // Center zipper & stitched kangaroo pocket
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();
    ctx.fillStyle = secondary;
    roundRect(ctx, 56, 136, 144, 62, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (costumeId === 'chef') {
    // Double-breasted gold buttons + neckerchief trim
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(0, 0, size, 30);
    ctx.fillStyle = '#1E293B';
    [82, 126, 170].forEach((by) => {
      ctx.beginPath();
      ctx.arc(98, by, 8, 0, Math.PI * 2);
      ctx.arc(158, by, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (costumeId === 'astronaut') {
    // NASA-style chest control panel & orange harness straps
    ctx.fillStyle = '#F97316';
    ctx.fillRect(46, 0, 22, size);
    ctx.fillRect(size - 68, 0, 22, size);
    ctx.fillStyle = '#1E293B';
    roundRect(ctx, 82, 68, 92, 68, 12);
    ctx.fill();
    ['#EF4444', '#FACC15', '#22C55E', '#38BDF8'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(98 + i * 20, 92, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(92, 110, 72, 14);
  } else if (costumeId === 'royalty') {
    // Gold filigree center stripe & ermine dots
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(size / 2 - 22, 0, 44, size);
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 4;
    ctx.strokeRect(size / 2 - 18, 0, 36, size);
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(0, 0, size, 36);
    ctx.fillStyle = '#0F172A';
    for (let x = 18; x < size; x += 36) {
      ctx.beginPath();
      ctx.arc(x, 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Classic sporty mascot belly stripe & stitched hem
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 96, size, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, 102, size, 8);
    ctx.fillRect(0, 126, size, 6);
  }

  return finalizeTexture(key, c, 1, 1, 4, true);
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(10,18,40,0.62)');
  g.addColorStop(0.55, 'rgba(10,18,40,0.28)');
  g.addColorStop(1, 'rgba(10,18,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createNameTagTexture(name: string, accent: string, isHost: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 80;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 360, 80);

  ctx.fillStyle = 'rgba(10, 18, 42, 0.82)';
  ctx.strokeStyle = isHost ? '#FACC15' : accent;
  ctx.lineWidth = 5;
  roundRect(ctx, 16, 12, 328, 56, 28);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 28px "Fredoka", "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isHost ? '#FDE047' : '#FFFFFF';
  const label = isHost ? `★ ${name}` : name;
  ctx.fillText(label.slice(0, 16), 180, 41);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const key = `sky_v2_${topHex}_${horizonHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, topHex);
  g.addColorStop(0.42, topHex);
  g.addColorStop(0.66, horizonHex);
  g.addColorStop(0.82, '#FFFDF7');
  g.addColorStop(1, horizonHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);

  // Subtle painted horizon clouds band
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(32, 310, 44, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const key = `sign_v2_${text}_${bg}_${fg}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, bg);
  g.addColorStop(1, bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle diagonal shine streak
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(70, 128);
  ctx.lineTo(-20, 128);
  ctx.closePath();
  ctx.fill();

  // Outer thick border frame
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  roundRect(ctx, 8, 8, 496, 112, 20);
  ctx.stroke();

  // Shadowed chunky lettering
  ctx.font = 'bold 58px "Fredoka", "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15,23,42,0.38)';
  ctx.fillText(text, 256, 70);
  ctx.fillStyle = fg;
  ctx.fillText(text, 256, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}
