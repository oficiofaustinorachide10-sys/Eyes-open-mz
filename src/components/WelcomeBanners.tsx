import React, { useEffect, useRef, useState } from 'react';

interface BannerSlide {
  id: string;
  src: string;
  alt: string;
}

function generateParlorBannerDataUrl(
  variant: 'checkers_closeup' | 'ludo_dice_vip' | 'golden_crown_table'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Base emerald-obsidian radial gradient
  const bg = ctx.createRadialGradient(540, 420, 80, 820, 450, 1180);
  if (variant === 'checkers_closeup') {
    bg.addColorStop(0, '#18593f');
    bg.addColorStop(0.42, '#07271b');
    bg.addColorStop(1, '#020906');
  } else if (variant === 'ludo_dice_vip') {
    bg.addColorStop(0, '#144b38');
    bg.addColorStop(0.45, '#072017');
    bg.addColorStop(1, '#020605');
  } else {
    bg.addColorStop(0, '#1e5c42');
    bg.addColorStop(0.38, '#09241a');
    bg.addColorStop(1, '#020705');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1600, 900);

  // Subtle architectural parlor arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(247, 223, 148, 0.14)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 830);
  ctx.quadraticCurveTo(420, 740, 1120, 870);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217, 176, 76, 0.24)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(520, 0);
  ctx.lineTo(1060, 900);
  ctx.stroke();
  ctx.restore();

  // Ambient soft bokeh orbs
  const orbs = [
    { x: 260, y: 210, r: 190, a: 0.16, col: '#f7df94' },
    { x: 520, y: 390, r: 260, a: 0.12, col: '#16a34a' },
    { x: 1120, y: 250, r: 220, a: 0.1, col: '#d9b04c' },
    { x: 380, y: 690, r: 210, a: 0.14, col: '#f5dc8f' },
  ];
  for (const o of orbs) {
    const g = ctx.createRadialGradient(o.x, o.y, 10, o.x, o.y, o.r);
    g.addColorStop(0, o.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = o.a;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Stylized photorealistic perspective board surface on left
  ctx.save();
  ctx.translate(410, 560);
  ctx.rotate(-0.24);
  ctx.scale(1.18, 0.56);

  // Mahogany border
  const frameGrad = ctx.createLinearGradient(-340, -340, 340, 340);
  frameGrad.addColorStop(0, '#5a2e16');
  frameGrad.addColorStop(0.5, '#3b1c0b');
  frameGrad.addColorStop(1, '#1d0b03');
  ctx.fillStyle = frameGrad;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 45;
  ctx.fillRect(-310, -310, 620, 620);
  ctx.strokeStyle = '#d9b04c';
  ctx.lineWidth = 4;
  ctx.strokeRect(-300, -300, 600, 600);

  // 8x8 inlaid board squares
  const sq = 65;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const dark = (r + c) % 2 === 1;
      if (variant === 'ludo_dice_vip') {
        if (r < 3 && c < 3) ctx.fillStyle = '#991b1b';
        else if (r < 3 && c > 4) ctx.fillStyle = '#14532d';
        else if (r > 4 && c < 3) ctx.fillStyle = '#1e3a8a';
        else if (r > 4 && c > 4) ctx.fillStyle = '#926c14';
        else ctx.fillStyle = dark ? '#103526' : '#ecdfc0';
      } else {
        ctx.fillStyle = dark ? '#0d261c' : '#ebdcb9';
      }
      ctx.fillRect(-260 + c * sq, -260 + r * sq, sq, sq);
    }
  }

  // Sculpted luxury checker / pawn discs
  const pieces =
    variant === 'ludo_dice_vip'
      ? [
          { x: -120, y: -90, c: '#f7df94', rim: '#785614' },
          { x: -30, y: 20, c: '#c4302b', rim: '#450a0a' },
          { x: 90, y: -50, c: '#2563eb', rim: '#172554' },
          { x: 140, y: 110, c: '#16a34a', rim: '#052e16' },
        ]
      : [
          { x: -162, y: 32, c: '#f7df94', rim: '#6b4d11' },
          { x: -32, y: -96, c: '#111815', rim: '#d9b04c' },
          { x: 98, y: 32, c: '#f7df94', rim: '#6b4d11' },
          { x: -98, y: 162, c: '#141918', rim: '#d9b04c' },
          { x: 162, y: -162, c: '#f7df94', rim: '#6b4d11' },
        ];

  for (const p of pieces) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    const pg = ctx.createRadialGradient(p.x - 10, p.y - 12, 4, p.x, p.y, 34);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.28, p.c);
    pg.addColorStop(1, p.rim);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.rim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Golden foreground light sweep
  const sweep = ctx.createLinearGradient(0, 680, 1600, 900);
  sweep.addColorStop(0, 'rgba(247, 223, 148, 0)');
  sweep.addColorStop(0.5, 'rgba(247, 223, 148, 0.14)');
  sweep.addColorStop(1, 'rgba(247, 223, 148, 0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 650, 1600, 250);

  return canvas.toDataURL('image/jpeg', 0.88);
}

