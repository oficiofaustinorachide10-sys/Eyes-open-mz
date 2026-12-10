import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { acousticEngine } from '../audio/acousticEngine';
import { LAB_MEDIA } from '../data/mediaAssets';

export interface DocumentaryChapter {
  id: string;
  title: string;
  durationSec: number;
  imageSrc: string;
  narrationPt: string;
  keyCaption: string;
  mode: 'brain_circuit' | 'vocal_airflow' | 'evolution' | 'literacy';
}

export const DOCUMENTARY_SERIES: DocumentaryChapter[] = [
  {
    id: 'ch_intro',
    title: 'Da Intenção Neural à Onda Acústica',
    durationSec: 12,
    imageSrc: LAB_MEDIA.heroBrainVocalTract,
    narrationPt:
      'A linguagem humana nasce da integração rápida entre redes corticais distribuídas e a engenharia biomecânica do aparelho fonador.',
    keyCaption: 'Capítulo 1 · Rede cortical da linguagem conectada ao trato vocal e pulmões',
    mode: 'brain_circuit',
  },
  {
    id: 'ch_brain',
    title: 'Neurociência da Linguagem: Redes e Substância Branca',
    durationSec: 12,
    imageSrc: LAB_MEDIA.brainNetworksAnatomy,
    narrationPt:
      'O córtex auditivo, a área de Wernicke, o giro angular e a área de Broca comunicam através de feixes de substância branca como o fascículo arqueado.',
    keyCaption: 'Capítulo 2 · Fluxo bidirecional entre compreensão temporal e programação motora frontal',
    mode: 'brain_circuit',
  },
  {
    id: 'ch_vocal',
    title: 'Aerodinâmica da Fala e Vibração Glótica',
    durationSec: 12,
    imageSrc: LAB_MEDIA.vocalTractSagittal,
    narrationPt:
      'O ar expirado pelos pulmões faz vibrar as pregas vocais na laringe e é moldado dinamicamente pela faringe, língua, véu palatino e lábios.',
    keyCaption: 'Capítulo 3 · Filtragem acústica supralaríngea: vogais orais, nasais e consoantes',
    mode: 'vocal_airflow',
  },
  {
    id: 'ch_animals',
    title: 'Evolução e Comunicação Animal Comparada',
    durationSec: 12,
    imageSrc: LAB_MEDIA.animalCommunicationScience,
    narrationPt:
      'Outras espécies comunicam com riqueza acústica e social, mas apenas a espécie humana combina aprendizagem vocal aberta e sintaxe recursiva.',
    keyCaption: 'Capítulo 4 · Primatas, golfinhos e aves canoras face à faculdade humana',
    mode: 'evolution',
  },
];

interface ScientificVideoPlayerProps {
  chapters?: DocumentaryChapter[];
  initialChapterId?: string;
  compact?: boolean;
}

