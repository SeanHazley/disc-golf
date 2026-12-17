import * as THREE from 'three';
import * as COURSE from './course.js';
import {
  HOLES,
  ALL_HOLES,
  COURSE_PAR,
  LAKE,
  GARDEN_PONDS,
  PARK,
  PARKING,
  SWAMPS,
  MAPLE_HILL_PONDS,
  holeDistance,
  holePath,
  holeYaw,
  isInWater,
  isOnPavement,
  feet,
} from './course.js';

function mulberry32(a) {
  return function rng() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(size, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function addPixelNoise(ctx, s, amount, rBias = 0, gBias = 0, bBias = 0) {
  if (!ctx.getImageData || !ctx.putImageData) return;
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  let seed = (s * 2654435761) >>> 0;
  for (let i = 0, len = d.length; i < len; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = (((seed >>> 24) / 255) - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n + rBias));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n + gBias));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n + bBias));
  }
  ctx.putImageData(img, 0, 0);
}

// Procedural Equirectangular PBR Environment Map (512x256) for realistic metallic, water & disc reflections
function makeEnvironmentTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Sky -> Horizon -> Ground vertical radiance gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#164684');
  grad.addColorStop(0.22, '#2d6eb3');
  grad.addColorStop(0.42, '#7db2dc');
  grad.addColorStop(0.49, '#edd8c0');
  grad.addColorStop(0.515, '#d8c2a6');
  grad.addColorStop(0.58, '#6f7c58');
  grad.addColorStop(0.76, '#485438');
  grad.addColorStop(1.0, '#262b20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit cumulus wisps in upper sky hemisphere
  for (let i = 0; i < 28; i++) {
    const cx = ((i * 73) % w);
    const cy = 34 + ((i * 29) % 68);
    const rx = 26 + ((i * 19) % 54);
    const ry = 6 + ((i * 11) % 12);
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 250, 242, 0.32)');
    cg.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright solar corona reflection lobe for crisp metallic & glossy specular glints
  const sunX = w * 0.28;
  const sunY = h * 0.26;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 92);
  sunGlow.addColorStop(0.0, 'rgba(255, 253, 244, 0.98)');
  sunGlow.addColorStop(0.14, 'rgba(255, 236, 192, 0.72)');
  sunGlow.addColorStop(0.45, 'rgba(255, 210, 156, 0.24)');
  sunGlow.addColorStop(1.0, 'rgba(255, 200, 140, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h * 0.56);

  // Warm terracotta / golden ground bounce band along horizon
  const bounce = ctx.createLinearGradient(0, h * 0.47, 0, h * 0.62);
  bounce.addColorStop(0, 'rgba(244, 198, 152, 0)');
  bounce.addColorStop(0.5, 'rgba(224, 158, 108, 0.22)');
  bounce.addColorStop(1, 'rgba(140, 92, 58, 0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, h * 0.47, w, h * 0.15);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// High-Fidelity Procedural Textures
// ---------------------------------------------------------------------------

function makeTextures() {
  // 1. Lush Organic Grass Texture (512x512 tiled 24x24 — crisp fibers & clover at 4x lower VRAM & 6x faster boot)
  const grass = canvasTex(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#365f1e');
    grad.addColorStop(0.5, '#417228');
    grad.addColorStop(1, '#32581c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const rx = 10 + Math.random() * 24;
      const ry = 6 + Math.random() * 14;
      ctx.fillStyle = `hsla(${60 + Math.random() * 35}, ${30 + Math.random() * 20}%, ${24 + Math.random() * 14}%, ${0.08 + Math.random() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Batch grass blades into 6 tonal buckets to avoid thousands of strokeStyle string allocations
    const bladeColors = [
      'rgba(98, 152, 52, 0.58)',
      'rgba(78, 132, 42, 0.62)',
      'rgba(116, 166, 60, 0.55)',
      'rgba(62, 112, 34, 0.65)',
      'rgba(128, 174, 68, 0.50)',
      'rgba(86, 140, 48, 0.60)',
    ];
    ctx.lineWidth = 1.0;
    for (let b = 0; b < bladeColors.length; b++) {
      ctx.strokeStyle = bladeColors[b];
      ctx.beginPath();
      for (let i = 0; i < 1100; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const len = 3 + Math.random() * 6;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      }
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(118, 168, 62, 0.68)';
    for (let c = 0; c < 65; c++) {
      const cx = Math.random() * s;
      const cy = Math.random() * s;
      for (let leaf = 0; leaf < 3; leaf++) {
        const ang = (leaf / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * 2.4, cy + Math.sin(ang) * 2.4, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 24, 24);

  const grassBump = canvasTex(256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    const d = img.data;
    let seed = 0x51a7b3c9;
    for (let i = 0; i < d.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = 90 + ((seed >>> 24) * 76 >> 8);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 24, 24);
  grassBump.colorSpace = THREE.NoColorSpace;

  const fairwayTex = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#487d2c';
    ctx.fillRect(0, 0, s, s);
    const stripeW = s / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.055)';
      ctx.fillRect(0, i * stripeW, s, stripeW);
    }
    addPixelNoise(ctx, s, 26, -2, 3, -3);
  }, 4, 16);

  const greenTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#4c862f';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 24, -2, 3, -3);
  }, 6, 6);

  const straw = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#574226';
    ctx.fillRect(0, 0, s, s);
    const strawCols = [
      'rgba(116, 86, 46, 0.72)',
      'rgba(88, 62, 32, 0.75)',
      'rgba(138, 106, 58, 0.68)',
      'rgba(72, 50, 26, 0.78)',
    ];
    ctx.lineWidth = 1.1;
    for (let b = 0; b < strawCols.length; b++) {
      ctx.strokeStyle = strawCols[b];
      ctx.beginPath();
      for (let i = 0; i < 360; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 10, y + 3 + Math.random() * 8);
      }
      ctx.stroke();
    }
  }, 3, 3);

  const bark = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#4f3e30';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 55; i++) {
      const x = Math.random() * s;
      const w = 2 + Math.random() * 7;
      ctx.fillStyle = `hsla(26, 16%, ${18 + Math.random() * 22}%, 0.75)`;
      ctx.fillRect(x, 0, w, s);
    }
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `hsla(${80 + Math.random() * 25}, 30%, ${36 + Math.random() * 22}%, ${0.2 + Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 2 + Math.random() * 5, 3 + Math.random() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1, 4);

  const leaf = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#346524';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = `hsla(${95 + Math.random() * 32}, 54%, ${26 + Math.random() * 26}%, 0.85)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 4 + Math.random() * 9, 3 + Math.random() * 6, Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const concrete = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#b2aea3';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.03 + Math.random() * 0.04})`;
      ctx.fillRect(0, y, s, 1);
    }
    addPixelNoise(ctx, s, 22);
  }, 1, 2);

  const asphalt = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#444442';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 32);
  }, 4, 4);

  // Multi-octave normalized tangent-space water normal map (256x256 seamless tiling — 4x faster boot)
  const waterNormal = canvasTex(256, (ctx, s) => {
    const imgData = ctx.createImageData(s, s);
    const data = imgData.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < s; y++) {
      const v = (y / s) * tau;
      for (let x = 0; x < s; x++) {
        const u = (x / s) * tau;
        const dx =
          Math.sin(u * 3 + v * 2) * 0.36 +
          Math.cos(u * 7 - v * 4) * 0.26 +
          Math.sin(u * 11 + v * 9) * 0.18 +
          Math.cos(u * 17 - v * 13) * 0.10;
        const dy =
          Math.cos(u * 2 + v * 3) * 0.36 +
          Math.sin(u * 5 - v * 7) * 0.26 +
          Math.cos(u * 9 - v * 11) * 0.18 +
          Math.sin(u * 15 + v * 17) * 0.10;
        const dz = 1.0;
        const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1.0);
        const idx = (y * s + x) * 4;
        data[idx] = ((dx * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 1] = ((dy * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 2] = ((dz * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, 5, 5);
  waterNormal.colorSpace = THREE.NoColorSpace;

  // Lacy shoreline foam texture (used on RingGeometry around water bodies)
  const waterFoam = canvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0.0, 'rgba(235, 250, 252, 0.0)');
    grad.addColorStop(0.45, 'rgba(235, 250, 252, 0.42)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.15)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 300; i++) {
      const fx = Math.random() * s;
      const fy = s * (0.28 + Math.random() * 0.68);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + Math.random() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 2 + Math.random() * 7, 1.2 + Math.random() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 18, 1);

  const shore = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#8e7e66';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 44, 0, -4, -8);
  }, 16, 2);

  return {
    grass,
    grassBump,
    fairwayTex,
    greenTex,
    straw,
    bark,
    leaf,
    concrete,
    asphalt,
    waterNormal,
    waterFoam,
    shore,
    sandstone: null,
    sandstoneRock: null,
    sandstoneBump: null,
    desertSand: null,
    slickrockFairway: null,
    moabGreenTex: null,
  };
}

function makeMoabTextures() {
  // 2. Base Camp Moab: lazily generated on first visit to Moab
  const sandstone = canvasTex(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0.0, '#b85233');
    grad.addColorStop(0.38, '#c96642');
    grad.addColorStop(0.72, '#a9462a');
    grad.addColorStop(1.0, '#9c3f25');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    const strataColors = ['#9c3f25', '#c96642', '#d67a4e', '#8b331c', '#df8e62', '#b85233'];
    for (let b = 0; b < 38; b++) {
      const baseY = (b / 38) * s;
      const amp = 4 + (b % 5) * 2.2;
      const freq = ((b % 3) + 1) * ((Math.PI * 2) / s);
      const phase = b * 1.37;
      ctx.strokeStyle = strataColors[b % strataColors.length];
      ctx.globalAlpha = 0.24 + (b % 4) * 0.06;
      ctx.lineWidth = 3.5 + (b % 4) * 2.5;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const y = baseY + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 2 - phase) * (amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 110; i++) {
      const vx = Math.random() * s;
      const vy = Math.random() * s;
      const rx = 8 + Math.random() * 24;
      const ry = 4 + Math.random() * 14;
      ctx.fillStyle = Math.random() < 0.45
        ? `rgba(48, 22, 15, ${0.06 + Math.random() * 0.12})`
        : `rgba(232, 156, 108, ${0.06 + Math.random() * 0.10})`;
      ctx.beginPath();
      ctx.ellipse(vx, vy, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    addPixelNoise(ctx, s, 30);
  }, 18, 18);

  const sandstoneRock = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#b85233';
    ctx.fillRect(0, 0, s, s);
    const palette = ['#9c3f25', '#c96642', '#7e2c18', '#d98052', '#ad4628', '#e29668', '#8c341d'];
    let y = 0;
    let idx = 0;
    while (y < s) {
      const hBand = 3 + ((idx * 5) % 10);
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fillRect(0, y, s, hBand);
      ctx.fillStyle = 'rgba(38, 16, 10, 0.22)';
      ctx.fillRect(0, y, s, 1);
      y += hBand;
      idx++;
    }
    for (let v = 0; v < 40; v++) {
      const vx = Math.random() * s;
      const vw = 1.5 + Math.random() * 5;
      const vh = 24 + Math.random() * 110;
      const vy = Math.random() * s;
      const vg = ctx.createLinearGradient(0, vy, 0, vy + vh);
      vg.addColorStop(0, 'rgba(34, 16, 12, 0.34)');
      vg.addColorStop(1, 'rgba(34, 16, 12, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(vx, vy, vw, vh);
    }
    addPixelNoise(ctx, s, 24);
  }, 2, 2);

  const sandstoneBump = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let b = 0; b < 32; b++) {
      const by = (b / 32) * s;
      const val = 95 + ((b * 23) % 70);
      ctx.fillStyle = `rgb(${val}, ${val}, ${val})`;
      ctx.fillRect(0, by, s, 2 + (b % 4));
    }
    ctx.strokeStyle = 'rgb(52, 52, 52)';
    ctx.lineWidth = 1.2;
    for (let f = 0; f < 18; f++) {
      let fx = Math.random() * s;
      let fy = Math.random() * s;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      for (let seg = 0; seg < 4; seg++) {
        fx += (Math.random() - 0.3) * 24;
        fy += (Math.random() - 0.5) * 16;
        ctx.lineTo(fx, fy);
      }
      ctx.stroke();
    }
    addPixelNoise(ctx, s, 42);
  }, 16, 16);
  sandstoneBump.colorSpace = THREE.NoColorSpace;

  const desertSand = canvasTex(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#cf764c');
    grad.addColorStop(0.5, '#dd885c');
    grad.addColorStop(1, '#c2683f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    const tau = Math.PI * 2;
    for (let y = 0; y < s; y += 5) {
      ctx.strokeStyle = (y / 5) % 2 === 0 ? 'rgba(255, 214, 182, 0.24)' : 'rgba(130, 52, 28, 0.20)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const ry = y + Math.sin((x / s) * tau * 2 + y * 0.06) * 2;
        if (x === 0) ctx.moveTo(x, ry);
        else ctx.lineTo(x, ry);
      }
      ctx.stroke();
    }
    addPixelNoise(ctx, s, 26);
  }, 8, 12);

  const slickrockFairway = canvasTex(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#c86440');
    grad.addColorStop(0.5, '#d97b53');
    grad.addColorStop(1, '#ba5534');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    const tau = Math.PI * 2;
    for (let b = 0; b < 22; b++) {
      const by = (b / 22) * s;
      ctx.strokeStyle = b % 2 === 0 ? 'rgba(248, 192, 152, 0.22)' : 'rgba(142, 54, 30, 0.20)';
      ctx.lineWidth = 3 + (b % 3) * 2;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const y = by + Math.sin((x / s) * tau + b * 0.7) * 8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    addPixelNoise(ctx, s, 22);
  }, 4, 12);

  const moabGreenTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#aa4227';
    ctx.fillRect(0, 0, s, s);
    for (let r = 12; r < s * 0.72; r += 10) {
      ctx.strokeStyle = r % 20 === 0 ? 'rgba(244, 172, 128, 0.14)' : 'rgba(92, 30, 16, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    addPixelNoise(ctx, s, 28);
  }, 5, 5);

  return { sandstone, sandstoneRock, sandstoneBump, desertSand, slickrockFairway, moabGreenTex };
}

function makeSignTexture(hole) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  const isMoab = hole.theme === 'moab';

  // Outer metal / corten border
  ctx.fillStyle = isMoab ? '#38160c' : '#22180e';
  ctx.fillRect(0, 0, 512, 640);

  // Metallic border inlay (weathered copper-ochre on Moab, championship gold otherwise)
  ctx.fillStyle = isMoab ? '#df7a38' : '#d4aa28';
  ctx.fillRect(14, 14, 484, 612);

  // Sign face
  ctx.fillStyle = isMoab ? '#1c120e' : '#141c12';
  ctx.fillRect(24, 24, 464, 592);

  // Header band for Hole # (weathered canyon-red corten steel on Moab)
  if (isMoab) {
    const hGrad = ctx.createLinearGradient(24, 24, 488, 184);
    hGrad.addColorStop(0, '#9c341c');
    hGrad.addColorStop(0.55, '#b44327');
    hGrad.addColorStop(1, '#752312');
    ctx.fillStyle = hGrad;
  } else {
    ctx.fillStyle = '#1e2e1a';
  }
  ctx.fillRect(24, 24, 464, 160);

  // Dividing bar
  ctx.fillStyle = isMoab ? '#df7a38' : '#d4aa28';
  ctx.fillRect(24, 184, 464, 6);

  // Hole number
  ctx.fillStyle = isMoab ? '#ffca68' : '#f2c814';
  ctx.font = 'bold 130px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hole.num), 256, 108);

  // Hole name
  ctx.fillStyle = '#f8f4ec';
  ctx.font = 'bold 34px "Outfit", "Segoe UI", sans-serif';
  ctx.fillText(hole.name.toUpperCase(), 256, 240, 436);

  // Par & Distance badge pill
  ctx.fillStyle = isMoab ? '#2e1912' : '#263820';
  ctx.beginPath();
  ctx.roundRect(56, 290, 400, 110, 16);
  ctx.fill();
  ctx.strokeStyle = isMoab ? '#df7a38' : '#d4aa28';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Par
  ctx.fillStyle = isMoab ? '#ffb84d' : '#f2c814';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(`PAR ${hole.par}`, 156, 345);

  // Distance
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(`${feet(holeDistance(hole))} FT`, 356, 345);

  // Subtitle / Tip (word-wrapped cleanly across up to 2 lines)
  if (hole.blurb) {
    ctx.fillStyle = isMoab ? '#e0c6b4' : '#c8c2b0';
    ctx.font = 'italic 20px sans-serif';
    const words = hole.blurb.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, 256, 446 + idx * 28, 432);
    });
  }

  // Course Watermark at bottom
  ctx.fillStyle = isMoab ? 'rgba(223, 122, 56, 0.58)' : 'rgba(212, 170, 40, 0.45)';
  ctx.font = '600 18px sans-serif';
  const regionCourse = hole.region && COURSE.COURSES ? COURSE.COURSES[hole.course] : null;
  const watermark = regionCourse
    ? `${regionCourse.name} · ${regionCourse.location}`.toUpperCase()
    : hole.theme === 'moab'
      ? 'BASE CAMP MOAB · UTAH'
      : hole.theme === 'maple'
      ? 'MAPLE HILL · MASSACHUSETTS'
      : hole.theme === 'tropical'
      ? "GARGOYLE'S GARDEN · HAWAIʻI"
      : 'PUMPKIN HILLS · FLORIDA';
  ctx.fillText(watermark, 256, 580);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBandTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#ffd426');
  grad.addColorStop(0.18, '#f4be00');
  grad.addColorStop(0.82, '#e5ac00');
  grad.addColorStop(1.0, '#c48f00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  // Subtle top & bottom pinstripe trim
  ctx.fillStyle = 'rgba(28, 21, 5, 0.28)';
  ctx.fillRect(0, 10, 1024, 3);
  ctx.fillRect(0, 115, 1024, 3);

  ctx.fillStyle = '#191304';
  ctx.font = 'bold 50px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256;
    ctx.fillText('DISCatcher', cx, 66);
    // Subtle bolted seam dots between logos
    const seamX = i * 256 + 4;
    ctx.fillStyle = 'rgba(40, 32, 8, 0.45)';
    ctx.beginPath();
    ctx.arc(seamX, 30, 4.5, 0, Math.PI * 2);
    ctx.arc(seamX, 98, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#191304';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const _orientUp = new THREE.Vector3(0, 1, 0);
const _orientDir = new THREE.Vector3();

function orientY(mesh, from, to) {
  _orientDir.subVectors(to, from);
  const len = _orientDir.length();
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  if (len > 1e-6) {
    _orientDir.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(_orientUp, _orientDir);
  }
}

// Lightweight geometry merger for static multi-part assemblies (baskets, etc.)
function mergeGeos(parts) {
  let totalVerts = 0;
  let hasUv = true;
  const prepared = [];
  for (let p = 0; p < parts.length; p++) {
    const { geo, matrix } = parts[p];
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position;
    if (!pos) continue;
    if (!g.attributes.uv) hasUv = false;
    totalVerts += pos.count;
    prepared.push({ g, owned: g !== geo, matrix });
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nMat = new THREE.Matrix3();
  let offset = 0;

  for (let p = 0; p < prepared.length; p++) {
    const { g, owned, matrix } = prepared[p];
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    if (matrix) nMat.getNormalMatrix(matrix);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (matrix) v.applyMatrix4(matrix);
      const o3 = (offset + i) * 3;
      positions[o3] = v.x;
      positions[o3 + 1] = v.y;
      positions[o3 + 2] = v.z;
      if (norm) {
        n.fromBufferAttribute(norm, i);
        if (matrix) n.applyMatrix3(nMat).normalize();
        normals[o3] = n.x;
        normals[o3 + 1] = n.y;
        normals[o3 + 2] = n.z;
      }
      if (uvs && uv) {
        const o2 = (offset + i) * 2;
        uvs[o2] = uv.getX(i);
        uvs[o2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
    if (owned) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

// ---------------------------------------------------------------------------
// DISCatcher Championship Basket (Pre-Merged PBR Metalwork & Articulated Chains)
// ---------------------------------------------------------------------------

let cachedBasketAssets = null;
function getBasketAssets() {
  if (cachedBasketAssets) return cachedBasketAssets;

  const steel = new THREE.MeshStandardMaterial({
    color: 0xb2bac2,
    metalness: 0.88,
    roughness: 0.24,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x767f88,
    metalness: 0.84,
    roughness: 0.32,
  });
  const yellow = new THREE.MeshStandardMaterial({
    color: 0xf6c200,
    metalness: 0.22,
    roughness: 0.28,
    map: makeBandTexture(),
  });
  const yellowRim = new THREE.MeshStandardMaterial({
    color: 0xebb400,
    metalness: 0.26,
    roughness: 0.30,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xc2cacf,
    metalness: 0.85,
    roughness: 0.25,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2e8,
    metalness: 0.94,
    roughness: 0.18,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf5be00,
    side: THREE.DoubleSide,
    roughness: 0.46,
    metalness: 0.12,
  });
  const ledRingMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffc832,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });
  const ledInnerMat = new THREE.MeshStandardMaterial({
    color: 0x66f0ff,
    emissive: 0x38e8ff,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Compact corrugated galvanized chain-link profile along unit Y [-0.5, 0.5]
  // (~160 tris per chain instead of 928 — 83% fewer chain triangles while keeping corrugated glint)
  const linkPts = [new THREE.Vector2(0.0, -0.5)];
  const links = 8;
  for (let i = 0; i <= links * 2; i++) {
    const t = i / (links * 2);
    const y = -0.5 + t;
    const wave = (i & 1) ? 1.0 : 0.0;
    const r = 0.0048 + wave * 0.0056;
    linkPts.push(new THREE.Vector2(r, y));
  }
  linkPts.push(new THREE.Vector2(0.0, 0.5));
  const chainGeo = new THREE.LatheGeometry(linkPts, 5);

  const tmpObj = new THREE.Object3D();
  const matOf = (fn) => {
    tmpObj.position.set(0, 0, 0);
    tmpObj.rotation.set(0, 0, 0);
    tmpObj.scale.set(1, 1, 1);
    fn(tmpObj);
    tmpObj.updateMatrix();
    return tmpObj.matrix.clone();
  };

  // Pre-merge all static galvanized steel parts into ONE geometry (46 meshes -> 1)
  const poleGeo = new THREE.CylinderGeometry(0.028, 0.034, 1.58, 10);
  const topSpokeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.32, 5);
  const barGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.23, 5);
  const spokeGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.24, 5);
  const ringGeos = [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.33 - i * 0.08, i === 0 ? 0.011 : 0.0085, 6, 20));
  const midCageRingGeo = new THREE.TorusGeometry(0.315, 0.007, 5, 20);
  const flagPoleGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.44, 6);

  const steelParts = [
    { geo: poleGeo, matrix: matOf((o) => { o.position.y = 0.79; }) },
    { geo: flagPoleGeo, matrix: matOf((o) => { o.position.y = 1.74; }) },
  ];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    steelParts.push({
      geo: topSpokeGeo,
      matrix: matOf((o) => {
        o.rotation.z = Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.165, 1.305, Math.sin(ang) * 0.165);
      }),
    });
  }
  const trayY = 0.60;
  for (let i = 0; i < 4; i++) {
    steelParts.push({
      geo: ringGeos[i],
      matrix: matOf((o) => {
        o.rotation.x = Math.PI / 2;
        o.position.y = trayY + (i === 0 ? 0.22 : 0);
      }),
    });
  }
  steelParts.push({
    geo: midCageRingGeo,
    matrix: matOf((o) => {
      o.rotation.x = Math.PI / 2;
      o.position.y = trayY + 0.11;
    }),
  });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    steelParts.push({
      geo: barGeo,
      matrix: matOf((o) => {
        o.position.set(Math.cos(ang) * 0.322, trayY + 0.11, Math.sin(ang) * 0.322);
      }),
    });
    steelParts.push({
      geo: spokeGeo,
      matrix: matOf((o) => {
        o.rotation.z = Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.21, trayY, Math.sin(ang) * 0.21);
      }),
    });
  }
  const mergedSteelGeo = mergeGeos(steelParts);
  poleGeo.dispose(); topSpokeGeo.dispose(); barGeo.dispose(); spokeGeo.dispose();
  ringGeos.forEach((g) => g.dispose()); midCageRingGeo.dispose(); flagPoleGeo.dispose();

  // Pre-merge collars/base (4 meshes -> 1)
  const baseFlangeGeo = new THREE.CylinderGeometry(0.105, 0.118, 0.022, 12);
  const groundCollarGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.15, 10);
  const hubCollarGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.045, 10);
  const mergedCollarGeo = mergeGeos([
    { geo: baseFlangeGeo, matrix: matOf((o) => { o.position.y = 0.011; }) },
    { geo: groundCollarGeo, matrix: matOf((o) => { o.position.y = 0.075; }) },
    { geo: hubCollarGeo, matrix: matOf((o) => { o.position.y = 0.585; }) },
    { geo: hubCollarGeo, matrix: matOf((o) => { o.position.y = 1.29; }) },
  ]);
  baseFlangeGeo.dispose(); groundCollarGeo.dispose(); hubCollarGeo.dispose();

  // Pre-merge yellow rims + finial (3 meshes -> 1)
  const bandCapGeo = new THREE.TorusGeometry(0.33, 0.015, 7, 24);
  const finialGeo = new THREE.SphereGeometry(0.016, 8, 6);
  const mergedYellowRimGeo = mergeGeos([
    { geo: bandCapGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 1.375; }) },
    { geo: bandCapGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 1.245; }) },
    { geo: finialGeo, matrix: matOf((o) => { o.position.y = 1.965; }) },
  ]);
  bandCapGeo.dispose(); finialGeo.dispose();

  // Pre-merge lock bolt + 8 header rivets (9 meshes -> 1)
  const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.016, 5);
  const boltParts = [
    { geo: boltGeo, matrix: matOf((o) => { o.rotation.z = Math.PI / 2; o.position.set(0.052, 0.11, 0); }) },
  ];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    boltParts.push({
      geo: boltGeo,
      matrix: matOf((o) => {
        o.rotation.z = -Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.336, 1.31, Math.sin(ang) * 0.336);
      }),
    });
  }
  const mergedBoltGeo = mergeGeos(boltParts);
  boltGeo.dispose();

  // Pre-merge dual-tier chains into 2 articulated curtain meshes (outer 18 + inner 12 -> 2 meshes instead of 30)
  // Pivoted around top attachment ring (y = 1.24) so chain sway swings realistically from the top!
  const gatherRingGeo = new THREE.TorusGeometry(0.068, 0.008, 6, 16);
  const outerChainParts = [
    { geo: gatherRingGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.725 - 1.24; }) },
  ];
  const innerChainParts = [];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const top = new THREE.Vector3(Math.cos(ang) * 0.285, 1.245 - 1.24, Math.sin(ang) * 0.285);
    const bot = new THREE.Vector3(Math.cos(ang) * 0.072, 0.725 - 1.24, Math.sin(ang) * 0.072);
    outerChainParts.push({
      geo: chainGeo,
      matrix: matOf((o) => { orientY(o, top, bot); }),
    });
  }
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const top = new THREE.Vector3(Math.cos(ang) * 0.175, 1.23 - 1.24, Math.sin(ang) * 0.175);
    const bot = new THREE.Vector3(Math.cos(ang) * 0.056, 0.735 - 1.24, Math.sin(ang) * 0.056);
    innerChainParts.push({
      geo: chainGeo,
      matrix: matOf((o) => { orientY(o, top, bot); }),
    });
  }
  const mergedOuterChainsGeo = mergeGeos(outerChainParts);
  const mergedInnerChainsGeo = mergeGeos(innerChainParts);
  chainGeo.dispose(); gatherRingGeo.dispose();

  cachedBasketAssets = {
    steel,
    collarMat,
    yellow,
    yellowRim,
    chainMat,
    boltMat,
    flagMat,
    ledRingMat,
    ledInnerMat,
    mergedSteelGeo,
    mergedCollarGeo,
    mergedYellowRimGeo,
    mergedBoltGeo,
    mergedOuterChainsGeo,
    mergedInnerChainsGeo,
    bandGeo: new THREE.CylinderGeometry(0.33, 0.33, 0.13, 24, 1, true),
    ledRingGeo: new THREE.TorusGeometry(0.338, 0.014, 6, 24),
    ledInnerGeo: new THREE.TorusGeometry(0.24, 0.011, 6, 20),
    flagGeo: new THREE.PlaneGeometry(0.32, 0.20),
  };
  return cachedBasketAssets;
}

export function createBasket() {
  const root = new THREE.Group();
  root.userData.noBatch = true;
  const a = getBasketAssets();

  const steelMesh = new THREE.Mesh(a.mergedSteelGeo, a.steel);
  steelMesh.castShadow = true;
  root.add(steelMesh);

  const collarMesh = new THREE.Mesh(a.mergedCollarGeo, a.collarMat);
  collarMesh.receiveShadow = true;
  root.add(collarMesh);

  const boltMesh = new THREE.Mesh(a.mergedBoltGeo, a.boltMat);
  root.add(boltMesh);

  const band = new THREE.Mesh(a.bandGeo, a.yellow);
  band.position.y = 1.31;
  band.castShadow = true;
  root.add(band);

  const yellowRimMesh = new THREE.Mesh(a.mergedYellowRimGeo, a.yellowRim);
  root.add(yellowRimMesh);

  // LED Glow Disc Golf rings (emissive in 'glow' twilight mode)
  const ledRing = new THREE.Mesh(a.ledRingGeo, a.ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 1.242;
  root.add(ledRing);

  const ledInner = new THREE.Mesh(a.ledInnerGeo, a.ledInnerMat);
  ledInner.rotation.x = Math.PI / 2;
  ledInner.position.y = 1.236;
  root.add(ledInner);

  const outerChains = new THREE.Mesh(a.mergedOuterChainsGeo, a.chainMat);
  outerChains.position.y = 1.24;
  root.add(outerChains);

  const innerChains = new THREE.Mesh(a.mergedInnerChainsGeo, a.chainMat);
  innerChains.position.y = 1.24;
  root.add(innerChains);

  const flag = new THREE.Mesh(a.flagGeo, a.flagMat);
  flag.position.set(0.16, 1.86, 0);
  root.add(flag);

  root.scale.setScalar(COURSE.BASKET_SCALE);
  const k = COURSE.BASKET_SCALE;
  root.userData.catch = { radius: 0.36 * k, y0: 0.62 * k, y1: 1.34 * k };
  root.userData.flag = flag;
  root.userData.chainMeshes = [outerChains, innerChains];
  root.userData.ledMeshes = [ledRing, ledInner];
  return root;
}

// ---------------------------------------------------------------------------
// Shared Geometry Pools & Volumetric Tree Canopies (Zero Duplicate Geos)
// ---------------------------------------------------------------------------

let sharedTreeGeos = null;
function getSharedTreeGeos() {
  if (sharedTreeGeos) return sharedTreeGeos;
  // 4 pre-baked deformed foliage icosahedra (detail 1 = 80 tris each vs 180; 0.04 MB vs 218.4 MB!)
  const foliagePool = [];
  const v = new THREE.Vector3();
  for (let p = 0; p < 4; p++) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    const seed = 1.7 + p * 15.3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const s =
        1.0 +
        0.10 * Math.sin(v.x * 2.7 + seed) * Math.cos(v.y * 3.1 - seed) +
        0.06 * Math.sin(v.z * 3.5 + v.x * 1.9 + seed * 0.7);
      v.multiplyScalar(s);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    foliagePool.push(geo);
  }
  const mossPlane = new THREE.PlaneGeometry(0.18, 1, 1, 2);
  mossPlane.translate(0, -0.5, 0);
  sharedTreeGeos = {
    foliagePool,
    // Shared unit cylinders at representative taper ratios (rTop / rBot)
    cylTaper42: new THREE.CylinderGeometry(0.42, 1.0, 1, 7),
    cylTaper62: new THREE.CylinderGeometry(0.62, 1.0, 1, 7),
    cylTaper78: new THREE.CylinderGeometry(0.78, 1.0, 1, 7),
    cylTaper92: new THREE.CylinderGeometry(0.92, 1.0, 1, 7),
    coneSpruce: new THREE.ConeGeometry(1, 1, 7),
    mossPlane,
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitDodeca: new THREE.DodecahedronGeometry(1, 1),
  };
  return sharedTreeGeos;
}

let foliagePickCounter = 0;

function pickLeaf(mats, rng) {
  const bag = [mats.leafA, mats.leafB, mats.leafC, mats.leafD];
  return bag[Math.floor(rng() * bag.length)];
}

const _limbFrom = new THREE.Vector3();
const _limbTo = new THREE.Vector3();

function addLimb(parent, ax, ay, az, bx, by, bz, r0, r1, mat) {
  const sg = getSharedTreeGeos();
  const ratio = r0 > 1e-4 ? r1 / r0 : 0.7;
  const geo =
    ratio < 0.52
      ? sg.cylTaper42
      : ratio < 0.70
      ? sg.cylTaper62
      : ratio < 0.85
      ? sg.cylTaper78
      : sg.cylTaper92;
  _limbFrom.set(ax, ay, az);
  _limbTo.set(bx, by, bz);
  const mesh = new THREE.Mesh(geo, mat);
  orientY(mesh, _limbFrom, _limbTo);
  mesh.scale.x = r0;
  mesh.scale.z = r0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addFoliageCluster(parent, x, y, z, r, mat, squash = 1) {
  const pool = getSharedTreeGeos().foliagePool;
  const geo = pool[(foliagePickCounter++) & 3];
  const leaf = new THREE.Mesh(geo, mat);
  leaf.position.set(x, y, z);
  leaf.rotation.set(Math.random() * 2, Math.random() * 3, Math.random() * 2);
  leaf.scale.set(r * (0.92 + Math.random() * 0.22), r * squash, r * (0.92 + Math.random() * 0.22));
  leaf.castShadow = true;
  leaf.receiveShadow = false;
  parent.add(leaf);
  return leaf;
}

function addSpanishMoss(parent, x, y, z, length, mossMat) {
  const moss = new THREE.Mesh(getSharedTreeGeos().mossPlane, mossMat);
  moss.position.set(x, y, z);
  moss.rotation.y = Math.random() * Math.PI;
  moss.scale.set(1, length, 1);
  parent.add(moss);
  return moss;
}

function makeLiveOak(rng, scale, mats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const bark = rng() > 0.4 ? mats.bark : mats.barkDark;
  const trunkH = (4.6 + rng() * 2.4) * scale;
  const trunkR = (0.42 + rng() * 0.28) * scale;

  const bole = new THREE.Mesh(sg.cylTaper62, bark);
  bole.scale.set(trunkR * 1.85, trunkH * 0.32, trunkR * 1.85);
  bole.position.y = trunkH * 0.16;
  bole.castShadow = true;
  bole.receiveShadow = true;
  g.add(bole);

  const trunk = new THREE.Mesh(sg.cylTaper62, bark);
  trunk.scale.set(trunkR * 1.1, trunkH * 0.74, trunkR * 1.1);
  trunk.position.y = trunkH * 0.32 + trunkH * 0.37;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const limbs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rng() * 0.4;
    const reach = (3.4 + rng() * 3.6) * scale;
    const lift = (0.5 + rng() * 1.5) * scale;
    const y0 = trunkH * (0.62 + rng() * 0.28);
    const x1 = Math.cos(a) * reach;
    const z1 = Math.sin(a) * reach;
    addLimb(g, 0, y0, 0, x1, y0 + lift, z1, trunkR * 0.44, trunkR * 0.18, bark, 8);

    const clusters = 2 + Math.floor(rng() * 2);
    for (let b = 0; b < clusters; b++) {
      const t = 0.45 + b * 0.28 + rng() * 0.12;
      addFoliageCluster(
        g,
        x1 * t + (rng() - 0.5) * 1.2 * scale,
        y0 + lift * t + 0.6 * scale,
        z1 * t + (rng() - 0.5) * 1.2 * scale,
        (1.7 + rng() * 1.8) * scale,
        pickLeaf(mats, rng),
        0.56 + rng() * 0.22
      );

      if (scale > 1.0 && rng() < 0.6) {
        addSpanishMoss(
          g,
          x1 * t + (rng() - 0.5) * 0.8 * scale,
          y0 + lift * t - 0.2 * scale,
          z1 * t + (rng() - 0.5) * 0.8 * scale,
          (1.2 + rng() * 1.6) * scale,
          mats.mossStrand
        );
      }
    }
  }

  addFoliageCluster(g, 0, trunkH + 0.9 * scale, 0, (2.4 + rng() * 1.2) * scale, pickLeaf(mats, rng), 0.58);

  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.25;
  g.userData.trunkH = trunkH * 1.1;
  return g;
}

