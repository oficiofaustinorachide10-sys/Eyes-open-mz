import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  Brain,
  Clock,
  FlaskConical,
  GraduationCap,
  Library,
  LogIn,
  Mic,
  Sparkles,
  UserPlus,
  Volume2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { LabSectionId } from '../types/lab';
import { ScientificVideoPlayer } from './ScientificVideoPlayer';
import { LAB_MEDIA } from '../data/mediaAssets';

interface WelcomeSplashProps {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  onEnterLab: () => void;
  onGoogleCreateOrSignIn: () => Promise<void>;
}

const AmbientScientificVideoCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgA = new Image();
    imgA.src = LAB_MEDIA.welcomeNeuroscienceLab;
    const imgB = new Image();
    imgB.src = LAB_MEDIA.heroBrainVocalTract;

    const nodes = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 137) % 100) / 100,
      y: ((i * 251) % 100) / 100,
      vx: Math.cos(i * 1.4) * 0.00018,
      vy: Math.sin(i * 1.9) * 0.00015,
      r: 2 + (i % 3),
    }));

    let raf = 0;
    const start = performance.now();

    const drawCover = (img: HTMLImageElement, w: number, h: number, scale: number, panX: number, panY: number, alpha: number) => {
      if (!img.complete || img.naturalWidth === 0) return;
      const aspectImg = img.naturalWidth / img.naturalHeight;
      let drawW = w * scale;
      let drawH = drawW / aspectImg;
      if (drawH < h * scale) {
        drawH = h * scale;
        drawW = drawH * aspectImg;
      }
      const dx = (w - drawW) / 2 + panX * w;
      const dy = (h - drawH) / 2 + panY * h;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();
    };

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = (now - start) * 0.001;

      ctx.fillStyle = '#040b17';
      ctx.fillRect(0, 0, w, h);

      // Continuous cross-fading Ken-Burns scientific video loop (16s cycle)
      const cycle = (t % 16) / 16;
      const blend = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
      const panX = Math.sin(t * 0.16) * 0.03;
      const panY = Math.cos(t * 0.13) * 0.02;

      drawCover(imgA, w, h, 1.08 + Math.sin(t * 0.12) * 0.04, panX, panY, 0.85 * (1 - blend * 0.65));
      drawCover(imgB, w, h, 1.1 + Math.cos(t * 0.11) * 0.04, -panX, panY, 0.72 * blend);

      // Animated synaptic lattice overlay
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x = (n.x + n.vx + 1) % 1;
        n.y = (n.y + n.vy + 1) % 1;

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = (n.x - m.x) * w;
          const dy = (n.y - m.y) * h;
          const dist = Math.hypot(dx, dy);
          if (dist < 170) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 170) * 0.24})`;
            ctx.beginPath();
            ctx.moveTo(n.x * w, n.y * h);
            ctx.lineTo(m.x * w, m.y * h);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = 0.6 + 0.4 * Math.sin(t * 2.5 + i);
        ctx.fillStyle = `rgba(34, 211, 238, ${0.48 * pulse})`;
        ctx.beginPath();
        ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Harmonic acoustic waveform flowing across bottom band
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.lineWidth = 2;
      const baseWaveY = h * 0.86;
      for (let x = 0; x <= w; x += 8) {
        const nx = x / w;
        const y =
          baseWaveY +
          Math.sin(nx * 16 + t * 2.6) * 18 * Math.sin(nx * Math.PI) +
          Math.cos(nx * 28 - t * 1.8) * 8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      raf = requestAnimationFrame(render);
    };

    const resize = () => {
      canvas.width = Math.max(window.innerWidth, 960);
      canvas.height = Math.max(window.innerHeight, 600);
    };
    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
    />
  );
};

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({
  user,
  authLoading,
  authError,
  onEnterLab,
  onGoogleCreateOrSignIn,
}) => {
  return (
    <div className="relative min-h-screen bg-[#040c18] text-white flex flex-col justify-between overflow-hidden">
      {/* Continuous Looping Scientific Video Background */}
      <AmbientScientificVideoCanvas />

      {/* High-contrast directional overlay for editorial legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#040c18]/95 via-[#071529]/82 to-[#040c18]/55 pointer-events-none"
      />

      {/* Top minimal bar */}
      <header className="relative z-10 max-w-[1440px] mx-auto w-full px-6 sm:px-12 pt-6 flex items-center justify-between gap-4">
        <div className="text-sm font-bold tracking-wide text-cyan-300">
          LABORATÓRIO LINGUÍSTICO
        </div>
        <div className="text-xs font-medium text-slate-300">
          Por: <strong className="text-white">Ofício Rachide</strong>
        </div>
      </header>

      {/* Main Focal Hero */}
      <main className="relative z-10 max-w-[1440px] mx-auto w-full px-6 sm:px-12 py-12 flex-1 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center w-full">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-cyan-300">
              Neurociência, Fonética 3D/4D e Psicolinguística
            </p>
            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
              Bem vindo ao Laboratório linguistico
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              Da mente à palavra: a ciência por detrás da linguagem humana. Explore anatomia cerebral e fonadora médica em 3D/4D com cortes reais, síntese acústica e experiências empíricas.
            </p>

            {/* Primary Authentication & Entry Actions */}
            <div className="pt-2 space-y-4">
              {user ? (
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onEnterLab}
                    className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm sm:text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ENTRAR NO LABORATÓRIO ({user.displayName || 'Investigador'})
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void onGoogleCreateOrSignIn()}
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm sm:text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-5 h-5" />
                    {authLoading ? 'A ligar ao Google...' : 'Criar conta com Google'}
                  </button>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void onGoogleCreateOrSignIn()}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4 text-blue-700" />
                    Entrar
                  </button>

                  <button
                    type="button"
                    onClick={onEnterLab}
                    className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl border border-slate-500/70 hover:border-cyan-300 bg-slate-900/60 text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Explorar sem conta
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                Ao criar conta ou entrar com Google, todos os seus movimentos no site ficam guardados no histórico cronológico (dos mais recentes aos antigos).
              </p>

              {authError && (
                <div className="p-3 rounded-lg bg-rose-950/90 border border-rose-700 text-xs text-rose-200 max-w-lg">
                  {authError}
                </div>
              )}
            </div>
          </div>

          {/* Clean Scientific Highlight Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/80 bg-[#071529]/90 p-6 space-y-4">
              <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                O que vai explorar no laboratório
              </div>
              <ul className="space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <Brain className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Anatomia cerebral humana Z-Anatomy (giros, sulcos, substância branca e vasos 3D/4D).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Mic className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Aparelho fonador BodyParts3D em corte sagital com fluxo aéreo e pregas vocais 4D.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FlaskConical className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>7 experiências psicolinguísticas e acústicas com estatísticas reais na nuvem.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Histórico completo dos seus movimentos sincronizado na sua conta Google.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-800/80 py-4 px-6 sm:px-12 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4 max-w-[1440px] mx-auto w-full">
        <span>Laboratório Linguístico · Neurolinguística, Fonética e Aquisição</span>
        <span>Por: Ofício Rachide</span>
      </footer>
    </div>
  );
};

interface LandingHomeProps {
  onSelectSection: (section: LabSectionId) => void;
  completedModules: string[];
  historyCount: number;
  isSignedIn: boolean;
}

const MODULE_CARDS: {
  id: LabSectionId;
  code: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'modulo1',
    code: 'Módulo I',
    title: 'Cérebro e Linguagem',
    description: 'Malha médica Z-Anatomy 3D/4D com giros, sulcos, substância branca, vasos e cortes anatómicos.',
    icon: <Brain className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo2',
    code: 'Módulo II',
    title: 'Aparelho Fonador',
    description: '17 órgãos médicos BodyParts3D com ossos, cartilagens, veias, fluxo de ar 4D e corte sagital.',
    icon: <Mic className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo3',
    code: 'Módulo III',
    title: 'Alfabeto Fonético Internacional (AFI)',
    description: 'Tabela interativa categorizada com variedades do português, corte sagital 3D e síntese acústica.',
    icon: <Volume2 className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo4',
    code: 'Módulo IV',
    title: 'Triângulo e Quadrilátero Vocálico',
    description: 'Simulação 3D em corte sagital da língua, lábios e véu palatino com formantes F1/F2/F3.',
    icon: <Sparkles className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo5',
    code: 'Módulo V',
    title: 'Linguagem Humana vs Comunicação Animal',
    description: 'Fotografia naturalista comparada (primatas, golfinhos e aves) e bioacústica evolutiva.',
    icon: <Brain className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo6',
    code: 'Módulo VI',
    title: 'Aquisição da Linguagem e Alfabetização',
    description: 'Estúdio de consciência fonológica e silábica para crianças e docentes com feedback sonoro imediato.',
    icon: <GraduationCap className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo7',
    code: 'Módulo VII',
    title: 'Dificuldades da Fala e da Linguagem',
    description: 'Compêndio clínico educativo com localização anatómica 3D e distinção fala, língua e voz.',
    icon: <Mic className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'experimentos',
    code: 'Prática',
    title: 'Laboratório Experimental (Experiências 1–7)',
    description: 'Protocolos reais de decisão lexical, VOT, discriminação surdo/sonoro e transcrição com dados na nuvem.',
    icon: <FlaskConical className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'biblioteca',
    code: 'Acervo',
    title: 'Biblioteca Multimédia e PDFs',
    description: 'Vídeos científicos, atlas anatómicos, fichas imprimíveis em PDF e referências académicas.',
    icon: <Library className="w-5 h-5 text-blue-700" />,
  },
];

export const LandingHome: React.FC<LandingHomeProps> = ({
  onSelectSection,
  completedModules,
  historyCount,
  isSignedIn,
}) => {
  return (
    <div className="space-y-12 pb-16 animate-lab-in">
      {/* Hero Banner Section */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <div className="text-xs font-semibold text-cyan-300 tracking-wide">
              Por: Ofício Rachide · Investigação e Educação Científica
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              LABORATÓRIO LINGUÍSTICO
            </h1>
            <p className="text-lg sm:text-xl font-medium text-cyan-200">
              Da mente à palavra: a ciência por detrás da linguagem humana.
            </p>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Descubra como o cérebro, a cognição e o aparelho fonador trabalham em conjunto para tornar possível a linguagem humana. Explore anatomia médica 3D/4D, sons e experiências psicolinguísticas.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onSelectSection('modulo1')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                EXPLORAR CÉREBRO 3D/4D
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#exploracao-modulos"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-700 hover:border-cyan-400 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                VER TODOS OS MÓDULOS
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
              <img
                src={LAB_MEDIA.heroBrainVocalTract}
                alt="Rede cerebral da linguagem humana ligada ao aparelho fonador sagital e pulmões"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[280px] lg:min-h-[380px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Mission & Documentary Intro Video */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Missão do Laboratório</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Concebido para apoiar tanto o estudo individual quanto laboratórios físicos universitários e escolares, o <strong>Laboratório Linguístico</strong> une modelos anatómicos médicos tridimensionais e temporais (4D) com experimentação psicolinguística empírica.
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            Cada estrutura anatómica — dos giros corticais irrigados por artérias e veias até às cartilagens laríngeas e músculos da língua — pode ser seccionada, isolada e rodada em 360° para inspeção científica rigorosa.
          </p>
          <div className="pt-2 border-t border-slate-200 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Módulos visitados na conta</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {completedModules.length} / 7
              </span>
            </div>
            {isSignedIn && (
              <div className="flex items-center justify-between">
                <span>Movimentos no histórico cronológico</span>
                <button
                  type="button"
                  onClick={() => onSelectSection('historico')}
                  className="font-mono-tabular font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  {historyCount} registos →
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-xl font-bold text-slate-900">Vídeo Educativo Introdutório</h2>
          <ScientificVideoPlayer compact />
        </div>
      </section>

      {/* Module Navigator Grid */}
      <section id="exploracao-modulos" className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Arquitetura Curricular do Laboratório</h2>
            <p className="text-sm text-slate-600 mt-1">
              Selecione qualquer módulo ou estação experimental para iniciar a investigação.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('professores')}
            className="text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Aceder à Área dos Professores →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULE_CARDS.map((card) => {
            const visited = completedModules.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectSection(card.id)}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{card.code}</span>
                    <span>{visited ? 'Consultado' : 'Disponível'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {card.icon}
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                </div>

                <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 inline-flex items-center gap-1">
                  Abrir estação
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
