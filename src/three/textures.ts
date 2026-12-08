import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space normal map.
 */
function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.6
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function createWoodTexture(
  baseHex: string,
  darkHex: string,
  maxAnisotropy: number,
  rings = 26
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < rings; i++) {
    const yBase = (i / rings) * 512;
    ctx.strokeStyle = darkHex;
    ctx.globalAlpha = 0.14 + (i % 3) * 0.06;
    ctx.lineWidth = 1.5 + (i % 4) * 0.9;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const wave =
        Math.sin(x * 0.018 + i * 0.7) * 9 +
        Math.sin(x * 0.045 + i * 1.9) * 3.5;
      const y = yBase + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.globalAlpha = 0.08;
  ctx.fillStyle = darkHex;
  for (let p = 0; p < 900; p++) {
    const px = (p * 137.5) % 512;
    const py = (p * 73.1) % 512;
    ctx.fillRect(px, py, 6 + (p % 10), 1.2);
  }
  ctx.globalAlpha = 1;
  return finalizeColorTexture(cv, maxAnisotropy, true);
}

/**
 * High-resolution photorealistic wood + lacquer paint PBR texture set (albedo + normal + roughness).
 * Activated when the room lamp is switched ON.
 */
export function createPhotorealisticWoodPBR(
  baseHex: string,
  darkHex: string,
  maxAnisotropy: number,
  rings = 42,
  withTileBevel = true
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;

  const hCv = document.createElement('canvas');
  hCv.width = S;
  hCv.height = S;
  const hCtx = hCv.getContext('2d')!;

  const rCv = document.createElement('canvas');
  rCv.width = S;
  rCv.height = S;
  const rCtx = rCv.getContext('2d')!;

  // Warm base gradient for authentic depth under studio lamp
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, baseHex);
  bg.addColorStop(0.5, baseHex);
  bg.addColorStop(1, darkHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, S, S);

  rCtx.fillStyle = '#404040'; // satin lacquer base
  rCtx.fillRect(0, 0, S, S);

  // Cathedral wood grain rings + matching normal height grooves
  for (let i = 0; i < rings; i++) {
    const yBase = (i / rings) * S;
    const lw = 1.6 + (i % 5) * 1.1;
    ctx.strokeStyle = darkHex;
    ctx.globalAlpha = 0.22 + (i % 4) * 0.07;
    ctx.lineWidth = lw;

    hCtx.strokeStyle = '#5a5a5a';
    hCtx.globalAlpha = 0.35;
    hCtx.lineWidth = lw * 1.1;

    rCtx.strokeStyle = '#6e6e6e';
    rCtx.globalAlpha = 0.28;
    rCtx.lineWidth = lw;

    ctx.beginPath();
    hCtx.beginPath();
    rCtx.beginPath();

    for (let x = 0; x <= S; x += 8) {
      const knotPull =
        Math.exp(-Math.pow((x - 360) / 140, 2) - Math.pow((yBase - 420) / 110, 2)) * 46;
      const wave =
        Math.sin(x * 0.009 + i * 0.65) * 20 +
        Math.sin(x * 0.024 + i * 1.7) * 7.5 +
        Math.cos(x * 0.052 + i * 0.4) * 2.2 +
        knotPull;
      const y = yBase + wave;
      if (x === 0) {
        ctx.moveTo(x, y);
        hCtx.moveTo(x, y);
        rCtx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        hCtx.lineTo(x, y);
        rCtx.lineTo(x, y);
      }
    }
    ctx.stroke();
    hCtx.stroke();
    rCtx.stroke();
  }

  // Highlight medullary fibers & natural wood flecks
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 1600; i++) {
    const px = (i * 211.7) % S;
    const py = (i * 119.3) % S;
    const w = 10 + (i % 24);
    ctx.fillRect(px, py, w, 1.3);
    hCtx.fillStyle = '#b4b4b4';
    hCtx.fillRect(px, py, w, 1.3);
  }

  // Subtle hand-rubbed organic knot
  const knotGrad = ctx.createRadialGradient(360, 420, 4, 360, 420, 62);
  knotGrad.addColorStop(0, 'rgba(10,5,2,0.55)');
  knotGrad.addColorStop(0.55, 'rgba(20,10,4,0.22)');
  knotGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = knotGrad;
  ctx.beginPath();
  ctx.arc(360, 420, 62, 0, Math.PI * 2);
  ctx.fill();

  // Optional carved inlaid square bevel around perimeter
  if (withTileBevel) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, S - 22, S - 22);

    ctx.strokeStyle = 'rgba(255, 240, 200, 0.14)';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, S - 48, S - 48);

    hCtx.globalAlpha = 1;
    hCtx.strokeStyle = '#181818';
    hCtx.lineWidth = 26;
    hCtx.strokeRect(13, 13, S - 26, S - 26);

    hCtx.strokeStyle = '#dcdcdc';
    hCtx.lineWidth = 10;
    hCtx.strokeRect(30, 30, S - 60, S - 60);
  }

  const normalCv = heightCanvasToNormalCanvas(hCv, 2.5);
  return {
    map: finalizeColorTexture(cv, maxAnisotropy, false),
    normalMap: finalizeDataTexture(normalCv, maxAnisotropy, false),
    roughnessMap: finalizeDataTexture(rCv, maxAnisotropy, false),
  };
}

