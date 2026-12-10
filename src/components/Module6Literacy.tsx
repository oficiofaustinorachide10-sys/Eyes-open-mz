import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { LITERACY_EXERCISES, LITERACY_STAGES, SYLLABLE_BUILDER_BANK } from '../data/literacyData';
import { acousticEngine } from '../audio/acousticEngine';
import type { ActivityCategory, PortugueseVariety } from '../types/lab';
import { LAB_MEDIA } from '../data/mediaAssets';

interface Module6LiteracyProps {
  preferredVariety: PortugueseVariety;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

export const Module6Literacy: React.FC<Module6LiteracyProps> = ({
  preferredVariety,
  onTrackActivity,
}) => {
  const [activeStage, setActiveStage] = useState<string>('all');
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [chosenOptionId, setChosenOptionId] = useState<string | null>(null);
  const [pulseUntil, setPulseUntil] = useState<number>(0);

  // Interactive syllable assembly game
  const [wordIdx, setWordIdx] = useState(0);
  const [builtSyllables, setBuiltSyllables] = useState<string[]>([]);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const pool =
    activeStage === 'all'
      ? LITERACY_EXERCISES
      : LITERACY_EXERCISES.filter((e) => e.stage === activeStage);
  const currentEx = pool[exerciseIdx % pool.length] || LITERACY_EXERCISES[0];

  const currentWordTask = SYLLABLE_BUILDER_BANK[wordIdx % SYLLABLE_BUILDER_BANK.length];
  const isWordSolved =
    builtSyllables.length === currentWordTask.correctOrder.length &&
    builtSyllables.every((s, idx) => s === currentWordTask.correctOrder[idx]);

  const lang = preferredVariety === 'pt-BR' ? 'pt-BR' : 'pt-PT';

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#071222';
      ctx.fillRect(0, 0, w, h);

      const active = now < pulseUntil;
      const amp = active ? 16 : 3.5;

      ctx.strokeStyle = active ? '#22d3ee' : 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const nx = x / w;
        const y =
          h / 2 +
          Math.sin(nx * 24 + now * 0.012) * amp * Math.sin(nx * Math.PI) +
          Math.cos(nx * 44 - now * 0.008) * (amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [pulseUntil]);

  const speakWord = (text: string) => {
    setPulseUntil(performance.now() + 1400);
    acousticEngine.speakPortuguese(text, lang, 0.86);
  };

  const handleSelectSyllable = (syl: string) => {
    if (isWordSolved) return;
    speakWord(syl.toLowerCase());
    const next = [...builtSyllables, syl];
    setBuiltSyllables(next);
    if (
      next.length === currentWordTask.correctOrder.length &&
      next.every((s, idx) => s === currentWordTask.correctOrder[idx])
    ) {
      onTrackActivity?.(
        'fonetica',
        `Montou palavra silábica: ${currentWordTask.target}`,
        `Transcrição AFI: ${currentWordTask.ipa}`,
        'modulo6'
      );
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="text-xs font-semibold text-cyan-700">Módulo VI · Psicolinguística da Alfabetização</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Aquisição da Linguagem e Consciência Fonológica
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Espaço interativo para crianças, educadores e professores do ensino básico treinarem discriminação auditiva de sons, correspondência grafema–fonema, formação silábica e rimas.
        </p>
      </div>

      {/* Hero Editorial Photo + 7 Pedagogical Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-white">
          <img
            src={LAB_MEDIA.literacyPhonologyKids}
            alt="Crianças e professora explorando blocos fonéticos e ondas sonoras em ambiente educativo"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[240px]"
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Filtrar Competência Fonológica</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveStage('all');
                setExerciseIdx(0);
                setChosenOptionId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeStage === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Todas as 7 Etapas
            </button>
            {LITERACY_STAGES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveStage(st.id);
                  setExerciseIdx(0);
                  setChosenOptionId(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  activeStage === st.id
                    ? 'bg-cyan-700 text-white font-semibold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-200">
            <strong>Base científica (Dehaene / Morais):</strong> Antes de dominar a leitura alfabética fluida, a criança precisa compreender que as palavras faladas se segmentam em unidades menores (sílabas e fonemas) que se ligam sistematicamente às letras (grafemas).
          </p>

          <div className="space-y-1">
            <div className="text-xs text-slate-500">Oscilograma visual de estímulo auditivo</div>
            <canvas
              ref={waveCanvasRef}
              width={560}
              height={54}
              className="w-full h-auto rounded-lg border border-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Main Split: Phonological Challenge + Interactive Syllable Word Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Audio-to-Letter & Phoneme Discrimination Quiz */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-xs font-semibold text-blue-700">{currentEx.stageTitle}</div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Atividade {(exerciseIdx % pool.length) + 1} de {pool.length}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => speakWord(currentEx.spokenStimulus)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-cyan-300" />
              Ouvir Estímulo
            </button>
          </div>

          <p className="text-sm text-slate-800 font-medium leading-relaxed">{currentEx.prompt}</p>

          <div className="space-y-2.5">
            {currentEx.options.map((opt) => {
              const isChosen = chosenOptionId === opt.id;
              const showResult = Boolean(chosenOptionId);
              let styleClass = 'border-slate-200 bg-slate-50 hover:border-blue-500 text-slate-900';
              if (showResult && opt.isCorrect) {
                styleClass = 'border-emerald-600 bg-emerald-50 text-emerald-950';
              } else if (isChosen && !opt.isCorrect) {
                styleClass = 'border-rose-600 bg-rose-50 text-rose-950';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setChosenOptionId(opt.id);
                    onTrackActivity?.(
                      'fonetica',
                      `Exercício de alfabetização: ${currentEx.targetPhonemeOrWord}`,
                      `${opt.isCorrect ? 'Acerto' : 'Rever'} · ${opt.label}`,
                      'modulo6'
                    );
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${styleClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{opt.label}</span>
                    {showResult && opt.isCorrect && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Correto
                      </span>
                    )}
                    {isChosen && !opt.isCorrect && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 shrink-0">
                        <XCircle className="w-4 h-4" /> Rever
                      </span>
                    )}
                  </div>
                  {(isChosen || (showResult && opt.isCorrect)) && (
                    <p className="text-xs mt-1.5 opacity-90">{opt.explanation}</p>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-mono-tabular text-slate-500">
              Alvo pedagógico: {currentEx.targetPhonemeOrWord}
            </span>
            <button
              type="button"
              onClick={() => {
                setExerciseIdx((i) => i + 1);
                setChosenOptionId(null);
              }}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
            >
              Próximo Exercício →
            </button>
          </div>
        </div>

        {/* Right: Hands-on Syllable Builder */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-xs font-semibold text-cyan-700">Estúdio Silábico Interativo</div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Construir Palavra por Sílabas
              </h2>
            </div>

            <button
              type="button"
              onClick={() => speakWord(currentWordTask.target.toLowerCase())}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Ouvir Palavra Alvo
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 text-white flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">Palavra construída</div>
              <div className="text-2xl font-extrabold tracking-widest mt-1 font-mono-tabular">
                {builtSyllables.length > 0 ? builtSyllables.join(' · ') : '— · —'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Transcrição AFI</div>
              <div className="text-sm font-mono-tabular text-cyan-300 mt-1">{currentWordTask.ipa}</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600">
              Clique nas sílabas pela ordem correta para formar <strong>{currentWordTask.target}</strong>:
            </div>
            <div className="grid grid-cols-4 gap-3">
              {currentWordTask.syllables.map((syl, i) => (
                <button
                  key={`${syl}_${i}`}
                  type="button"
                  onClick={() => handleSelectSyllable(syl)}
                  className="py-3.5 rounded-xl border border-slate-300 bg-slate-50 hover:border-blue-600 hover:bg-blue-50 text-slate-900 font-bold text-lg cursor-pointer transition-colors"
                >
                  {syl}
                </button>
              ))}
            </div>
          </div>

          {builtSyllables.length > 0 && (
            <div
              className={`p-3.5 rounded-lg border text-xs font-medium ${
                isWordSolved
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : builtSyllables.length >= currentWordTask.correctOrder.length
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {isWordSolved
                ? `Excelente! Montou corretamente a palavra "${currentWordTask.target}" (${currentWordTask.correctOrder.join('-')}).`
                : builtSyllables.length >= currentWordTask.correctOrder.length
                  ? 'A sequência selecionada não corresponde à palavra alvo. Clique em Reiniciar para tentar novamente.'
                  : 'Continue a adicionar a próxima sílaba...'}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setBuiltSyllables([])}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar Sílabas
            </button>

            <button
              type="button"
              onClick={() => {
                setWordIdx((w) => w + 1);
                setBuiltSyllables([]);
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              Nova Palavra →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
