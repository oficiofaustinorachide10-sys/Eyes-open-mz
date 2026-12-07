import * as THREE from 'three';

function finalizeColorTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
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

  // Fine organic wood pores
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = darkHex;
  for (let p = 0; p < 900; p++) {
    const px = (p * 137.5) % 512;
    const py = (p * 73.1) % 512;
    ctx.fillRect(px, py, 6 + (p % 10), 1.2);
  }
  ctx.globalAlpha = 1;
  return finalizeColorTexture(cv, maxAnisotropy);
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
  const tex = finalizeColorTexture(cv, maxAnisotropy);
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
  grad.addColorStop(0.5, '#f4d986');
  grad.addColorStop(1, '#9d7220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#332005';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 988, 220);
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 968, 200);

  // Corner brass rivets
  const rivets = [
    [42, 42],
    [982, 42],
    [42, 214],
    [982, 214],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3109';
    ctx.fill();
  }

  ctx.fillStyle = '#251603';
  ctx.font = 'italic bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Elaborado por', 512, 104);
  ctx.font = 'bold 66px Georgia, serif';
  ctx.fillText('Ofício Rachide', 512, 184);

  const tex = finalizeColorTexture(cv, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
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

  const tex = finalizeColorTexture(cv, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createDieFaceTexture(pips: number, maxAnisotropy: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#f6ecd3';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 236);

  const map: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [[72, 72], [184, 184]],
    3: [[72, 72], [128, 128], [184, 184]],
    4: [[72, 72], [184, 72], [72, 184], [184, 184]],
    5: [[72, 72], [184, 72], [128, 128], [72, 184], [184, 184]],
    6: [[72, 64], [184, 64], [72, 128], [184, 128], [72, 192], [184, 192]],
  };

  const coords = map[pips] || map[1];
  for (const [x, y] of coords) {
    ctx.beginPath();
    ctx.arc(x, y, pips === 1 ? 26 : 19, 0, Math.PI * 2);
    ctx.fillStyle = pips === 1 ? '#9f1d27' : '#163829';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d4af37';
    ctx.stroke();
  }

  const tex = finalizeColorTexture(cv, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createLudoBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1500;
  const C = S / 15; // 100px per square
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;

  // Warm inlaid parchment/ivory base
  ctx.fillStyle = '#f5ecd4';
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
    ctx.strokeStyle = '#8b6514';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };

  // Grid tiles
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      let fill = '#f8f1de';
      // Colored home lanes & start cells
      if ((r === 7 && c >= 1 && c <= 5) || (r === 6 && c === 1)) fill = '#c8323c'; // Red
      else if ((c === 7 && r >= 1 && r <= 5) || (r === 1 && c === 8)) fill = '#1a8b55'; // Green
      else if ((r === 7 && c >= 9 && c <= 13) || (r === 8 && c === 13)) fill = '#dfa316'; // Yellow
      else if ((c === 7 && r >= 9 && r <= 13) || (r === 13 && c === 6)) fill = '#2765c2'; // Blue

      ctx.fillStyle = fill;
      ctx.fillRect(c * C, r * C, C, C);
      ctx.strokeStyle = 'rgba(72, 52, 22, 0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * C, r * C, C, C);
    }
  }

  // Safe stars (8 squares)
  const stars: [number, number][] = [
    [6, 1], [2, 6], [1, 8], [6, 12],
    [8, 13], [12, 8], [13, 6], [8, 2],
  ];
  stars.forEach(([r, c]) => {
    const isStart = (r === 6 && c === 1) || (r === 1 && c === 8) || (r === 8 && c === 13) || (r === 13 && c === 6);
    drawStar((c + 0.5) * C, (r + 0.5) * C, 30, 13, isStart ? '#f9e39e' : '#d4af37');
  });

  // 4 Corner Yards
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

    // Inner cream courtyard
    ctx.fillStyle = '#f6eedb';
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

    // 4 recessed token bases
    for (const [sr, sc] of y.spots) {
      ctx.beginPath();
      ctx.arc((sc + 0.5) * C, (sr + 0.5) * C, 46, 0, Math.PI * 2);
      ctx.fillStyle = y.bg;
      ctx.fill();
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  // Center Finish Triangles (6..9, 6..9)
  const cx = 7.5 * C;
  const cy = 7.5 * C;
  const x0 = 6 * C;
  const x1 = 9 * C;
  const y0 = 6 * C;
  const y1 = 9 * C;

  const tris: { pts: [number, number][]; col: string }[] = [
    { pts: [[x0, y0], [x0, y1], [cx, cy]], col: '#c8323c' }, // Left = Red
    { pts: [[x0, y0], [x1, y0], [cx, cy]], col: '#1a8b55' }, // Top = Green
    { pts: [[x1, y0], [x1, y1], [cx, cy]], col: '#dfa316' }, // Right = Yellow
    { pts: [[x0, y1], [x1, y1], [cx, cy]], col: '#2765c2' }, // Bottom = Blue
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
  drawStar(cx, cy, 42, 18, '#f7df94');

  const tex = finalizeColorTexture(cv, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