export const ScientificVideoPlayer: React.FC<ScientificVideoPlayerProps> = ({
  chapters = DOCUMENTARY_SERIES,
  initialChapterId,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});
  const [activeIdx, setActiveIdx] = useState(() => {
    if (!initialChapterId) return 0;
    const found = chapters.findIndex((c) => c.id === initialChapterId);
    return found >= 0 ? found : 0;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);
  const [narrationEnabled, setNarrationEnabled] = useState(true);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const activeChapter = chapters[activeIdx] || chapters[0];

  // Preload high-res scientific images for smooth 60fps canvas rendering
  useEffect(() => {
    chapters.forEach((ch) => {
      if (!imagesRef.current[ch.imageSrc]) {
        const img = new Image();
        img.src = ch.imageSrc;
        imagesRef.current[ch.imageSrc] = img;
      }
    });
  }, [chapters]);

  // Narration trigger on play or chapter switch
  useEffect(() => {
    if (!isPlaying || !narrationEnabled) {
      if (!isPlaying) acousticEngine.stopSpeech();
      return;
    }
    acousticEngine.speakPortuguese(activeChapter.narrationPt, 'pt-PT', 0.95);
    return () => {
      acousticEngine.stopSpeech();
    };
  }, [activeIdx, isPlaying, narrationEnabled, activeChapter.narrationPt]);

  // Playback timer + animation loop
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;

      let nextSec = progressSec;
      if (isPlaying) {
        setProgressSec((prev) => {
          const val = prev + dt;
          if (val >= activeChapter.durationSec) {
            if (activeIdx < chapters.length - 1) {
              setActiveIdx((i) => i + 1);
              return 0;
            }
            setIsPlaying(false);
            return activeChapter.durationSec;
          }
          nextSec = val;
          return val;
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#071222';
          ctx.fillRect(0, 0, w, h);

          const img = imagesRef.current[activeChapter.imageSrc];
          if (img && img.complete && img.naturalWidth > 0) {
            const pan = isPlaying ? Math.sin(now * 0.0005) * 0.025 : 0;
            const scale = 1.04 + (nextSec / activeChapter.durationSec) * 0.04;
            const aspectImg = img.naturalWidth / img.naturalHeight;
            const aspectCanvas = w / h;
            let drawW = w * scale;
            let drawH = drawW / aspectImg;
            if (drawH < h * scale) {
              drawH = h * scale;
              drawW = drawH * aspectImg;
            }
            const dx = (w - drawW) / 2 + pan * w;
            const dy = (h - drawH) / 2;
            ctx.globalAlpha = 0.92;
            ctx.drawImage(img, dx, dy, drawW, drawH);
            ctx.globalAlpha = 1;
            if (aspectCanvas > 0) {
              // Subtle scientific dark vignette for subtitle contrast
              const grad = ctx.createLinearGradient(0, h * 0.55, 0, h);
              grad.addColorStop(0, 'rgba(7, 18, 34, 0)');
              grad.addColorStop(1, 'rgba(7, 18, 34, 0.92)');
              ctx.fillStyle = grad;
              ctx.fillRect(0, h * 0.55, w, h * 0.45);
            }
          }

          // Animated acoustic waveform overlay along bottom stage
          const waveY = h - 74;
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let x = 28; x <= w - 28; x += 6) {
            const normX = x / w;
            const amp =
              activeChapter.mode === 'vocal_airflow'
                ? 18
                : activeChapter.mode === 'evolution'
                  ? 14
                  : 11;
            const phase = now * 0.006 + normX * 22;
            const yOffset = Math.sin(phase) * Math.cos(normX * 7 + now * 0.002) * amp;
            if (x === 28) ctx.moveTo(x, waveY + yOffset);
            else ctx.lineTo(x, waveY + yOffset);
          }
          ctx.stroke();

          // Caption text inside documentary frame
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText(activeChapter.title, 28, h - 42);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
          ctx.fillText(activeChapter.keyCaption, 28, h - 20);
        }
      }

      raf = requestAnimationFrame(drawFrame);
    };

    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [activeChapter, activeIdx, chapters.length, isPlaying, progressSec]);

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportStatus('Exportação WebM indisponível neste navegador.');
      return;
    }
    try {
      setExportStatus('A gravar capítulo em vídeo WebM (5s)...');
      setIsPlaying(true);
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeChapter.id}_laboratorio_linguistico.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setExportStatus('Vídeo WebM descarregado com sucesso.');
      };
      recorder.start();
      setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 5000);
    } catch {
      setExportStatus('Não foi possível exportar o fluxo WebM neste ambiente.');
    }
  };

  const pct = Math.min(100, (progressSec / activeChapter.durationSec) * 100);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden text-white">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={960}
          height={compact ? 420 : 500}
          className="w-full h-auto block bg-[#071222]"
        />
      </div>

      {/* Controls Bar */}
      <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Pausar Vídeo' : 'Reproduzir Vídeo'}
          </button>

          <button
            type="button"
            onClick={() => {
              setProgressSec(0);
              setIsPlaying(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            title="Reiniciar capítulo"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>

          <button
            type="button"
            onClick={() => setNarrationEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              narrationEnabled
                ? 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            {narrationEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Narração PT
          </button>

          <div className="flex-1 hidden sm:block">
            <input
              type="range"
              min={0}
              max={activeChapter.durationSec}
              step={0.1}
              value={progressSec}
              onChange={(e) => setProgressSec(Number(e.target.value))}
              aria-label="Progresso do vídeo educativo"
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </div>

          <span className="text-xs font-mono-tabular text-slate-400 whitespace-nowrap shrink-0">
            {progressSec.toFixed(1)}s / {activeChapter.durationSec}s
          </span>

          <button
            type="button"
            onClick={() => void handleExportVideo()}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-cyan-400 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Gravar WebM
          </button>
        </div>

        {/* Thin progress track on small screens */}
        <div className="h-1 bg-slate-800 rounded-full overflow-hidden sm:hidden">
          <div className="h-full bg-cyan-500" style={{ width: `${pct}%` }} />
        </div>

        {/* Chapter selector tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setProgressSec(0);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                idx === activeIdx
                  ? 'bg-white text-slate-900 font-semibold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {idx + 1}. {ch.title}
            </button>
          ))}
        </div>

        {exportStatus && (
          <p className="text-xs text-cyan-300 pt-1">{exportStatus}</p>
        )}
      </div>
    </div>
  );
};