export function createFeltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0c432d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = (i * 97.3) % 512;
    const y = (i * 53.7) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = finalizeColorTexture(cv, maxAnisotropy, true);
  tex.repeat.set(3, 3);
  return tex;
}

export function createPlaqueTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#c89e40');
  grad.addColorStop(0.5, '#f6de92');
  grad.addColorStop(1, '#a07422');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#2d1b04';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 992, 224);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, 968, 200);

  const rivets = [
    [42, 42],
    [982, 42],
    [42, 214],
    [982, 214],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#3b2406';
    ctx.fill();
  }

  ctx.fillStyle = '#1f1202';
  ctx.font = 'italic bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Assinado por', 512, 92);
  ctx.font = 'bold 78px Georgia, serif';
  ctx.fillText('Ofício Rachide', 512, 184);

  return finalizeColorTexture(cv, maxAnisotropy, false);
}

export function createClockDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#f6eed9';
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9a7224';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#1f2937';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r1 = isHour ? 196 : 208;
    const r2 = 220;
    ctx.lineWidth = isHour ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
    ctx.stroke();
  }

  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nums = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
  nums.forEach((n, idx) => {
    const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(n, 256 + Math.cos(a) * 165, 256 + Math.sin(a) * 165);
  });

  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillStyle = '#7c5b16';
  ctx.fillText('RACHIDE', 256, 178);

  return finalizeColorTexture(cv, maxAnisotropy, false);
}

const PIP_MAP: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.28], [0.72, 0.72]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.29, 0.24], [0.71, 0.24], [0.29, 0.5], [0.71, 0.5], [0.29, 0.76], [0.71, 0.76]],
};

export function createDieFaceTexture(pips: number, maxAnisotropy: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#f6ecd3';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 236);

  const coords = PIP_MAP[pips] || PIP_MAP[1];
  for (const [nx, ny] of coords) {
    const x = nx * 256;
    const y = ny * 256;
    ctx.beginPath();
    ctx.arc(x, y, pips === 1 ? 26 : 19, 0, Math.PI * 2);
    ctx.fillStyle = pips === 1 ? '#9f1d27' : '#163829';
    ctx.fill();
  }

  return finalizeColorTexture(cv, maxAnisotropy, false);
}

/**
 * Photorealistic macro-grade die face (ivory/bone grain + recessed 3D concave pips + normal map).
 */