let cachedSlides: BannerSlide[] | null = null;
function getSlides(): BannerSlide[] {
  if (cachedSlides) return cachedSlides;
  const generated1 = generateParlorBannerDataUrl('checkers_closeup');
  const generated2 = generateParlorBannerDataUrl('ludo_dice_vip');
  const generated3 = generateParlorBannerDataUrl('golden_crown_table');
  cachedSlides = [
    {
      id: 'hero-photo',
      src: '/assets/aistudio/file_00000000b868820aa332504b8c33fbb6_a9a22429.png',
      alt: 'Salão de Jogos VIP com tabuleiro de damas e dados',
    },
    ...(generated1
      ? [{ id: 'checkers-vip', src: generated1, alt: 'Tabuleiro de Damas em mogno iluminado' }]
      : []),
    ...(generated2
      ? [{ id: 'ludo-vip', src: generated2, alt: 'Mesa real de Ludo em estilo noturno' }]
      : []),
    ...(generated3
      ? [{ id: 'crown-vip', src: generated3, alt: 'Mesa noturna esmeralda e dourado' }]
      : []),
  ];
  return cachedSlides;
}

export const WelcomeBanners: React.FC = () => {
  const [slides] = useState<BannerSlide[]>(() => getSlides());
  const [activeIdx, setActiveIdx] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(id);
  }, [slides.length]);

  // Subtle floating golden dust particles canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.35,
      r: 0.9 + Math.random() * 2.1,
      alpha: 0.16 + Math.random() * 0.42,
    }));

    let rafId = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(247, 223, 148, ${p.alpha})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#020906]">
      {slides.map((slide, idx) => {
        const isActive = idx === activeIdx;
        return (
          <img
            key={slide.id}
            src={slide.src}
            alt={slide.alt}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[1800ms] ease-in-out banner-ken-burns ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
        );
      })}

      {/* Deep cinematic emerald/black vignette preserving clarity of text */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 28% 48%, rgba(5, 28, 19, 0.25) 0%, rgba(2, 11, 7, 0.72) 55%, rgba(1, 5, 4, 0.92) 100%)',
        }}
      />

      {/* Subtle floating golden dust particles */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-75" />

      {/* Subtle metallic gold curve accents at bottom */}
      <svg
        viewBox="0 0 1600 180"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 right-0 w-full h-24 opacity-60"
        aria-hidden="true"
      >
        <path
          d="M0,120 Q420,40 960,130 T1600,70 L1600,180 L0,180 Z"
          fill="rgba(4, 24, 16, 0.78)"
        />
        <path
          d="M0,120 Q420,40 960,130 T1600,70"
          fill="none"
          stroke="rgba(247, 223, 148, 0.45)"
          strokeWidth="2.2"
        />
      </svg>
    </div>
  );
};