function makeGnarlTree(rng, scale, mats) {
  const g = new THREE.Group();
  const bark = rng() > 0.5 ? mats.bark : mats.barkDark;
  const trunkR = (0.24 + rng() * 0.16) * scale;
  let x = 0;
  let y = 0;
  let z = 0;
  let r = trunkR;
  const segs = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < segs; i++) {
    const ny = y + (1.6 + rng() * 1.5) * scale;
    const nx = x + (rng() - 0.45) * 1.15 * scale;
    const nz = z + (rng() - 0.5) * 1.05 * scale;
    const nr = r * (0.72 + rng() * 0.12);
    addLimb(g, x, y, z, nx, ny, nz, r, nr, bark, 8);
    x = nx;
    y = ny;
    z = nz;
    r = nr;
  }
  const cluster = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < cluster; i++) {
    addFoliageCluster(
      g,
      x + (rng() - 0.5) * 3.4 * scale,
      y + 0.4 * scale + (rng() - 0.35) * 2.1 * scale,
      z + (rng() - 0.5) * 3.4 * scale,
      (1.4 + rng() * 1.5) * scale,
      pickLeaf(mats, rng),
      0.80 + rng() * 0.25
    );
  }
  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.18;
  g.userData.trunkH = y * 0.95;
  return g;
}

function makeLollyTree(rng, scale, mats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const trunkH = (5.4 + rng() * 3.6) * scale;
  const trunkR = (0.11 + rng() * 0.07) * scale;
  const trunk = new THREE.Mesh(sg.cylTaper42, mats.barkTan);
  trunk.scale.set(trunkR * 1.2, trunkH, trunkR * 1.2);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const crown = (2.0 + rng() * 1.1) * scale;
  addFoliageCluster(g, 0, trunkH + crown * 0.15, 0, crown, rng() > 0.4 ? mats.leafA : mats.leafD, 0.94);
  const extras = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < extras; i++) {
    const a = rng() * Math.PI * 2;
    const d = (0.7 + rng() * 0.9) * scale;
    addFoliageCluster(
      g,
      Math.cos(a) * d,
      trunkH - 0.15 * scale - rng() * 0.7 * scale,
      Math.sin(a) * d,
      (0.75 + rng() * 0.55) * scale,
      pickLeaf(mats, rng),
      0.86
    );
  }
  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.3;
  g.userData.trunkH = trunkH * 0.95;
  return g;
}

function makeTree(rng, scale, mossy, mats) {
  const roll = rng();
  if (scale > 1.15 || (mossy && roll < 0.45)) return makeLiveOak(rng, scale, mats);
  if (roll < 0.3) return makeLollyTree(rng, scale * (0.88 + rng() * 0.18), mats);
  if (roll < 0.62) return makeGnarlTree(rng, scale, mats);
  return makeLiveOak(rng, scale, mats);
}

function makeSpruce(rng, scale, coniferMats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const trunkH = (5.6 + rng() * 3.4) * scale;
  const trunkR = (0.16 + rng() * 0.08) * scale;
  const trunk = new THREE.Mesh(sg.cylTaper42, coniferMats.bark);
  trunk.scale.set(trunkR * 1.15, trunkH, trunkR * 1.15);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const tiers = 4 + Math.floor(rng() * 2);
  const foliageMat = rng() > 0.65 ? coniferMats.spruce : rng() > 0.35 ? coniferMats.fir : coniferMats.blue;
  const baseR = (1.85 + rng() * 0.75) * scale;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const layerY = trunkH * (0.28 + t * 0.72);
    const layerR = baseR * (1.0 - t * 0.72);
    const layerH = (1.45 + rng() * 0.4) * scale;
    const cone = new THREE.Mesh(sg.coneSpruce, foliageMat);
    cone.scale.set(layerR, layerH, layerR);
    cone.position.y = layerY;
    cone.rotation.y = rng() * Math.PI;
    cone.castShadow = true;
    cone.receiveShadow = false;
    g.add(cone);
  }
  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.25;
  g.userData.trunkH = trunkH;
  return g;
}

function makeSugarMaple(rng, scale, mats, mapleMats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const trunkH = (5.4 + rng() * 2.8) * scale;
  const trunkR = (0.34 + rng() * 0.16) * scale;
  const bark = mats.barkDark;

  const bole = new THREE.Mesh(sg.cylTaper62, bark);
  bole.scale.set(trunkR * 1.45, trunkH * 0.42, trunkR * 1.45);
  bole.position.y = trunkH * 0.21;
  bole.castShadow = true;
  bole.receiveShadow = true;
  g.add(bole);

  const limbs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rng() * 0.5;
    const reach = (2.8 + rng() * 2.6) * scale;
    const lift = (1.1 + rng() * 1.7) * scale;
    const y0 = trunkH * (0.36 + rng() * 0.24);
    const x1 = Math.cos(a) * reach;
    const z1 = Math.sin(a) * reach;
    addLimb(g, 0, y0, 0, x1, y0 + lift, z1, trunkR * 0.45, trunkR * 0.18, bark, 7);

    const leafMat = mapleMats[Math.floor(rng() * mapleMats.length)];
    addFoliageCluster(
      g,
      x1 * 1.12,
      y0 + lift + (0.3 + rng() * 0.7) * scale,
      z1 * 1.12,
      (1.6 + rng() * 1.1) * scale,
      leafMat,
      0.82 + rng() * 0.25
    );
  }
  const topMat = mapleMats[Math.floor(rng() * mapleMats.length)];
  addFoliageCluster(
    g,
    (rng() - 0.5) * 0.8 * scale,
    trunkH + (0.8 + rng() * 0.7) * scale,
    (rng() - 0.5) * 0.8 * scale,
    (2.4 + rng() * 1.1) * scale,
    topMat,
    0.88
  );

  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.2;
  g.userData.trunkH = trunkH * 1.1;
  return g;
}

function makeUtahJuniper(rng, scale, moabMats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const trunkR = (0.24 + rng() * 0.14) * scale;
  const barkMat = rng() > 0.4 ? moabMats.juniperBark : moabMats.juniperBarkRed;
  const leafBag = [moabMats.juniperSage, moabMats.juniperOlive, moabMats.pinonGreen];

  // Gnarled root flare gripping desert slickrock
  const rootFlare = new THREE.Mesh(sg.cylTaper62, barkMat);
  rootFlare.scale.set(trunkR * 1.75, 0.52 * scale, trunkR * 1.75);
  rootFlare.position.y = 0.26 * scale;
  rootFlare.castShadow = true;
  rootFlare.receiveShadow = true;
  g.add(rootFlare);

  let maxY = 2.6 * scale;
  const stems = 2 + (rng() > 0.55 ? 1 : 0);
  for (let s = 0; s < stems; s++) {
    const baseAng = (s / stems) * Math.PI * 2 + rng() * 0.7;
    let x = Math.cos(baseAng) * trunkR * 0.25;
    let y = 0.35 * scale;
    let z = Math.sin(baseAng) * trunkR * 0.25;
    let r = trunkR * (0.78 - s * 0.12);
    const segs = 3 + Math.floor(rng() * 2);

    for (let i = 0; i < segs; i++) {
      const twistAng = baseAng + (i + 1) * (0.35 + (rng() - 0.5) * 0.5);
      const reach = (0.48 + rng() * 0.65) * scale;
      const ny = y + (0.95 + rng() * 0.85) * scale;
      const nx = x + Math.cos(twistAng) * reach;
      const nz = z + Math.sin(twistAng) * reach;
      const nr = r * (0.68 + rng() * 0.1);
      addLimb(g, x, y, z, nx, ny, nz, r, nr, barkMat, 7);
      x = nx;
      y = ny;
      z = nz;
      r = nr;
      if (y > maxY) maxY = y;

      if (i >= 1) {
        const padMat = leafBag[Math.floor(rng() * leafBag.length)];
        addFoliageCluster(
          g,
          x + (rng() - 0.5) * 0.55 * scale,
          y + (0.28 + rng() * 0.3) * scale,
          z + (rng() - 0.5) * 0.55 * scale,
          (0.95 + rng() * 0.78) * scale,
          padMat,
          0.56 + rng() * 0.2
        );
      }
    }

    // Sun-bleached silver deadwood snag spire (iconic high-desert juniper feature)
    if (s === 0 || rng() < 0.45) {
      const snagX = x + (rng() - 0.5) * 0.7 * scale;
      const snagY = y + (0.75 + rng() * 0.65) * scale;
      const snagZ = z + (rng() - 0.5) * 0.7 * scale;
      addLimb(g, x, y * 0.94, z, snagX, snagY, snagZ, r * 0.85, r * 0.18, moabMats.deadwood, 6);
    }
  }

  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.25;
  g.userData.trunkH = maxY * 1.02;
  return g;
}

function makeSandstoneBench(rockMat, trimMat) {
  const box = getSharedTreeGeos().unitBox;
  const bench = new THREE.Group();
  for (const bx of [-0.62, 0.62]) {
    const pedestal = new THREE.Mesh(box, trimMat);
    pedestal.scale.set(0.24, 0.42, 0.38);
    pedestal.position.set(bx, 0.21, 0);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    bench.add(pedestal);
  }
  const seat = new THREE.Mesh(box, rockMat);
  seat.scale.set(1.62, 0.10, 0.46);
  seat.position.set(0, 0.46, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);
  return bench;
}

function makeCourseSignTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#22160a';
  ctx.fillRect(0, 0, 1024, 720);
  ctx.fillStyle = '#d4aa28';
  ctx.fillRect(20, 20, 984, 680);
  ctx.fillStyle = '#141812';
  ctx.fillRect(36, 36, 952, 648);

  ctx.fillStyle = '#1e2e1a';
  ctx.fillRect(36, 36, 952, 200);

  ctx.fillStyle = '#d4aa28';
  ctx.fillRect(36, 236, 952, 8);

  ctx.fillStyle = '#f2c814';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 96px Georgia, serif';
  ctx.fillText('DISC GOLF COURSE', 512, 136);

  ctx.fillStyle = '#f8f4ec';
  ctx.font = 'bold 42px "Outfit", sans-serif';
  ctx.fillText(`${HOLES.length} CHAMPIONSHIP HOLES  ·  PAR ${COURSE_PAR}`, 512, 330);

  ctx.fillStyle = '#263820';
  ctx.beginPath();
  ctx.roundRect(160, 410, 704, 110, 20);
  ctx.fill();
  ctx.strokeStyle = '#d4aa28';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#f2c814';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('AIM  ·  TILT  ·  THROW', 512, 465);

  ctx.fillStyle = '#9cb8a6';
  ctx.font = '600 24px sans-serif';
  ctx.fillText('DISCATCHER PRO BASKETS  ·  CONCRETE TEE PADS', 512, 590);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------------------
// Course Furniture & Environmental Props (Cached Shared Geometries & Materials)
// ---------------------------------------------------------------------------

let sharedPropAssets = null;
function getSharedPropAssets() {
  if (sharedPropAssets) return sharedPropAssets;
  const box = getSharedTreeGeos().unitBox;
  sharedPropAssets = {
    box,
    benchWood: new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.85 }),
    benchIron: new THREE.MeshStandardMaterial({ color: 0x242422, roughness: 0.5, metalness: 0.85 }),
    stakeWhite: new THREE.MeshStandardMaterial({ color: 0xf5f2ec, roughness: 0.7 }),
    stakeRed: new THREE.MeshStandardMaterial({ color: 0xcc2218, roughness: 0.6 }),
    broomWood: new THREE.MeshStandardMaterial({ color: 0x8e6638, roughness: 0.82 }),
    broomBlock: new THREE.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.88 }),
    broomBristles: new THREE.MeshStandardMaterial({ color: 0x26241d, roughness: 0.95 }),
    broomHandleGeo: new THREE.CylinderGeometry(0.012, 0.013, 1.04, 5),
  };
  return sharedPropAssets;
}

function makeParkBench() {
  const p = getSharedPropAssets();
  const bench = new THREE.Group();

  for (const bx of [-0.62, 0.62]) {
    const legF = new THREE.Mesh(p.box, p.benchIron);
    legF.scale.set(0.045, 0.44, 0.045);
    legF.position.set(bx, 0.22, 0.17);
    legF.castShadow = true;
    bench.add(legF);

    const legB = new THREE.Mesh(p.box, p.benchIron);
    legB.scale.set(0.045, 0.82, 0.045);
    legB.position.set(bx, 0.41, -0.17);
    legB.castShadow = true;
    bench.add(legB);

    const brace = new THREE.Mesh(p.box, p.benchIron);
    brace.scale.set(0.045, 0.045, 0.35);
    brace.position.set(bx, 0.42, 0);
    bench.add(brace);
  }

  for (let s = 0; s < 3; s++) {
    const slat = new THREE.Mesh(p.box, p.benchWood);
    slat.scale.set(1.48, 0.026, 0.105);
    slat.position.set(0, 0.44, -0.11 + s * 0.115);
    slat.castShadow = true;
    bench.add(slat);
  }

  for (let s = 0; s < 2; s++) {
    const slat = new THREE.Mesh(p.box, p.benchWood);
    slat.scale.set(1.48, 0.105, 0.026);
    slat.position.set(0, 0.62 + s * 0.13, -0.17);
    slat.castShadow = true;
    bench.add(slat);
  }

  return bench;
}

function makeStake(isRed = false) {
  const p = getSharedPropAssets();
  const g = new THREE.Group();
  const body = new THREE.Mesh(p.box, p.stakeWhite);
  body.scale.set(0.045, 0.68, 0.045);
  body.position.y = 0.34;
  g.add(body);
  const cap = new THREE.Mesh(p.box, isRed ? p.stakeRed : p.stakeWhite);
  cap.scale.set(0.046, 0.14, 0.046);
  cap.position.y = 0.61;
  g.add(cap);
  return g;
}

function makeTeeBroom() {
  const p = getSharedPropAssets();
  const broom = new THREE.Group();
  const handle = new THREE.Mesh(p.broomHandleGeo, p.broomWood);
  handle.position.y = 0.55;
  broom.add(handle);
  const block = new THREE.Mesh(p.box, p.broomBlock);
  block.scale.set(0.32, 0.035, 0.065);
  block.position.y = 0.085;
  broom.add(block);
  const head = new THREE.Mesh(p.box, p.broomBristles);
  head.scale.set(0.34, 0.075, 0.075);
  head.position.y = 0.038;
  broom.add(head);
  broom.rotation.z = 0.14;
  return broom;
}

function makeDownedLog(len = 3.2, r = 0.26, mats) {
  const log = new THREE.Mesh(getSharedTreeGeos().cylTaper78, mats.barkDark);
  log.scale.set(r * 1.15, len, r * 1.15);
  log.rotation.z = Math.PI / 2;
  log.position.y = r * 0.9;
  log.castShadow = true;
  log.receiveShadow = true;
  return log;
}

function makeTreeStump(r = 0.36, h = 0.52, mats) {
  const stump = new THREE.Mesh(getSharedTreeGeos().cylTaper62, mats.bark);
  stump.scale.set(r * 1.35, h, r * 1.35);
  stump.position.y = h * 0.5;
  stump.castShadow = true;
  stump.receiveShadow = true;
  return stump;
}

function distToSegSq(x, z, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  let t = ((x - ax) * abx + (z - az) * abz) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = x - ax - abx * t;
  const dz = z - az - abz * t;
  return { d2: dx * dx + dz * dz, t };
}

function canPlaceTree(x, z, holeSubset = ALL_HOLES) {
  if (isInWater(x, z) || isOnPavement(x, z)) return false;
  for (let hi = 0; hi < holeSubset.length; hi++) {
    const h = holeSubset[hi];
    let dx = x - h.tee[0], dz = z - h.tee[2];
    if (dx * dx + dz * dz < 196) return false;
    dx = x - h.basket[0]; dz = z - h.basket[2];
    if (dx * dx + dz * dz < 42.25) return false;
    if (h.mando) {
      dx = x - h.mando[0]; dz = z - h.mando[2];
      if (dx * dx + dz * dz < 6.25) return false;
    }
    const pts = h._pts || (h._pts = holePath(h));
    const fw2 = h.fairway * h.fairway;
    for (let i = 0; i < pts.length - 1; i++) {
      const abx = pts[i + 1][0] - pts[i][0];
      const abz = pts[i + 1][2] - pts[i][2];
      const len2 = abx * abx + abz * abz || 1;
      let t = ((x - pts[i][0]) * abx + (z - pts[i][2]) * abz) / len2;
      if (t <= 0.04 || t >= 0.96) continue;
      const sx = x - pts[i][0] - abx * t;
      const sz = z - pts[i][2] - abz * t;
      if (sx * sx + sz * sz < fw2) return false;
    }
  }
  return true;
}

function distToSeg(x, z, ax, az, bx, bz) {
  const { d2, t } = distToSegSq(x, z, ax, az, bx, bz);
  return { dist: Math.sqrt(d2), t };
}

// ---------------------------------------------------------------------------
// World Builder
// ---------------------------------------------------------------------------