export function createRealisticDieFacePBR(
  pips: number,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;

  const hCv = document.createElement('canvas');
  hCv.width = S;
  hCv.height = S;
  const hCtx = hCv.getContext('2d')!;

  // Rich natural warm ivory/bone gradient with soft edge shading
  const rad = ctx.createRadialGradient(S * 0.45, S * 0.42, 40, S * 0.5, S * 0.5, S * 0.68);
  rad.addColorStop(0, '#fcf7e8');
  rad.addColorStop(0.65, '#f0e2c2');
  rad.addColorStop(1, '#d8c398');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, S, S);

  hCtx.fillStyle = '#d8d8d8';
  hCtx.fillRect(0, 0, S, S);

  // Subtle organic bone/marble micro-mottling
  for (let i = 0; i < 650; i++) {
    const x = (i * 157.3) % S;
    const y = (i * 93.1) % S;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(175,140,88,0.045)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 5), 0, Math.PI * 2);
    ctx.fill();
  }

  // Deeply drilled concave spherical pips with bevel lip & paint pool
  const coords = PIP_MAP[pips] || PIP_MAP[1];
  const r = pips === 1 ? 56 : 40;
  for (const [nx, ny] of coords) {
    const x = nx * S;
    const y = ny * S;

    // Outer drilled rim catchlight on albedo
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,250,235,0.55)';
    ctx.fill();

    // Concave enamel dot gradient
    const pipGrad = ctx.createRadialGradient(x - r * 0.22, y - r * 0.22, r * 0.1, x, y, r);
    if (pips === 1) {
      pipGrad.addColorStop(0, '#c82333');
      pipGrad.addColorStop(0.7, '#8e131e');
      pipGrad.addColorStop(1, '#4c070d');
    } else {
      pipGrad.addColorStop(0, '#2a2d34');
      pipGrad.addColorStop(0.75, '#12151a');
      pipGrad.addColorStop(1, '#050608');
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = pipGrad;
    ctx.fill();

    // Subtle specular rim crescent on bottom-right edge of drilled dimple
    ctx.beginPath();
    ctx.arc(x, y, r - 2, 0.2, Math.PI * 0.8);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Heightmap crater (smooth bowl depression for realistic normal shading)
    const hGrad = hCtx.createRadialGradient(x, y, 2, x, y, r + 5);
    hGrad.addColorStop(0, '#101010');
    hGrad.addColorStop(0.75, '#484848');
    hGrad.addColorStop(0.95, '#bbbbbb');
    hGrad.addColorStop(1, '#d8d8d8');
    hCtx.fillStyle = hGrad;
    hCtx.beginPath();
    hCtx.arc(x, y, r + 5, 0, Math.PI * 2);
    hCtx.fill();
  }

  const normalCv = heightCanvasToNormalCanvas(hCv, 3.2);
  return {
    map: finalizeColorTexture(cv, maxAnisotropy, false),
    normalMap: finalizeDataTexture(normalCv, maxAnisotropy, false),
  };
}

export function createLudoBoardTexture(maxAnisotropy: number, photorealistic = false): THREE.CanvasTexture {
  const S = photorealistic ? 1500 : 1200;
  const C = S / 15;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = photorealistic ? '#efe2c5' : '#f5ecd4';
  ctx.fillRect(0, 0, S, S);

  const drawStar = (cx: number, cy: number, rOut: number, rIn: number, fill: string) => {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#6f4e10';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };

  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      let fill = photorealistic ? '#f3e7cb' : '#f8f1de';
      if ((r === 7 && c >= 1 && c <= 5) || (r === 6 && c === 1)) fill = '#c8323c';
      else if ((c === 7 && r >= 1 && r <= 5) || (r === 1 && c === 8)) fill = '#1a8b55';
      else if ((r === 7 && c >= 9 && c <= 13) || (r === 8 && c === 13)) fill = '#dfa316';
      else if ((c === 7 && r >= 9 && r <= 13) || (r === 13 && c === 6)) fill = '#2765c2';

      ctx.fillStyle = fill;
      ctx.fillRect(c * C, r * C, C, C);
      ctx.strokeStyle = photorealistic ? 'rgba(54, 34, 12, 0.55)' : 'rgba(72, 52, 22, 0.38)';
      ctx.lineWidth = photorealistic ? 2.5 : 2;
      ctx.strokeRect(c * C, r * C, C, C);
    }
  }

  const stars: [number, number][] = [
    [6, 1], [2, 6], [1, 8], [6, 12],
    [8, 13], [12, 8], [13, 6], [8, 2],
  ];
  stars.forEach(([r, c]) => {
    const isStart = (r === 6 && c === 1) || (r === 1 && c === 8) || (r === 8 && c === 13) || (r === 13 && c === 6);
    drawStar((c + 0.5) * C, (r + 0.5) * C, C * 0.3, C * 0.13, isStart ? '#f9e39e' : '#d4af37');
  });

  const yards: { r: number; c: number; bg: string; rim: string; spots: [number, number][] }[] = [
    { r: 0, c: 0, bg: '#9e1c26', rim: '#d9b04c', spots: [[1.8, 1.8], [1.8, 3.2], [3.2, 1.8], [3.2, 3.2]] },
    { r: 0, c: 9, bg: '#0f6a40', rim: '#d9b04c', spots: [[1.8, 10.8], [1.8, 12.2], [3.2, 10.8], [3.2, 12.2]] },
    { r: 9, c: 9, bg: '#b8830d', rim: '#f7df94', spots: [[10.8, 10.8], [10.8, 12.2], [12.2, 10.8], [12.2, 12.2]] },
    { r: 9, c: 0, bg: '#194995', rim: '#d9b04c', spots: [[10.8, 1.8], [10.8, 3.2], [12.2, 1.8], [12.2, 3.2]] },
  ];

  for (const y of yards) {
    ctx.fillStyle = y.bg;
    ctx.fillRect(y.c * C, y.r * C, 6 * C, 6 * C);
    ctx.strokeStyle = y.rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(y.c * C + 4, y.r * C + 4, 6 * C - 8, 6 * C - 8);

    ctx.fillStyle = photorealistic ? '#f2e6ca' : '#f6eedb';
    const rx = (y.c + 0.9) * C;
    const ry = (y.r + 0.9) * C;
    const rw = 4.2 * C;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(rx, ry, rw, rw, 28);
    } else {
      ctx.rect(rx, ry, rw, rw);
    }
    ctx.fill();
    ctx.strokeStyle = y.rim;
    ctx.lineWidth = 5;
    ctx.stroke();

    for (const [sr, sc] of y.spots) {
      ctx.beginPath();
      ctx.arc((sc + 0.5) * C, (sr + 0.5) * C, C * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = y.bg;
      ctx.fill();
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  const cx = 7.5 * C;
  const cy = 7.5 * C;
  const x0 = 6 * C;
  const x1 = 9 * C;
  const y0 = 6 * C;
  const y1 = 9 * C;

  const tris: { pts: [number, number][]; col: string }[] = [
    { pts: [[x0, y0], [x0, y1], [cx, cy]], col: '#c8323c' },
    { pts: [[x0, y0], [x1, y0], [cx, cy]], col: '#1a8b55' },
    { pts: [[x1, y0], [x1, y1], [cx, cy]], col: '#dfa316' },
    { pts: [[x0, y1], [x1, y1], [cx, cy]], col: '#2765c2' },
  ];
  for (const t of tris) {
    ctx.beginPath();
    ctx.moveTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.lineTo(t.pts[2][0], t.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = t.col;
    ctx.fill();
    ctx.strokeStyle = '#f5dc8f';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  drawStar(cx, cy, C * 0.42, C * 0.18, '#f7df94');

  // Subtle wood fiber + varnish texture overlay when photorealistic lamp is ON
  if (photorealistic) {
    ctx.globalAlpha = 0.09;
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = i % 2 === 0 ? '#3e210d' : '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const yLine = (i / 160) * S;
      ctx.moveTo(0, yLine);
      ctx.bezierCurveTo(S * 0.33, yLine + 14, S * 0.66, yLine - 14, S, yLine);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return finalizeColorTexture(cv, maxAnisotropy, false);
}

export function createLudoBoardNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1024;
  const C = S / 15;
  const hCv = document.createElement('canvas');
  hCv.width = S;
  hCv.height = S;
  const hCtx = hCv.getContext('2d')!;
  hCtx.fillStyle = '#a0a0a0';
  hCtx.fillRect(0, 0, S, S);

  // Recessed seams between every tile
  hCtx.strokeStyle = '#484848';
  hCtx.lineWidth = 3;
  for (let i = 0; i <= 15; i++) {
    hCtx.beginPath();
    hCtx.moveTo(i * C, 0);
    hCtx.lineTo(i * C, S);
    hCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, i * C);
    hCtx.lineTo(S, i * C);
    hCtx.stroke();
  }

  // Subtle wood-grain relief across painted board
  hCtx.strokeStyle = 'rgba(130,130,130,0.35)';
  hCtx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * S;
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(S, y + Math.sin(i * 0.5) * 6);
    hCtx.stroke();
  }

  const normalCv = heightCanvasToNormalCanvas(hCv, 2.2);
  return finalizeDataTexture(normalCv, maxAnisotropy, false);
}