export function createWorld(scene) {
  const rng = mulberry32(0x0ca01);
  const MOAB_POOLS = COURSE.MOAB_POOLS || [];
  const tex = makeTextures();

  // Procedural PBR Equirectangular Sky & Ground Reflection Map
  const envTex = makeEnvironmentTexture();
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const mats = {
    bark: new THREE.MeshStandardMaterial({
      map: tex.bark,
      roughness: 0.90,
      metalness: 0.02,
      color: 0x8a8274,
    }),
    barkDark: new THREE.MeshStandardMaterial({
      map: tex.bark,
      roughness: 0.92,
      metalness: 0.02,
      color: 0x5e4e3c,
    }),
    barkTan: new THREE.MeshStandardMaterial({
      map: tex.bark,
      roughness: 0.88,
      metalness: 0.02,
      color: 0xa8865c,
    }),
    leafA: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      roughness: 0.72,
      metalness: 0.04,
      color: 0x6ca444,
    }),
    leafB: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      roughness: 0.74,
      metalness: 0.04,
      color: 0x3f722c,
    }),
    leafC: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      roughness: 0.75,
      metalness: 0.04,
      color: 0x7c9238,
    }),
    leafD: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      roughness: 0.70,
      metalness: 0.04,
      color: 0x56a642,
    }),
    mossStrand: new THREE.MeshStandardMaterial({
      color: 0x7a8a66,
      roughness: 0.95,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
    }),
    coniferSpruce: new THREE.MeshStandardMaterial({
      color: 0x1e3a24,
      roughness: 0.88,
      metalness: 0.02,
    }),
    coniferFir: new THREE.MeshStandardMaterial({
      color: 0x25462c,
      roughness: 0.84,
      metalness: 0.02,
    }),
    coniferBlue: new THREE.MeshStandardMaterial({
      color: 0x2b4c3e,
      roughness: 0.82,
      metalness: 0.02,
    }),
    mapleRed: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0xbe3218,
      roughness: 0.72,
      metalness: 0.04,
    }),
    mapleGold: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0xdf8c18,
      roughness: 0.74,
      metalness: 0.04,
    }),
    mapleAmber: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0xcc5818,
      roughness: 0.73,
      metalness: 0.04,
    }),
    mapleYellow: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0x9ab834,
      roughness: 0.70,
      metalness: 0.04,
    }),
    // Base Camp Moab geological & desert botanical materials
    juniperBark: new THREE.MeshStandardMaterial({
      map: tex.bark,
      color: 0x867568,
      roughness: 0.92,
      metalness: 0.02,
    }),
    juniperBarkRed: new THREE.MeshStandardMaterial({
      map: tex.bark,
      color: 0x7d4c38,
      roughness: 0.90,
      metalness: 0.02,
    }),
    deadwood: new THREE.MeshStandardMaterial({
      color: 0xc2b6a6,
      roughness: 0.86,
      metalness: 0.02,
    }),
    juniperSage: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0x5c7348,
      roughness: 0.80,
      metalness: 0.03,
    }),
    juniperOlive: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0x6b7e4c,
      roughness: 0.82,
      metalness: 0.03,
    }),
    pinonGreen: new THREE.MeshStandardMaterial({
      map: tex.leaf,
      color: 0x48653c,
      roughness: 0.78,
      metalness: 0.03,
    }),
    navajoRed: new THREE.MeshStandardMaterial({
      map: tex.sandstoneRock,
      bumpMap: tex.sandstoneBump,
      bumpScale: 0.06,
      color: 0xd06b48,
      roughness: 0.84,
      metalness: 0.03,
    }),
    entradaOchre: new THREE.MeshStandardMaterial({
      map: tex.sandstoneRock,
      bumpMap: tex.sandstoneBump,
      bumpScale: 0.055,
      color: 0xde8858,
      roughness: 0.82,
      metalness: 0.03,
    }),
    wingateSienna: new THREE.MeshStandardMaterial({
      map: tex.sandstoneRock,
      bumpMap: tex.sandstoneBump,
      bumpScale: 0.065,
      color: 0xb0482c,
      roughness: 0.86,
      metalness: 0.04,
    }),
    kayentaDark: new THREE.MeshStandardMaterial({
      map: tex.sandstoneRock,
      bumpMap: tex.sandstoneBump,
      bumpScale: 0.07,
      color: 0x8c341f,
      roughness: 0.89,
      metalness: 0.04,
    }),
    cortenSteel: new THREE.MeshStandardMaterial({
      color: 0x702d18,
      roughness: 0.68,
      metalness: 0.42,
    }),
  };

  // Real-time wind uniforms for GPU vertex sway
  const foliageWindUniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2(0.5, 0.5) },
  };

  function applyWindShader(mat, amplitude = 0.08) {
    mat.userData.uWindAmp = { value: amplitude };
    mat.customProgramCacheKey = () => 'wind_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = foliageWindUniforms.uTime;
      shader.uniforms.uWind = foliageWindUniforms.uWind;
      shader.uniforms.uWindAmp = mat.userData.uWindAmp;
      shader.vertexShader = `
        uniform float uTime;
        uniform vec2 uWind;
        uniform float uWindAmp;
      ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hFactor = max(0.0, position.y);
        #ifdef USE_INSTANCING
        vec4 wPos = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #else
        vec4 wPos = modelMatrix * vec4(transformed, 1.0);
        #endif
        float wave = sin(wPos.x * 0.35 + wPos.z * 0.28 + uTime * 2.8) * cos(wPos.z * 0.32 - uTime * 1.9);
        float wLen = length(uWind);
        vec2 wDir = wLen > 0.05 ? normalize(uWind) : vec2(0.6, 0.8);
        float lean = (wave * 0.5 + 0.5) * uWindAmp * min(2.5, wLen + 0.4);
        transformed.x += wDir.x * lean * hFactor;
        transformed.z += wDir.y * lean * hFactor;
        `
      );
    };
  }

  applyWindShader(mats.leafA, 0.07);
  applyWindShader(mats.leafB, 0.07);
  applyWindShader(mats.leafC, 0.07);
  applyWindShader(mats.leafD, 0.07);
  applyWindShader(mats.coniferSpruce, 0.05);
  applyWindShader(mats.coniferFir, 0.05);
  applyWindShader(mats.coniferBlue, 0.05);
  applyWindShader(mats.mapleRed, 0.08);
  applyWindShader(mats.mapleGold, 0.08);
  applyWindShader(mats.mapleAmber, 0.08);
  applyWindShader(mats.mapleYellow, 0.08);
  applyWindShader(mats.juniperSage, 0.04);
  applyWindShader(mats.juniperOlive, 0.04);
  applyWindShader(mats.pinonGreen, 0.04);

  // 1. Atmosphere, Expanded SkyDome (r=1400), & Dynamic Per-Course Lighting
  const sunOffset = new THREE.Vector3(55, 75, 35);
  const skyUniforms = {
    uSunPosition: { value: sunOffset.clone().normalize() },
    uSunDir: { value: sunOffset.clone().normalize() },
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color(0x2364b0) },
    uHorizon: { value: new THREE.Color(0xd6e6df) },
    uHaze: { value: new THREE.Color(0xf0e7d2) },
    uGround: { value: new THREE.Color(0x7c9874) },
    uSunColor: { value: new THREE.Color(0xfff5de) },
    uCloudTint: { value: new THREE.Color(0xfafaf5) },
    uCloudCoverage: { value: 0.52 },
    uStars: { value: 0.0 },
  };

  const skyShader = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = position;
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = clipPos.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalDir;
      uniform vec3 uSunPosition;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uHaze;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uCloudTint;
      uniform float uCloudCoverage;
      uniform float uStars;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        vec3 sunDir = normalize(uSunDir);
        float h = dir.y;

        // Multi-band Rayleigh zenith -> horizon -> warm solar haze scattering
        vec3 skyColor = mix(uHorizon, uZenith, smoothstep(0.02, 0.68, max(0.0, h)));
        float hazeBand = 1.0 - smoothstep(-0.02, 0.22, h);
        vec2 horizDir = length(dir.xz) > 0.001 ? normalize(dir.xz) : vec2(0.0, 1.0);
        vec2 sunHoriz = length(sunDir.xz) > 0.001 ? normalize(sunDir.xz) : vec2(0.0, 1.0);
        float sunAzimuthGlow = pow(max(0.0, dot(horizDir, sunHoriz)), 2.5);
        skyColor = mix(skyColor, uHaze, hazeBand * (0.42 + 0.48 * sunAzimuthGlow));
        skyColor = mix(uGround, skyColor, smoothstep(-0.16, 0.05, h));

        // Crisp solar/lunar disc + Mie atmospheric scattering aureole
        float sunCos = dot(dir, sunDir);
        if (sunCos > 0.0) {
          float sunDisk = smoothstep(0.99925, 0.99985, sunCos);
          float mieInner = pow(sunCos, 96.0) * 0.72;
          float mieHalo = pow(sunCos, 16.0) * 0.34 + pow(sunCos, 4.0) * 0.14;
          skyColor += uSunColor * (sunDisk * 2.4 + mieInner + mieHalo);
        }

        if (uStars > 0.01 && h > 0.06) {
          vec2 starCoord = dir.xz / (h + 0.35) * 145.0;
          vec2 starGrid = floor(starCoord);
          vec2 starCell = fract(starCoord) - 0.5;
          float s = hash(starGrid);
          if (s > 0.992) {
            vec2 jitter = (vec2(hash(starGrid + 13.7), hash(starGrid + 41.3)) - 0.5) * 0.45;
            float dist = length(starCell - jitter);
            float pinpoint = smoothstep(0.24, 0.03, dist);
            float twinkle = 0.65 + 0.35 * sin(uTime * 3.2 + s * 628.0);
            float starAlpha = smoothstep(0.06, 0.32, h) * uStars * twinkle * pinpoint;
            skyColor += vec3(0.92, 0.95, 1.0) * starAlpha * 1.35;
          }
        }

        // Dual-layer drifting clouds (low soft cumulus + high wispy cirrus)
        if (h > 0.05) {
          vec2 cloudUV1 = dir.xz / (h + 0.16) * 0.17 + vec2(uTime * 0.007, uTime * 0.0035);
          float c1 = noise(cloudUV1 * 3.8) * 0.58 + noise(cloudUV1 * 8.2) * 0.30 + noise(cloudUV1 * 16.0) * 0.12;
          c1 = smoothstep(uCloudCoverage, 0.88, c1) * smoothstep(0.05, 0.26, h);

          vec2 cloudUV2 = dir.xz / (h + 0.28) * 0.24 + vec2(-uTime * 0.003, uTime * 0.005);
          float c2 = noise(cloudUV2 * 5.5) * 0.65 + noise(cloudUV2 * 12.0) * 0.35;
          c2 = smoothstep(uCloudCoverage + 0.08, 0.92, c2) * smoothstep(0.08, 0.34, h);

          float sunRim = pow(max(0.0, sunCos), 8.0) * 0.25;
          vec3 litCloud = uCloudTint + uSunColor * sunRim;
          skyColor = mix(skyColor, litCloud, clamp(c1 * 0.50 + c2 * 0.24, 0.0, 0.72));
        }

        gl_FragColor = vec4(skyColor, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(360, 32, 20), skyShader);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = 999;
  scene.add(skyDome);

  scene.background = new THREE.Color(0xc6dad2);
  scene.fog = new THREE.Fog(0xc6dad2, 50, 285);

  // 2. Realistic Sunlight & Ambient Illumination
  const ambientLight = new THREE.AmbientLight(0xd4e2e6, 0.30);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x9ed0f6, 0x45682e, 0.70);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfff5de, 1.72);
  sun.position.copy(sunOffset);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  sun.shadow.camera.left = -72;
  sun.shadow.camera.right = 72;
  sun.shadow.camera.top = 72;
  sun.shadow.camera.bottom = -72;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xaad0e4, 0.26);
  fill.position.set(-35, 28, -45);
  scene.add(fill);

  // Volumetric Sunbeam / God Ray
  const rayGeo = new THREE.ConeGeometry(40, 120, 8, 1, true);
  rayGeo.translate(0, -60, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xfff6dc,
    transparent: true,
    opacity: 0.032,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sunRays = new THREE.Mesh(rayGeo, rayMat);
  sunRays.position.set(55, 95, 35);
  sunRays.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(-0.55, -0.75, -0.35).normalize()
  );
  scene.add(sunRays);

  let pollenMatRef = null;
  let fireflyMatRef = null;
  let c1ChalkMatRef = null;
  let c1MoabMatRef = null;
  let currentThemeId = 'pumpkin';
  let currentTimeOfDay = 'day';
  const teeLedMarkers = [];
  const basketGlowHalos = [];
  const teeLedMat = new THREE.MeshStandardMaterial({
    color: 0x4ef2ff,
    emissive: 0x26e8ff,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.1,
  });
  const teeLedGeo = new THREE.BoxGeometry(0.08, 0.036, 0.22);

  const COURSE_THEMES = {
    pumpkin: {
      zenith: 0x2364b0,
      horizon: 0xd6e6df,
      haze: 0xf2e8cf,
      ground: 0x6f8c64,
      sunSky: 0xfff5de,
      cloudTint: 0xfbfaf4,
      cloudCoverage: 0.52,
      fogColor: 0xc8dcd4,
      fogNear: 50,
      fogFar: 285,
      sunColor: 0xfff5de,
      sunIntensity: 1.72,
      sunOffset: [55, 76, 35],
      hemiSky: 0x9ed0f6,
      hemiGround: 0x45682e,
      hemiIntensity: 0.70,
      fillColor: 0xaad0e4,
      rayColor: 0xfff6dc,
      rayOpacity: 0.032,
      moteColor: 0xfff6d0,
    },
    gargoyle: {
      zenith: 0x10559c,
      horizon: 0xa9dcd6,
      haze: 0xc9eee6,
      ground: 0x3b6854,
      sunSky: 0xfff8e8,
      cloudTint: 0xf0fcf9,
      cloudCoverage: 0.48,
      fogColor: 0xa6d8d1,
      fogNear: 45,
      fogFar: 265,
      sunColor: 0xfff8e6,
      sunIntensity: 1.66,
      sunOffset: [48, 82, -26],
      hemiSky: 0x7cd8e8,
      hemiGround: 0x2a5838,
      hemiIntensity: 0.76,
      fillColor: 0x8cd6d0,
      rayColor: 0xe8fff6,
      rayOpacity: 0.038,
      moteColor: 0xe8fff5,
    },
    maple: {
      zenith: 0x194d9a,
      horizon: 0xd0deec,
      haze: 0xf4ddc0,
      ground: 0x7b644e,
      sunSky: 0xffe4b8,
      cloudTint: 0xfff7ec,
      cloudCoverage: 0.55,
      fogColor: 0xcad8e6,
      fogNear: 55,
      fogFar: 300,
      sunColor: 0xffdfb0,
      sunIntensity: 1.78,
      sunOffset: [64, 58, 42],
      hemiSky: 0x8ec0f2,
      hemiGround: 0x6c4c2e,
      hemiIntensity: 0.68,
      fillColor: 0xb4cbe6,
      rayColor: 0xffe8c2,
      rayOpacity: 0.028,
      moteColor: 0xffe8be,
    },
    moab: {
      zenith: 0x13438a,
      horizon: 0xe8bea0,
      haze: 0xf7cfa6,
      ground: 0xa85536,
      sunSky: 0xffdfaf,
      cloudTint: 0xfff1e2,
      cloudCoverage: 0.64,
      fogColor: 0xe4bfa2,
      fogNear: 90,
      fogFar: 440,
      sunColor: 0xffe2b4,
      sunIntensity: 1.92,
      sunOffset: [72, 62, 38],
      hemiSky: 0x8ec4f6,
      hemiGround: 0xa04f32,
      hemiIntensity: 0.72,
      fillColor: 0xe2a888,
      rayColor: 0xffe4be,
      rayOpacity: 0.018,
      moteColor: 0xf5cfb0,
    },
  };

  Object.assign(COURSE_THEMES, {
    echo: {
      zenith: 0x2a68b4, horizon: 0xd9e6e2, haze: 0xefe6d2, ground: 0x6e8a5c, sunSky: 0xfff2d8,
      cloudTint: 0xfbf8f0, cloudCoverage: 0.5, fogColor: 0xcfdcd2, fogNear: 55, fogFar: 300,
      sunColor: 0xfff0d4, sunIntensity: 1.74, sunOffset: [60, 70, 30], hemiSky: 0xa4ccef,
      hemiGround: 0x4f6a34, hemiIntensity: 0.7, fillColor: 0xb2cde0, rayColor: 0xfff2d6,
      rayOpacity: 0.03, moteColor: 0xfff4d4,
    },
    milo: {
      zenith: 0x22579a, horizon: 0xc6d8e0, haze: 0xdde6e2, ground: 0x587a4c, sunSky: 0xfff6e2,
      cloudTint: 0xf4f7f6, cloudCoverage: 0.6, fogColor: 0xbfd0d0, fogNear: 60, fogFar: 330,
      sunColor: 0xfff3dc, sunIntensity: 1.62, sunOffset: [-50, 74, 40], hemiSky: 0x9cc2e2,
      hemiGround: 0x3a5a2c, hemiIntensity: 0.74, fillColor: 0xa6c4d4, rayColor: 0xf6f4e4,
      rayOpacity: 0.04, moteColor: 0xeef2e4,
    },
    turtle: {
      zenith: 0x3a6aa0, horizon: 0xd8dcc4, haze: 0xe6e0bc, ground: 0x56683e, sunSky: 0xfff0c8,
      cloudTint: 0xf8f4e4, cloudCoverage: 0.58, fogColor: 0xc4ccae, fogNear: 38, fogFar: 230,
      sunColor: 0xffe8b8, sunIntensity: 1.6, sunOffset: [52, 64, -30], hemiSky: 0xb4ccd0,
      hemiGround: 0x3e4e26, hemiIntensity: 0.72, fillColor: 0xbcc8a8, rayColor: 0xfff0c4,
      rayOpacity: 0.045, moteColor: 0xf4f0c4,
    },
    brook: {
      zenith: 0x2d5a8a, horizon: 0xb8c8c4, haze: 0xc8d2cc, ground: 0x4a5236, sunSky: 0xfff4dc,
      cloudTint: 0xeef0ee, cloudCoverage: 0.7, fogColor: 0xa9b8b2, fogNear: 28, fogFar: 200,
      sunColor: 0xfff0d6, sunIntensity: 1.5, sunOffset: [40, 86, 20], hemiSky: 0x9ab8c8,
      hemiGround: 0x3c3a24, hemiIntensity: 0.78, fillColor: 0x9cb4b4, rayColor: 0xfff4dc,
      rayOpacity: 0.06, moteColor: 0xf0eedc,
    },
  });
  const regionGroups = {};
  const regionHide = [];
  const ALL_COURSE_IDS = ['pumpkin', 'gargoyle', 'maple', 'moab', 'echo', 'milo', 'turtle', 'brook'];
  const courseGroups = {};
  const basketsByCourse = {};
  const teeRibbonsByCourse = {};
  const foamRingsByCourse = {};
  const dragonfliesByCourse = {};
  const pendingSignFaces = {};
  const collidersByCourse = {};
  for (const cid of ALL_COURSE_IDS) {
    const cg = new THREE.Group();
    cg.name = `course_${cid}`;
    cg.visible = cid === 'pumpkin';
    if (cid === 'pumpkin') scene.add(cg);
    courseGroups[cid] = cg;
    basketsByCourse[cid] = [];
    teeRibbonsByCourse[cid] = [];
    foamRingsByCourse[cid] = [];
    dragonfliesByCourse[cid] = [];
    pendingSignFaces[cid] = [];
    collidersByCourse[cid] = [];
  }
  const holeToCourse = new Map();
  const HOLES_BY_COURSE = {};
  for (const [cid, cObj] of Object.entries(COURSE.COURSES || {})) {
    HOLES_BY_COURSE[cid] = cObj.holes || [];
    for (const h of HOLES_BY_COURSE[cid]) holeToCourse.set(h, cid);
  }
  function courseIdForHole(h) {
    const mapped = holeToCourse.get(h);
    if (mapped) return mapped;
    if (h.theme === 'tropical') return 'gargoyle';
    if (h.theme === 'maple') return 'maple';
    if (h.theme === 'moab') return 'moab';
    return 'pumpkin';
  }
  function courseIdForPoint(x, z) {
    const zones = COURSE.PARK_ZONES || [];
    for (let i = 0; i < zones.length; i++) {
      const zn = zones[i];
      if (x >= zn.minX - 60 && x <= zn.maxX + 60 && z >= zn.minZ - 60 && z <= zn.maxZ + 60) return zn.course;
    }
    if (z > 450) return 'moab';
    if (z > 130) return 'maple';
    if (z < -170) return 'gargoyle';
    return 'pumpkin';
  }
  const moabTexBinders = [];
  let moabTexturesLoaded = false;
  function ensureMoabTextures() {
    if (moabTexturesLoaded) return;
    moabTexturesLoaded = true;
    const mt = makeMoabTextures();
    Object.assign(tex, mt);
    for (let i = 0; i < moabTexBinders.length; i++) moabTexBinders[i](mt);
  }
  let moabMatBound = false;
  function registerMoabMat(mat, mapKey, bumpKey) {
    moabTexBinders.push((mt) => {
      if (mapKey && mt[mapKey]) mat.map = mt[mapKey];
      if (bumpKey && mt[bumpKey]) mat.bumpMap = mt[bumpKey];
      mat.needsUpdate = true;
    });
  }
  registerMoabMat(mats.navajoRed, 'sandstoneRock', 'sandstoneBump');
  registerMoabMat(mats.entradaOchre, 'sandstoneRock', 'sandstoneBump');
  registerMoabMat(mats.wingateSienna, 'sandstoneRock', 'sandstoneBump');
  registerMoabMat(mats.kayentaDark, 'sandstoneRock', 'sandstoneBump');

  function ensureCourseTextures(courseId) {
    if (courseId === 'moab') ensureMoabTextures();
    const list = pendingSignFaces[courseId];
    if (list && list.length > 0) {
      for (let i = 0; i < list.length; i++) {
        list[i]();
      }
      list.length = 0;
    }
  }

  let mainGrassGroundRef = null;
  let perfMode = false;
  let shadowDirty = true;
  const _rayDown = new THREE.Vector3(0, -1, 0);
  const _rayDir = new THREE.Vector3();
  const basketLedMeshes = [];

  function applyAtmosphere() {
    const cfg = COURSE_THEMES[currentThemeId] || COURSE_THEMES.pumpkin;
    const tod = currentTimeOfDay;
    const isGlow = tod === 'glow';
    const isSunset = tod === 'sunset';

    if (isGlow) {
      skyUniforms.uZenith.value.setHex(0x050a1a);
      skyUniforms.uHorizon.value.setHex(0x162342);
      skyUniforms.uHaze.value.setHex(0x1f2f54);
      skyUniforms.uGround.value.setHex(0x0b101e);
      skyUniforms.uSunColor.value.setHex(0xcad8ff);
      skyUniforms.uCloudTint.value.setHex(0x283658);
      skyUniforms.uCloudCoverage.value = 0.62;
      skyUniforms.uStars.value = 1.0;

      sunOffset.set(42, 68, -46);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      const fogCol = 0x111a2e;
      if (scene.background && scene.background.isColor) scene.background.setHex(fogCol);
      else scene.background = new THREE.Color(fogCol);
      if (scene.fog) {
        scene.fog.color.setHex(fogCol);
        scene.fog.near = Math.min(cfg.fogNear, 42);
        scene.fog.far = Math.min(cfg.fogFar, 260);
      } else {
        scene.fog = new THREE.Fog(fogCol, 42, 260);
      }

      sun.color.setHex(0x9cbcff);
      sun.intensity = 0.58;
      hemiLight.color.setHex(0x2e457a);
      hemiLight.groundColor.setHex(0x0e1424);
      hemiLight.intensity = 0.44;
      ambientLight.intensity = 0.16;
      fill.color.setHex(0x283e72);
      scene.environmentIntensity = 0.18;

      rayMat.color.setHex(0x6e8fd6);
      rayMat.opacity = 0.012;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(0x9ae8ff);
        pollenMatRef.opacity = 0.82;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 1.0;
        fireflyMatRef.size = 0.34;
      }
    } else if (isSunset) {
      skyUniforms.uZenith.value.setHex(0x1c2858);
      skyUniforms.uHorizon.value.setHex(0xf27d52);
      skyUniforms.uHaze.value.setHex(0xffa466);
      skyUniforms.uGround.value.setHex(0x52312a);
      skyUniforms.uSunColor.value.setHex(0xffc978);
      skyUniforms.uCloudTint.value.setHex(0xffb48a);
      skyUniforms.uCloudCoverage.value = cfg.cloudCoverage;
      skyUniforms.uStars.value = 0.14;

      sunOffset.set(cfg.sunOffset[0] * 1.15, 22, cfg.sunOffset[2] * 1.15);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      const fogCol = currentThemeId === 'moab' ? 0xdc855c : 0xd48e6a;
      if (scene.background && scene.background.isColor) scene.background.setHex(fogCol);
      else scene.background = new THREE.Color(fogCol);
      if (scene.fog) {
        scene.fog.color.setHex(fogCol);
        scene.fog.near = cfg.fogNear;
        scene.fog.far = cfg.fogFar;
      } else {
        scene.fog = new THREE.Fog(fogCol, cfg.fogNear, cfg.fogFar);
      }

      sun.color.setHex(0xffb466);
      sun.intensity = 1.56;
      hemiLight.color.setHex(0xffa878);
      hemiLight.groundColor.setHex(0x4b2f24);
      hemiLight.intensity = 0.62;
      ambientLight.intensity = 0.26;
      fill.color.setHex(0x9a789c);
      scene.environmentIntensity = 0.36;

      rayMat.color.setHex(0xffb874);
      rayMat.opacity = 0.042;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(0xffd296);
        pollenMatRef.opacity = 0.72;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 0.92;
        fireflyMatRef.size = 0.28;
      }
    } else {
      skyUniforms.uZenith.value.setHex(cfg.zenith);
      skyUniforms.uHorizon.value.setHex(cfg.horizon);
      skyUniforms.uHaze.value.setHex(cfg.haze);
      skyUniforms.uGround.value.setHex(cfg.ground);
      skyUniforms.uSunColor.value.setHex(cfg.sunSky);
      skyUniforms.uCloudTint.value.setHex(cfg.cloudTint);
      skyUniforms.uCloudCoverage.value = cfg.cloudCoverage;
      skyUniforms.uStars.value = 0.0;

      sunOffset.set(cfg.sunOffset[0], cfg.sunOffset[1], cfg.sunOffset[2]);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      if (scene.background && scene.background.isColor) scene.background.setHex(cfg.fogColor);
      else scene.background = new THREE.Color(cfg.fogColor);
      if (scene.fog) {
        scene.fog.color.setHex(cfg.fogColor);
        scene.fog.near = cfg.fogNear;
        scene.fog.far = cfg.fogFar;
      } else {
        scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar);
      }

      sun.color.setHex(cfg.sunColor);
      sun.intensity = cfg.sunIntensity;
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      ambientLight.intensity = 0.30;
      fill.color.setHex(cfg.fillColor);
      scene.environmentIntensity = 0.45;

      rayMat.color.setHex(cfg.rayColor);
      rayMat.opacity = cfg.rayOpacity;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(cfg.moteColor);
        pollenMatRef.opacity = 0.65;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 0.82;
        fireflyMatRef.size = 0.24;
      }
    }

    _rayDir.copy(sunOffset).negate().normalize();
    sunRays.quaternion.setFromUnitVectors(_rayDown, _rayDir);
    skyUniforms.uSunDir.value.copy(skyUniforms.uSunPosition.value);
    shadowDirty = true;

    // Toggle LED-Lit Baskets & LED Tee Pad Markers for Glow Disc Golf Twilight
    const bAssets = getBasketAssets();
    bAssets.ledRingMat.emissiveIntensity = isGlow ? 1.85 : 0;
    bAssets.ledInnerMat.emissiveIntensity = isGlow ? 1.65 : 0;
    if (bAssets.yellow.emissive) {
      bAssets.yellow.emissive.setHex(isGlow ? 0x6e4800 : 0x000000);
      bAssets.yellow.emissiveIntensity = isGlow ? 0.42 : 0;
    }
    for (let i = 0; i < basketLedMeshes.length; i++) {
      basketLedMeshes[i].visible = isGlow;
    }
    teeLedMat.emissiveIntensity = isGlow ? 1.8 : 0;
    for (let i = 0; i < teeLedMarkers.length; i++) {
      teeLedMarkers[i].visible = isGlow;
    }
    for (let i = 0; i < basketGlowHalos.length; i++) {
      basketGlowHalos[i].visible = isGlow;
    }
    if (c1ChalkMatRef) {
      c1ChalkMatRef.color.setHex(isGlow ? 0x8ef7ff : 0xf6f3ea);
      c1ChalkMatRef.opacity = isGlow ? 0.58 : 0.42;
    }
    if (c1MoabMatRef) {
      c1MoabMatRef.color.setHex(isGlow ? 0x8ef7ff : 0xf4dfc4);
      c1MoabMatRef.opacity = isGlow ? 0.58 : 0.44;
    }
  }

  let _lastAppliedTheme = null;
  let _lastAppliedTod = null;
  let _attachedCourseId = 'pumpkin';
  const regionBuilders = {};
  const regionBuilt = new Set();
  function ensureCourseBuilt(courseId) {
    if (regionBuilders[courseId] && !regionBuilt.has(courseId)) {
      regionBuilt.add(courseId);
      regionBuilders[courseId]();
    }
  }

  function setCourseTheme(courseId = 'pumpkin') {
    const key = courseId === 'tropical' ? 'gargoyle' : courseId;
    const nextTheme = COURSE_THEMES[key] ? key : 'pumpkin';
    ensureCourseBuilt(nextTheme);
    ensureCourseTextures(nextTheme);
    if (_attachedCourseId !== nextTheme) {
      const prevG = courseGroups[_attachedCourseId];
      if (prevG && prevG.parent === scene) scene.remove(prevG);
      const nextG = courseGroups[nextTheme];
      if (nextG) {
        nextG.visible = true;
        if (nextG.parent !== scene) scene.add(nextG);
      }
      _attachedCourseId = nextTheme;
    }
    if (mainGrassGroundRef) {
      mainGrassGroundRef.visible = nextTheme === 'pumpkin' || nextTheme === 'gargoyle' || nextTheme === 'maple';
    }
    const inRegion = Boolean(COURSE_THEMES[nextTheme] && COURSE.COURSES?.[nextTheme]?.region);
    for (const obj of regionHide) obj.visible = !inRegion;
    if (currentThemeId === nextTheme && _lastAppliedTheme === nextTheme && _lastAppliedTod === currentTimeOfDay) {
      return;
    }
    currentThemeId = nextTheme;
    _lastAppliedTheme = nextTheme;
    _lastAppliedTod = currentTimeOfDay;
    applyAtmosphere();
  }

  function setTimeOfDay(mode = 'day') {
    const nextTod = mode === 'sunset' || mode === 'glow' ? mode : 'day';
    if (currentTimeOfDay === nextTod && _lastAppliedTod === nextTod && _lastAppliedTheme === currentThemeId) {
      return;
    }
    currentTimeOfDay = nextTod;
    _lastAppliedTod = nextTod;
    _lastAppliedTheme = currentThemeId;
    applyAtmosphere();
  }

  setCourseTheme('pumpkin');

  // 3. Regional Terrain Planes & Fairways (Zero Z-Fighting Partition)
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex.grass,
    bumpMap: tex.grassBump,
    bumpScale: 0.035,
    roughness: 0.92,
    metalness: 0.01,
  });

  // Main grass ground covers x: [-260, 260], z: [-565, 475] cleanly (visible for pumpkin/gargoyle/maple)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 1040), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -45);
  ground.receiveShadow = true;
  scene.add(ground);
  mainGrassGroundRef = ground;

  // Base Camp Moab regional sandstone canyon floor covering x: [-260, 260], z: [475, 890] at y = 0.006
  const moabGroundMat = new THREE.MeshStandardMaterial({
    color: 0xb85233,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
  });
  registerMoabMat(moabGroundMat, 'sandstone', 'sandstoneBump');
  const moabGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 415), moabGroundMat);
  moabGround.rotation.x = -Math.PI / 2;
  moabGround.position.set(0, 0.006, 682.5);
  moabGround.receiveShadow = true;
  courseGroups.moab.add(moabGround);

  const fairwayMat = new THREE.MeshStandardMaterial({
    map: tex.fairwayTex,
    bumpMap: tex.grassBump,
    bumpScale: 0.025,
    roughness: 0.88,
    metalness: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const moabSlickrockFairwayMat = new THREE.MeshStandardMaterial({
    color: 0xcc6b46,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  registerMoabMat(moabSlickrockFairwayMat, 'slickrockFairway', 'sandstoneBump');

  const moabSandFairwayMat = new THREE.MeshStandardMaterial({
    color: 0xd07a50,
    bumpScale: 0.035,
    roughness: 0.92,
    metalness: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  registerMoabMat(moabSandFairwayMat, 'desertSand', 'sandstoneBump');

  // Each course gets its own fairway colour so the mown grass belongs to the
  // place: golden in autumn Maple Hill, olive on the bayou, a mossy cleared
  // trail (no mowing stripes) under the Brooktrails redwoods.
  const FAIRWAY_LOOK = {
    pumpkin: { tint: 0xffffff, fringe: 0x4a7a2a },
    gargoyle: { tint: 0xe2f4d8, fringe: 0x356a2a },
    maple: { tint: 0xf4ecc8, fringe: 0x5a7330 },
    echo: { tint: 0xf8fbe8, fringe: 0x5c8436 },
    milo: { tint: 0xeef8e0, fringe: 0x50803a },
    turtle: { tint: 0xd6dab0, fringe: 0x4a5c2c },
    brook: { tint: 0x77714c, fringe: 0x3a3422, plain: true },
  };
  const fairwayMatCache = {};
  const fairwayMatFor = (cid) => {
    if (fairwayMatCache[cid]) return fairwayMatCache[cid];
    const look = FAIRWAY_LOOK[cid];
    let mat = fairwayMat;
    if (look && (look.tint !== 0xffffff || look.plain)) {
      mat = fairwayMat.clone();
      mat.color.setHex(look.tint);
      if (look.plain) {
        const t = tex.greenTex.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(3, 10);
        t.needsUpdate = true;
        mat.map = t;
      }
    }
    return (fairwayMatCache[cid] = mat);
  };
  // Soft fringe: a slightly wider strip under the fairway that fades out at
  // its edges, so mown grass blends into the rough instead of ending on a
  // hard ruler-straight line.
  const fringeAlpha = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 4;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#000');
    g.addColorStop(0.3, '#fff');
    g.addColorStop(0.7, '#fff');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  })();
  const fringeMatCache = {};
  const fringeMatFor = (cid) => {
    const look = FAIRWAY_LOOK[cid];
    if (!look) return null;
    return (fringeMatCache[cid] ||= new THREE.MeshStandardMaterial({
      color: look.fringe,
      alphaMap: fringeAlpha,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -0.5,
      polygonOffsetUnits: -0.5,
    }));
  };

  for (const h of ALL_HOLES) {
    const cid = courseIdForHole(h);
    const cg = courseGroups[cid];
    const pts = holePath(h);
    const isMoab = h.theme === 'moab';
    const currentFairwayMat = isMoab
      ? h.surface === 'sand'
        ? moabSandFairwayMat
        : moabSlickrockFairwayMat
      : fairwayMatFor(cid);
    const fringeMat = isMoab ? null : fringeMatFor(cid);
    const fairwayY = isMoab ? 0.015 : 0.012;

    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][2];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][2];
      const len = Math.hypot(bx - ax, bz - az);
      const segYaw = Math.atan2(bx - ax, bz - az);
      const fairwayMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(h.fairway * 1.6, len),
        currentFairwayMat
      );
      fairwayMesh.rotation.x = -Math.PI / 2;
      fairwayMesh.rotation.z = segYaw;
      fairwayMesh.position.set((ax + bx) / 2, fairwayY, (az + bz) / 2);
      fairwayMesh.receiveShadow = true;
      cg.add(fairwayMesh);
      if (fringeMat) {
        const fringe = new THREE.Mesh(new THREE.PlaneGeometry(h.fairway * 1.6 + 7, len + 4), fringeMat);
        fringe.rotation.x = -Math.PI / 2;
        fringe.rotation.z = segYaw;
        fringe.position.set((ax + bx) / 2, fairwayY - 0.004, (az + bz) / 2);
        fringe.receiveShadow = true;
        fringe.renderOrder = -1;
        cg.add(fringe);
      }
    }

    // Smooth dogleg corner joint cap so multi-leg fairways never leave a V-notch
    if (pts.length > 2) {
      const cornerCap = new THREE.Mesh(
        new THREE.CircleGeometry(h.fairway * 0.8, 24),
        currentFairwayMat
      );
      cornerCap.rotation.x = -Math.PI / 2;
      cornerCap.position.set(pts[1][0], fairwayY + 0.0005, pts[1][2]);
      cornerCap.receiveShadow = true;
      cg.add(cornerCap);
    }
  }

  // 4. Shorelines, Foam Rings, & Water Bodies (including Moab Colorado River Pools)
  const shoreMat = new THREE.MeshStandardMaterial({
    map: tex.shore,
    roughness: 0.94,
    metalness: 0.02,
  });

  const moabShoreMat = new THREE.MeshStandardMaterial({
    bumpScale: 0.04,
    color: 0xa64428,
    roughness: 0.86,
    metalness: 0.03,
  });
  registerMoabMat(moabShoreMat, 'sandstoneRock', 'sandstoneBump');

  const foamRingMat = new THREE.MeshBasicMaterial({
    map: tex.waterFoam,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const foamRings = [];

  function addFoamRing(courseId, x, y, z, rx, rz, segs = 40) {
    const foam = new THREE.Mesh(new THREE.RingGeometry(0.91, 1.005, segs), foamRingMat);
    foam.scale.set(rx, rz, 1);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(x, y, z);
    foam.userData = { baseRx: rx, baseRz: rz, noBatch: true };
    courseGroups[courseId].add(foam);
    foamRings.push(foam);
    foamRingsByCourse[courseId].push(foam);
  }

  const lakeRim = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.15, 44), shoreMat);
  lakeRim.scale.set(LAKE.rx, LAKE.rz, 1);
  lakeRim.rotation.x = -Math.PI / 2;
  lakeRim.position.set(LAKE.x, 0.042, LAKE.z);
  lakeRim.receiveShadow = true;
  courseGroups.pumpkin.add(lakeRim);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x13524f,
    roughness: 0.08,
    metalness: 0.42,
    normalMap: tex.waterNormal,
    normalScale: new THREE.Vector2(0.66, 0.66),
    transparent: true,
    opacity: 0.91,
  });

  const moabWaterMat = new THREE.MeshStandardMaterial({
    color: 0x16696c,
    roughness: 0.09,
    metalness: 0.40,
    normalMap: tex.waterNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    transparent: true,
    opacity: 0.92,
  });

  const swampMat = new THREE.MeshStandardMaterial({
    color: 0x223c28,
    roughness: 0.42,
    metalness: 0.18,
    normalMap: tex.waterNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    transparent: true,
    opacity: 0.90,
  });

  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 44), waterMat);
  lake.scale.set(LAKE.rx, LAKE.rz, 1);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(LAKE.x, 0.045, LAKE.z);
  lake.receiveShadow = true;
  lake.userData.noBatch = true;
  courseGroups.pumpkin.add(lake);
  addFoamRing('pumpkin', LAKE.x, 0.049, LAKE.z, LAKE.rx, LAKE.rz, 44);

  const gardenPonds = GARDEN_PONDS.map((p) => {
    const rim = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.16, 40), shoreMat);
    rim.scale.set(p.rx, p.rz, 1);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(p.x, 0.044, p.z);
    rim.receiveShadow = true;
    courseGroups.gargoyle.add(rim);

    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 40), waterMat);
    pond.scale.set(p.rx, p.rz, 1);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(p.x, 0.048, p.z);
    pond.receiveShadow = true;
    pond.userData.noBatch = true;
    courseGroups.gargoyle.add(pond);
    addFoamRing('gargoyle', p.x, 0.052, p.z, p.rx, p.rz, 40);
    return pond;
  });

  const maplePonds = MAPLE_HILL_PONDS.map((p) => {
    const rim = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.16, 44), shoreMat);
    rim.scale.set(p.rx, p.rz, 1);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(p.x, 0.044, p.z);
    rim.receiveShadow = true;
    courseGroups.maple.add(rim);

    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 44), waterMat);
    pond.scale.set(p.rx, p.rz, 1);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(p.x, 0.048, p.z);
    pond.receiveShadow = true;
    pond.userData.noBatch = true;
    courseGroups.maple.add(pond);
    addFoamRing('maple', p.x, 0.052, p.z, p.rx, p.rz, 44);
    return pond;
  });

  const moabPools = MOAB_POOLS.map((p) => {
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.20, 44), moabShoreMat);
    rim.scale.set(p.rx, p.rz, 1);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(p.x, 0.044, p.z);
    rim.receiveShadow = true;
    courseGroups.moab.add(rim);

    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 44), moabWaterMat);
    pool.scale.set(p.rx, p.rz, 1);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(p.x, 0.048, p.z);
    pool.receiveShadow = true;
    pool.userData.noBatch = true;
    courseGroups.moab.add(pool);
    addFoamRing('moab', p.x, 0.052, p.z, p.rx, p.rz, 44);
    return pool;
  });

  const swampMeshes = SWAMPS.map((s) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 36), swampMat);
    mesh.scale.set(s.rx, s.rz, 1);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(s.x, 0.038, s.z);
    mesh.userData.noBatch = true;
    courseGroups.pumpkin.add(mesh);
    return mesh;
  });

  // Floating Water Lily Pads (split cleanly per course, zero origin-stacked leftovers)
  const lilyPadGeo = new THREE.CircleGeometry(0.32, 12, 0.22, Math.PI * 1.86);
  lilyPadGeo.rotateX(-Math.PI / 2);
  const lilyPadMat = new THREE.MeshStandardMaterial({
    color: 0x2e6e34,
    roughness: 0.72,
    metalness: 0.08,
  });
  const dummyLily = new THREE.Object3D();
  function addLiliesToCourse(courseId, pools, perPool, yPos) {
    const count = pools.length * perPool;
    if (!count) return;
    const mesh = new THREE.InstancedMesh(lilyPadGeo, lilyPadMat, count);
    let idx = 0;
    for (const p of pools) {
      for (let k = 0; k < perPool; k++) {
        const r = 0.22 + Math.random() * 0.62;
        const th = Math.random() * Math.PI * 2;
        dummyLily.position.set(p.x + Math.cos(th) * p.rx * r, yPos, p.z + Math.sin(th) * p.rz * r);
        dummyLily.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummyLily.scale.setScalar(0.7 + Math.random() * 0.65);
        dummyLily.updateMatrix();
        mesh.setMatrixAt(idx++, dummyLily.matrix);
      }
    }
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    courseGroups[courseId].add(mesh);
  }
  addLiliesToCourse('gargoyle', GARDEN_PONDS, 12, 0.054);
  addLiliesToCourse('maple', MAPLE_HILL_PONDS, 12, 0.054);
  addLiliesToCourse('pumpkin', [LAKE], 21, 0.051);

  // Floating Pink & Cream Water-Lily Blossoms (per course)
  const blossomGeo = new THREE.ConeGeometry(0.11, 0.08, 6);
  blossomGeo.rotateX(Math.PI);
  const blossomMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.04 });
  const blossomColor = new THREE.Color();
  const blossomPalette = [0xf7a8c4, 0xfff6dc, 0xffc4d8, 0xfff0c8];
  function addBlossomsToCourse(courseId, pools) {
    const pts = [];
    for (const p of pools) {
      for (let k = 0; k < 7; k++) {
        const r = 0.22 + rng() * 0.62;
        const th = rng() * Math.PI * 2;
        pts.push([p.x + Math.cos(th) * p.rx * r, p.z + Math.sin(th) * p.rz * r]);
      }
    }
    if (!pts.length) return;
    const mesh = new THREE.InstancedMesh(blossomGeo, blossomMat, pts.length);
    for (let i = 0; i < pts.length; i++) {
      dummyLily.position.set(pts[i][0], 0.072, pts[i][1]);
      dummyLily.rotation.set(0, rng() * Math.PI * 2, 0);
      dummyLily.scale.setScalar(0.8 + rng() * 0.45);
      dummyLily.updateMatrix();
      mesh.setMatrixAt(i, dummyLily.matrix);
      blossomColor.setHex(blossomPalette[i % blossomPalette.length]);
      mesh.setColorAt(i, blossomColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    courseGroups[courseId].add(mesh);
  }
  addBlossomsToCourse('pumpkin', [LAKE]);
  addBlossomsToCourse('gargoyle', GARDEN_PONDS);
  addBlossomsToCourse('maple', MAPLE_HILL_PONDS);

  // Cattails, Wetland Reeds & Moab Desert River Horsetails (per course, no shadow casting)
  const reedStemGeo = new THREE.CylinderGeometry(0.012, 0.016, 1.35, 5);
  reedStemGeo.translate(0, 0.675, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x5a7835, roughness: 0.85 });
  const reedHeadMat = new THREE.MeshStandardMaterial({ color: 0x48321e, roughness: 0.95 });
  applyWindShader(reedMat, 0.09);
  applyWindShader(reedHeadMat, 0.09);
  const reedHeadGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.22, 6);
  reedHeadGeo.translate(0, 1.15, 0);
  const dummyReed = new THREE.Object3D();

  function addReedsToCourse(courseId, entries) {
    const pts = [];
    for (const [list, countPer, phase] of entries) {
      for (const p of list) {
        for (let i = 0; i < countPer; i++) {
          const ang = (i / countPer) * Math.PI * 2 + phase;
          const rx = p.rx * (1.02 + Math.random() * 0.15);
          const rz = p.rz * (1.02 + Math.random() * 0.15);
          pts.push([p.x + Math.cos(ang) * rx, p.z + Math.sin(ang) * rz]);
        }
      }
    }
    if (!pts.length) return;
    const stems = new THREE.InstancedMesh(reedStemGeo, reedMat, pts.length);
    const heads = new THREE.InstancedMesh(reedHeadGeo, reedHeadMat, pts.length);
    for (let i = 0; i < pts.length; i++) {
      dummyReed.position.set(pts[i][0], 0.02, pts[i][1]);
      dummyReed.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.18);
      const sc = 0.85 + Math.random() * 0.4;
      dummyReed.scale.set(sc, sc, sc);
      dummyReed.updateMatrix();
      stems.setMatrixAt(i, dummyReed.matrix);
      heads.setMatrixAt(i, dummyReed.matrix);
    }
    stems.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    stems.computeBoundingSphere();
    heads.computeBoundingSphere();
    courseGroups[courseId].add(stems);
    courseGroups[courseId].add(heads);
  }
  addReedsToCourse('maple', [[MAPLE_HILL_PONDS, 20, 0]]);
  addReedsToCourse('moab', [[MOAB_POOLS, 22, 0.15]]);
  addReedsToCourse('pumpkin', [[SWAMPS, 24, 0], [[LAKE], 32, 0]]);

  // 5. Weathered Asphalt Parking Lot & Walkways (Pumpkin Hills)
  const pathMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    roughness: 0.90,
    metalness: 0.04,
  });
  const lot = new THREE.Mesh(
    new THREE.PlaneGeometry(PARKING.x1 - PARKING.x0, PARKING.z1 - PARKING.z0),
    pathMat
  );
  lot.rotation.x = -Math.PI / 2;
  lot.position.set((PARKING.x0 + PARKING.x1) / 2, 0.035, (PARKING.z0 + PARKING.z1) / 2);
  lot.receiveShadow = true;
  courseGroups.pumpkin.add(lot);

  const pathSegs = [
    [20, 20, 20, 70, 3.2],
    [20, 70, -20, 70, 3.2],
    [8, -22, -70, -72, 2.8],
    [30, -8, 48, 150, 2.6],
  ];
  for (const [ax, az, bx, bz, w] of pathSegs) {
    const len = Math.hypot(bx - ax, bz - az);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, len), pathMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.atan2(bx - ax, bz - az);
    strip.position.set((ax + bx) / 2, 0.032, (az + bz) / 2);
    courseGroups.pumpkin.add(strip);
  }

  const colliders = [];
  const mossGroups = [];
  const baskets = [];
  const tees = [];

  const greenRingMat = new THREE.MeshStandardMaterial({
    map: tex.greenTex,
    roughness: 0.85,
    metalness: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const moabGreenRingMat = new THREE.MeshStandardMaterial({
    color: 0xaa4227,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  registerMoabMat(moabGreenRingMat, 'moabGreenTex', 'sandstoneBump');

  const moabCircleCurbMat = new THREE.MeshStandardMaterial({
    color: 0xd98055,
    roughness: 0.84,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  // Soft radial alpha-gradient texture so worn turf under baskets blends organically into Day, Sunset & Glow greens
  const wornAlphaCanvas = document.createElement('canvas');
  wornAlphaCanvas.width = wornAlphaCanvas.height = 128;
  const wCtx = wornAlphaCanvas.getContext('2d');
  const wGrad = wCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  wGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
  wGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.42)');
  wGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 128, 128);
  const wornAlphaTex = new THREE.CanvasTexture(wornAlphaCanvas);

  const wornTurfMat = new THREE.MeshStandardMaterial({
    map: tex.straw,
    alphaMap: wornAlphaTex,
    color: 0x7c6440,
    roughness: 0.95,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const moabWornSandMat = new THREE.MeshStandardMaterial({
    alphaMap: wornAlphaTex,
    color: 0xc87046,
    roughness: 0.92,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  registerMoabMat(moabWornSandMat, 'desertSand', null);

  const teePadMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    roughness: 0.82,
    metalness: 0.06,
  });

  const tropicalTeeMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    color: 0x242220,
    bumpMap: tex.grassBump,
    bumpScale: 0.05,
    roughness: 0.92,
    metalness: 0.04,
  });

  const mapleTurfTeeMat = new THREE.MeshStandardMaterial({
    map: tex.fairwayTex,
    color: 0x225528,
    bumpMap: tex.grassBump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.02,
  });

  const moabTeeMat = new THREE.MeshStandardMaterial({
    bumpScale: 0.03,
    color: 0xc9623e,
    roughness: 0.76,
    metalness: 0.04,
  });
  registerMoabMat(moabTeeMat, 'sandstoneRock', 'sandstoneBump');

  const moabCobbleMat = new THREE.MeshStandardMaterial({
    color: 0x923a22,
    roughness: 0.88,
    metalness: 0.03,
  });

  const teeBorderMat = new THREE.MeshStandardMaterial({
    color: 0x181816,
    roughness: 0.94,
  });

  const cobbleGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const teePostWoodMat = new THREE.MeshStandardMaterial({ color: 0x3e2c1a, roughness: 0.85 });
  const plaqueWoodMat = new THREE.MeshStandardMaterial({ color: 0x302012, roughness: 0.8 });

  // Diegetic PDGA Circle 1 (10m / 33 ft) & Circle 2 (20m / 66 ft) dashed ground rings
  function makeDashedRingGeo(radius, thickness, dashCount, duty = 0.56) {
    const rIn = radius - thickness * 0.5;
    const rOut = radius + thickness * 0.5;
    const verts = [];
    const step = (Math.PI * 2) / dashCount;
    for (let i = 0; i < dashCount; i++) {
      const a0 = i * step;
      const a1 = a0 + step * duty;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      verts.push(
        c0 * rIn, 0, s0 * rIn,
        c0 * rOut, 0, s0 * rOut,
        c1 * rOut, 0, s1 * rOut,
        c0 * rIn, 0, s0 * rIn,
        c1 * rOut, 0, s1 * rOut,
        c1 * rIn, 0, s1 * rIn
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  const c1DashGeo = makeDashedRingGeo(10.0, 0.14, 36, 0.56);
  const c2DashGeo = makeDashedRingGeo(20.0, 0.14, 56, 0.52);
  const c1ChalkMat = new THREE.MeshBasicMaterial({
    color: 0xf6f3ea,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const c2ChalkMat = new THREE.MeshBasicMaterial({
    color: 0xf6f3ea,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const c1MoabMat = new THREE.MeshBasicMaterial({
    color: 0xf4dfc4,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  c1ChalkMatRef = c1ChalkMat;
  c1MoabMatRef = c1MoabMat;

  // Soft radial warm-gold ground beacon halo under every basket (visible only in 'glow' mode)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  const hgrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hgrad.addColorStop(0.0, 'rgba(255, 226, 128, 0.85)');
  hgrad.addColorStop(0.45, 'rgba(255, 196, 68, 0.36)');
  hgrad.addColorStop(1.0, 'rgba(255, 180, 40, 0.0)');
  hctx.fillStyle = hgrad;
  hctx.fillRect(0, 0, 128, 128);
  const basketHaloTex = new THREE.CanvasTexture(haloCanvas);
  basketHaloTex.colorSpace = THREE.SRGBColorSpace;
  const basketHaloGeo = new THREE.CircleGeometry(0.85, 24);
  const basketHaloMat = new THREE.MeshBasicMaterial({
    map: basketHaloTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const c2MoabMat = new THREE.MeshBasicMaterial({
    color: 0xf4dfc4,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  // Tee-side wind ribbon assets (mounted atop each tee sign post)
  const windMastGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.32, 6);
  const windMastMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c0, metalness: 0.8, roughness: 0.3 });
  const windRibbonGeo = new THREE.PlaneGeometry(0.32, 0.048);
  windRibbonGeo.translate(0.16, 0, 0);
  const windRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xff6b2b,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const teeWindRibbons = [];

  const leafFloorMat = new THREE.MeshStandardMaterial({ map: tex.straw, color: 0x57472d, roughness: 1 });
  const mandoPostMat = new THREE.MeshStandardMaterial({ color: 0xd4aa28, roughness: 0.55 });
  const mandoArrowMat = new THREE.MeshStandardMaterial({ color: 0xf0c010 });
  const puttingGreenGeo = new THREE.CircleGeometry(10.0, 32);
  const moabC1RingGeo = new THREE.RingGeometry(9.82, 10.06, 36);
  const wornCircleGeo = new THREE.CircleGeometry(2.2, 20);
  const signPostGeo = new THREE.BoxGeometry(0.10, 1.35, 0.10);
  const signPlaqueGeo = new THREE.BoxGeometry(0.58, 0.74, 0.035);
  const signFaceGeo = new THREE.PlaneGeometry(0.54, 0.70);
  const unitBoxGeo = getSharedTreeGeos().unitBox;

  for (let idx = 0; idx < ALL_HOLES.length; idx++) {
    const h = ALL_HOLES[idx];
    const cid = courseIdForHole(h);
    const cg = courseGroups[cid];
    const yaw = holeYaw(h);
    const isMoab = h.theme === 'moab';

    if (h.surface === 'leaf') {
      const len = Math.hypot(h.basket[0] - h.tee[0], h.basket[2] - h.tee[2]);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(h.fairway * 2, len), leafFloorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.rotation.z = yaw;
      floor.position.set(
        (h.tee[0] + h.basket[0]) / 2,
        0.026,
        (h.tee[2] + h.basket[2]) / 2
      );
      floor.receiveShadow = true;
      cg.add(floor);
    }

    // Course-specific authentic Tee Pad (Concrete, Volcanic Basalt, Pro Turf, or Chiseled Red Sandstone)
    const [padWidth, padLength] = h.teePad || [1.5, 2.8];
    const padGroup = new THREE.Group();
    padGroup.userData.noBatch = true;
    const currentTeeMat =
      h.theme === 'moab'
        ? moabTeeMat
        : h.theme === 'tropical'
        ? tropicalTeeMat
        : h.theme === 'maple'
        ? mapleTurfTeeMat
        : teePadMat;
    const pad = new THREE.Mesh(unitBoxGeo, currentTeeMat);
    pad.scale.set(padWidth, isMoab ? 0.09 : 0.08, padLength);
    pad.position.y = isMoab ? 0.045 : 0.04;
    pad.receiveShadow = true;
    pad.userData.hole = h;
    padGroup.add(pad);

    if (h.theme === 'maple' || h.theme === 'tropical') {
      const border = new THREE.Mesh(unitBoxGeo, teeBorderMat);
      border.scale.set(padWidth + 0.16, 0.06, padLength + 0.16);
      border.position.y = 0.03;
      border.receiveShadow = true;
      padGroup.add(border);
    } else if (isMoab) {
      // Chiseled red-sandstone slab apron + natural desert cobble border
      const slabBase = new THREE.Mesh(unitBoxGeo, mats.kayentaDark);
      slabBase.scale.set(padWidth + 0.22, 0.05, padLength + 0.22);
      slabBase.position.y = 0.025;
      slabBase.receiveShadow = true;
      padGroup.add(slabBase);

      for (const sideX of [-1, 1]) {
        for (let c = 0; c < 6; c++) {
          const cobble = new THREE.Mesh(
            cobbleGeo,
            c % 2 === 0 ? moabCobbleMat : mats.entradaOchre
          );
          const cz = -padLength * 0.44 + (c / 5) * padLength * 0.88;
          cobble.position.set(sideX * (padWidth * 0.5 + 0.15), 0.045, cz);
          cobble.scale.set(1.15, 0.55, 1.35);
          cobble.rotation.set(c * 0.5, c * 1.1, 0);
          cobble.receiveShadow = true;
          padGroup.add(cobble);
        }
      }
    }

    // Subtle LED corner markers on tee pads (illuminated in 'glow' twilight mode)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const led = new THREE.Mesh(teeLedGeo, teeLedMat);
        led.position.set(sx * (padWidth * 0.5 + 0.03), 0.085, sz * (padLength * 0.44));
        led.visible = currentTimeOfDay === 'glow';
        padGroup.add(led);
        teeLedMarkers.push(led);
      }
    }

    padGroup.position.set(h.tee[0], 0, h.tee[2]);
    padGroup.rotation.y = yaw;
    padGroup.userData.hole = h;
    cg.add(padGroup);
    tees.push(padGroup);

    // Putting Green: 10m Circle 1 around the pin
    const puttingGreen = new THREE.Mesh(
      puttingGreenGeo,
      isMoab ? moabGreenRingMat : greenRingMat
    );
    puttingGreen.rotation.x = -Math.PI / 2;
    puttingGreen.position.set(h.basket[0], isMoab ? 0.019 : 0.016, h.basket[2]);
    puttingGreen.receiveShadow = true;
    cg.add(puttingGreen);

    if (isMoab) {
      const c1Ring = new THREE.Mesh(moabC1RingGeo, moabCircleCurbMat);
      c1Ring.rotation.x = -Math.PI / 2;
      c1Ring.position.set(h.basket[0], 0.021, h.basket[2]);
      cg.add(c1Ring);
    }

    // Diegetic PDGA Circle 1 (10m / 33 ft) & Circle 2 (20m / 66 ft) dashed putting rings
    const c1Dash = new THREE.Mesh(c1DashGeo, isMoab ? c1MoabMat : c1ChalkMat);
    c1Dash.position.set(h.basket[0], 0.023, h.basket[2]);
    cg.add(c1Dash);

    const c2Dash = new THREE.Mesh(c2DashGeo, isMoab ? c2MoabMat : c2ChalkMat);
    c2Dash.position.set(h.basket[0], 0.023, h.basket[2]);
    cg.add(c2Dash);

    // Worn circle directly under basket chains
    const worn = new THREE.Mesh(
      wornCircleGeo,
      isMoab ? moabWornSandMat : wornTurfMat
    );
    worn.rotation.x = -Math.PI / 2;
    worn.position.set(h.basket[0], isMoab ? 0.024 : 0.022, h.basket[2]);
    cg.add(worn);

    // DISCatcher Basket (firmly mounted at ground level y = 0)
    const basket = createBasket();
    basket.position.set(h.basket[0], 0, h.basket[2]);
    basket.userData.hole = h;
    if (basket.userData.ledMeshes) {
      for (const lm of basket.userData.ledMeshes) {
        lm.visible = currentTimeOfDay === 'glow';
        basketLedMeshes.push(lm);
      }
    }
    cg.add(basket);
    baskets.push(basket);
    basketsByCourse[cid].push(basket);

    // Subtle ground-level warm-gold beacon halo beneath every basket (visible only in 'glow' mode)
    const basketHalo = new THREE.Mesh(basketHaloGeo, basketHaloMat);
    basketHalo.rotation.x = -Math.PI / 2;
    basketHalo.position.set(h.basket[0], 0.028, h.basket[2]);
    basketHalo.visible = currentTimeOfDay === 'glow';
    basketHalo.userData.noBatch = true;
    cg.add(basketHalo);
    basketGlowHalos.push(basketHalo);

    // Professional Tee Sign Assembly (Corten Steel on Moab, Timber elsewhere)
    const signGroup = new THREE.Group();
    signGroup.userData.noBatch = true;
    const teePostMat = isMoab ? mats.cortenSteel : teePostWoodMat;
    const plaqueMat = isMoab ? mats.cortenSteel : plaqueWoodMat;

    const postMesh = new THREE.Mesh(signPostGeo, teePostMat);
    postMesh.position.set(0, 0.675, -0.05);
    postMesh.castShadow = true;
    postMesh.receiveShadow = true;
    signGroup.add(postMesh);

    const plaqueMesh = new THREE.Mesh(signPlaqueGeo, plaqueMat);
    plaqueMesh.position.set(0, 1.18, 0.018);
    plaqueMesh.castShadow = true;
    plaqueMesh.receiveShadow = true;
    signGroup.add(plaqueMesh);

    const signMat = new THREE.MeshStandardMaterial({ roughness: 0.50, metalness: 0.14 });
    pendingSignFaces[cid].push(() => {
      signMat.map = makeSignTexture(h);
      signMat.needsUpdate = true;
    });
    const signFace = new THREE.Mesh(signFaceGeo, signMat);
    signFace.position.set(0, 1.18, 0.037);
    signGroup.add(signFace);

    // Tee-side wind ribbon mast mounted atop the tee sign post
    const windMast = new THREE.Mesh(windMastGeo, windMastMat);
    windMast.position.set(0, 1.51, -0.05);
    signGroup.add(windMast);

    const windRibbon = new THREE.Mesh(windRibbonGeo, windRibbonMat);
    windRibbon.position.set(0, 1.65, -0.05);
    signGroup.add(windRibbon);

    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    signGroup.position.set(h.tee[0] + side.x * 2.2, 0, h.tee[2] + side.z * 2.2);
    signGroup.rotation.y = yaw + Math.PI - 0.28;
    cg.add(signGroup);
    const ribbonEntry = { ribbon: windRibbon, baseYaw: signGroup.rotation.y };
    teeWindRibbons.push(ribbonEntry);
    teeRibbonsByCourse[cid].push(ribbonEntry);

    // Disc Golf Turf / Tee Pad Broom tucked neatly on the outer side of the post
    const broom = makeTeeBroom();
    broom.position.set(
      signGroup.position.x + side.x * 0.26,
      0.01,
      signGroup.position.z + side.z * 0.26
    );
    broom.rotation.y = yaw + Math.PI / 2;
    broom.rotation.z = -0.18;
    cg.add(broom);

    // Scenic Benches (tucked wide on Hole 1 so the title-screen hero camera corridor stays unobstructed)
    const benchSideOffset = h.num === 1 ? 3.8 : 2.6;
    if (isMoab && [1, 4, 7, 9].includes(h.num)) {
      const sBench = makeSandstoneBench(mats.navajoRed, mats.kayentaDark);
      sBench.position.set(h.tee[0] - side.x * benchSideOffset, 0, h.tee[2] - side.z * benchSideOffset);
      sBench.rotation.y = yaw + Math.PI / 2;
      cg.add(sBench);
    } else if ([1, 3, 4, 6, 7, 9, 10, 13, 16].includes(idx + 1)) {
      const bench = makeParkBench();
      bench.position.set(h.tee[0] - side.x * benchSideOffset, 0, h.tee[2] - side.z * benchSideOffset);
      bench.rotation.y = yaw + Math.PI / 2;
      cg.add(bench);
    }

    if (h.mando) {
      const mando = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 2.5, 8),
        mandoPostMat
      );
      mando.position.set(h.mando[0], 1.25, h.mando[2]);
      mando.castShadow = true;
      cg.add(mando);
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.52, 8),
        mandoArrowMat
      );
      arrow.position.set(h.mando[0] - 0.7, 2.15, h.mando[2]);
      arrow.rotation.z = Math.PI / 2;
      cg.add(arrow);
    }
  }

  // Course Kiosk Board (Pumpkin Hills)
  const kiosk = new THREE.Group();
  kiosk.position.set(28, 0, -8);
  kiosk.rotation.y = -0.45;
  const postGeo = new THREE.BoxGeometry(0.15, 2.5, 0.15);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9e7b46, roughness: 0.8 });
  for (const px of [-1.55, 1.55]) {
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(px, 1.25, 0);
    p.castShadow = true;
    kiosk.add(p);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.18), postMat);
  beam.position.set(0, 2.4, 0);
  kiosk.add(beam);

  // Solid wooden backboard mounted securely on the front of the posts
  const kioskBacking = new THREE.Mesh(new THREE.BoxGeometry(3.18, 2.22, 0.04), postMat);
  kioskBacking.position.set(0, 1.38, 0.08);
  kioskBacking.castShadow = true;
  kiosk.add(kioskBacking);

  // Graphic Course Sign Face (mounted unobstructed on the front surface)
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 2.15),
    new THREE.MeshStandardMaterial({ map: makeCourseSignTexture(), roughness: 0.65 })
  );
  board.position.set(0, 1.38, 0.102);
  kiosk.add(board);
  courseGroups.pumpkin.add(kiosk);

  // Warm-Up Practice Putting Basket near Kiosk (Pumpkin Hills)
  const practiceBasket = createBasket();
  practiceBasket.position.set(22.5, 0, -11.5);
  if (practiceBasket.userData.ledMeshes) {
    for (const lm of practiceBasket.userData.ledMeshes) {
      lm.visible = currentTimeOfDay === 'glow';
      basketLedMeshes.push(lm);
    }
  }
  courseGroups.pumpkin.add(practiceBasket);
  const practiceGreen = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 24),
    greenRingMat
  );
  practiceGreen.rotation.x = -Math.PI / 2;
  practiceGreen.position.set(22.5, 0.014, -11.5);
  courseGroups.pumpkin.add(practiceGreen);

  // Park Shelter Pavilion (Pumpkin Hills)
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.15, 6),
    new THREE.MeshStandardMaterial({ color: 0x5a3e20, roughness: 0.85 })
  );
  roof.position.set(36, 3.15, 16);
  roof.castShadow = true;
  courseGroups.pumpkin.add(roof);
  const pavPostGeo = new THREE.CylinderGeometry(0.12, 0.14, 3.15, 8);
  const pavPostMat = new THREE.MeshStandardMaterial({ color: 0x9c7644, roughness: 0.75 });
  for (const [px, pz] of [[33, 14], [39, 14], [33, 18], [39, 18]]) {
    const p = new THREE.Mesh(pavPostGeo, pavPostMat);
    p.position.set(px, 1.57, pz);
    p.castShadow = true;
    courseGroups.pumpkin.add(p);
  }

  // Pavilion Picnic Table
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.85 });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.0), tableMat);
  tableTop.position.set(36, 0.78, 16);
  tableTop.castShadow = true;
  courseGroups.pumpkin.add(tableTop);
  const slatGeo = new THREE.BoxGeometry(2.4, 0.06, 0.3);
  for (const tz of [-0.68, 0.68]) {
    const benchSlat = new THREE.Mesh(slatGeo, tableMat);
    benchSlat.position.set(36, 0.44, 16 + tz);
    benchSlat.castShadow = true;
    courseGroups.pumpkin.add(benchSlat);
  }

  // White and Red Hazard & OB Stakes along Lake, Swamps and Ponds (routed per course)
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const stake = makeStake(true);
    stake.position.set(LAKE.x + Math.cos(ang) * (LAKE.rx + 2.4), 0, LAKE.z + Math.sin(ang) * (LAKE.rz + 2.4));
    courseGroups.pumpkin.add(stake);
  }
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const stake = makeStake(true);
    stake.position.set(SWAMPS[0].x + Math.cos(ang) * (SWAMPS[0].rx + 2.2), 0, SWAMPS[0].z + Math.sin(ang) * (SWAMPS[0].rz + 2.2));
    courseGroups.pumpkin.add(stake);
  }
  for (const p of MAPLE_HILL_PONDS) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const stake = makeStake(true);
      stake.position.set(p.x + Math.cos(ang) * (p.rx + 2.2), 0, p.z + Math.sin(ang) * (p.rz + 2.2));
      courseGroups.maple.add(stake);
    }
  }
  for (const p of MOAB_POOLS) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const stake = makeStake(true);
      stake.position.set(p.x + Math.cos(ang) * (p.rx + 2.2), 0, p.z + Math.sin(ang) * (p.rz + 2.2));
      courseGroups.moab.add(stake);
    }
  }

  function pushCollider(courseId, col) {
    colliders.push(col);
    if (collidersByCourse[courseId]) collidersByCourse[courseId].push(col);
  }

  function plantTree(x, z, mossy, scale = 0.9, courseId = null) {
    const cid = courseId || courseIdForPoint(x, z);
    const tree = makeTree(rng, scale, mossy, mats);
    tree.position.set(x, 0, z);
    courseGroups[cid].add(tree);
    pushCollider(cid, {
      x,
      z,
      r: tree.userData.trunkR,
      h: tree.userData.trunkH,
      canopyR: tree.userData.trunkR * 3.5,
    });
  }

  // Iconic Oaks Framing Hole 1 (Pumpkin Hills)
  plantTree(8, -38, true, 1.35, 'pumpkin');
  plantTree(42, 8, false, 1.25, 'pumpkin');
  plantTree(-8, 52, true, 1.4, 'pumpkin');

  const h1 = HOLES[0];
  const h1dx = h1.basket[0] - h1.tee[0];
  const h1dz = h1.basket[2] - h1.tee[2];
  const h1len = Math.hypot(h1dx, h1dz) || 1;
  const h1fx = h1dx / h1len;
  const h1fz = h1dz / h1len;
  const h1rx = -h1fz;
  const h1rz = h1fx;
  for (const side of [-20, -14, -8, 0, 8, 14, 20]) {
    const depth = 12 + Math.abs(side) * 0.16;
    plantTree(
      h1.basket[0] + h1fx * depth + h1rx * side,
      h1.basket[2] + h1fz * depth + h1rz * side,
      true,
      0.95 + rng() * 0.35,
      'pumpkin'
    );
  }

  // Gargoyle's Garden (Southern Rainforest Course)
  const gargoyleHoles = HOLES_BY_COURSE.gargoyle || ALL_HOLES;
  for (let i = 0; i < 230; i++) {
    const x = -132 + rng() * 274;
    const z = -465 + rng() * 235;
    if (!canPlaceTree(x, z, gargoyleHoles)) continue;
    plantTree(x, z, false, 0.62 + rng() * 0.55, 'gargoyle');
  }

  // Tropical Ferns (shared stem/frond geometries, no wasteful per-frond shadow casting)
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x428c34, roughness: 0.75, side: THREE.DoubleSide });
  const fernStemMat = new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.95 });
  const fernStemGeo = new THREE.CylinderGeometry(0.06, 0.1, 0.85, 6);
  const fernFrondGeo = new THREE.ConeGeometry(0.22, 2.1, 4);
  function plantFern(x, z, scale = 1) {
    const fern = new THREE.Group();
    const stem = new THREE.Mesh(fernStemGeo, fernStemMat);
    stem.position.y = 0.42;
    fern.add(stem);
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(fernFrondGeo, fernMat);
      leaf.position.y = 0.82;
      leaf.rotation.z = Math.PI / 2.7;
      leaf.rotation.y = (i / 9) * Math.PI * 2;
      leaf.scale.set(1, 0.75 + rng() * 0.35, 0.65);
      fern.add(leaf);
    }
    fern.position.set(x, 0, z);
    fern.scale.setScalar(scale);
    courseGroups.gargoyle.add(fern);
  }

  for (const h of gargoyleHoles) {
    if (h.theme !== 'tropical') continue;
    const pts = holePath(h);
    for (let j = 0; j < pts.length - 1; j++) {
      const ax = pts[j][0];
      const az = pts[j][2];
      const bx = pts[j + 1][0];
      const bz = pts[j + 1][2];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const count = Math.max(3, Math.floor(len / 8));
      for (let n = 1; n < count; n++) {
        const t = n / count;
        const cx = ax + (bx - ax) * t;
        const cz = az + (bz - az) * t;
        const side = h.fairway + 0.9 + rng() * 1.2;
        plantFern(cx + nx * side, cz + nz * side, 1.05 + rng() * 0.65);
        plantFern(cx - nx * side, cz - nz * side, 1.05 + rng() * 0.65);
      }
    }
  }

  for (let i = 0; i < 260; i++) {
    const x = -135 + rng() * 280;
    const z = -470 + rng() * 245;
    if (isInWater(x, z)) continue;
    let nearLane = false;
    for (const h of gargoyleHoles) {
      const pts = h._pts || (h._pts = holePath(h));
      const lim2 = (h.fairway * 0.72) ** 2;
      for (let j = 0; j < pts.length - 1; j++) {
        if (distToSegSq(x, z, pts[j][0], pts[j][2], pts[j + 1][0], pts[j + 1][2]).d2 < lim2) {
          nearLane = true;
          break;
        }
      }
      if (nearLane) break;
    }
    if (!nearLane) plantFern(x, z, 0.65 + rng() * 0.8);
  }

  // Volcanic Basalt Rocks (shared unit dodecahedron)
  const lavaMat = new THREE.MeshStandardMaterial({
    color: 0x282624,
    roughness: 0.92,
    metalness: 0.08,
  });
  const sharedDodeca = getSharedTreeGeos().unitDodeca;
  for (const [x, z, s] of [
    [-24, -338, 1.1], [-31, -348, 0.8], [-8, -350, 0.65],
    [-67, -292, 0.7], [-55, -285, 0.55], [23, -263, 0.6],
  ]) {
    const rock = new THREE.Mesh(sharedDodeca, lavaMat);
    rock.scale.set(s, s * 0.58, s);
    rock.position.set(x, s * 0.3, z);
    rock.rotation.set(rng(), rng(), rng());
    rock.castShadow = true;
    rock.receiveShadow = true;
    courseGroups.gargoyle.add(rock);
    pushCollider('gargoyle', { x, z, r: s * 0.75, h: s * 0.7, canopyR: s * 0.8 });
  }

  // Tropical Flowers (Red Hibiscus & Orange Bird-of-Paradise — shared geometries)
  const hibiscusMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.65, side: THREE.DoubleSide });
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf77f00, roughness: 0.6, side: THREE.DoubleSide });
  const flowerStalkMat = new THREE.MeshStandardMaterial({ color: 0x3d6b2c, roughness: 0.85 });
  const tropStalkGeo = new THREE.CylinderGeometry(0.02, 0.03, 0.75, 5);
  const tropPetalGeo = new THREE.CircleGeometry(0.14, 6);
  const tropCrestGeo = new THREE.ConeGeometry(0.08, 0.38, 5);

  function plantTropicalFlower(x, z, type = 'hibiscus', scale = 1.0) {
    const flower = new THREE.Group();
    const stalk = new THREE.Mesh(tropStalkGeo, flowerStalkMat);
    stalk.position.y = 0.375;
    flower.add(stalk);
    if (type === 'hibiscus') {
      for (let p = 0; p < 5; p++) {
        const petal = new THREE.Mesh(tropPetalGeo, hibiscusMat);
        petal.position.set(0, 0.72, 0);
        petal.rotation.y = (p / 5) * Math.PI * 2;
        petal.rotation.x = 0.55;
        flower.add(petal);
      }
    } else {
      for (let p = 0; p < 3; p++) {
        const crest = new THREE.Mesh(tropCrestGeo, birdMat);
        crest.position.set(0, 0.75, 0);
        crest.rotation.z = -0.4 + p * 0.35;
        crest.rotation.y = (p - 1) * 0.4;
        flower.add(crest);
      }
    }
    flower.position.set(x, 0, z);
    flower.scale.setScalar(scale);
    courseGroups.gargoyle.add(flower);
  }

  for (let i = 0; i < 48; i++) {
    const fx = -120 + rng() * 240;
    const fz = -460 + rng() * 220;
    if (!isInWater(fx, fz)) {
      plantTropicalFlower(fx, fz, rng() > 0.45 ? 'hibiscus' : 'bird', 0.85 + rng() * 0.4);
    }
  }

  // Giant Bamboo Groves Framing Hole 5 Rainforest Needle (shared stalk & node geos)
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x6e8a32, roughness: 0.75, metalness: 0.05 });
  const bambooNodeMat = new THREE.MeshStandardMaterial({ color: 0x485820, roughness: 0.85 });
  applyWindShader(bambooMat, 0.12);
  const bambooStalkGeo = new THREE.CylinderGeometry(0.75, 1.0, 1.0, 6);
  const bambooNodeGeo = new THREE.TorusGeometry(1.05, 0.18, 5, 8);

  function plantBambooCulm(x, z, scale = 1.0) {
    const culm = new THREE.Group();
    const h = (8.0 + rng() * 4.0) * scale;
    const r = (0.055 + rng() * 0.02) * scale;
    const stalk = new THREE.Mesh(bambooStalkGeo, bambooMat);
    stalk.scale.set(r, h, r);
    stalk.position.y = h * 0.5;
    stalk.castShadow = true;
    culm.add(stalk);
    const nodes = Math.floor(h / 0.8);
    for (let n = 1; n < nodes; n++) {
      const node = new THREE.Mesh(bambooNodeGeo, bambooNodeMat);
      node.rotation.x = Math.PI / 2;
      node.scale.setScalar(r);
      node.position.y = n * 0.8;
      culm.add(node);
    }
    culm.position.set(x, 0, z);
    culm.rotation.y = rng() * Math.PI * 2;
    culm.rotation.z = (rng() - 0.5) * 0.08;
    courseGroups.gargoyle.add(culm);
    pushCollider('gargoyle', { x, z, r: r * 1.2, h, canopyR: r * 2.5 });
  }

  for (const side of [-1, 1]) {
    for (let k = 0; k < 18; k++) {
      const bx = 37 + (-27 - 37) * (k / 18) + side * (3.8 + rng() * 1.8);
      const bz = -400 + (-435 - -400) * (k / 18) + (rng() - 0.5) * 2.2;
      plantBambooCulm(bx, bz, 0.85 + rng() * 0.35);
    }
  }

  // Hole 4 Gargoyle's Garden Landmark: Abandoned Island SUV
  const wreck = new THREE.Group();
  const fadedBlue = new THREE.MeshStandardMaterial({ color: 0x2b5266, roughness: 0.88, metalness: 0.12 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x6e3822, roughness: 0.98 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x142024, roughness: 0.4, metalness: 0.25 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x151817, roughness: 0.95 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.52, 1.88), fadedBlue);
  chassis.position.y = 0.72;
  chassis.castShadow = true;
  wreck.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.36, 1.78), fadedBlue);
  hood.position.set(-1.48, 1.08, 0);
  hood.rotation.z = -0.04;
  hood.castShadow = true;
  wreck.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.84, 1.76), fadedBlue);
  cabin.position.set(0.53, 1.29, 0);
  cabin.castShadow = true;
  wreck.add(cabin);

  for (const z of [-0.886, 0.886]) {
    const window = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.5), darkGlass);
    window.position.set(0.32, 1.38, z);
    window.rotation.y = z > 0 ? 0 : Math.PI;
    wreck.add(window);
  }
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.5), darkGlass);
  windshield.position.set(-0.705, 1.38, 0);
  windshield.rotation.y = -Math.PI / 2;
  wreck.add(windshield);

  const wreckRoof = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.1, 1.88), rust);
  wreckRoof.position.set(0.52, 1.7, 0);
  wreckRoof.castShadow = true;
  wreck.add(wreckRoof);

  for (const wx of [-1.25, 1.25]) {
    for (const wz of [-0.92, 0.92]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 14), rubber);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.38, wz);
      wheel.castShadow = true;
      wreck.add(wheel);
    }
  }

  const wreckHole = ALL_HOLES.find((h) => h.landmark === 'wreck');
  if (wreckHole) {
    const prior = wreckHole.corner || wreckHole.tee;
    const dx = wreckHole.basket[0] - prior[0];
    const dz = wreckHole.basket[2] - prior[2];
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len;
    const fz = dz / len;
    const rx = -fz;
    const rz = fx;
    const wreckX = wreckHole.basket[0] + fx * 5.2 + rx * 1.8;
    const wreckZ = wreckHole.basket[2] + fz * 5.2 + rz * 1.8;
    wreck.position.set(wreckX, 0, wreckZ);
    wreck.rotation.y = 0.94;
    courseGroups.gargoyle.add(wreck);
    pushCollider('gargoyle', { x: wreckX, z: wreckZ, r: 2.25, h: 1.75, canopyR: 0 });
  }

  // =========================================================================
  // Maple Hill Championship Course (Leicester, MA)
  // Historic Red Barn, Sap House, Fieldstone Walls, Conifer Rows & Sugar Maples
  // =========================================================================

  const coniferMats = {
    bark: mats.barkDark,
    spruce: mats.coniferSpruce,
    fir: mats.coniferFir,
    blue: mats.coniferBlue,
  };
  const mapleMats = [mats.mapleRed, mats.mapleGold, mats.mapleAmber, mats.mapleYellow];
  const mapleHoles = HOLES_BY_COURSE.maple || ALL_HOLES;

  function plantSpruce(x, z, scale = 1.0) {
    const spruce = makeSpruce(rng, scale, coniferMats);
    spruce.position.set(x, 0, z);
    courseGroups.maple.add(spruce);
    pushCollider('maple', {
      x,
      z,
      r: spruce.userData.trunkR,
      h: spruce.userData.trunkH,
      canopyR: spruce.userData.trunkR * 3.8,
    });
  }

  function plantSugarMaple(x, z, scale = 1.0) {
    const maple = makeSugarMaple(rng, scale, mats, mapleMats);
    maple.position.set(x, 0, z);
    courseGroups.maple.add(maple);
    pushCollider('maple', {
      x,
      z,
      r: maple.userData.trunkR,
      h: maple.userData.trunkH,
      canopyR: maple.userData.trunkR * 3.4,
    });
  }

  function makeStoneWall(fromX, fromZ, toX, toZ, wallMat) {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const wallGroup = new THREE.Group();

    const numBlocks = Math.max(2, Math.floor(len / 2.2));
    const blockLen = len / numBlocks;

    for (let i = 0; i < numBlocks; i++) {
      const bh = 0.82 + (i % 3) * 0.05;
      const bw = 0.54 + ((i + 1) % 2) * 0.08;
      const block = new THREE.Mesh(unitBoxGeo, wallMat);
      block.scale.set(bw, bh, blockLen * 0.98);
      block.position.set(0, bh * 0.5, (i + 0.5) * blockLen - len * 0.5);
      block.rotation.y = ((i % 4) - 1.5) * 0.03;
      block.castShadow = true;
      block.receiveShadow = true;
      wallGroup.add(block);
    }

    wallGroup.position.set((fromX + toX) * 0.5, 0.02, (fromZ + toZ) * 0.5);
    wallGroup.rotation.y = yaw;
    courseGroups.maple.add(wallGroup);

    const steps = Math.max(2, Math.ceil(len / 3.8));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      pushCollider('maple', {
        x: fromX + dx * t,
        z: fromZ + dz * t,
        r: 0.65,
        h: 0.9,
        canopyR: 0.7,
      });
    }
  }

  function makeMapleHillBarn() {
    const barn = new THREE.Group();

    const barnRed = new THREE.MeshStandardMaterial({
      color: 0x882018,
      roughness: 0.85,
      metalness: 0.04,
    });
    const whiteTrim = new THREE.MeshStandardMaterial({
      color: 0xf5f3ea,
      roughness: 0.65,
      metalness: 0.08,
    });
    const roofTin = new THREE.MeshStandardMaterial({
      color: 0x2e3235,
      roughness: 0.76,
      metalness: 0.24,
    });
    const foundationMat = new THREE.MeshStandardMaterial({
      color: 0x585652,
      roughness: 0.92,
    });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.9, 20.4), foundationMat);
    foundation.position.y = 0.45;
    foundation.castShadow = true;
    foundation.receiveShadow = true;
    barn.add(foundation);

    const body = new THREE.Mesh(new THREE.BoxGeometry(14.0, 6.8, 20.0), barnRed);
    body.position.y = 0.9 + 3.4;
    body.castShadow = true;
    body.receiveShadow = true;
    barn.add(body);

    const roofSlopeGeo = new THREE.BoxGeometry(0.24, 4.4, 20.6);
    const roofLeft = new THREE.Mesh(roofSlopeGeo, roofTin);
    roofLeft.position.set(-5.6, 9.4, 0);
    roofLeft.rotation.z = Math.PI / 4.2;
    roofLeft.castShadow = true;
    barn.add(roofLeft);

    const roofRight = new THREE.Mesh(roofSlopeGeo, roofTin);
    roofRight.position.set(5.6, 9.4, 0);
    roofRight.rotation.z = -Math.PI / 4.2;
    roofRight.castShadow = true;
    barn.add(roofRight);

    const roofCapGeo = new THREE.BoxGeometry(0.22, 4.6, 20.6);
    const roofCapLeft = new THREE.Mesh(roofCapGeo, roofTin);
    roofCapLeft.position.set(-2.0, 11.6, 0);
    roofCapLeft.rotation.z = Math.PI / 7.5;
    roofCapLeft.castShadow = true;
    barn.add(roofCapLeft);

    const roofCapRight = new THREE.Mesh(roofCapGeo, roofTin);
    roofCapRight.position.set(2.0, 11.6, 0);
    roofCapRight.rotation.z = -Math.PI / 7.5;
    roofCapRight.castShadow = true;
    barn.add(roofCapRight);

    const gableGeo = new THREE.CylinderGeometry(0.1, 7.0, 4.5, 3);
    for (const gz of [-10.0, 10.0]) {
      const gable = new THREE.Mesh(gableGeo, barnRed);
      gable.rotation.y = gz > 0 ? 0 : Math.PI;
      gable.position.set(0, 9.9, gz);
      gable.scale.set(1.98, 1, 0.2);
      barn.add(gable);
    }

    for (const cx of [-7.02, 7.02]) {
      for (const cz of [-10.02, 10.02]) {
        const cornerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.8, 0.25), whiteTrim);
        cornerTrim.position.set(cx, 4.3, cz);
        barn.add(cornerTrim);
      }
    }

    const doorWidth = 2.4;
    const doorHeight = 3.6;
    for (const side of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, doorHeight, 0.12), barnRed);
      door.position.set(side * (doorWidth * 0.5 + 0.1), 0.9 + doorHeight * 0.5, -10.06);
      door.castShadow = true;
      barn.add(door);

      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, 0.15, 0.14), whiteTrim);
      frameTop.position.set(side * (doorWidth * 0.5 + 0.1), 0.9 + doorHeight - 0.08, -10.08);
      barn.add(frameTop);

      const brace1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, Math.hypot(doorWidth, doorHeight) * 0.96, 0.14), whiteTrim);
      brace1.position.set(side * (doorWidth * 0.5 + 0.1), 0.9 + doorHeight * 0.5, -10.08);
      brace1.rotation.z = Math.atan2(doorHeight, doorWidth) * side;
      barn.add(brace1);

      const brace2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, Math.hypot(doorWidth, doorHeight) * 0.96, 0.14), whiteTrim);
      brace2.position.set(side * (doorWidth * 0.5 + 0.1), 0.9 + doorHeight * 0.5, -10.08);
      brace2.rotation.z = -Math.atan2(doorHeight, doorWidth) * side;
      barn.add(brace2);
    }

    const loftDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 0.12), whiteTrim);
    loftDoor.position.set(0, 8.8, -10.06);
    barn.add(loftDoor);

    const hoistBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 2.4), whiteTrim);
    hoistBeam.position.set(0, 11.2, -10.8);
    barn.add(hoistBeam);

    const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 2.0), whiteTrim);
    cupolaBase.position.set(0, 13.0, 0);
    barn.add(cupolaBase);

    const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 4), roofTin);
    cupolaRoof.position.set(0, 14.3, 0);
    cupolaRoof.rotation.y = Math.PI / 4;
    barn.add(cupolaRoof);

    const vaneRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), whiteTrim);
    vaneRod.position.set(0, 15.2, 0);
    barn.add(vaneRod);

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#1c3622';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#d4aa28';
    sctx.lineWidth = 6;
    sctx.strokeRect(6, 6, 500, 116);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 36px serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('MAPLE HILL DISC GOLF', 256, 52);
    sctx.fillStyle = '#d4aa28';
    sctx.font = 'bold 18px sans-serif';
    sctx.fillText('LEICESTER, MASSACHUSETTS', 256, 92);

    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.3),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 })
    );
    signMesh.position.set(0, 5.4, -10.08);
    barn.add(signMesh);

    barn.position.set(0, 0, 188);
    barn.rotation.y = 0.18;
    courseGroups.maple.add(barn);

    pushCollider('maple', { x: 0, z: 188, r: 8.5, h: 12.0, canopyR: 9.0 });
  }

  function makeSapHouse() {
    const shack = new THREE.Group();

    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x463624,
      roughness: 0.90,
    });
    const tinRoof = new THREE.MeshStandardMaterial({
      color: 0x5a5854,
      roughness: 0.72,
      metalness: 0.35,
    });
    const ironStack = new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.65,
      metalness: 0.8,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 8.8), timberMat);
    body.position.y = 1.8;
    body.castShadow = true;
    body.receiveShadow = true;
    shack.add(body);

    const roofL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 9.2), tinRoof);
    roofL.position.set(-1.8, 4.4, 0);
    roofL.rotation.z = Math.PI / 4.6;
    roofL.castShadow = true;
    shack.add(roofL);

    const roofR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 9.2), tinRoof);
    roofR.position.set(1.8, 4.4, 0);
    roofR.rotation.z = -Math.PI / 4.6;
    roofR.castShadow = true;
    shack.add(roofR);

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 4.8), timberMat);
    monitor.position.set(0, 5.4, 0);
    shack.add(monitor);

    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.8, 8), ironStack);
    stack.position.set(0.6, 6.4, 1.2);
    stack.castShadow = true;
    shack.add(stack);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e5234, roughness: 0.95 });
    const woodStack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 4.0), woodMat);
    woodStack.position.set(3.8, 0.75, 0);
    woodStack.castShadow = true;
    shack.add(woodStack);

    shack.position.set(-56, 0, 296);
    shack.rotation.y = -0.32;
    courseGroups.maple.add(shack);

    pushCollider('maple', { x: -56, z: 296, r: 4.8, h: 6.0, canopyR: 5.2 });
  }

  makeMapleHillBarn();
  makeSapHouse();

  const graniteWallMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    color: 0x5e5a54,
    bumpMap: tex.grassBump,
    bumpScale: 0.06,
    roughness: 0.88,
  });

  // Historic New England Fieldstone Walls
  makeStoneWall(-72, 160, -88, 255, graniteWallMat); // Dividing Hole 1 & Hole 6
  makeStoneWall(-10, 325, 52, 365, graniteWallMat);  // Along Hole 3 fairway
  makeStoneWall(18, 318, 66, 348, graniteWallMat);   // Front bank of Sapphire Pond
  makeStoneWall(6, 155, 38, 185, graniteWallMat);    // Hole 8 dogleg
  makeStoneWall(-14, 172, 22, 168, graniteWallMat);  // Framing Hole 9 Barn green

  // Christmas tree farm spruce rows along Hole 1, Hole 3, and Hole 5
  for (let r = 0; r < 4; r++) {
    const rx = -58 - r * 6.5;
    for (let c = 0; c < 10; c++) {
      const cz = 165 + c * 7.5 + (r % 2) * 3.5;
      if (canPlaceTree(rx, cz, mapleHoles)) {
        plantSpruce(rx, cz, 0.85 + rng() * 0.3);
      }
    }
  }

  for (let r = 0; r < 3; r++) {
    const rx = -10 - r * 16;
    for (let c = 0; c < 7; c++) {
      const cz = 270 + c * 8 + (r % 2) * 4;
      if (canPlaceTree(rx, cz, mapleHoles)) {
        plantSpruce(rx, cz, 0.82 + rng() * 0.35);
      }
    }
  }

  // Weathered granite boulders along Hole 6 and pond shores
  for (const [bx, bz, bs] of [
    [-88, 245, 1.3], [-102, 215, 1.5], [-95, 230, 1.1], [-115, 185, 0.9],
    [32, 320, 1.2], [55, 355, 1.4], [35, 165, 1.1], [58, 188, 1.3],
  ]) {
    const boulder = new THREE.Mesh(sharedDodeca, graniteWallMat);
    boulder.scale.set(bs * 1.1, bs * 0.65, bs * 0.9);
    boulder.position.set(bx, bs * 0.35, bz);
    boulder.rotation.set(rng(), rng(), rng());
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    courseGroups.maple.add(boulder);
    pushCollider('maple', { x: bx, z: bz, r: bs * 0.8, h: bs * 0.8, canopyR: bs * 0.85 });
  }

  // Wooded boundary trees surrounding Maple Hill
  for (let i = 0; i < 220; i++) {
    const x = -135 + rng() * 265;
    const z = 135 + rng() * 275;
    if (isInWater(x, z) || !canPlaceTree(x, z, mapleHoles)) continue;
    if (rng() < 0.54) {
      plantSpruce(x, z, 0.75 + rng() * 0.55);
    } else {
      plantSugarMaple(x, z, 0.8 + rng() * 0.5);
    }
  }

  // Maple Hill Split-Rail Cedar Fences (shared materials & geos)
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x544030, roughness: 0.95 });
  const fenceRailMat = new THREE.MeshStandardMaterial({ color: 0x69523e, roughness: 0.9 });
  const fencePostGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.35, 6);
  const fenceRailGeo = new THREE.CylinderGeometry(0.045, 0.05, 3.4, 5);
  fenceRailGeo.rotateZ(Math.PI / 2);

  function makeSplitRailFence(x1, z1, x2, z2) {
    const fenceGroup = new THREE.Group();
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(z2 - z1, x2 - x1);

    const spans = Math.max(1, Math.round(len / 3.4));
    const step = len / spans;
    for (let i = 0; i <= spans; i++) {
      const px = Math.cos(angle) * (i * step);
      const pz = Math.sin(angle) * (i * step);
      const post = new THREE.Mesh(fencePostGeo, fencePostMat);
      post.position.set(px, 0.65, pz);
      post.rotation.y = rng() * 0.4;
      post.castShadow = true;
      fenceGroup.add(post);

      if (i < spans) {
        const mx = px + (Math.cos(angle) * step) / 2;
        const mz = pz + (Math.sin(angle) * step) / 2;
        const rail1 = new THREE.Mesh(fenceRailGeo, fenceRailMat);
        rail1.position.set(mx, 0.52, mz);
        rail1.rotation.y = angle;
        rail1.scale.x = step / 3.4;
        rail1.castShadow = true;
        fenceGroup.add(rail1);

        const rail2 = new THREE.Mesh(fenceRailGeo, fenceRailMat);
        rail2.position.set(mx, 0.98, mz);
        rail2.rotation.y = angle;
        rail2.scale.x = step / 3.4;
        rail2.castShadow = true;
        fenceGroup.add(rail2);
      }
    }
    fenceGroup.position.set(x1, 0, z1);
    courseGroups.maple.add(fenceGroup);
  }

  // Place split-rail cedar fences at Maple Hill (driveway, hole 1, hole 8, barn)
  makeSplitRailFence(-45, 145, -75, 145);
  makeSplitRailFence(12, 178, 38, 178);
  makeSplitRailFence(-22, 150, 16, 150);

  // Maple Hill Inlaid Fairway Distance Markers (shared geos & mats)
  const discMarkerRimMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.6, roughness: 0.35 });
  const discMarkerBaseGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.05, 12);
  const discMarkerInlayGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.06, 12);
  const discMarkerCapMats = new Map();
  function makeFairwayDiscMarker(x, z, labelColor = 0xe67e22) {
    let capMat = discMarkerCapMats.get(labelColor);
    if (!capMat) {
      capMat = new THREE.MeshStandardMaterial({ color: labelColor, roughness: 0.4 });
      discMarkerCapMats.set(labelColor, capMat);
    }
    const marker = new THREE.Group();
    const base = new THREE.Mesh(discMarkerBaseGeo, discMarkerRimMat);
    base.position.y = 0.025;
    marker.add(base);
    const inlay = new THREE.Mesh(discMarkerInlayGeo, capMat);
    inlay.position.y = 0.032;
    marker.add(inlay);
    marker.position.set(x, 0, z);
    courseGroups.maple.add(marker);
  }

  // Fairway markers along Maple Hill signature holes
  makeFairwayDiscMarker(-60, 200, 0x3498db); // Hole 1: 300 FT (Blue)
  makeFairwayDiscMarker(-68, 230, 0xe67e22); // Hole 1: 200 FT (Orange)
  makeFairwayDiscMarker(8, 250, 0x3498db);  // Hole 8: 300 FT
  makeFairwayDiscMarker(14, 215, 0xe67e22); // Hole 8: 200 FT
  makeFairwayDiscMarker(-3, 235, 0x3498db);  // Hole 9: 300 FT
  makeFairwayDiscMarker(-2, 195, 0xe67e22); // Hole 9: 200 FT

  // Fall Foliage Drifts (Instanced Autumn Maple Leaves — zero uninitialized origin slots)
  const leafGeo = new THREE.PlaneGeometry(0.22, 0.22);
  leafGeo.rotateX(-Math.PI / 2);
  const leafCount = 180;
  const leafMat = new THREE.MeshStandardMaterial({
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafColors = [0xc0392b, 0xd35400, 0xe67e22, 0xf39c12, 0x962d00, 0x8b0000];
  const dummyLeaf = new THREE.Object3D();
  const leafColorObj = new THREE.Color();
  let leafPlaced = 0;
  for (let i = 0; i < leafCount; i++) {
    const lx = -110 + rng() * 210;
    const lz = 150 + rng() * 240;
    if (isInWater(lx, lz)) continue;
    dummyLeaf.position.set(lx, 0.025 + rng() * 0.035, lz);
    dummyLeaf.rotation.y = rng() * Math.PI * 2;
    dummyLeaf.rotation.x = (rng() - 0.5) * 0.18;
    dummyLeaf.rotation.z = (rng() - 0.5) * 0.18;
    const sc = 0.75 + rng() * 0.75;
    dummyLeaf.scale.set(sc, sc, sc);
    dummyLeaf.updateMatrix();
    leafMesh.setMatrixAt(leafPlaced, dummyLeaf.matrix);
    leafColorObj.setHex(leafColors[Math.floor(rng() * leafColors.length)]);
    leafMesh.setColorAt(leafPlaced, leafColorObj);
    leafPlaced++;
  }
  leafMesh.count = leafPlaced;
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
  leafMesh.computeBoundingSphere();
  courseGroups.maple.add(leafMesh);

  // Championship Pennant Gallery Banners (hoisted shared mats & geos)
  const galPostGeo = new THREE.CylinderGeometry(0.03, 0.035, 1.05, 6);
  const galRopeUnitGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4);
  galRopeUnitGeo.rotateZ(Math.PI / 2);
  const galPostMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.5 });
  const galRopeMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.8 });
  const galPMats = [
    new THREE.MeshStandardMaterial({ color: 0x1d3557, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xe63946, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xf4a261, side: THREE.DoubleSide }),
  ];
  const galPennantGeo = new THREE.BufferGeometry();
  galPennantGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.12, 0, 0, 0.12, 0, 0, 0, -0.26, 0]), 3));
  galPennantGeo.computeVertexNormals();

  function makeChampionshipGalleryRope(x1, z1, x2, z2) {
    const bannerGroup = new THREE.Group();
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(z2 - z1, x2 - x1);

    const postStep = 4.0;
    const postCount = Math.max(1, Math.round(len / postStep));
    const actualStep = len / postCount;

    for (let i = 0; i <= postCount; i++) {
      const px = Math.cos(angle) * (i * actualStep);
      const pz = Math.sin(angle) * (i * actualStep);
      const post = new THREE.Mesh(galPostGeo, galPostMat);
      post.position.set(px, 0.5, pz);
      bannerGroup.add(post);

      if (i < postCount) {
        const segLen = actualStep;
        const rope = new THREE.Mesh(galRopeUnitGeo, galRopeMat);
        rope.scale.x = segLen;
        const mx = px + (Math.cos(angle) * segLen) / 2;
        const mz = pz + (Math.sin(angle) * segLen) / 2;
        rope.position.set(mx, 0.95, mz);
        rope.rotation.y = angle;
        bannerGroup.add(rope);

        for (let p = 0; p < 3; p++) {
          const frac = (p + 0.5) / 3;
          const ppx = px + Math.cos(angle) * segLen * frac;
          const ppz = pz + Math.sin(angle) * segLen * frac;
          const pennant = new THREE.Mesh(galPennantGeo, galPMats[(i * 3 + p) % galPMats.length]);
          pennant.position.set(ppx, 0.94, ppz);
          pennant.rotation.y = angle + (rng() - 0.5) * 0.25;
          pennant.rotation.z = (rng() - 0.5) * 0.12;
          bannerGroup.add(pennant);
        }
      }
    }
    bannerGroup.position.set(x1, 0, z1);
    courseGroups.maple.add(bannerGroup);
  }

  // Framing the spectator gallery behind Hole 9 green
  makeChampionshipGalleryRope(-16, 164, -16, 185);
  makeChampionshipGalleryRope(16, 164, 16, 185);

  // =========================================================================
  // Base Camp Moab (Moab, Utah) — z: [475, 880]
  // Navajo Sandstone Mesas, Natural Arch, Slickrock Pedestal, Cathedral Spires,
  // Slot-Canyon Rock Fins, Hoodoos, Utah Junipers, Cacti, Sagebrush & Hawks
  // =========================================================================

  const rockStrataMats = [
    mats.kayentaDark,
    mats.wingateSienna,
    mats.navajoRed,
    mats.entradaOchre,
  ];
  const moabLandmarkKeepouts = [];

  function isClearOfMoabLandmarks(x, z, pad = 0) {
    for (const k of moabLandmarkKeepouts) {
      if (Math.hypot(x - k.x, z - k.z) < k.r + pad) return false;
    }
    return true;
  }

  const moabHolesList = HOLES_BY_COURSE.moab || ALL_HOLES;
  function canPlaceMoabRock(x, z, clearance = 2.5) {
    if (isInWater(x, z) || isOnPavement(x, z)) return false;
    if (!isClearOfMoabLandmarks(x, z, clearance)) return false;
    for (const p of MOAB_POOLS) {
      const dx = (x - p.x) / (p.rx + clearance + 2.5);
      const dz = (z - p.z) / (p.rz + clearance + 2.5);
      if (dx * dx + dz * dz < 1) return false;
    }
    const rTee2 = (15 + clearance) * (15 + clearance);
    const rBas2 = (11.5 + clearance) * (11.5 + clearance);
    const rCor2 = (10 + clearance) * (10 + clearance);
    for (const h of moabHolesList) {
      let dx = x - h.tee[0], dz = z - h.tee[2];
      if (dx * dx + dz * dz < rTee2) return false;
      dx = x - h.basket[0]; dz = z - h.basket[2];
      if (dx * dx + dz * dz < rBas2) return false;
      if (h.corner) {
        dx = x - h.corner[0]; dz = z - h.corner[2];
        if (dx * dx + dz * dz < rCor2) return false;
      }
      const pts = h._pts || (h._pts = holePath(h));
      const lim2 = (h.fairway + 3.5 + clearance) ** 2;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegSq(x, z, pts[i][0], pts[i][2], pts[i + 1][0], pts[i + 1][2]).d2 < lim2) return false;
      }
    }
    return true;
  }

  // Watertight radially-craggy sandstone cliff geometry with flat horizontal top/bottom bedding planes
  function makeCraggyStrataGeo(rTop, rBot, height, radialSegs = 14, seed = 1.0, crag = 0.16) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.001) {
        const th = Math.atan2(vz, vx);
        const harmonic =
          Math.sin(th * 3 + seed) * 0.48 +
          Math.cos(th * 5 - seed * 1.7) * 0.32 +
          Math.sin(th * 7 + seed * 2.3 + vy * 0.25) * 0.20;
        const factor = 1 + harmonic * crag;
        pos.setX(i, vx * factor);
        pos.setZ(i, vz * factor);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function makeSandstoneMesa(baseR, totalH, tiers = 4, seed = 1.0, castShadows = true) {
    const mesa = new THREE.Group();
    let curY = 0;
    let curR = baseR;

    for (let t = 0; t < tiers; t++) {
      const frac = t === 0 ? 0.30 : (0.70 / (tiers - 1));
      const tierH = totalH * frac;
      const topR = t === 0 ? curR * 0.76 : curR * (0.84 + (t % 2) * 0.06);
      const geo = makeCraggyStrataGeo(
        topR,
        curR,
        tierH,
        12,
        seed + t * 2.1,
        t === 0 ? 0.18 : 0.14
      );
      const mat = rockStrataMats[(t + Math.floor(seed)) % rockStrataMats.length];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = curY + tierH * 0.5;
      mesh.castShadow = castShadows;
      mesh.receiveShadow = castShadows;
      mesa.add(mesh);

      // Stepped caprock ledge overhang between strata
      if (t > 0 && t < tiers - 1) {
        const ledgeGeo = makeCraggyStrataGeo(
          topR * 1.05,
          topR * 1.02,
          Math.min(0.65, tierH * 0.16),
          12,
          seed + t * 3.4,
          0.12
        );
        const ledge = new THREE.Mesh(ledgeGeo, mats.entradaOchre);
        ledge.position.y = curY + tierH;
        ledge.castShadow = castShadows;
        ledge.receiveShadow = castShadows;
        mesa.add(ledge);
      }

      curY += tierH * 0.96;
      curR = topR * 0.90;
    }
    return mesa;
  }

  function makeCathedralSpire(baseR, totalH, seed = 1.0) {
    const spire = new THREE.Group();
    // Fluted talus skirt
    const skirtH = totalH * 0.26;
    const skirt = new THREE.Mesh(
      makeCraggyStrataGeo(baseR * 0.62, baseR * 1.12, skirtH, 14, seed, 0.18),
      mats.kayentaDark
    );
    skirt.position.y = skirtH * 0.5;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    spire.add(skirt);

    // Vertical Wingate / Navajo monolith shaft
    const shaftH = totalH * 0.56;
    const shaft = new THREE.Mesh(
      makeCraggyStrataGeo(baseR * 0.38, baseR * 0.58, shaftH, 12, seed + 1.9, 0.16),
      mats.wingateSienna
    );
    shaft.position.y = skirtH * 0.92 + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    spire.add(shaft);

    // Upper Navajo pinnacle & ochre caprock turret
    const topH = totalH * 0.24;
    const pinnacle = new THREE.Mesh(
      makeCraggyStrataGeo(baseR * 0.24, baseR * 0.39, topH, 11, seed + 3.7, 0.15),
      mats.navajoRed
    );
    pinnacle.position.y = skirtH * 0.92 + shaftH * 0.94 + topH * 0.5;
    pinnacle.castShadow = true;
    pinnacle.receiveShadow = true;
    spire.add(pinnacle);

    const cap = new THREE.Mesh(
      makeCraggyStrataGeo(baseR * 0.27, baseR * 0.23, 0.85, 10, seed + 5.1, 0.12),
      mats.entradaOchre
    );
    cap.position.y = skirtH * 0.92 + shaftH * 0.94 + topH;
    cap.castShadow = true;
    spire.add(cap);

    // Secondary side needle buttress
    const sideH = totalH * 0.58;
    const sideNeedle = new THREE.Mesh(
      makeCraggyStrataGeo(baseR * 0.18, baseR * 0.36, sideH, 10, seed + 6.4, 0.16),
      mats.navajoRed
    );
    sideNeedle.position.set(baseR * 0.46, sideH * 0.48, baseR * 0.15);
    sideNeedle.castShadow = true;
    sideNeedle.receiveShadow = true;
    spire.add(sideNeedle);

    return spire;
  }

  function makeNaturalArch(seed = 2.4) {
    const archGroup = new THREE.Group();
    // Clear opening: >= 16.4m wide horizontally (pillars centered at x = +-9.6m)
    // and >= 10.2m clear height at the crown so tee & approach drives soar cleanly through!
    for (const side of [-1, 1]) {
      const px = side * 9.6;
      // Flared outer talus plinth (shifted slightly outward so inner floor opening >= 16.4m)
      const plinth = new THREE.Mesh(
        makeCraggyStrataGeo(1.65, 2.25, 2.4, 12, seed + side, 0.14),
        mats.kayentaDark
      );
      plinth.position.set(px + side * 0.45, 1.2, 0);
      plinth.scale.set(1.0, 1.0, 1.35);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      archGroup.add(plinth);

      // Main sandstone buttress pillar
      const shaft = new THREE.Mesh(
        makeCraggyStrataGeo(1.38, 1.62, 5.8, 12, seed + side * 2.3, 0.13),
        mats.wingateSienna
      );
      shaft.position.set(px, 4.6, 0);
      shaft.scale.set(1.0, 1.0, 1.25);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      archGroup.add(shaft);

      // Outer abutment shoulder rock mass (strictly on outer side away from window)
      const shoulder = new THREE.Mesh(
        makeCraggyStrataGeo(1.4, 2.3, 4.4, 10, seed + side * 3.8, 0.16),
        mats.navajoRed
      );
      shoulder.position.set(px + side * 2.1, 2.2, (side > 0 ? 0.3 : -0.3));
      shoulder.castShadow = true;
      shoulder.receiveShadow = true;
      archGroup.add(shoulder);
    }

    // Sweeping parabolic Navajo Sandstone sky-bridge span (19 sculpted voussoir blocks)
    const spanSegs = 19;
    const halfSpan = 9.6;
    const springY = 5.4;
    const crownRise = 5.9; // Centerline y = 11.3m -> underside clear crown height ~ 10.45m (> 9m!)

    for (let i = 0; i < spanSegs; i++) {
      const u = -1 + (2 * i) / (spanSegs - 1);
      const x = u * halfSpan;
      const y = springY + (1 - u * u) * crownRise;
      const slope = (-2 * u * crownRise) / halfSpan;
      const tangAngle = Math.atan2(slope, 1);

      const segLen = 1.48 + Math.abs(u) * 0.25;
      const segThick = 1.55 + Math.abs(u) * 0.45;
      const segDepth = 2.05 + Math.abs(u) * 0.75;

      const blockGeo = new THREE.BoxGeometry(segLen, segThick, segDepth, 2, 2, 2);
      const bPos = blockGeo.attributes.position;
      for (let v = 0; v < bPos.count; v++) {
        const bx = bPos.getX(v);
        const by = bPos.getY(v);
        const bz = bPos.getZ(v);
        const n = Math.sin(bx * 2.3 + bz * 1.9 + i) * 0.08;
        bPos.setY(v, by + n);
        bPos.setZ(v, bz * (0.92 + 0.08 * Math.cos(by * 1.7 + i)));
      }
      blockGeo.computeVertexNormals();

      const mat = i % 3 === 0 ? mats.entradaOchre : mats.navajoRed;
      const voussoir = new THREE.Mesh(blockGeo, mat);
      voussoir.position.set(x, y, Math.sin(u * Math.PI) * 0.18);
      voussoir.rotation.z = tangAngle;
      voussoir.castShadow = true;
      voussoir.receiveShadow = true;
      archGroup.add(voussoir);

      // Eroded caprock spine ridge along upper arch back
      if (i > 1 && i < spanSegs - 2) {
        const crest = new THREE.Mesh(
          new THREE.BoxGeometry(segLen * 0.92, 0.36, segDepth * 0.68),
          mats.entradaOchre
        );
        crest.position.set(x, y + segThick * 0.52, Math.sin(u * Math.PI) * 0.18);
        crest.rotation.z = tangAngle;
        crest.castShadow = true;
        archGroup.add(crest);
      }
    }

    return archGroup;
  }

  function makeSlickrockPedestal(topY = 1.65, approachYaw = 0) {
    const ped = new THREE.Group();
    const h1 = topY * 0.38;
    const h2 = topY * 0.70;
    const h3 = topY;

    // Tier 1: Wide slickrock base slab
    const tier1 = new THREE.Mesh(
      makeCraggyStrataGeo(3.15, 3.65, h1, 14, 1.4, 0.13),
      mats.kayentaDark
    );
    tier1.position.y = h1 * 0.5;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    ped.add(tier1);

    // Tier 2: Mid Wingate sandstone ledge
    const tier2 = new THREE.Mesh(
      makeCraggyStrataGeo(2.35, 2.72, h2, 13, 3.1, 0.12),
      mats.wingateSienna
    );
    tier2.position.set(0.12, h2 * 0.5, -0.08);
    tier2.castShadow = true;
    tier2.receiveShadow = true;
    ped.add(tier2);

    // Tier 3: Flat-topped summit slickrock turret sitting flush at y = topY
    const tier3 = new THREE.Mesh(
      makeCraggyStrataGeo(1.62, 1.95, h3, 12, 5.2, 0.10),
      mats.navajoRed
    );
    tier3.position.y = h3 * 0.5;
    tier3.castShadow = true;
    tier3.receiveShadow = true;
    ped.add(tier3);

    // Natural stepped sandstone ledges leading up the approach face
    const stepGroup = new THREE.Group();
    for (let s = 0; s < 4; s++) {
      const sh = topY * ((s + 1) / 5);
      const distOut = 3.45 - s * 0.52;
      const stepSlab = new THREE.Mesh(
        new THREE.BoxGeometry(1.35 - s * 0.1, sh, 0.72),
        s % 2 === 0 ? mats.entradaOchre : mats.navajoRed
      );
      stepSlab.position.set((s - 1.5) * 0.16, sh * 0.5, -distOut);
      stepSlab.rotation.y = (s - 1.5) * 0.08;
      stepSlab.castShadow = true;
      stepSlab.receiveShadow = true;
      stepGroup.add(stepSlab);
    }
    stepGroup.rotation.y = approachYaw;
    ped.add(stepGroup);

    return ped;
  }

  function makeHoodoo(scale = 1.0, seed = 1.0) {
    const g = new THREE.Group();
    const baseH = 1.2 * scale;
    const stemH = 2.3 * scale;
    const capH = 0.72 * scale;

    const base = new THREE.Mesh(
      makeCraggyStrataGeo(0.75 * scale, 1.25 * scale, baseH, 10, seed, 0.16),
      mats.kayentaDark
    );
    base.position.y = baseH * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const stem = new THREE.Mesh(
      makeCraggyStrataGeo(0.46 * scale, 0.68 * scale, stemH, 10, seed + 1.8, 0.18),
      mats.wingateSienna
    );
    stem.position.y = baseH * 0.9 + stemH * 0.5;
    stem.castShadow = true;
    stem.receiveShadow = true;
    g.add(stem);

    const neck = new THREE.Mesh(
      makeCraggyStrataGeo(0.36 * scale, 0.44 * scale, 0.45 * scale, 9, seed + 3.1, 0.12),
      mats.entradaOchre
    );
    neck.position.y = baseH * 0.9 + stemH * 0.94 + 0.2 * scale;
    neck.castShadow = true;
    g.add(neck);

    const cap = new THREE.Mesh(
      makeCraggyStrataGeo(0.95 * scale, 0.72 * scale, capH, 10, seed + 4.5, 0.15),
      mats.navajoRed
    );
    cap.position.set(0.06 * scale, baseH * 0.9 + stemH + capH * 0.55, 0);
    cap.rotation.z = 0.06;
    cap.castShadow = true;
    cap.receiveShadow = true;
    g.add(cap);

    g.userData.totalH = baseH + stemH + capH;
    g.userData.baseR = 0.95 * scale;
    return g;
  }

  function makeRockFin(length = 8.0, height = 5.5, thickness = 1.9, seed = 1.0) {
    const fin = new THREE.Group();
    const segs = 3;
    for (let i = 0; i < segs; i++) {
      const t = (i / (segs - 1)) - 0.5;
      const segH = height * (i === 1 ? 1.0 : 0.78);
      const block = new THREE.Mesh(
        makeCraggyStrataGeo(thickness * 0.42, thickness * 0.62, segH, 10, seed + i * 1.7, 0.15),
        rockStrataMats[(i + 1) % rockStrataMats.length]
      );
      block.scale.set(1.0, 1.0, (length / segs) / (thickness * 0.82));
      block.position.set((i - 1) * 0.14, segH * 0.5, t * length * 0.68);
      block.castShadow = true;
      block.receiveShadow = true;
      fin.add(block);
    }
    return fin;
  }

  // Build Dynamic Moab Landmarks from ALL_HOLES
  const moabHoles = ALL_HOLES.filter((h) => h.theme === 'moab');
  for (const h of moabHoles) {
    if (h.landmark === 'arch') {
      const from = h.corner || h.tee;
      const to = h.basket;
      const dx = to[0] - from[0];
      const dz = to[2] - from[2];
      const archX = from[0] + dx * 0.62;
      const archZ = from[2] + dz * 0.62;
      const archYaw = Math.atan2(dx, dz);

      const arch = makeNaturalArch(h.num * 1.7 + 1.3);
      arch.position.set(archX, 0, archZ);
      arch.rotation.y = archYaw;
      courseGroups.moab.add(arch);

      // Register colliders ONLY on left & right stone pillar bases (+-9.5m from fairway center)
      const rx = Math.cos(archYaw);
      const rz = -Math.sin(archYaw);
      pushCollider('moab', { x: archX - rx * 9.5, z: archZ - rz * 9.5, r: 1.45, h: 10.6, canopyR: 0 });
      pushCollider('moab', { x: archX + rx * 9.5, z: archZ + rz * 9.5, r: 1.45, h: 10.6, canopyR: 0 });
      moabLandmarkKeepouts.push({ x: archX, z: archZ, r: 16.0 });
    } else if (h.landmark === 'pedestal') {
      const from = h.corner || h.tee;
      const dx = h.basket[0] - from[0];
      const dz = h.basket[2] - from[2];
      const len = Math.hypot(dx, dz) || 1;
      const fx = dx / len;
      const fz = dz / len;
      const approachYaw = Math.atan2(dx, dz);
      const pedX = h.basket[0] + fx * 6.5;
      const pedZ = h.basket[2] + fz * 6.5;
      const topY = 1.95;
      const pedestal = makeSlickrockPedestal(topY, approachYaw);
      pedestal.position.set(pedX, 0, pedZ);
      courseGroups.moab.add(pedestal);

      pushCollider('moab', {
        x: pedX,
        z: pedZ,
        r: 2.4,
        h: topY,
        canopyR: 0,
      });
      moabLandmarkKeepouts.push({ x: pedX, z: pedZ, r: 8.5 });
    } else if (h.landmark === 'butte') {
      const prior = h.corner || h.tee;
      const dx = h.basket[0] - prior[0];
      const dz = h.basket[2] - prior[2];
      const len = Math.hypot(dx, dz) || 1;
      const fx = dx / len;
      const fz = dz / len;
      const rx = -fz;
      const rz = fx;

      // Twin Cathedral Red-Rock Spires 22m behind Hole 9 basket along approach vector
      const backX = h.basket[0] + fx * 22;
      const backZ = h.basket[2] + fz * 22;

      const leftSpirePos = [backX - rx * 11.0, backZ - rz * 11.0];
      const rightSpirePos = [backX + rx * 11.0, backZ + rz * 11.0];

      const leftSpire = makeCathedralSpire(6.4, 27.5, 2.2);
      leftSpire.position.set(leftSpirePos[0], 0, leftSpirePos[1]);
      leftSpire.rotation.y = 0.6;
      courseGroups.moab.add(leftSpire);
      pushCollider('moab', { x: leftSpirePos[0], z: leftSpirePos[1], r: 4.8, h: 27.0, canopyR: 0 });
      moabLandmarkKeepouts.push({ x: leftSpirePos[0], z: leftSpirePos[1], r: 10.0 });

      const rightSpire = makeCathedralSpire(5.8, 23.5, 4.9);
      rightSpire.position.set(rightSpirePos[0], 0, rightSpirePos[1]);
      rightSpire.rotation.y = -1.1;
      courseGroups.moab.add(rightSpire);
      pushCollider('moab', { x: rightSpirePos[0], z: rightSpirePos[1], r: 4.4, h: 23.0, canopyR: 0 });
      moabLandmarkKeepouts.push({ x: rightSpirePos[0], z: rightSpirePos[1], r: 9.5 });
    } else if (h.fairway <= 6.8) {
      // Twin parallel slot-canyon red-rock fins framing tight Moab needle holes
      const from = h.corner || h.tee;
      const dx = h.basket[0] - from[0];
      const dz = h.basket[2] - from[2];
      const segYaw = Math.atan2(dx, dz);
      const rx = Math.cos(segYaw);
      const rz = -Math.sin(segYaw);
      const midX = from[0] + dx * 0.48;
      const midZ = from[2] + dz * 0.48;
      const offset = h.fairway + 3.4;
      for (const side of [-1, 1]) {
        const fx = midX + rx * offset * side;
        const fz = midZ + rz * offset * side;
        const fin = makeRockFin(11.0, 6.8, 2.0, h.num * 2.1 + side);
        fin.position.set(fx, 0, fz);
        fin.rotation.y = segYaw;
        courseGroups.moab.add(fin);
        for (const s of [-0.3, 0, 0.3]) {
          pushCollider('moab', {
            x: fx + Math.sin(segYaw) * 11.0 * s,
            z: fz + Math.cos(segYaw) * 11.0 * s,
            r: 1.25,
            h: 6.8,
            canopyR: 0,
          });
        }
        moabLandmarkKeepouts.push({ x: fx, z: fz, r: 6.5 });
      }
    }
  }

  function plantJuniper(x, z, scale = 0.95) {
    const tree = makeUtahJuniper(rng, scale, mats);
    tree.position.set(x, 0, z);
    courseGroups.moab.add(tree);
    pushCollider('moab', {
      x,
      z,
      r: tree.userData.trunkR,
      h: tree.userData.trunkH,
      canopyR: tree.userData.trunkR * 3.1,
    });
  }

  // Towering Navajo Sandstone Mesas & Cathedral Buttes framing Moab perimeter
  // 1) Monumental outer canyon rim amphitheater (beyond playable boundary — no shadow casting needed)
  const outerRimSpecs = [
    [-205, 515, 22, 36], [-212, 590, 26, 44], [-198, 668, 20, 32], [-215, 745, 28, 48], [-195, 825, 24, 40],
    [204, 520, 24, 38], [215, 600, 27, 46], [198, 682, 21, 34], [212, 762, 26, 44], [196, 835, 23, 38],
    [-135, 878, 26, 42], [-52, 886, 30, 50], [38, 884, 28, 46], [128, 876, 25, 40],
  ];
  outerRimSpecs.forEach(([mx, mz, mr, mh], idx) => {
    const mesa = makeSandstoneMesa(mr, mh, 4 + (idx % 2), idx * 1.9 + 0.7, false);
    mesa.position.set(mx, 0, mz);
    mesa.rotation.y = idx * 0.85;
    courseGroups.moab.add(mesa);
  });

  // 2) In-park perimeter stepped Navajo Mesas & Buttes (x: [-165, 165], z: [485, 855])
  const perimeterMesaCandidates = [
    [-152, 498, 9.5, 16], [-156, 558, 10.5, 19], [-150, 625, 9.0, 15],
    [-155, 695, 11.0, 21], [-152, 768, 10.0, 18], [-146, 836, 11.5, 22],
    [152, 504, 10.0, 17], [156, 568, 11.0, 20], [150, 638, 9.5, 16],
    [155, 708, 10.5, 19], [152, 780, 11.0, 21], [144, 840, 10.5, 18],
    [-75, 846, 9.5, 16], [78, 846, 9.5, 17], [-92, 490, 8.5, 14], [92, 490, 8.5, 14],
  ];
  perimeterMesaCandidates.forEach(([mx, mz, mr, mh], idx) => {
    if (!canPlaceMoabRock(mx, mz, mr + 2.5)) return;
    const mesa = makeSandstoneMesa(mr, mh, 4, idx * 2.3 + 3.1, true);
    mesa.position.set(mx, 0, mz);
    mesa.rotation.y = rng() * Math.PI * 2;
    courseGroups.moab.add(mesa);
    pushCollider('moab', { x: mx, z: mz, r: mr * 0.86, h: mh, canopyR: 0 });
  });

  // 3) Slot-Canyon Sandstone Rock Fins, Eroded Hoodoos, & Red Boulders
  for (let i = 0; i < 12; i++) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const fx = -142 + rng() * 284;
      const fz = 496 + rng() * 344;
      if (!canPlaceMoabRock(fx, fz, 5.5)) continue;
      const len = 6.5 + rng() * 4.0;
      const finH = 4.2 + rng() * 3.2;
      const fin = makeRockFin(len, finH, 1.8 + rng() * 0.6, i * 2.7 + 1.1);
      const yaw = rng() * Math.PI;
      fin.position.set(fx, 0, fz);
      fin.rotation.y = yaw;
      courseGroups.moab.add(fin);
      for (const s of [-0.32, 0, 0.32]) {
        pushCollider('moab', {
          x: fx + Math.sin(yaw) * len * s,
          z: fz + Math.cos(yaw) * len * s,
          r: 1.2,
          h: finH,
          canopyR: 0,
        });
      }
      break;
    }
  }

  for (let i = 0; i < 16; i++) {
    for (let attempt = 0; attempt < 14; attempt++) {
      const hx = -144 + rng() * 288;
      const hz = 495 + rng() * 346;
      if (!canPlaceMoabRock(hx, hz, 2.8)) continue;
      const sc = 0.82 + rng() * 0.55;
      const hoodoo = makeHoodoo(sc, i * 1.9 + 0.5);
      hoodoo.position.set(hx, 0, hz);
      hoodoo.rotation.y = rng() * Math.PI * 2;
      courseGroups.moab.add(hoodoo);
      pushCollider('moab', {
        x: hx,
        z: hz,
        r: hoodoo.userData.baseR * 0.85,
        h: hoodoo.userData.totalH,
        canopyR: 0,
      });
      break;
    }
  }

  for (let i = 0; i < 38; i++) {
    const bx = -148 + rng() * 296;
    const bz = 492 + rng() * 352;
    const bs = 0.75 + rng() * 1.35;
    if (!canPlaceMoabRock(bx, bz, bs + 1.5)) continue;
    const rockMat = rockStrataMats[i % rockStrataMats.length];
    const boulder = new THREE.Mesh(sharedDodeca, rockMat);
    boulder.scale.set(bs * 1.15, bs * (0.62 + rng() * 0.25), bs * 0.92);
    boulder.position.set(bx, bs * 0.32, bz);
    boulder.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    courseGroups.moab.add(boulder);
    pushCollider('moab', { x: bx, z: bz, r: bs * 0.82, h: bs * 0.75, canopyR: 0 });
  }

  // 4) Moab Desert Flora: Utah Junipers, Prickly-Pear & Barrel Cacti, Silver Sagebrush & Desert Grass
  for (let i = 0; i < 175; i++) {
    const jx = -150 + rng() * 300;
    const jz = 488 + rng() * 356;
    if (!canPlaceTree(jx, jz, moabHolesList) || !isClearOfMoabLandmarks(jx, jz, 2.5)) continue;
    plantJuniper(jx, jz, 0.72 + rng() * 0.58);
  }

  const cactusJadeMat = new THREE.MeshStandardMaterial({ color: 0x4b743e, roughness: 0.78 });
  const cactusRibMat = new THREE.MeshStandardMaterial({ color: 0x3e6634, roughness: 0.82 });
  const bloomMagentaMat = new THREE.MeshStandardMaterial({ color: 0xe63976, roughness: 0.52 });
  const bloomGoldMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.52 });
  const padCladodeGeo = new THREE.SphereGeometry(0.24, 7, 5);
  padCladodeGeo.scale(1.0, 1.35, 0.30);
  const cactusBloomGeo = new THREE.ConeGeometry(0.065, 0.11, 5);
  cactusBloomGeo.rotateX(Math.PI);
  const barrelCactusGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.56, 8);

  function plantPricklyPear(x, z, scale = 1.0) {
    const c = new THREE.Group();
    const bloomMat = rng() > 0.42 ? bloomMagentaMat : bloomGoldMat;
    const basePads = 3 + Math.floor(rng() * 2);
    for (let p = 0; p < basePads; p++) {
      const ang = (p / basePads) * Math.PI * 2 + rng() * 0.4;
      const pad1 = new THREE.Mesh(padCladodeGeo, cactusJadeMat);
      pad1.position.set(Math.cos(ang) * 0.16, 0.26, Math.sin(ang) * 0.16);
      pad1.rotation.y = ang + Math.PI * 0.5;
      pad1.rotation.x = 0.28;
      c.add(pad1);

      const pad2 = new THREE.Mesh(padCladodeGeo, cactusJadeMat);
      pad2.scale.setScalar(0.8);
      pad2.position.set(Math.cos(ang) * 0.28, 0.56, Math.sin(ang) * 0.28);
      pad2.rotation.y = ang + (rng() - 0.5) * 0.8;
      pad2.rotation.z = (rng() - 0.5) * 0.45;
      c.add(pad2);

      if (rng() < 0.75) {
        const bl = new THREE.Mesh(cactusBloomGeo, bloomMat);
        bl.position.set(Math.cos(ang) * 0.28, 0.82, Math.sin(ang) * 0.28);
        c.add(bl);
      }
    }
    c.position.set(x, 0, z);
    c.scale.setScalar(scale);
    courseGroups.moab.add(c);
  }

  function plantBarrelCactus(x, z, scale = 1.0) {
    const c = new THREE.Group();
    const body = new THREE.Mesh(barrelCactusGeo, cactusRibMat);
    body.position.y = 0.28;
    c.add(body);
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2;
      const bl = new THREE.Mesh(cactusBloomGeo, bloomGoldMat);
      bl.position.set(Math.cos(ang) * 0.08, 0.60, Math.sin(ang) * 0.08);
      c.add(bl);
    }
    c.position.set(x, 0, z);
    c.scale.setScalar(scale);
    courseGroups.moab.add(c);
  }

  for (let i = 0; i < 62; i++) {
    const cx = -144 + rng() * 288;
    const cz = 492 + rng() * 350;
    if (!canPlaceMoabRock(cx, cz, 1.0)) continue;
    if (rng() < 0.64) plantPricklyPear(cx, cz, 0.8 + rng() * 0.5);
    else plantBarrelCactus(cx, cz, 0.85 + rng() * 0.55);
  }

  // Instanced Silver Sagebrush & Desert Bunchgrass Tufts across Base Camp Moab
  const sageGeo = new THREE.DodecahedronGeometry(0.42, 0);
  sageGeo.scale(1.25, 0.68, 1.15);
  sageGeo.translate(0, 0.26, 0);
  const sageMat = new THREE.MeshStandardMaterial({
    color: 0x7e8f76,
    roughness: 0.88,
  });
  applyWindShader(sageMat, 0.07);
  const sageCount = 280;
  const sageMesh = new THREE.InstancedMesh(sageGeo, sageMat, sageCount);
  const dummySage = new THREE.Object3D();
  let sagePlaced = 0;
  for (let attempt = 0; attempt < 2200 && sagePlaced < sageCount; attempt++) {
    const sx = -152 + rng() * 304;
    const sz = 485 + rng() * 365;
    if (!canPlaceTree(sx, sz, moabHolesList) || !isClearOfMoabLandmarks(sx, sz, 1.5)) continue;
    dummySage.position.set(sx, 0, sz);
    dummySage.rotation.y = rng() * Math.PI * 2;
    const sc = 0.65 + rng() * 0.75;
    dummySage.scale.set(sc, sc * (0.85 + rng() * 0.3), sc);
    dummySage.updateMatrix();
    sageMesh.setMatrixAt(sagePlaced++, dummySage.matrix);
  }
  sageMesh.count = sagePlaced;
  sageMesh.instanceMatrix.needsUpdate = true;
  sageMesh.computeBoundingSphere();
  courseGroups.moab.add(sageMesh);

  const desertTuftGeo = new THREE.ConeGeometry(0.22, 0.58, 5);
  desertTuftGeo.translate(0, 0.26, 0);
  const desertTuftMat = new THREE.MeshStandardMaterial({
    color: 0xc29e5e,
    roughness: 0.86,
  });
  applyWindShader(desertTuftMat, 0.14);
  const desertTuftCount = 420;
  const desertTufts = new THREE.InstancedMesh(desertTuftGeo, desertTuftMat, desertTuftCount);
  let dTuftPlaced = 0;
  for (let attempt = 0; attempt < 2800 && dTuftPlaced < desertTuftCount; attempt++) {
    const dx = -154 + rng() * 308;
    const dz = 482 + rng() * 370;
    if (!canPlaceTree(dx, dz, moabHolesList)) continue;
    dummySage.position.set(dx, 0, dz);
    dummySage.rotation.y = rng() * Math.PI * 2;
    dummySage.rotation.z = (rng() - 0.5) * 0.16;
    const sc = 0.7 + rng() * 0.95;
    dummySage.scale.set(sc, sc, sc);
    dummySage.updateMatrix();
    desertTufts.setMatrixAt(dTuftPlaced++, dummySage.matrix);
  }
  desertTufts.count = dTuftPlaced;
  desertTufts.instanceMatrix.needsUpdate = true;
  desertTufts.computeBoundingSphere();
  courseGroups.moab.add(desertTufts);

  // 5) Circling Red-Tailed Canyon Hawks soaring on desert thermals (y ~ 30-38m, z ~ 650)
  const hawkBodyMat = new THREE.MeshStandardMaterial({ color: 0x3d281c, roughness: 0.78 });
  const hawkUnderwingMat = new THREE.MeshStandardMaterial({
    color: 0xd8c3a8,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const hawkTailMat = new THREE.MeshStandardMaterial({
    color: 0xb84624,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const hawkFuseGeo = new THREE.ConeGeometry(0.11, 0.68, 6);
  const hawkTailGeo = new THREE.CircleGeometry(0.24, 6, -Math.PI * 0.72, Math.PI * 0.44);
  const hawkWingGeo = new THREE.PlaneGeometry(0.95, 0.30);

  function makeCanyonHawk() {
    const hawk = new THREE.Group();
    const fuselage = new THREE.Mesh(hawkFuseGeo, hawkBodyMat);
    fuselage.rotation.x = Math.PI / 2;
    hawk.add(fuselage);

    // Iconic fanned rust-red tail
    const tail = new THREE.Mesh(hawkTailGeo, hawkTailMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.01, -0.26);
    hawk.add(tail);

    const wingL = new THREE.Group();
    const wingPanelL = new THREE.Mesh(hawkWingGeo, hawkUnderwingMat);
    wingPanelL.rotation.x = -Math.PI / 2;
    wingPanelL.rotation.z = 0.10;
    wingPanelL.position.set(-0.48, 0.02, 0.02);
    wingL.add(wingPanelL);
    hawk.add(wingL);

    const wingR = new THREE.Group();
    const wingPanelR = new THREE.Mesh(hawkWingGeo, hawkUnderwingMat);
    wingPanelR.rotation.x = -Math.PI / 2;
    wingPanelR.rotation.z = -0.10;
    wingPanelR.position.set(0.48, 0.02, 0.02);
    wingR.add(wingPanelR);
    hawk.add(wingR);

    hawk.scale.setScalar(1.35);
    hawk.userData = { wingL, wingR, noBatch: true };
    return hawk;
  }

  const canyonHawks = [
    { centerX: -22, centerZ: 605, radius: 44, baseY: 32, speed: 0.14, phase: 0.0 },
    { centerX: 28, centerZ: 668, radius: 52, baseY: 36, speed: -0.115, phase: 2.1 },
    { centerX: -8, centerZ: 728, radius: 40, baseY: 34, speed: 0.13, phase: 4.3 },
  ].map((cfg) => {
    const mesh = makeCanyonHawk();
    mesh.position.set(cfg.centerX + cfg.radius, cfg.baseY, cfg.centerZ);
    courseGroups.moab.add(mesh);
    return { ...cfg, mesh };
  });

  // Fairway Border Trees (Maple Hill, Base Camp Moab, & Wooded Courses)
  for (const h of ALL_HOLES) {
    if (h.fairway > 14 || h.region) continue;
    const cid = courseIdForHole(h);
    const localHoles = HOLES_BY_COURSE[cid] || ALL_HOLES;
    const pts = holePath(h);
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][2];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][2];
      const len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const stepSpacing = h.theme === 'moab' ? 9.5 : 6.5;
      const steps = Math.max(4, Math.floor(len / stepSpacing));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const cx = ax + (bx - ax) * t;
        const cz = az + (bz - az) * t;
        const side = h.fairway + (h.theme === 'moab' ? 1.8 + rng() * 2.2 : 1.1 + rng() * 1.4);
        const axp = cx + nx * side;
        const azp = cz + nz * side;
        const bxp = cx - nx * side;
        const bzp = cz - nz * side;
        if (h.theme === 'maple') {
          if (canPlaceTree(axp, azp, localHoles)) {
            if (rng() < 0.58) plantSpruce(axp, azp, 0.8 + rng() * 0.4);
            else plantSugarMaple(axp, azp, 0.82 + rng() * 0.38);
          }
          if (canPlaceTree(bxp, bzp, localHoles)) {
            if (rng() < 0.58) plantSpruce(bxp, bzp, 0.8 + rng() * 0.4);
            else plantSugarMaple(bxp, bzp, 0.82 + rng() * 0.38);
          }
        } else if (h.theme === 'moab') {
          if (canPlaceTree(axp, azp, localHoles) && isClearOfMoabLandmarks(axp, azp, 2.5) && rng() < 0.78) {
            plantJuniper(axp, azp, 0.78 + rng() * 0.42);
          }
          if (canPlaceTree(bxp, bzp, localHoles) && isClearOfMoabLandmarks(bxp, bzp, 2.5) && rng() < 0.78) {
            plantJuniper(bxp, bzp, 0.78 + rng() * 0.42);
          }
        } else {
          if (canPlaceTree(axp, azp, localHoles)) plantTree(axp, azp, h.moss > 0.6, 0.75 + rng() * 0.35, cid);
          if (canPlaceTree(bxp, bzp, localHoles)) plantTree(bxp, bzp, h.moss > 0.6, 0.75 + rng() * 0.35, cid);
        }
      }
    }
  }

  // Wooded Park Boundary Trees & Weathered Logs / Stumps (Pumpkin Hills)
  const pumpkinHoles = HOLES_BY_COURSE.pumpkin || ALL_HOLES;
  const woodedPark = { minX: -140, maxX: 145, minZ: -130, maxZ: 140 };
  for (let i = 0; i < 280; i++) {
    const x = woodedPark.minX + rng() * (woodedPark.maxX - woodedPark.minX);
    const z = woodedPark.minZ + rng() * (woodedPark.maxZ - woodedPark.minZ);
    if (!canPlaceTree(x, z, pumpkinHoles)) continue;

    let mossScore = 0.3;
    for (const h of pumpkinHoles) {
      const dx = x - h.basket[0], dz = z - h.basket[2];
      if (dx * dx + dz * dz < 1600 && h.moss) mossScore = Math.max(mossScore, h.moss);
    }
    const mossy = rng() < mossScore;
    const scale = 0.75 + rng() * 0.7;
    plantTree(x, z, mossy, scale, 'pumpkin');

    // Weathered fallen logs & stumps in deep woods
    if (rng() < 0.12) {
      const log = makeDownedLog(2.5 + rng() * 2.0, 0.22 + rng() * 0.12, mats);
      log.position.set(x + (rng() - 0.5) * 5, 0.02, z + (rng() - 0.5) * 5);
      log.rotation.y = rng() * Math.PI;
      courseGroups.pumpkin.add(log);
    } else if (rng() < 0.10) {
      const stump = makeTreeStump(0.32 + rng() * 0.18, 0.45 + rng() * 0.25, mats);
      stump.position.set(x + (rng() - 0.5) * 4, 0, z + (rng() - 0.5) * 4);
      courseGroups.pumpkin.add(stump);
    }
  }

  // 6. Instanced Crossed Tapered Grass-Blade V-Tufts (kept out of mown fairways & putting greens, no shadow casting)
  function makeGrassTuftGeo() {
    const bw = 0.09; // half-width at base (0.18 full)
    const tw = 0.01; // half-width at tip (0.02 full)
    const h = 0.42;
    const verts = [];
    for (const ang of [0, Math.PI * 0.5]) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const bx0 = -bw * ca, bz0 = -bw * sa;
      const bx1 = bw * ca, bz1 = bw * sa;
      const tx0 = -tw * ca, tz0 = -tw * sa;
      const tx1 = tw * ca, tz1 = tw * sa;
      verts.push(
        bx0, 0, bz0,  bx1, 0, bz1,  tx1, h, tz1,
        bx0, 0, bz0,  tx1, h, tz1,  tx0, h, tz0
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  const grassGeo = makeGrassTuftGeo();
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x467a26,
    side: THREE.DoubleSide,
    roughness: 0.84,
  });
  applyWindShader(grassMat, 0.14);
  const tuftsCount = 950;
  const tufts = new THREE.InstancedMesh(grassGeo, grassMat, tuftsCount);
  const dummy = new THREE.Object3D();
  const tuftCol = new THREE.Color();
  let placed = 0;
  let guard = 0;
  while (placed < tuftsCount && guard < 8000) {
    guard += 1;
    const x = woodedPark.minX + 8 + rng() * (woodedPark.maxX - woodedPark.minX - 16);
    const z = woodedPark.minZ + 8 + rng() * (woodedPark.maxZ - woodedPark.minZ - 16);
    if (isInWater(x, z) || isOnPavement(x, z)) continue;
    let onMown = false;
    for (const h of pumpkinHoles) {
      let dx = x - h.basket[0], dz = z - h.basket[2];
      if (dx * dx + dz * dz < 121.0) { onMown = true; break; }
      dx = x - h.tee[0]; dz = z - h.tee[2];
      if (dx * dx + dz * dz < 30.25) { onMown = true; break; }
      const pts = h._pts || (h._pts = holePath(h));
      const lim2 = (h.fairway * 0.92) ** 2;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegSq(x, z, pts[i][0], pts[i][2], pts[i + 1][0], pts[i + 1][2]).d2 < lim2) { onMown = true; break; }
      }
      if (onMown) break;
    }
    if (onMown) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.y = rng() * Math.PI;
    dummy.rotation.z = (rng() - 0.5) * 0.18;
    dummy.scale.setScalar(0.75 + rng() * 0.75);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);
    tuftCol.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.48 + rng() * 0.14, 0.28 + rng() * 0.10, THREE.SRGBColorSpace);
    tufts.setColorAt(placed, tuftCol);
    placed += 1;
  }
  tufts.count = placed;
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  courseGroups.pumpkin.add(tufts);

  // Wildflower Blooms in the Rough (zero uninitialized origin instances)
  const flowerGeo = new THREE.CircleGeometry(0.09, 6);
  flowerGeo.rotateX(-Math.PI / 2);
  const flowerCount = 380;
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffe244,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });
  applyWindShader(flowerMat, 0.08);
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const dummyFlower = new THREE.Object3D();
  let flowerPlaced = 0;
  for (let i = 0; i < flowerCount; i++) {
    const x = woodedPark.minX + 10 + rng() * (woodedPark.maxX - woodedPark.minX - 20);
    const z = woodedPark.minZ + 10 + rng() * (woodedPark.maxZ - woodedPark.minZ - 20);
    if (isInWater(x, z) || isOnPavement(x, z)) continue;
    dummyFlower.position.set(x, 0.05 + rng() * 0.12, z);
    dummyFlower.rotation.y = rng() * Math.PI;
    dummyFlower.rotation.x = (rng() - 0.5) * 0.2;
    const sc = 0.8 + rng() * 0.8;
    dummyFlower.scale.set(sc, sc, sc);
    dummyFlower.updateMatrix();
    flowerMesh.setMatrixAt(flowerPlaced++, dummyFlower.matrix);
  }
  flowerMesh.count = flowerPlaced;
  flowerMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.computeBoundingSphere();
  courseGroups.pumpkin.add(flowerMesh);

  // Pumpkin Hills Wild Beautyberry & Goldenrod Shrub Patches (no small-bush shadow casting)
  const berryBushGeo = new THREE.SphereGeometry(0.48, 6, 5);
  berryBushGeo.scale(1.2, 0.7, 1.1);
  const berryBushMat = new THREE.MeshStandardMaterial({
    color: 0x3d6622,
    roughness: 0.85,
  });
  applyWindShader(berryBushMat, 0.1);
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0x8e44ad,
    roughness: 0.4,
  });
  const berryGeo = new THREE.DodecahedronGeometry(0.08, 0);

  for (let i = 0; i < 40; i++) {
    const bx = woodedPark.minX + 15 + rng() * (woodedPark.maxX - woodedPark.minX - 30);
    const bz = woodedPark.minZ + 15 + rng() * (woodedPark.maxZ - woodedPark.minZ - 30);
    if (isInWater(bx, bz) || isOnPavement(bx, bz) || !canPlaceTree(bx, bz, pumpkinHoles)) continue;
    const bush = new THREE.Group();
    const foliage = new THREE.Mesh(berryBushGeo, berryBushMat);
    foliage.position.y = 0.32;
    bush.add(foliage);

    for (let b = 0; b < 5; b++) {
      const berry = new THREE.Mesh(berryGeo, berryMat);
      berry.position.set((rng() - 0.5) * 0.55, 0.32 + rng() * 0.28, (rng() - 0.5) * 0.55);
      bush.add(berry);
    }
    bush.position.set(bx, 0, bz);
    bush.scale.setScalar(0.75 + rng() * 0.6);
    courseGroups.pumpkin.add(bush);
  }

  // 7. Floating Airborne Pollen & Desert Dust Motes
  const pollenCount = 180;
  const pollenGeo = new THREE.BufferGeometry();
  const pollenPositions = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    pollenPositions[i * 3] = (rng() - 0.5) * 160;
    pollenPositions[i * 3 + 1] = 0.5 + rng() * 8;
    pollenPositions[i * 3 + 2] = (rng() - 0.5) * 160;
  }
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPositions, 3));
  const pollenMat = new THREE.PointsMaterial({
    color: 0xfff6d0,
    size: 0.12,
    transparent: true,
    opacity: 0.65,
  });
  pollenMatRef = pollenMat;
  const pollenParticles = new THREE.Points(pollenGeo, pollenMat);
  pollenParticles.frustumCulled = false;
  scene.add(pollenParticles);

  // 8. Iridescent Dragonflies Skimming Waters (shared geos/mats, routed per course)
  const dragonflies = [];
  const dfCount = MOAB_POOLS.length > 0 ? 8 : 6;
  const dfBodyGeo = new THREE.CylinderGeometry(0.015, 0.008, 0.18, 5);
  const dfBodyMat = new THREE.MeshStandardMaterial({ color: 0x1892e6, metalness: 0.9, roughness: 0.2 });
  const dfWingGeo = new THREE.PlaneGeometry(0.24, 0.05);
  const dfWingMat = new THREE.MeshBasicMaterial({ color: 0xdaf2ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  for (let i = 0; i < dfCount; i++) {
    const df = new THREE.Group();
    const body = new THREE.Mesh(dfBodyGeo, dfBodyMat);
    body.rotation.x = Math.PI / 2;
    df.add(body);
    const wings = new THREE.Mesh(dfWingGeo, dfWingMat);
    wings.position.set(0, 0.015, 0);
    df.add(wings);
    const [cid, orig] =
      i < 2
        ? ['pumpkin', { x: LAKE.x, z: LAKE.z }]
        : i < 4
        ? ['gargoyle', { x: GARDEN_PONDS[0].x, z: GARDEN_PONDS[0].z }]
        : i < 6
        ? ['maple', { x: MAPLE_HILL_PONDS[0].x, z: MAPLE_HILL_PONDS[0].z }]
        : ['moab', { x: MOAB_POOLS[0].x, z: MOAB_POOLS[0].z }];
    df.userData = {
      originX: orig.x,
      originZ: orig.z,
      phase: i * 1.5,
      wings,
      noBatch: true,
    };
    courseGroups[cid].add(df);
    dragonflies.push(df);
    dragonfliesByCourse[cid].push(df);
  }

  // 9. Distant Biome Horizon Silhouettes (routed to each course so biomes never bleed through fog)
  const moabHazeMat = new THREE.MeshStandardMaterial({ color: 0xa8563c, roughness: 0.96, metalness: 0.0 });
  const moabHorizonGeo = new THREE.CylinderGeometry(0.56, 1, 1, 7);
  const moabHorizonPts = [
    [-285, 510, 48, 56], [-315, 625, 56, 72], [-290, 760, 52, 64], [-260, 885, 48, 58],
    [285, 520, 50, 60], [320, 645, 58, 76], [292, 775, 54, 66], [258, 895, 46, 56],
    [-150, 955, 64, 78], [0, 975, 74, 86], [155, 950, 62, 74],
  ];
  for (const [hx, hz, hr, hh] of moabHorizonPts) {
    const silhouette = new THREE.Mesh(moabHorizonGeo, moabHazeMat);
    silhouette.scale.set(hr, hh, hr);
    silhouette.position.set(hx, hh * 0.48, hz);
    silhouette.rotation.y = (hx + hz) * 0.01;
    courseGroups.moab.add(silhouette);
  }

  const mapleHazeMat = new THREE.MeshStandardMaterial({ color: 0x5d6a84, roughness: 0.96, metalness: 0.0 });
  const hillDomeGeo = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const mapleHorizonPts = [
    [-275, 175, 78, 36], [-310, 275, 92, 46], [-280, 380, 84, 40],
    [275, 185, 80, 38], [315, 285, 96, 48], [282, 385, 82, 42],
  ];
  for (const [hx, hz, hr, hh] of mapleHorizonPts) {
    const hill = new THREE.Mesh(hillDomeGeo, mapleHazeMat);
    hill.scale.set(hr, hh, hr * 1.35);
    hill.position.set(hx, -2, hz);
    courseGroups.maple.add(hill);
  }

  const tropicalHazeMat = new THREE.MeshStandardMaterial({ color: 0x3a6d6a, roughness: 0.96, metalness: 0.0 });
  const peakConeGeo = new THREE.ConeGeometry(1, 1, 7);
  const tropicalHorizonPts = [
    [-275, -245, 58, 72], [-310, -355, 68, 92], [-275, -475, 60, 78],
    [275, -250, 60, 74], [312, -365, 70, 96], [278, -480, 62, 80],
    [-145, -625, 74, 98], [15, -650, 82, 108], [160, -620, 72, 92],
  ];
  for (const [hx, hz, hr, hh] of tropicalHorizonPts) {
    const peak = new THREE.Mesh(peakConeGeo, tropicalHazeMat);
    peak.scale.set(hr, hh, hr);
    peak.position.set(hx, hh * 0.46, hz);
    peak.rotation.y = hx * 0.02;
    courseGroups.gargoyle.add(peak);
  }

  const pumpkinHazeMat = new THREE.MeshStandardMaterial({ color: 0x3e5e44, roughness: 0.96, metalness: 0.0 });
  const pumpkinHorizonPts = [
    [-268, -95, 70, 26], [-295, 5, 82, 32], [-272, 105, 72, 28],
    [268, -90, 72, 28], [298, 12, 84, 34], [270, 108, 70, 26],
  ];
  for (const [hx, hz, hr, hh] of pumpkinHorizonPts) {
    const ridge = new THREE.Mesh(hillDomeGeo, pumpkinHazeMat);
    ridge.scale.set(hr * 0.85, hh, hr * 1.4);
    ridge.position.set(hx, -1.5, hz);
    courseGroups.pumpkin.add(ridge);
  }

  // 10. Biome Ambient Particle Life (routed to their owning course groups)
  // (a) Maple Hill: Gentle drifting golden/crimson falling autumn leaves
  const fallLeafCount = 72;
  const fallLeafGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const fallLeafMat = new THREE.MeshStandardMaterial({
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const fallLeavesMesh = new THREE.InstancedMesh(fallLeafGeo, fallLeafMat, fallLeafCount);
  fallLeavesMesh.frustumCulled = false;
  fallLeavesMesh.userData.noBatch = true;
  const fallLeafData = [];
  const fallLeafPalette = [0xd63622, 0xe87a1a, 0xf2b418, 0xc44816, 0xf6c938];
  const fallLeafCol = new THREE.Color();
  const fallLeafDummy = new THREE.Object3D();
  for (let i = 0; i < fallLeafCount; i++) {
    fallLeafData.push({
      x: -110 + rng() * 210,
      y: 0.8 + rng() * 13.5,
      z: 145 + rng() * 230,
      fallSpeed: 0.55 + rng() * 0.45,
      swayPhase: rng() * Math.PI * 2,
      swayAmp: 0.8 + rng() * 1.1,
      rotSpeed: 1.1 + rng() * 1.4,
      scale: 0.75 + rng() * 0.65,
    });
    fallLeafCol.setHex(fallLeafPalette[i % fallLeafPalette.length]);
    fallLeavesMesh.setColorAt(i, fallLeafCol);
  }
  if (fallLeavesMesh.instanceColor) fallLeavesMesh.instanceColor.needsUpdate = true;
  courseGroups.maple.add(fallLeavesMesh);

  // (b) Pumpkin Hills: Warm golden sun-motes / fireflies bobbing near oaks & lake
  const fireflyCount = 75;
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyBase = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = -95 + rng() * 240;
    const fy = 0.7 + rng() * 4.6;
    const fz = -95 + rng() * 220;
    fireflyBase.push({ x: fx, y: fy, z: fz, phase: rng() * Math.PI * 2, speed: 0.9 + rng() * 0.9 });
    fireflyPos[i * 3] = fx;
    fireflyPos[i * 3 + 1] = fy;
    fireflyPos[i * 3 + 2] = fz;
  }
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xffe478,
    size: 0.24,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  fireflyMatRef = fireflyMat;
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.frustumCulled = false;
  fireflies.userData.noBatch = true;
  courseGroups.pumpkin.add(fireflies);

  // (c) Gargoyle's Garden: Colorful tropical butterflies (4 hoisted shared materials)
  const butterflyColors = [0xff8811, 0x1ea8ff, 0xffd23f, 0xff4d79];
  const butterflyMats = butterflyColors.map((col) => new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
  const butterflyWingGeo = new THREE.PlaneGeometry(0.14, 0.11);
  butterflyWingGeo.translate(0.07, 0, 0);
  const butterflies = [];
  for (let i = 0; i < 12; i++) {
    const bf = new THREE.Group();
    const wMat = butterflyMats[i % butterflyMats.length];
    const wingL = new THREE.Mesh(butterflyWingGeo, wMat);
    wingL.rotation.y = Math.PI;
    const wingR = new THREE.Mesh(butterflyWingGeo, wMat);
    bf.add(wingL);
    bf.add(wingR);
    const ox = -110 + rng() * 215;
    const oz = -435 + rng() * 190;
    bf.position.set(ox, 1.4, oz);
    bf.userData = {
      ox,
      oz,
      radius: 3.2 + rng() * 4.5,
      baseY: 1.0 + rng() * 1.8,
      speed: 0.65 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
      wingL,
      wingR,
      noBatch: true,
    };
    courseGroups.gargoyle.add(bf);
    butterflies.push(bf);
  }

  // 11. Connecting Footpaths Between Holes (routed per course, shared unit plane)
  const trailMats = {
    moab: new THREE.MeshStandardMaterial({
      color: 0xb65a36,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    maple: new THREE.MeshStandardMaterial({
      map: tex.straw,
      color: 0x6e5438,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    tropical: new THREE.MeshStandardMaterial({
      map: tex.straw,
      color: 0x483c2c,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    pumpkin: new THREE.MeshStandardMaterial({
      map: tex.straw,
      color: 0x7c6542,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };
  registerMoabMat(trailMats.moab, 'desertSand', null);

  const trailUnitPlane = new THREE.PlaneGeometry(1.32, 1);
  const courseList = Object.values(COURSE.COURSES || {});
  for (const course of courseList) {
    const holes = course.holes || [];
    if (!holes.length) continue;
    const cid = courseIdForHole(holes[0]);
    const cg = courseGroups[cid];
    for (let i = 0; i < holes.length - 1; i++) {
      const from = holes[i].basket;
      const to = holes[i + 1].tee;
      const dx = to[0] - from[0];
      const dz = to[2] - from[2];
      const totalLen = Math.hypot(dx, dz);
      if (totalLen < 4) continue;
      const theme = holes[i].theme || 'pumpkin';
      const tMat = trailMats[theme] || trailMats.pumpkin;
      const segs = Math.max(2, Math.min(6, Math.round(totalLen / 4.5)));
      const yaw = Math.atan2(dx, dz);
      for (let s = 0; s < segs; s++) {
        const tm = (s + 0.5) / segs;
        const mx = from[0] + dx * tm;
        const mz = from[2] + dz * tm;
        if (isInWater(mx, mz)) continue;
        const segLen = totalLen / segs + 0.25;
        const strip = new THREE.Mesh(trailUnitPlane, tMat);
        strip.scale.set(1, segLen, 1);
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = yaw;
        strip.position.set(mx, 0.011, mz);
        strip.receiveShadow = true;
        cg.add(strip);
      }
    }
  }

  // 11b. Regional courses (Echo Valley, Milo McIver, Turtle Bayou, Brooktrails).
  {
    const rr = mulberry32(0x7e57a1);
    const ZONES = COURSE.PARK_ZONES || [];
    const RWATER = COURSE.REGION_WATER || [];
    const courses = COURSE.COURSES || {};

    const regionGrassMat = (tint, map = tex.grass, tile = 24) => {
      const t = map.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(tile, tile);
      return new THREE.MeshStandardMaterial({
        map: t,
        bumpMap: tex.grassBump,
        bumpScale: 0.03,
        color: tint,
        roughness: 0.93,
        metalness: 0.01,
      });
    };

    // Filler strips between the main park and the side regions (only shown on main grass courses).
    const fillerMat = regionGrassMat(0xb8c8a0, tex.grass, 12);
    const fillerGeo = new THREE.PlaneGeometry(110, 1300);
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(fillerGeo, fillerMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(side * 307, -0.004, -60);
      strip.receiveShadow = true;
      regionHide.push(strip);
      scene.add(strip);
    }

    const openWaterMat = waterMat.clone();
    openWaterMat.transparent = false;
    openWaterMat.opacity = 1;
    const bayouWaterMat = swampMat.clone();
    bayouWaterMat.transparent = false;
    bayouWaterMat.opacity = 1;
    bayouWaterMat.color.setHex(0x2a3a22);
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x9a8f78, roughness: 0.95 });
    const mudMat = new THREE.MeshStandardMaterial({ color: 0x4d4430, roughness: 1 });
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x9a7650, roughness: 0.9 });
    const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xcfc4aa, roughness: 0.92, flatShading: true });
    const mossRockMat = new THREE.MeshStandardMaterial({ color: 0x7d826a, roughness: 0.95, flatShading: true });

    const redBarkMat = new THREE.MeshStandardMaterial({ map: tex.bark, color: 0xb0583a, roughness: 0.95 });
    const redwoodLeafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2c4a2a, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x35552f, roughness: 0.85 }),
    ];
    const cypressLeafMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c7036, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x6e7c3c, roughness: 0.85 }),
    ];
    const hangingMossMat = new THREE.MeshStandardMaterial({ color: 0x9da486, roughness: 1, transparent: true, opacity: 0.88 });
    const fernMatLocal = new THREE.MeshStandardMaterial({ color: 0x3f7a34, roughness: 0.8, side: THREE.DoubleSide });
    const fernLeafGeo = new THREE.ConeGeometry(0.2, 1.8, 4);

    const unitCircle = new THREE.CircleGeometry(1, 32);
    const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    const taperCyl = new THREE.CylinderGeometry(0.34, 1, 1, 8);
    const unitCone = new THREE.ConeGeometry(1, 1, 7);
    const unitBall = new THREE.SphereGeometry(1, 8, 5);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);

    const walksFor = (holes) => {
      const out = [];
      for (let i = 0; i < holes.length - 1; i++) out.push([holes[i].basket, holes[i + 1].tee]);
      return out;
    };

    const REGION_SEEDS = { echo: 0x7e57a1, milo: 0x5c31b7, turtle: 0x3a94d3, brook: 0x18e2f5 };
    for (const zone of ZONES) {
      const id = zone.course;
      const course = courses[id];
      if (!course) continue;
      regionGroups[id] = courseGroups[id];
      regionBuilders[id] = () => {
      const rr = mulberry32(REGION_SEEDS[id] || 0x7e57a1);
      const group = courseGroups[id];
      const holes = course.holes;
      const walks = walksFor(holes);
      const water = RWATER.filter((w) => w.course === id);
      const cx = (zone.minX + zone.maxX) / 2;
      const cz = (zone.minZ + zone.maxZ) / 2;
      const sideSign = cx > 0 ? 1 : -1;

      const addCollider = (x, z, r, h, canopyR) => pushCollider(id, { x, z, r, h, canopyR });
      const clearOfWalks = (x, z, pad = 3) => {
        const pad2 = pad * pad;
        for (const [a, b] of walks) {
          if (distToSegSq(x, z, a[0], a[2], b[0], b[2]).d2 < pad2) return false;
        }
        return true;
      };
      const placeable = (x, z, pad = 3) => canPlaceTree(x, z, holes) && clearOfWalks(x, z, pad);
      const inZone = (x, z) => x > zone.minX && x < zone.maxX && z > zone.minZ && z < zone.maxZ;

      // Ground: one plane per region inside its own courseGroup!
      const isRight = sideSign > 0;
      const gx0 = isRight ? 354 : -960;
      const gx1 = isRight ? 960 : -354;
      const gz0 = cz < 0 ? -780 : -40;
      const gz1 = cz < 0 ? -40 : 720;
      const groundTint = { echo: 0xdde6c4, milo: 0xc9dcb0, turtle: 0xa8b48a, brook: 0x7a6a4c }[id] || 0xffffff;
      const groundMap = id === 'brook' ? tex.straw : tex.grass;
      const gMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0),
        regionGrassMat(groundTint, groundMap, id === 'brook' ? 60 : 26)
      );
      gMesh.rotation.x = -Math.PI / 2;
      gMesh.position.set((gx0 + gx1) / 2, 0.002, (gz0 + gz1) / 2);
      gMesh.receiveShadow = true;
      group.add(gMesh);

      // Water, banks and OB stakes.
      for (const w of water) {
        const bank = new THREE.Mesh(unitCircle, w.kind === 'bayou' ? mudMat : w.kind === 'creek' ? gravelMat : shoreMat);
        bank.rotation.x = -Math.PI / 2;
        bank.scale.set(w.rx + 1.8, w.rz + 1.8, 1);
        bank.position.set(w.x, 0.03, w.z);
        bank.receiveShadow = true;
        group.add(bank);
        const surf = new THREE.Mesh(unitCircle, w.kind === 'bayou' ? bayouWaterMat : openWaterMat);
        surf.rotation.x = -Math.PI / 2;
        surf.scale.set(w.rx, w.rz, 1);
        surf.position.set(w.x, 0.045, w.z);
        group.add(surf);
        if (w.kind === 'pond' || w.kind === 'bayou') {
          const n = Math.round((w.rx + w.rz) / 3);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const stake = makeStake(true);
            stake.position.set(w.x + Math.cos(a) * (w.rx + 2.4), 0, w.z + Math.sin(a) * (w.rz + 2.4));
            group.add(stake);
          }
        }
      }

      // Plank footbridges wherever a walk between holes crosses water.
      for (const [a, b] of walks) {
        let first = -1;
        let last = -1;
        for (let s = 0; s <= 60; s++) {
          const t = s / 60;
          if (isInWater(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)) {
            if (first < 0) first = t;
            last = t;
          }
        }
        if (first < 0) continue;
        const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const span = (last - first) * len + 5;
        const mid = (first + last) / 2;
        const bridge = new THREE.Group();
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, span), woodMat);
        deck.position.y = 0.28;
        deck.castShadow = true;
        deck.receiveShadow = true;
        bridge.add(deck);
        for (const sx of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, span), woodMat);
          rail.position.set(sx * 0.9, 1.0, 0);
          bridge.add(rail);
          for (let p = 0; p <= Math.floor(span / 2.4); p++) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), woodMat);
            post.position.set(sx * 0.9, 0.62, -span / 2 + p * 2.4);
            post.castShadow = true;
            bridge.add(post);
          }
        }
        bridge.position.set(a[0] + (b[0] - a[0]) * mid, 0, a[2] + (b[2] - a[2]) * mid);
        bridge.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
        group.add(bridge);
      }

      // --- Tree builders -----------------------------------------------------
      const plantOak = (x, z, scale, mossy = false) => {
        const tree = makeTree(rr, scale, mossy, mats);
        tree.position.set(x, 0, z);
        group.add(tree);
        addCollider(x, z, tree.userData.trunkR, tree.userData.trunkH, tree.userData.trunkR * 3.5);
      };
      const plantFir = (x, z, scale) => {
        const fir = makeSpruce(rr, scale, coniferMats);
        fir.position.set(x, 0, z);
        group.add(fir);
        addCollider(x, z, fir.userData.trunkR, fir.userData.trunkH, fir.userData.trunkR * 3.8);
      };
      const plantMaple = (x, z, scale) => {
        const m = makeSugarMaple(rr, scale, mats, mapleMats);
        m.position.set(x, 0, z);
        group.add(m);
        addCollider(x, z, m.userData.trunkR, m.userData.trunkH, m.userData.trunkR * 3.4);
      };

      const plantRedwood = (x, z, scale) => {
        const g = new THREE.Group();
        const H = (22 + rr() * 14) * scale;
        const R = (0.6 + rr() * 0.45) * scale;
        const trunk = new THREE.Mesh(taperCyl, redBarkMat);
        trunk.scale.set(R, H, R);
        trunk.position.y = H / 2;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        g.add(trunk);
        const flare = new THREE.Mesh(unitCone, redBarkMat);
        flare.scale.set(R * 1.7, R * 3, R * 1.7);
        flare.position.y = R * 1.5;
        g.add(flare);
        const leaf = redwoodLeafMats[rr() < 0.5 ? 0 : 1];
        const tiers = 6;
        for (let i = 0; i < tiers; i++) {
          const t = i / (tiers - 1);
          const cone = new THREE.Mesh(unitCone, leaf);
          const lr = (3.4 - t * 2.5) * scale;
          cone.scale.set(lr, 4.6 * scale, lr);
          cone.position.y = H * (0.5 + t * 0.5);
          cone.rotation.y = rr() * Math.PI;
          cone.castShadow = true;
          g.add(cone);
        }
        g.position.set(x, 0, z);
        group.add(g);
        addCollider(x, z, R * 1.05, H, 3.2 * scale);
      };

      const plantCypress = (x, z, scale) => {
        const g = new THREE.Group();
        const H = (9 + rr() * 5) * scale;
        const trunk = new THREE.Mesh(taperCyl, mats.barkDark);
        trunk.scale.set(0.55 * scale, H, 0.55 * scale);
        trunk.position.y = H / 2;
        trunk.castShadow = true;
        g.add(trunk);
        const buttress = new THREE.Mesh(unitCone, mats.barkDark);
        buttress.scale.set(1.15 * scale, 2.4 * scale, 1.15 * scale);
        buttress.position.y = 1.2 * scale;
        g.add(buttress);
        const leaf = cypressLeafMats[rr() < 0.5 ? 0 : 1];
        const puffs = 3 + Math.floor(rr() * 3);
        for (let i = 0; i < puffs; i++) {
          const p = new THREE.Mesh(unitBall, leaf);
          const pr = (2.0 + rr() * 1.4) * scale;
          p.scale.set(pr, pr * 0.42, pr);
          const a = rr() * Math.PI * 2;
          const off = i === 0 ? 0 : (1.2 + rr() * 1.4) * scale;
          p.position.set(Math.cos(a) * off, H * (0.72 + rr() * 0.28), Math.sin(a) * off);
          p.castShadow = true;
          g.add(p);
          for (let m = 0; m < 3; m++) {
            const strand = new THREE.Mesh(unitCone, hangingMossMat);
            const ml = (1.2 + rr() * 1.8) * scale;
            strand.scale.set(0.22 * scale, ml, 0.22 * scale);
            strand.rotation.x = Math.PI;
            const sa = rr() * Math.PI * 2;
            strand.position.set(
              p.position.x + Math.cos(sa) * pr * 0.7,
              p.position.y - pr * 0.3 - ml / 2,
              p.position.z + Math.sin(sa) * pr * 0.7
            );
            g.add(strand);
          }
        }
        g.position.set(x, 0, z);
        g.rotation.y = rr() * Math.PI * 2;
        group.add(g);
        addCollider(x, z, 0.62 * scale, H, 3.0 * scale);
      };

      const plantFernLocal = (x, z, scale) => {
        const g = new THREE.Group();
        for (let i = 0; i < 7; i++) {
          const leaf = new THREE.Mesh(fernLeafGeo, fernMatLocal);
          leaf.position.y = 0.45;
          leaf.rotation.z = Math.PI / 2.6;
          leaf.rotation.y = (i / 7) * Math.PI * 2 + rr() * 0.4;
          leaf.scale.set(1, 0.7 + rr() * 0.4, 0.6);
          g.add(leaf);
        }
        g.position.set(x, 0, z);
        g.scale.setScalar(scale);
        group.add(g);
      };
      const placeRock = (x, z, s, mat, collide = true) => {
        const rock = new THREE.Mesh(rockGeo, mat);
        rock.scale.set(s * (0.9 + rr() * 0.6), s * (0.5 + rr() * 0.5), s * (0.9 + rr() * 0.5));
        rock.position.set(x, rock.scale.y * 0.35, z);
        rock.rotation.set(rr() * 0.4, rr() * Math.PI, rr() * 0.3);
        rock.castShadow = true;
        rock.receiveShadow = true;
        group.add(rock);
        if (collide) addCollider(x, z, s * 0.8, s * 0.8, s * 0.85);
      };

      // Pick the species for this region.
      const plantBySpecies = {
        echo: (x, z, k) => (rr() < 0.72 ? plantOak(x, z, 0.75 + rr() * 0.5 * k) : rr() < 0.5 ? plantMaple(x, z, 0.8 + rr() * 0.4) : plantFir(x, z, 0.9 + rr() * 0.4)),
        milo: (x, z, k) => (rr() < 0.88 ? plantFir(x, z, 1.45 + rr() * 0.7 * k) : plantMaple(x, z, 0.9 + rr() * 0.3)),
        turtle: (x, z, k) => (rr() < 0.6 ? plantCypress(x, z, 0.85 + rr() * 0.45 * k) : plantOak(x, z, 0.8 + rr() * 0.45, true)),
        brook: (x, z, k) => (rr() < 0.8 ? plantRedwood(x, z, 0.8 + rr() * 0.4 * k) : plantFir(x, z, 1.1 + rr() * 0.4)),
      };
      const plant = plantBySpecies[id];

      // Fairway-edge trees: tight on Brooktrails, loose on Milo's meadows.
      const edge = { echo: [8, 0.7, 1.4], milo: [11, 0.35, 3.5], turtle: [8.5, 0.6, 1.6], brook: [6.5, 0.92, 1.0] }[id];
      for (const h of holes) {
        const pts = holePath(h);
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, , az] = pts[i];
          const [bx, , bz] = pts[i + 1];
          const len = Math.hypot(bx - ax, bz - az);
          const nx = -(bz - az) / len;
          const nz = (bx - ax) / len;
          const steps = Math.max(3, Math.floor(len / edge[0]));
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            for (const side of [-1, 1]) {
              if (rr() > edge[1]) continue;
              const off = h.fairway + 1.1 + rr() * edge[2];
              const x = ax + (bx - ax) * t + nx * off * side + (rr() - 0.5) * 2;
              const z = az + (bz - az) * t + nz * off * side + (rr() - 0.5) * 2;
              if (placeable(x, z)) plant(x, z, 1);
            }
          }
        }
      }

      // Interior scatter (Milo plants stands of firs and keeps its meadows open).
      const scatter = { echo: 150, milo: 0, turtle: 150, brook: 230 }[id];
      for (let i = 0; i < scatter; i++) {
        const x = zone.minX + rr() * (zone.maxX - zone.minX);
        const z = zone.minZ + rr() * (zone.maxZ - zone.minZ);
        if (placeable(x, z)) plant(x, z, 1);
      }
      if (id === 'milo') {
        for (let c = 0; c < 22; c++) {
          const sx = zone.minX + rr() * (zone.maxX - zone.minX);
          const sz = zone.minZ + rr() * (zone.maxZ - zone.minZ);
          const n = 5 + Math.floor(rr() * 7);
          for (let k = 0; k < n; k++) {
            const x = sx + (rr() - 0.5) * 22;
            const z = sz + (rr() - 0.5) * 22;
            if (placeable(x, z, 4)) plant(x, z, 1);
          }
        }
      }

      // Boundary treeline just past out-of-bounds so each region feels enclosed.
      const ring = { echo: 170, milo: 200, turtle: 160, brook: 230 }[id];
      for (let i = 0; i < ring; i++) {
        const edgeSide = Math.floor(rr() * 4);
        const depth = 4 + rr() * 38;
        let x;
        let z;
        if (edgeSide === 0) { x = zone.minX - depth; z = zone.minZ - 40 + rr() * (zone.maxZ - zone.minZ + 80); }
        else if (edgeSide === 1) { x = zone.maxX + depth; z = zone.minZ - 40 + rr() * (zone.maxZ - zone.minZ + 80); }
        else if (edgeSide === 2) { z = zone.minZ - depth; x = zone.minX - 40 + rr() * (zone.maxX - zone.minX + 80); }
        else { z = zone.maxZ + depth; x = zone.minX - 40 + rr() * (zone.maxX - zone.minX + 80); }
        // Leave the inner edge facing the main park open on Milo's river side.
        if (id === 'milo' && x > 682 && x < 732) continue;
        if (isInWater(x, z)) continue;
        plant(x, z, 1.3);
      }

      // Signature scenery.
      if (id === 'echo') {
        // Limestone bluffs along the far side and south end of the valley (outside OB — no shadow cast needed).
        for (let i = 0; i < 26; i++) {
          const z = zone.minZ - 20 + i * ((zone.maxZ - zone.minZ + 40) / 25);
          const bluff = new THREE.Mesh(rockGeo, limestoneMat);
          const s = 9 + rr() * 9;
          bluff.scale.set(s * 0.9, s * (1.2 + rr() * 0.8), s * 1.4);
          bluff.position.set(zone.maxX + 26 + rr() * 10, s * 0.55, z);
          bluff.rotation.y = rr() * Math.PI;
          group.add(bluff);
        }
        for (let i = 0; i < 14; i++) {
          const x = zone.minX + i * ((zone.maxX - zone.minX) / 13);
          const bluff = new THREE.Mesh(rockGeo, limestoneMat);
          const s = 8 + rr() * 8;
          bluff.scale.set(s * 1.4, s * (1.1 + rr() * 0.7), s * 0.9);
          bluff.position.set(x, s * 0.5, zone.minZ - 24 - rr() * 8);
          bluff.rotation.y = rr() * Math.PI;
          group.add(bluff);
        }
        // Creek-side boulders (and the bluff along hole 3).
        for (let i = 0; i < 40; i++) {
          const w = water[Math.floor(rr() * water.length)];
          const a = rr() * Math.PI * 2;
          const x = w.x + Math.cos(a) * (w.rx + 2.5 + rr() * 2);
          const z = w.z + Math.sin(a) * (w.rz + 2.5 + rr() * 2);
          if (placeable(x, z, 2.5)) placeRock(x, z, 0.6 + rr() * 0.8, limestoneMat);
        }
      } else if (id === 'milo') {
        // A snow-capped volcano on the horizon, past the river.
        const mtnMat = new THREE.MeshStandardMaterial({ color: 0x8ea2b6, roughness: 1, fog: false });
        const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef3f6, roughness: 0.9, fog: false });
        const mtn = new THREE.Mesh(new THREE.ConeGeometry(260, 210, 18, 1, true), mtnMat);
        mtn.position.set(1260, 70, 150);
        group.add(mtn);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(95, 77, 18), snowMat);
        cap.position.set(1260, 136.5, 150);
        group.add(cap);
        // River gravel bar on the near bank.
        const bar = new THREE.Mesh(unitCircle, gravelMat);
        bar.rotation.x = -Math.PI / 2;
        bar.scale.set(5, 200, 1);
        bar.position.set(682, 0.025, 220);
        group.add(bar);
      } else if (id === 'turtle') {
        // Cypress knees along the banks and lily pads on the water.
        const kneeMat = mats.barkDark;
        const padMat = new THREE.MeshStandardMaterial({ color: 0x4e7a32, roughness: 0.7, side: THREE.DoubleSide });
        const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf4e9f0, emissive: 0x3a2a30, roughness: 0.6 });
        for (const w of water) {
          const knees = Math.round((w.rx + w.rz) * 0.9);
          for (let i = 0; i < knees; i++) {
            const a = rr() * Math.PI * 2;
            const r = 0.86 + rr() * 0.28;
            const knee = new THREE.Mesh(unitCone, kneeMat);
            const kh = 0.35 + rr() * 0.5;
            knee.scale.set(0.16, kh, 0.16);
            knee.position.set(w.x + Math.cos(a) * w.rx * r, kh / 2, w.z + Math.sin(a) * w.rz * r);
            group.add(knee);
          }
          const pads = Math.round(w.rx * w.rz * 0.08);
          for (let i = 0; i < pads; i++) {
            const a = rr() * Math.PI * 2;
            const r = Math.sqrt(rr()) * 0.85;
            const pad = new THREE.Mesh(unitCircle, padMat);
            pad.rotation.x = -Math.PI / 2;
            pad.scale.setScalar(0.35 + rr() * 0.35);
            pad.position.set(w.x + Math.cos(a) * w.rx * r, 0.055, w.z + Math.sin(a) * w.rz * r);
            group.add(pad);
            if (rr() < 0.18) {
              const fl = new THREE.Mesh(unitBall, flowerMat);
              fl.scale.set(0.12, 0.08, 0.12);
              fl.position.set(pad.position.x, 0.1, pad.position.z);
              group.add(fl);
            }
          }
        }
        // Bait-shop porch behind the 9th basket.
        const h9 = holes[8];
        const porch = new THREE.Group();
        const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 4), woodMat);
        floor.position.y = 0.2;
        porch.add(floor);
        const shack = new THREE.Mesh(new THREE.BoxGeometry(7, 3.2, 3), new THREE.MeshStandardMaterial({ color: 0x7c8a7a, roughness: 0.9 }));
        shack.position.set(0, 2, -2.6);
        shack.castShadow = true;
        porch.add(shack);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.2, 7.4), new THREE.MeshStandardMaterial({ color: 0x5e3c2a, roughness: 0.8 }));
        roof.position.set(0, 3.7, -1);
        roof.rotation.x = 0.12;
        porch.add(roof);
        const dirX = h9.basket[0] - h9.tee[0];
        const dirZ = h9.basket[2] - h9.tee[2];
        const dl = Math.hypot(dirX, dirZ) || 1;
        const px = h9.basket[0] + (dirX / dl) * 16;
        const pz = h9.basket[2] + (dirZ / dl) * 16;
        porch.position.set(px, 0, pz);
        porch.rotation.y = Math.atan2(-dirX, -dirZ);
        group.add(porch);
        addCollider(px, pz, 4.2, 3.8, 4.4);
      } else if (id === 'brook') {
        // Ferns, fallen logs and mossy rocks on the forest floor.
        for (let i = 0; i < 260; i++) {
          const x = zone.minX + rr() * (zone.maxX - zone.minX);
          const z = zone.minZ + rr() * (zone.maxZ - zone.minZ);
          if (!placeable(x, z, 2)) continue;
          plantFernLocal(x, z, 0.7 + rr() * 0.7);
        }
        for (let i = 0; i < 26; i++) {
          const x = zone.minX + rr() * (zone.maxX - zone.minX);
          const z = zone.minZ + rr() * (zone.maxZ - zone.minZ);
          if (!placeable(x, z, 3)) continue;
          const log = makeDownedLog(4 + rr() * 5, 0.35 + rr() * 0.25, mats);
          log.position.set(x, 0.02, z);
          log.rotation.y = rr() * Math.PI;
          group.add(log);
        }
        for (let i = 0; i < 30; i++) {
          const x = zone.minX + rr() * (zone.maxX - zone.minX);
          const z = zone.minZ + rr() * (zone.maxZ - zone.minZ);
          if (placeable(x, z, 3)) placeRock(x, z, 0.5 + rr() * 0.9, mossRockMat);
        }
        // The burl stump beside hole 6.
        const h6 = holes[5];
        const bx = h6.basket[0] + 7.5;
        const bz = h6.basket[2] + 2;
        if (inZone(bx, bz)) {
          const stump = new THREE.Mesh(unitCyl, redBarkMat);
          stump.scale.set(2.4, 2.2, 2.4);
          stump.position.set(bx, 1.1, bz);
          stump.castShadow = true;
          group.add(stump);
          addCollider(bx, bz, 2.4, 2.2, 0);
        }
      }

      // Distant ridges for depth, beyond the treeline (no colliders).
      const ridgeMat = new THREE.MeshStandardMaterial({
        color: { echo: 0x6f7f6a, milo: 0x4c6658, turtle: 0x5c6a4c, brook: 0x3c5046 }[id],
        roughness: 1,
      });
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const hx = cx + sideSign * (230 + rr() * 40);
        const hz = zone.minZ - 60 + t * (zone.maxZ - zone.minZ + 120);
        const r = 70 + rr() * 30;
        const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), ridgeMat);
        hill.scale.set(1, (id === 'brook' ? 60 : 34) / r, 1.3);
        hill.position.set(hx, -2, hz);
        group.add(hill);
      }
      buildCourseAo(id);
      scatterGroundDetail(id, group);
      batchStaticCourseGroup(group);
      buildColliderGrid(id);
      };
    }
  }

  // 12. Grounded Contact-Shadow AO Discs (one InstancedMesh per course inside courseGroups[cid])
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext('2d');
  const aoGrad = aoCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  aoGrad.addColorStop(0.0, 'rgba(10, 12, 10, 0.48)');
  aoGrad.addColorStop(0.55, 'rgba(10, 12, 10, 0.22)');
  aoGrad.addColorStop(1.0, 'rgba(10, 12, 10, 0.0)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 128, 128);
  const contactAoTex = new THREE.CanvasTexture(aoCanvas);
  const contactAoMat = new THREE.MeshBasicMaterial({
    map: contactAoTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactAoGeo = new THREE.PlaneGeometry(2, 2);
  contactAoGeo.rotateX(-Math.PI / 2);

  const aoDummy = new THREE.Object3D();
  function buildCourseAo(cid) {
    const entries = [];
    const cList = collidersByCourse[cid] || [];
    for (let i = 0; i < cList.length; i++) {
      const c = cList[i];
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z) || !Number.isFinite(c.r)) continue;
      entries.push([c.x, c.z, Math.max(0.55, c.r * 1.45)]);
    }
    const cHoles = HOLES_BY_COURSE[cid] || [];
    for (let i = 0; i < cHoles.length; i++) {
      const h = cHoles[i];
      const yaw = holeYaw(h);
      entries.push([h.tee[0] + Math.cos(yaw) * 2.2, h.tee[2] - Math.sin(yaw) * 2.2, 0.65]);
    }
    if (!entries.length) return;
    const aoMesh = new THREE.InstancedMesh(contactAoGeo, contactAoMat, entries.length);
    for (let i = 0; i < entries.length; i++) {
      const [ax, az, ar] = entries[i];
      aoDummy.position.set(ax, 0.017, az);
      aoDummy.rotation.set(0, 0, 0);
      aoDummy.scale.set(ar, 1, ar);
      aoDummy.updateMatrix();
      aoMesh.setMatrixAt(i, aoDummy.matrix);
    }
    aoMesh.instanceMatrix.needsUpdate = true;
    aoMesh.computeBoundingSphere();
    aoMesh.updateMatrix();
    aoMesh.matrixAutoUpdate = false;
    courseGroups[cid].add(aoMesh);
  }
  const MAIN_COURSE_IDS = ['pumpkin', 'gargoyle', 'maple', 'moab'];
  for (const cid of MAIN_COURSE_IDS) {
    buildCourseAo(cid);
  }

  // 13. Bespoke 3D Course Entrance Archways (routed per course, lazy sign texture)
  function makeArchSignTexture(title, subtitle, theme) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    const bg =
      theme === 'moab' ? '#5e2314' : theme === 'maple' ? '#6e1c16' : theme === 'tropical' ? '#1c3b2c' : '#26381e';
    const accent = theme === 'moab' ? '#e88b48' : '#e8be3a';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#fffaf0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 52);
    ctx.fillStyle = accent;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(subtitle, 256, 92);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  const archPostMats = {
    maple: new THREE.MeshStandardMaterial({ color: 0x7e2018, roughness: 0.78 }),
    tropical: new THREE.MeshStandardMaterial({ color: 0x627c2e, roughness: 0.75 }),
    pumpkin: new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.85 }),
  };
  const archBaseGeo = new THREE.BoxGeometry(0.65, 0.75, 0.65);
  const archPostGeo = new THREE.CylinderGeometry(0.14, 0.17, 3.6, 8);
  const archBeamGeo = new THREE.BoxGeometry(5.1, 0.28, 0.34);
  const archSignGeo = new THREE.BoxGeometry(3.4, 0.85, 0.12);

  for (const course of courseList) {
    const h1 = course.holes && course.holes[0];
    if (!h1) continue;
    const cid = courseIdForHole(h1);
    const yaw = holeYaw(h1);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const ax = h1.tee[0] - fx * 15.0 + rx * 9.5;
    const az = h1.tee[2] - fz * 15.0 + rz * 9.5;
    if (isInWater(ax, az)) continue;

    const theme = h1.theme || 'pumpkin';
    const arch = new THREE.Group();
    const postMat =
      theme === 'moab'
        ? mats.cortenSteel
        : archPostMats[theme] || archPostMats.pumpkin;
    const baseMat =
      theme === 'moab' ? mats.navajoRed : theme === 'tropical' ? lavaMat : mats.barkDark;

    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(archBaseGeo, baseMat);
      base.position.set(side * 2.1, 0.375, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      arch.add(base);

      const post = new THREE.Mesh(archPostGeo, postMat);
      post.position.set(side * 2.1, 2.1, 0);
      post.castShadow = true;
      arch.add(post);
    }

    const beam = new THREE.Mesh(archBeamGeo, postMat);
    beam.position.set(0, 3.85, 0);
    beam.castShadow = true;
    arch.add(beam);

    const archSignMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const titleStr = course.name.toUpperCase();
    const subStr = (course.location || 'DISC GOLF').toUpperCase();
    pendingSignFaces[cid].push(() => {
      archSignMat.map = makeArchSignTexture(titleStr, subStr, theme);
      archSignMat.needsUpdate = true;
    });
    const signBoard = new THREE.Mesh(archSignGeo, archSignMat);
    signBoard.position.set(0, 3.32, 0);
    signBoard.castShadow = true;
    arch.add(signBoard);

    arch.position.set(ax, 0, az);
    arch.rotation.y = yaw + 0.25;
    courseGroups[cid].add(arch);
  }

  // -------------------------------------------------------------------------
  // 14. Automatic Per-Course Static InstancedMesh Batcher (2x2 Spatial Quadrants)
  // Collapses ~45,000+ static scene meshes into ~60-140 instanced draw calls per course
  // while preserving exact positions, rotations, scales, wind shaders, and frustum culling!
  // -------------------------------------------------------------------------
  // 12b. Ground detail: grass tufts, flowers, leaf litter, pebbles and soft
  // colour patches scattered through the rough beside every hole, themed per
  // course, so the ground near the player isn't one flat colour. All instanced
  // (a handful of draw calls per course) and kept off fairways, greens, tee
  // pads, water and paths.
  const GROUND_DETAIL = {
    pumpkin: {
      tufts: 2000, tuftHsl: [0.24, 0.5, 0.29], tuftScale: 1,
      flowers: 420, flowerCols: [0xffe244, 0xfff6e0, 0xf3a73b],
      litter: 500, litterCols: [0x6b4a26, 0x84602e, 0x5a4a22],
      pebbles: 60, pebbleCol: 0x8a8576,
      patches: 140, patchCols: [0x5f8a34, 0x3c5f20, 0x6e7a3a],
    },
    gargoyle: {
      tufts: 2400, tuftHsl: [0.29, 0.58, 0.25], tuftScale: 1.35,
      flowers: 360, flowerCols: [0xe8344a, 0xff8a2a, 0xf25ca8, 0xfff2f6],
      litter: 260, litterCols: [0x3e5a22, 0x5c4a24],
      pebbles: 40, pebbleCol: 0x6f7468,
      patches: 150, patchCols: [0x2f6a2c, 0x4c8a34, 0x24502a],
    },
    maple: {
      tufts: 1700, tuftHsl: [0.2, 0.46, 0.3], tuftScale: 1,
      flowers: 160, flowerCols: [0x9a7ad8, 0xfff2d0],
      litter: 1800, litterCols: [0xd8641e, 0xc23a1c, 0xe8a628, 0x9c4a1c, 0xf0c040],
      pebbles: 60, pebbleCol: 0x8a8576,
      patches: 150, patchCols: [0x8a7a34, 0x6a7a2c, 0x9a5a28],
    },
    moab: {
      tufts: 700, tuftHsl: [0.13, 0.42, 0.5], tuftScale: 0.85,
      flowers: 90, flowerCols: [0xe0402a, 0xf2c23a],
      litter: 0, litterCols: [],
      pebbles: 520, pebbleCol: 0x9c4a2c,
      patches: 120, patchCols: [0xd88a5a, 0x9a3c22, 0xc9a070],
    },
    echo: {
      tufts: 2000, tuftHsl: [0.25, 0.5, 0.3], tuftScale: 1,
      flowers: 520, flowerCols: [0x5a6ee0, 0x8a72e0, 0xfff8f0, 0xffd640],
      litter: 260, litterCols: [0x7a6a3a, 0x5a4a28],
      pebbles: 160, pebbleCol: 0xb5ab94,
      patches: 140, patchCols: [0x7aa04a, 0x4a7a2c, 0x9aa060],
    },
    milo: {
      tufts: 2400, tuftHsl: [0.23, 0.5, 0.31], tuftScale: 1.25,
      flowers: 460, flowerCols: [0xfffbe8, 0xffe060, 0xb07ae0],
      litter: 380, litterCols: [0x7a5a2a, 0x5c4a26, 0x3e4a20],
      pebbles: 140, pebbleCol: 0x8e8a80,
      patches: 150, patchCols: [0x6a9a40, 0x3e6a2a, 0x9aa858],
    },
    turtle: {
      tufts: 2000, tuftHsl: [0.21, 0.42, 0.26], tuftScale: 1.2,
      flowers: 260, flowerCols: [0x8a5ad8, 0xfff2f6, 0xffc23a],
      litter: 900, litterCols: [0x5a4a26, 0x6e5a2c, 0x46381e],
      pebbles: 40, pebbleCol: 0x6a6450,
      patches: 170, patchCols: [0x3e3a24, 0x55602e, 0x6e7a3a],
    },
    brook: {
      tufts: 500, tuftHsl: [0.27, 0.45, 0.24], tuftScale: 0.9,
      flowers: 160, flowerCols: [0xfff6f8, 0xf6d6e6],
      litter: 2400, litterCols: [0x9a4a24, 0x7a3a1c, 0xb0602c, 0x5a3418],
      pebbles: 120, pebbleCol: 0x6e7262,
      patches: 280, patchCols: [0x3e6a2a, 0x5a3a20, 0x4c5a2a, 0x2e4a22],
      clover: 900,
    },
  };

  let _detailAssets = null;
  function groundDetailAssets() {
    if (_detailAssets) return _detailAssets;
    // A clump of seven thin blades splaying outward from a small base, so it
    // reads as a grass tuft rather than a cone.
    const tuftVerts = [];
    const BLADES = 7;
    for (let i = 0; i < BLADES; i++) {
      const a = (i / BLADES) * Math.PI * 2 + (i % 2) * 0.4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const h = 0.26 + ((i * 37) % 11) / 11 * 0.2;
      const baseR = 0.03;
      const splay = 0.1 + ((i * 53) % 7) / 7 * 0.1;
      const w = 0.028;
      // Base edge perpendicular to the blade's outward direction.
      const bx = ca * baseR, bz = sa * baseR;
      const px = -sa * w, pz = ca * w;
      const tx = ca * (baseR + splay), tz = sa * (baseR + splay);
      const mx = ca * (baseR + splay * 0.45), mz = sa * (baseR + splay * 0.45);
      // Two segments per blade (base→middle→tip) so it curves outward.
      tuftVerts.push(
        bx - px, 0, bz - pz, bx + px, 0, bz + pz, mx + px * 0.6, h * 0.55, mz + pz * 0.6,
        bx - px, 0, bz - pz, mx + px * 0.6, h * 0.55, mz + pz * 0.6, mx - px * 0.6, h * 0.55, mz - pz * 0.6,
        mx - px * 0.6, h * 0.55, mz - pz * 0.6, mx + px * 0.6, h * 0.55, mz + pz * 0.6, tx, h, tz
      );
    }
    const tuft = new THREE.BufferGeometry();
    tuft.setAttribute('position', new THREE.Float32BufferAttribute(tuftVerts, 3));
    tuft.computeVertexNormals();

    // Five-petal flower head on a short stalk.
    const flower = new THREE.CircleGeometry(0.075, 5);
    flower.rotateX(-Math.PI / 2);
    const leaf = new THREE.CircleGeometry(0.12, 5);
    leaf.rotateX(-Math.PI / 2);
    leaf.scale(1, 1, 0.55);
    const pebble = new THREE.DodecahedronGeometry(0.16, 0);
    const clover = new THREE.CircleGeometry(0.32, 7);
    clover.rotateX(-Math.PI / 2);
    const patch = new THREE.CircleGeometry(1, 18);
    patch.rotateX(-Math.PI / 2);

    const softCanvas = document.createElement('canvas');
    softCanvas.width = softCanvas.height = 64;
    const sctx = softCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.55, '#aaa');
    grad.addColorStop(1, '#000');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const softAlpha = new THREE.CanvasTexture(softCanvas);
    softAlpha.colorSpace = THREE.NoColorSpace;

    const tuftMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.86 });
    applyWindShader(tuftMat, 0.12);
    const flowerMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0x222222 });
    applyWindShader(flowerMat, 0.06);
    const litterMat = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pebbleMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
    const patchMat = new THREE.MeshStandardMaterial({
      alphaMap: softAlpha,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -0.25,
      polygonOffsetUnits: -0.25,
    });
    _detailAssets = { tuft, flower, leaf, pebble, clover, patch, tuftMat, flowerMat, litterMat, pebbleMat, patchMat };
    return _detailAssets;
  }

  // Soft sun shafts slanting through the canopy on the forest courses.
  const LIGHT_SHAFTS = {
    brook: { count: 40, color: 0xffd9a0, opacity: 0.22 },
    gargoyle: { count: 22, color: 0xf2ffd0, opacity: 0.14 },
    turtle: { count: 20, color: 0xfff0c0, opacity: 0.14 },
  };
  let _shaftTex = null;
  function addLightShafts(cid, group) {
    const cfg = LIGHT_SHAFTS[cid];
    const course = COURSE.COURSES && COURSE.COURSES[cid];
    if (!cfg || !course || !group) return;
    if (!_shaftTex) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 256;
      const ctx = c.getContext('2d');
      const v = ctx.createLinearGradient(0, 0, 0, 256);
      v.addColorStop(0, 'rgba(255,255,255,0)');
      v.addColorStop(0.25, 'rgba(255,255,255,0.9)');
      v.addColorStop(0.8, 'rgba(255,255,255,0.6)');
      v.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, 64, 256);
      // Fade the sides so each shaft is a soft beam, not a card.
      ctx.globalCompositeOperation = 'destination-in';
      const h = ctx.createLinearGradient(0, 0, 64, 0);
      h.addColorStop(0, 'rgba(0,0,0,0)');
      h.addColorStop(0.5, 'rgba(0,0,0,1)');
      h.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = h;
      ctx.fillRect(0, 0, 64, 256);
      _shaftTex = new THREE.CanvasTexture(c);
    }
    const mat = new THREE.MeshBasicMaterial({
      map: _shaftTex,
      color: cfg.color,
      transparent: true,
      opacity: cfg.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    let seed = 0x5bd1e995;
    for (let i = 0; i < cid.length; i++) seed = Math.imul(seed ^ cid.charCodeAt(i), 0x27d4eb2d) >>> 0;
    const rnd = mulberry32(seed);
    const holes = course.holes;
    for (let i = 0; i < cfg.count; i++) {
      const h = holes[Math.floor(rnd() * holes.length)];
      const pts = h._pts || (h._pts = holePath(h));
      const k = Math.floor(rnd() * (pts.length - 1));
      const a = pts[k], b = pts[k + 1];
      const t = 0.1 + rnd() * 0.8;
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const ux = (b[0] - a[0]) / len, uz = (b[2] - a[2]) / len;
      const off = (rnd() < 0.5 ? -1 : 1) * (h.fairway * 0.95 + 3 + rnd() * 10);
      const x = a[0] + (b[0] - a[0]) * t - uz * off;
      const z = a[2] + (b[2] - a[2]) * t + ux * off;
      const width = 2.2 + rnd() * 3.5;
      const height = 18 + rnd() * 8;
      const shaft = new THREE.Group();
      for (const yaw of [0, Math.PI / 2]) {
        const m = new THREE.Mesh(geo, mat);
        m.scale.set(width, height, 1);
        m.rotation.y = yaw;
        m.renderOrder = 2;
        m.userData.noBatch = true;
        shaft.add(m);
      }
      // All shafts lean the same way, as if from one low sun.
      shaft.rotation.set(0, 0.6, -0.42);
      shaft.position.set(x, -1, z);
      shaft.userData.noBatch = true;
      group.add(shaft);
    }
  }

  // Leaves (or redwood needles) drifting down through the air. Motion runs in
  // the vertex shader off the shared wind clock, so it costs nothing per frame.
  const FALLING_LEAVES = {
    maple: { count: 520, cols: [0xe0661e, 0xc8381a, 0xf0b02a, 0xa84a1c], size: 0.13 },
    brook: { count: 220, cols: [0xa0522a, 0x7a3e1c, 0xc06a30], size: 0.09 },
    turtle: { count: 140, cols: [0x7a6a30, 0x5a4a22], size: 0.11 },
    pumpkin: { count: 120, cols: [0x8a6a2c, 0x6e5426], size: 0.11 },
  };
  function addFallingLeaves(cid, group) {
    const cfg = FALLING_LEAVES[cid];
    const course = COURSE.COURSES && COURSE.COURSES[cid];
    if (!cfg || !course || !group) return;
    const geo = new THREE.CircleGeometry(cfg.size, 5);
    geo.scale(1, 0.55, 1);
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'leaffall_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = foliageWindUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        float ph = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float spin = uTime * (1.1 + ph * 1.8) + ph * 6.2832;
        float cs = cos(spin), sn = sin(spin);
        transformed = vec3(transformed.x * cs - transformed.z * sn, transformed.y, transformed.x * sn + transformed.z * cs);
        float c2 = cos(spin * 0.7), s2 = sin(spin * 0.7);
        transformed = vec3(transformed.x, transformed.y * c2 - transformed.z * s2, transformed.y * s2 + transformed.z * c2);
        float fallY = mod(ip.y - uTime * (0.55 + ph * 0.45), 13.0);
        transformed.y += fallY - ip.y;
        transformed.x += sin(uTime * 0.8 + ph * 10.0) * 0.9;
        transformed.z += cos(uTime * 0.6 + ph * 7.0) * 0.7;
        #endif`
      );
    };
    let seed = 0x1b873593;
    for (let i = 0; i < cid.length; i++) seed = Math.imul(seed ^ cid.charCodeAt(i), 0xcc9e2d51) >>> 0;
    const rnd = mulberry32(seed);
    const mesh = new THREE.InstancedMesh(geo, mat, cfg.count);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const holes = course.holes;
    for (let i = 0; i < cfg.count; i++) {
      const h = holes[Math.floor(rnd() * holes.length)];
      const pts = h._pts || (h._pts = holePath(h));
      const k = Math.floor(rnd() * (pts.length - 1));
      const a = pts[k], b = pts[k + 1];
      const t = rnd();
      const ang = rnd() * Math.PI * 2;
      const r = rnd() * (h.fairway + 18);
      m.makeTranslation(a[0] + (b[0] - a[0]) * t + Math.cos(ang) * r, rnd() * 13, a[2] + (b[2] - a[2]) * t + Math.sin(ang) * r);
      mesh.setMatrixAt(i, m);
      c.setHex(cfg.cols[Math.floor(rnd() * cfg.cols.length)]);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.userData.noBatch = true;
    group.add(mesh);
  }

  function scatterGroundDetail(cid, group) {
    addLightShafts(cid, group);
    addFallingLeaves(cid, group);
    const cfg = GROUND_DETAIL[cid];
    const course = COURSE.COURSES && COURSE.COURSES[cid];
    if (!cfg || !course || !group) return;
    const holes = course.holes;
    const A = groundDetailAssets();
    let seed = 0x9e3779b9;
    for (let i = 0; i < cid.length; i++) seed = Math.imul(seed ^ cid.charCodeAt(i), 0x85ebca6b) >>> 0;
    const rnd = mulberry32(seed);

    // Segment table for sampling positions beside fairways, weighted by length.
    const segs = [];
    let total = 0;
    for (const h of holes) {
      const pts = h._pts || (h._pts = holePath(h));
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
        segs.push({ h, a: pts[i], b: pts[i + 1], len, acc: (total += len) });
      }
    }
    if (!total) return;

    // On a fairway, green, tee pad or water/path → no detail there.
    const blocked = (x, z, pad) => {
      if (isInWater(x, z) || isOnPavement(x, z)) return true;
      for (const h of holes) {
        let dx = x - h.basket[0], dz = z - h.basket[2];
        if (dx * dx + dz * dz < 64) return true;
        dx = x - h.tee[0]; dz = z - h.tee[2];
        if (dx * dx + dz * dz < 9) return true;
        const pts = h._pts;
        const lim = h.fairway * 0.8 + pad;
        const lim2 = lim * lim;
        for (let i = 0; i < pts.length - 1; i++) {
          if (distToSegSq(x, z, pts[i][0], pts[i][2], pts[i + 1][0], pts[i + 1][2]).d2 < lim2) return true;
        }
      }
      return false;
    };

    // A point in the rough: beside a fairway (mostly close to its edge), or
    // around a basket or tee, where the camera spends most of its time.
    const sample = (spread) => {
      const r = rnd();
      if (r < 0.14) {
        const h = holes[Math.floor(rnd() * holes.length)];
        const c = rnd() < 0.6 ? h.basket : h.tee;
        const ang = rnd() * Math.PI * 2;
        const d = 4 + rnd() * spread;
        return [c[0] + Math.cos(ang) * d, c[2] + Math.sin(ang) * d];
      }
      const want = rnd() * total;
      let s = segs[0];
      for (const sg of segs) { if (sg.acc >= want) { s = sg; break; } }
      const t = rnd();
      const ux = (s.b[0] - s.a[0]) / (s.len || 1);
      const uz = (s.b[2] - s.a[2]) / (s.len || 1);
      const side = rnd() < 0.5 ? -1 : 1;
      const off = s.h.fairway * 0.8 + 0.4 + Math.pow(rnd(), 1.6) * spread;
      return [s.a[0] + ux * s.len * t - uz * off * side, s.a[2] + uz * s.len * t + ux * off * side];
    };

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const fill = (geo, mat, baseCount, place, { shadow = false, pad = 0.3, spread = 18, density = 2.2 } = {}) => {
      const count = Math.round(baseCount * density);
      if (!count) return;
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      let n = 0;
      for (let tries = 0; n < count && tries < count * 4; tries++) {
        const [x, z] = sample(spread);
        if (blocked(x, z, pad)) continue;
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.setScalar(1);
        place(dummy, col);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, col);
        n += 1;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.userData.noBatch = true;
      group.add(mesh);
    };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

    // Soft colour patches first (lowest layer), wider spread.
    fill(A.patch, A.patchMat, cfg.patches, (d, c) => {
      const r = 1.4 + rnd() * 3.2;
      d.position.y = 0.006;
      d.scale.set(r, 1, r * (0.55 + rnd() * 0.45));
      c.setHex(pick(cfg.patchCols));
    }, { pad: 0.2, spread: 26, density: 1.4 });

    if (cfg.clover) {
      fill(A.clover, A.litterMat, cfg.clover, (d, c) => {
        d.position.y = 0.03 + rnd() * 0.03;
        d.scale.setScalar(0.35 + rnd() * 0.6);
        c.setHSL(0.26 + (rnd() - 0.5) * 0.04, 0.42, 0.2 + rnd() * 0.06, THREE.SRGBColorSpace);
      }, { spread: 14 });
    }

    fill(A.leaf, A.litterMat, cfg.litter, (d, c) => {
      d.position.y = 0.02 + rnd() * 0.02;
      d.rotation.x = (rnd() - 0.5) * 0.4;
      d.scale.setScalar(0.7 + rnd() * 0.8);
      c.setHex(pick(cfg.litterCols));
      c.offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
    }, { pad: 0.1, spread: 16 });

    const [th, ts, tl] = cfg.tuftHsl;
    fill(A.tuft, A.tuftMat, cfg.tufts, (d, c) => {
      d.rotation.z = (rnd() - 0.5) * 0.2;
      d.scale.setScalar((0.7 + rnd() * 0.8) * cfg.tuftScale);
      d.scale.y *= 0.8 + rnd() * 0.5;
      c.setHSL(th + (rnd() - 0.5) * 0.05, ts + (rnd() - 0.5) * 0.14, tl + (rnd() - 0.5) * 0.1, THREE.SRGBColorSpace);
    }, { pad: 0.2, spread: 14 });

    fill(A.flower, A.flowerMat, cfg.flowers, (d, c) => {
      d.position.y = 0.12 + rnd() * 0.22;
      d.rotation.x = (rnd() - 0.5) * 0.3;
      d.scale.setScalar(0.8 + rnd() * 0.7);
      c.setHex(pick(cfg.flowerCols));
    }, { pad: 0.6, spread: 16 });

    fill(A.pebble, A.pebbleMat, cfg.pebbles, (d, c) => {
      const sc = 0.5 + Math.pow(rnd(), 2) * 2.2;
      d.position.y = 0.02 * sc;
      d.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      d.scale.set(sc, sc * (0.45 + rnd() * 0.3), sc * (0.8 + rnd() * 0.4));
      c.setHex(cfg.pebbleCol);
      c.offsetHSL(0, 0, (rnd() - 0.5) * 0.12);
    }, { pad: 0.6, spread: 18, density: 1.5 });
  }

  function batchStaticCourseGroup(group) {
    group.updateMatrixWorld(true);
    const candidates = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

    function collect(obj) {
      if (obj.userData && obj.userData.noBatch) return;
      if (obj.isInstancedMesh || obj.isPoints || obj.isLine) return;
      if (obj.isMesh && obj.geometry && obj.material && !Array.isArray(obj.material)) {
        const m = obj.matrixWorld.elements;
        const wx = m[12], wz = m[14];
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
        candidates.push(obj);
        return;
      }
      for (let i = 0; i < obj.children.length; i++) {
        collect(obj.children[i]);
      }
    }
    collect(group);
    if (candidates.length < 2) return;

    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const instBuckets = new Map();

    for (let i = 0; i < candidates.length; i++) {
      const mesh = candidates[i];
      const e = mesh.matrixWorld.elements;
      const q = (e[12] >= midX ? 1 : 0) | (e[14] >= midZ ? 2 : 0);
      const key = `${mesh.geometry.id}|${mesh.material.id}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${q}`;
      let list = instBuckets.get(key);
      if (!list) {
        list = [];
        instBuckets.set(key, list);
      }
      list.push(mesh);
    }

    const invGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const toRemove = [];
    const singletons = [];

    for (const list of instBuckets.values()) {
      if (list.length < 2) {
        singletons.push(list[0]);
        continue;
      }
      const sample = list[0];
      const inst = new THREE.InstancedMesh(sample.geometry, sample.material, list.length);
      inst.castShadow = sample.castShadow;
      inst.receiveShadow = sample.receiveShadow;
      for (let i = 0; i < list.length; i++) {
        relMat.multiplyMatrices(invGroup, list[i].matrixWorld);
        inst.setMatrixAt(i, relMat);
        toRemove.push(list[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
      group.add(inst);
    }

    // Second pass: merge unique-geometry static singletons (e.g. Moab craggy strata, fairways, buildings)
    // sharing the same material, shadow flags, UV layout, and 2x2 spatial quadrant!
    const mergeBuckets = new Map();
    for (let i = 0; i < singletons.length; i++) {
      const mesh = singletons[i];
      const g = mesh.geometry;
      if (!g.attributes.position || !g.attributes.normal) continue;
      const hasUv = g.attributes.uv ? 1 : 0;
      const e = mesh.matrixWorld.elements;
      const q = (e[12] >= midX ? 1 : 0) | (e[14] >= midZ ? 2 : 0);
      const key = `${mesh.material.id}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${hasUv}|${q}`;
      let list = mergeBuckets.get(key);
      if (!list) {
        list = [];
        mergeBuckets.set(key, list);
      }
      list.push(mesh);
    }

    for (const list of mergeBuckets.values()) {
      if (list.length < 2) continue;
      const sample = list[0];
      const parts = [];
      for (let i = 0; i < list.length; i++) {
        const m = new THREE.Matrix4().multiplyMatrices(invGroup, list[i].matrixWorld);
        parts.push({ geo: list[i].geometry, matrix: m });
        toRemove.push(list[i]);
      }
      const mergedGeo = mergeGeos(parts);
      const mergedMesh = new THREE.Mesh(mergedGeo, sample.material);
      mergedMesh.castShadow = sample.castShadow;
      mergedMesh.receiveShadow = sample.receiveShadow;
      mergedMesh.updateMatrix();
      mergedMesh.matrixAutoUpdate = false;
      group.add(mergedMesh);
    }

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
    }

    // Prune empty non-dynamic wrapper Groups left behind after batching
    function pruneEmpty(node) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        const ch = node.children[i];
        if (!ch.isMesh && !ch.isPoints && !ch.isLine && !(ch.userData && ch.userData.noBatch)) {
          pruneEmpty(ch);
          if (ch.children.length === 0) node.remove(ch);
        }
      }
    }
    pruneEmpty(group);

    // Freeze static subtrees (anything not tagged noBatch) so Three.js skips matrix recomputation every frame
    function freezeStatic(node) {
      if (node.userData && node.userData.noBatch) return;
      node.updateMatrix();
      node.matrixAutoUpdate = false;
      for (let i = 0; i < node.children.length; i++) {
        freezeStatic(node.children[i]);
      }
    }
    group.updateMatrixWorld(true);
    freezeStatic(group);
  }

  // Record how far each tree's foliage spreads at camera height (lowR). The
  // collider's canopyR is tuned for clipping discs in flight and is far
  // narrower than a spruce's bottom branches, which is what matters when the
  // game decides whether the player and camera would be standing inside one.
  // Measured here, while every tree is still its own object (before batching).
  {
    const byPos = new Map();
    const key = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;
    for (const c of colliders) {
      if (c.canopyR > 0 && c.h >= 2.4) byPos.set(key(c.x, c.z), c);
    }
    const box = new THREE.Box3();
    const _lowScale = new THREE.Vector3();
    const _lowV = new THREE.Vector3();
    // Just above the follow camera's height (about 1.6 m).
    const LOW_EYE_Y = 1.9;
    for (const cid of Object.keys(courseGroups)) {
      const group = courseGroups[cid];
      group.updateMatrixWorld(true);
      for (const obj of group.children) {
        const c = byPos.get(key(obj.position.x, obj.position.z));
        if (!c) continue;
        let lowR = 0;
        obj.traverse((m) => {
          if (!m.isMesh || !m.geometry) return;
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
          // Foliage that stays above camera height frames the view rather
          // than filling it.
          if (box.min.y > LOW_EYE_Y) return;
          // Thin limbs and hanging strands start low at the trunk and reach
          // far out, and flat ground decals spread wide; none of them blocks
          // the view, so only bulky foliage and the trunk count.
          if (box.max.y - box.min.y < 0.15) return;
          m.getWorldScale(_lowScale);
          const gb = m.geometry.boundingBox;
          const thick = Math.min((gb.max.x - gb.min.x) * Math.abs(_lowScale.x), (gb.max.z - gb.min.z) * Math.abs(_lowScale.z));
          const reach = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
          if (thick < 0.45 && reach > 1.2) return;
          // Use the real vertices below camera height: bounding boxes of the
          // rotated, squashed foliage blobs hang far lower and wider than the
          // blobs themselves.
          const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            _lowV.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            if (_lowV.y > LOW_EYE_Y) continue;
            const r = Math.hypot(_lowV.x - c.x, _lowV.z - c.z);
            if (r > lowR) lowR = r;
          }
        });
        c.lowR = lowR;
      }
    }
  }

  for (const cid of MAIN_COURSE_IDS) {
    scatterGroundDetail(cid, courseGroups[cid]);
    batchStaticCourseGroup(courseGroups[cid]);
  }

  // -------------------------------------------------------------------------
  // 15. Per-Course 2D Uniform Spatial Hash for O(1) Collider Queries
  // -------------------------------------------------------------------------
  const COLLIDER_CELL = 12;
  const colliderGrids = {};
  function buildColliderGrid(cid) {
    const grid = new Map();
    const list = collidersByCourse[cid] || [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const maxR = Math.max(c.r || 0, c.canopyR || 0);
      const x0 = Math.floor((c.x - maxR) / COLLIDER_CELL);
      const x1 = Math.floor((c.x + maxR) / COLLIDER_CELL);
      const z0 = Math.floor((c.z - maxR) / COLLIDER_CELL);
      const z1 = Math.floor((c.z + maxR) / COLLIDER_CELL);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = (gx + 512) * 2048 + (gz + 512);
          let cell = grid.get(k);
          if (!cell) {
            cell = [];
            grid.set(k, cell);
          }
          cell.push(c);
        }
      }
    }
    colliderGrids[cid] = grid;
  }
  for (const cid of MAIN_COURSE_IDS) {
    buildColliderGrid(cid);
  }

  let _queryStamp = 0;
  function queryColliders(x, z, radius, visitor) {
    const grid = colliderGrids[currentThemeId];
    if (!grid) return;
    const x0 = Math.floor((x - radius) / COLLIDER_CELL);
    const x1 = Math.floor((x + radius) / COLLIDER_CELL);
    const z0 = Math.floor((z - radius) / COLLIDER_CELL);
    const z1 = Math.floor((z + radius) / COLLIDER_CELL);
    const stamp = ++_queryStamp;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const cell = grid.get((gx + 512) * 2048 + (gz + 512));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const c = cell[i];
          if (c._qs === stamp) continue;
          c._qs = stamp;
          if (visitor(c) === true) return;
        }
      }
    }
  }

  // Bake initial course's signs now that all pendingSignFaces are registered
  ensureCourseTextures(currentThemeId);

  function setQuality(level = 'high') {
    const perf = level === 'performance';
    perfMode = perf;
    const targetSize = perf ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== targetSize || sun.shadow.mapSize.y !== targetSize) {
      sun.shadow.mapSize.set(targetSize, targetSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.needsUpdate = true;
      shadowDirty = true;
    }
    pollenParticles.visible = !perf;
    fallLeavesMesh.visible = !perf;
    fireflies.visible = !perf;
  }

  const shadowTargetPos = new THREE.Vector3(0, 0, 0);
  const shadowSmoothPos = new THREE.Vector3(0, 0, 0);

  return {
    lake,
    gardenPonds,
    maplePonds,
    moabPools,
    baskets,
    tees,
    colliders,
    sun,
    queryColliders,
    getActiveColliders() {
      return collidersByCourse[currentThemeId] || colliders;
    },
    consumeShadowDirty() {
      const d = shadowDirty;
      shadowDirty = false;
      return d;
    },
    markShadowDirty() {
      shadowDirty = true;
    },
    setFocus(x, z) {
      shadowTargetPos.set(x, 0, z);
      skyDome.position.set(x, 0, z);
    },
    setCourseTheme,
    setTimeOfDay,
    setQuality,
    update(t, windVec) {
      skyUniforms.uTime.value = t;
      foliageWindUniforms.uTime.value = t;
      if (windVec) {
        foliageWindUniforms.uWind.value.set(windVec.x, windVec.z);
      }

      if (tex.waterNormal) {
        tex.waterNormal.offset.x = (t * 0.024) % 1;
        tex.waterNormal.offset.y = (t * 0.018) % 1;
      }

      const active = currentThemeId;

      // Water & biome animations gated strictly to the active course
      if (active === 'pumpkin') {
        lake.position.y = 0.045 + Math.sin(t * 0.8) * 0.012;
        for (let i = 0; i < swampMeshes.length; i++) {
          swampMeshes[i].position.y = 0.038 + Math.sin(t * 0.6 + i) * 0.008;
        }
        if (fireflies.visible) {
          const ffAttr = fireflyGeo.attributes.position;
          const ffArr = ffAttr.array;
          for (let i = 0; i < fireflyCount; i++) {
            const fb = fireflyBase[i];
            ffArr[i * 3] = fb.x + Math.sin(t * fb.speed + fb.phase) * 1.4;
            ffArr[i * 3 + 1] = fb.y + Math.sin(t * (fb.speed * 1.3) + fb.phase) * 0.55;
            ffArr[i * 3 + 2] = fb.z + Math.cos(t * fb.speed * 0.8 + fb.phase) * 1.4;
          }
          ffAttr.needsUpdate = true;
        }
      } else if (active === 'gargoyle') {
        for (let i = 0; i < gardenPonds.length; i++) {
          gardenPonds[i].position.y = 0.048 + Math.sin(t * 0.75 + i * 0.8) * 0.012;
        }
        for (let i = 0; i < butterflies.length; i++) {
          const bf = butterflies[i];
          const u = bf.userData;
          const a = t * u.speed + u.phase;
          bf.position.set(
            u.ox + Math.cos(a) * u.radius + Math.sin(a * 2.1) * 1.1,
            u.baseY + Math.sin(t * 2.6 + u.phase) * 0.45,
            u.oz + Math.sin(a) * u.radius * 0.85
          );
          bf.rotation.y = -a;
          const flap = Math.sin(t * 18 + u.phase) * 0.75;
          u.wingL.rotation.z = flap;
          u.wingR.rotation.z = -flap;
        }
      } else if (active === 'maple') {
        for (let i = 0; i < maplePonds.length; i++) {
          maplePonds[i].position.y = 0.048 + Math.sin(t * 0.72 + i * 0.9) * 0.012;
        }
        if (fallLeavesMesh.visible) {
          const windX = windVec ? windVec.x * 0.35 : 0.35;
          const windZ = windVec ? windVec.z * 0.35 : 0.25;
          for (let i = 0; i < fallLeafCount; i++) {
            const lf = fallLeafData[i];
            const y = ((lf.y - t * lf.fallSpeed) % 14 + 14) % 14 + 0.3;
            const x = lf.x + Math.sin(t * 1.1 + lf.swayPhase) * lf.swayAmp + windX * (14.3 - y) * 0.18;
            const z = lf.z + Math.cos(t * 0.9 + lf.swayPhase) * lf.swayAmp + windZ * (14.3 - y) * 0.18;
            fallLeafDummy.position.set(x, y, z);
            fallLeafDummy.rotation.set(
              t * lf.rotSpeed + lf.swayPhase,
              t * lf.rotSpeed * 0.7,
              Math.sin(t * 1.6 + lf.swayPhase) * 0.9
            );
            fallLeafDummy.scale.setScalar(lf.scale);
            fallLeafDummy.updateMatrix();
            fallLeavesMesh.setMatrixAt(i, fallLeafDummy.matrix);
          }
          fallLeavesMesh.instanceMatrix.needsUpdate = true;
        }
      } else if (active === 'moab') {
        for (let i = 0; i < moabPools.length; i++) {
          moabPools[i].position.y = 0.048 + Math.sin(t * 0.76 + i * 1.1) * 0.012;
        }
        for (let i = 0; i < canyonHawks.length; i++) {
          const h = canyonHawks[i];
          const ang = t * h.speed + h.phase;
          const nx = h.centerX + Math.cos(ang) * h.radius + Math.sin(ang * 2.0) * 3.5;
          const nz = h.centerZ + Math.sin(ang) * h.radius * 0.86;
          const ny = h.baseY + Math.sin(t * 0.45 + h.phase) * 2.4;
          const dx = (-Math.sin(ang) * h.radius + Math.cos(ang * 2.0) * 7.0) * h.speed;
          const dz = Math.cos(ang) * h.radius * 0.86 * h.speed;
          h.mesh.position.set(nx, ny, nz);
          h.mesh.rotation.y = Math.atan2(dx, dz);
          h.mesh.rotation.z = (h.speed > 0 ? -1 : 1) * (0.20 + Math.sin(t * 0.9 + h.phase) * 0.04);
          const flap = Math.sin(t * 2.8 + h.phase) * 0.06;
          h.mesh.userData.wingL.rotation.z = flap;
          h.mesh.userData.wingR.rotation.z = -flap;
        }
      }

      const activeFoam = foamRingsByCourse[active];
      if (activeFoam) {
        for (let i = 0; i < activeFoam.length; i++) {
          const ring = activeFoam[i];
          const pulse = 1 + Math.sin(t * 1.2 + i * 0.7) * 0.012;
          ring.scale.set(ring.userData.baseRx * pulse, ring.userData.baseRz * pulse, 1);
        }
      }

      const activeDf = dragonfliesByCourse[active];
      if (activeDf) {
        for (let i = 0; i < activeDf.length; i++) {
          const df = activeDf[i];
          const a = t * 1.5 + df.userData.phase;
          df.position.set(
            df.userData.originX + Math.sin(a) * 6 + Math.cos(a * 2.2) * 2,
            0.55 + Math.sin(t * 4.0 + df.userData.phase) * 0.22,
            df.userData.originZ + Math.cos(a) * 5 + Math.sin(a * 1.8) * 2
          );
          df.rotation.y = a + Math.PI / 2;
          df.userData.wings.rotation.z = Math.sin(t * 40) * 0.35;
        }
      }

      const windAngle = windVec ? Math.atan2(windVec.x, windVec.z) : t * 0.4;
      const windSpeed = windVec ? Math.hypot(windVec.x, windVec.z) : 1.5;
      const downwindYaw = windAngle - Math.PI * 0.5;
      const flutterFreq = 2.6 + windSpeed * 3.8;
      const flutterAmp = 0.06 + Math.min(0.28, windSpeed * 0.09);
      const calmDroop = -0.36 * Math.max(0, 1 - windSpeed * 0.45);
      const stretchX = 0.86 + Math.min(0.32, windSpeed * 0.11);

      const activeBaskets = basketsByCourse[active];
      if (activeBaskets) {
        for (let i = 0; i < activeBaskets.length; i++) {
          const flag = activeBaskets[i].userData.flag;
          if (flag && flag.visible) {
            flag.rotation.y = downwindYaw + Math.sin(t * flutterFreq + i * 1.3) * flutterAmp;
            flag.rotation.z = calmDroop + Math.cos(t * (flutterFreq * 0.7) + i) * 0.04;
            flag.scale.x = stretchX;
          }
        }
      }

      const activeRibbons = teeRibbonsByCourse[active];
      if (activeRibbons) {
        for (let i = 0; i < activeRibbons.length; i++) {
          const tr = activeRibbons[i];
          tr.ribbon.rotation.y =
            downwindYaw - tr.baseYaw + Math.sin(t * (flutterFreq * 1.15) + i * 1.7) * (flutterAmp * 1.15);
          tr.ribbon.rotation.z = calmDroop * 1.35 + Math.sin(t * (flutterFreq * 0.85) + i) * 0.07;
          tr.ribbon.scale.x = stretchX;
        }
      }

      // Texel-snapped directional shadow target: stops shadow shimmer and lets game.js skip idle shadow passes!
      const dxSun = shadowTargetPos.x - shadowSmoothPos.x;
      const dzSun = shadowTargetPos.z - shadowSmoothPos.z;
      if (dxSun * dxSun + dzSun * dzSun > 0.0025) {
        shadowSmoothPos.x += dxSun * 0.14;
        shadowSmoothPos.z += dzSun * 0.14;
      } else {
        shadowSmoothPos.x = shadowTargetPos.x;
        shadowSmoothPos.z = shadowTargetPos.z;
      }
      const texel = 144 / (sun.shadow.mapSize.x || 2048);
      const snapX = Math.round(shadowSmoothPos.x / texel) * texel;
      const snapZ = Math.round(shadowSmoothPos.z / texel) * texel;
      if (sun.target.position.x !== snapX || sun.target.position.z !== snapZ) {
        sun.target.position.set(snapX, 0, snapZ);
        sun.position.set(snapX + sunOffset.x, sunOffset.y, snapZ + sunOffset.z);
        sunRays.position.set(snapX + sunOffset.x, 95, snapZ + sunOffset.z);
        shadowDirty = true;
      }

      if (pollenParticles.visible) {
        const posAttr = pollenGeo.attributes.position;
        const pArr = posAttr.array;
        const wx = windVec ? windVec.x * 0.4 : 0.4;
        const wz = windVec ? windVec.z * 0.4 : 0.3;
        const sx0 = shadowTargetPos.x;
        const sz0 = shadowTargetPos.z;
        for (let i = 0; i < pollenCount; i++) {
          const i3 = i * 3;
          pArr[i3] += wx * 0.02;
          pArr[i3 + 1] += Math.sin(t * 1.5 + i) * 0.005;
          pArr[i3 + 2] += wz * 0.02;
          if (pArr[i3] > sx0 + 40) pArr[i3] = sx0 - 40;
          else if (pArr[i3] < sx0 - 40) pArr[i3] = sx0 + 40;
          if (pArr[i3 + 2] > sz0 + 40) pArr[i3 + 2] = sz0 - 40;
          else if (pArr[i3 + 2] < sz0 - 40) pArr[i3 + 2] = sz0 + 40;
        }
        posAttr.needsUpdate = true;
      }
    },
  };
}
