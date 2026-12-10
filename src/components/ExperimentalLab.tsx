import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CheckCircle2, Cloud, Play, RotateCcw, Volume2 } from 'lucide-react';
import { EXPERIMENTS_CATALOG } from '../data/experimentsData';
import { acousticEngine } from '../audio/acousticEngine';
import type { ActivityCategory, CohortStat, ExperimentDefinition, ExperimentTrial } from '../types/lab';

interface ExperimentalLabProps {
  userId: string | null;
  userTrials: ExperimentTrial[];
  cohortStats: Record<string, CohortStat>;
  onRecordTrial: (
    input: Omit<ExperimentTrial, 'trialId' | 'uid' | 'createdAt'>
  ) => Promise<void>;
  onSignInPrompt: () => void;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

interface TrialQuestion {
  id: string;
  prompt: string;
  playAudio?: () => void;
  stimulusDisplay?: string;
  options: { id: string; label: string; isCorrect: boolean }[];
  votMs?: number;
}

function buildQuestionsForExperiment(expId: ExperimentDefinition['id']): TrialQuestion[] {
  switch (expId) {
    case 'exp1':
      return [
        {
          id: 'e1_1',
          prompt: 'Ouça o segmento contínuo de alta frequência sem vibração glotal e identifique o símbolo:',
          playAudio: () => acousticEngine.playFricative(5500, false, 0.55),
          options: [
            { id: 's', label: '[s] Fricativa alveolar surda', isCorrect: true },
            { id: 'm', label: '[m] Nasal bilabial sonora', isCorrect: false },
            { id: 'u', label: '[u] Vogal fechada posterior', isCorrect: false },
          ],
        },
        {
          id: 'e1_2',
          prompt: 'Ouça o formante agudo de F2 elevado (2250 Hz) e F1 baixo (280 Hz):',
          playAudio: () => acousticEngine.playFormantVowel(280, 2250, 2900, false, 0.65),
          options: [
            { id: 'i', label: '[i] Vogal fechada anterior', isCorrect: true },
            { id: 'a', label: '[a] Vogal aberta central', isCorrect: false },
            { id: 'o', label: '[ɔ] Vogal semiaberta posterior', isCorrect: false },
          ],
        },
        {
          id: 'e1_3',
          prompt: 'Ouça o segmento com ressonância nasal acoplada (pólo em 260 Hz):',
          playAudio: () => acousticEngine.playFormantVowel(540, 1340, 2500, true, 0.65),
          options: [
            { id: 'an', label: '[ɐ̃] Vogal central nasalizada', isCorrect: true },
            { id: 'p', label: '[p] Oclusiva bilabial surda', isCorrect: false },
            { id: 's', label: '[s] Fricativa alveolar surda', isCorrect: false },
          ],
        },
        {
          id: 'e1_4',
          prompt: 'Ouça a vogal aberta com F1 elevado (760 Hz) e F2 médio (1280 Hz):',
          playAudio: () => acousticEngine.playFormantVowel(760, 1280, 2500, false, 0.65),
          options: [
            { id: 'a', label: '[a] Vogal aberta central', isCorrect: true },
            { id: 'i', label: '[i] Vogal fechada anterior', isCorrect: false },
            { id: 'u', label: '[u] Vogal fechada posterior', isCorrect: false },
          ],
        },
      ];
    case 'exp2':
      return [
        {
          id: 'e2_1',
          prompt: 'Decida rapidamente: a sequência abaixo pertence ao léxico real do português?',
          stimulusDisplay: 'LARINGE',
          options: [
            { id: 'real', label: 'Palavra Real do Português', isCorrect: true },
            { id: 'pseudo', label: 'Pseudopalavra Inventada', isCorrect: false },
          ],
        },
        {
          id: 'e2_2',
          prompt: 'Decida rapidamente: a sequência abaixo pertence ao léxico real do português?',
          stimulusDisplay: 'BAMPO',
          options: [
            { id: 'real', label: 'Palavra Real do Português', isCorrect: false },
            { id: 'pseudo', label: 'Pseudopalavra Inventada', isCorrect: true },
          ],
        },
        {
          id: 'e2_3',
          prompt: 'Decida rapidamente: a sequência abaixo pertence ao léxico real do português?',
          stimulusDisplay: 'FONEMA',
          options: [
            { id: 'real', label: 'Palavra Real do Português', isCorrect: true },
            { id: 'pseudo', label: 'Pseudopalavra Inventada', isCorrect: false },
          ],
        },
        {
          id: 'e2_4',
          prompt: 'Decida rapidamente: a sequência abaixo pertence ao léxico real do português?',
          stimulusDisplay: 'TERLO',
          options: [
            { id: 'real', label: 'Palavra Real do Português', isCorrect: false },
            { id: 'pseudo', label: 'Pseudopalavra Inventada', isCorrect: true },
          ],
        },
        {
          id: 'e2_5',
          prompt: 'Decida rapidamente: a sequência abaixo pertence ao léxico real do português?',
          stimulusDisplay: 'PALATO',
          options: [
            { id: 'real', label: 'Palavra Real do Português', isCorrect: true },
            { id: 'pseudo', label: 'Pseudopalavra Inventada', isCorrect: false },
          ],
        },
      ];
    case 'exp3':
      return [
        {
          id: 'e3_1',
          votMs: 0,
          prompt: 'Estímulo VOT = 0 ms (sonoridade imediata na soltura bilabial). Percebeu /ba/ ou /pa/?',
          playAudio: () => acousticEngine.playPlosiveSyllable(0, 760),
          options: [
            { id: 'ba', label: '/ba/ (Consoante sonora — VOT curto)', isCorrect: true },
            { id: 'pa', label: '/pa/ (Consoante surda — VOT longo)', isCorrect: false },
          ],
        },
        {
          id: 'e3_2',
          votMs: 12,
          prompt: 'Estímulo VOT = 12 ms (breve atraso pós-explosão). Percebeu /ba/ ou /pa/?',
          playAudio: () => acousticEngine.playPlosiveSyllable(12, 760),
          options: [
            { id: 'ba', label: '/ba/ (Consoante sonora)', isCorrect: true },
            { id: 'pa', label: '/pa/ (Consoante surda)', isCorrect: false },
          ],
        },
        {
          id: 'e3_3',
          votMs: 38,
          prompt: 'Estímulo VOT = 38 ms (aspiração clara antes das pregas vibrarem). Percebeu /ba/ ou /pa/?',
          playAudio: () => acousticEngine.playPlosiveSyllable(38, 820),
          options: [
            { id: 'ba', label: '/ba/ (Consoante sonora)', isCorrect: false },
            { id: 'pa', label: '/pa/ (Consoante surda)', isCorrect: true },
          ],
        },
        {
          id: 'e3_4',
          votMs: 60,
          prompt: 'Estímulo VOT = 60 ms (atraso longo da sonoridade glotal). Percebeu /ba/ ou /pa/?',
          playAudio: () => acousticEngine.playPlosiveSyllable(60, 820),
          options: [
            { id: 'ba', label: '/ba/ (Consoante sonora)', isCorrect: false },
            { id: 'pa', label: '/pa/ (Consoante surda)', isCorrect: true },
          ],
        },
      ];
    case 'exp4':
      return [
        {
          id: 'e4_1',
          stimulusDisplay: '"O investigador viu o aluno com os binóculos."',
          prompt: 'Que tipo de ambiguidade ocorre nesta construção?',
          options: [
            { id: 'sint', label: 'Ambiguidade Sintática (o sintagma "com os binóculos" modifica o verbo ou "o aluno")', isCorrect: true },
            { id: 'lex', label: 'Ambiguidade Puramente Fonética', isCorrect: false },
          ],
        },
        {
          id: 'e4_2',
          stimulusDisplay: '"A manga estava demasiado apertada."',
          prompt: 'Que tipo de ambiguidade predomina nesta frase?',
          options: [
            { id: 'lex', label: 'Ambiguidade Lexical (polissemia/homonímia: parte da camisa vs fruto)', isCorrect: true },
            { id: 'mor', label: 'Ambiguidade Ortográfica de acento', isCorrect: false },
          ],
        },
        {
          id: 'e4_3',
          stimulusDisplay: '"O irmão da amiga que chegou ontem trouxe os livros."',
          prompt: 'Qual a fonte da dupla interpretação ("quem chegou ontem?"):',
          options: [
            { id: 'rel', label: 'Ambiguidade Estrutural de encaixe da oração relativa', isCorrect: true },
            { id: 'fon', label: 'Ambiguidade de nasalidade vocálica', isCorrect: false },
          ],
        },
      ];
    case 'exp5':
      return [
        {
          id: 'e5_1',
          prompt: 'Ouça a fricativa labiodental contínua e julgue a atividade das pregas vocais:',
          playAudio: () => acousticEngine.playFricative(3800, false, 0.6),
          options: [
            { id: 'surdo', label: 'Surdo [f] — sem vibração glotal', isCorrect: true },
            { id: 'sonoro', label: 'Sonoro [v] — com vibração glotal', isCorrect: false },
          ],
        },
        {
          id: 'e5_2',
          prompt: 'Ouça o segundo segmento labiodental e verifique o zumbido laríngeo de 125 Hz:',
          playAudio: () => acousticEngine.playFricative(3600, true, 0.6),
          options: [
            { id: 'surdo', label: 'Surdo [f] — sem vibração glotal', isCorrect: false },
            { id: 'sonoro', label: 'Sonoro [v] — com vibração glotal', isCorrect: true },
          ],
        },
        {
          id: 'e5_3',
          prompt: 'Ouça a sibilante alveolar e classifique o estado da glote:',
          playAudio: () => acousticEngine.playFricative(5200, true, 0.6),
          options: [
            { id: 'surdo', label: 'Surdo [s] — pregas vocais afastadas', isCorrect: false },
            { id: 'sonoro', label: 'Sonoro [z] — pregas vocais em vibração', isCorrect: true },
          ],
        },
        {
          id: 'e5_4',
          prompt: 'Ouça a última fricativa pós-alveolar e classifique:',
          playAudio: () => acousticEngine.playFricative(2650, false, 0.6),
          options: [
            { id: 'surdo', label: 'Surdo [ʃ] — sem sonoridade glotal', isCorrect: true },
            { id: 'sonoro', label: 'Sonoro [ʒ] — com sonoridade glotal', isCorrect: false },
          ],
        },
      ];
    case 'exp6':
      return [
        {
          id: 'e6_1',
          stimulusDisplay: 'chave (Português Europeu)',
          prompt: 'Selecione a transcrição AFI rigorosa de "chave" (atente ao dígrafo "ch" e redução átona):',
          options: [
            { id: 'a', label: '[ˈʃa.vɨ]', isCorrect: true },
            { id: 'b', label: '[ˈtʃa.ve]', isCorrect: false },
            { id: 'c', label: '[ˈsa.vɐ]', isCorrect: false },
          ],
        },
        {
          id: 'e6_2',
          stimulusDisplay: 'casa',
          prompt: 'Em "casa", qual a realização real do grafema intervocálico "s"?',
          options: [
            { id: 'a', label: '[ˈka.zɐ] (fricativa alveolar sonora)', isCorrect: true },
            { id: 'b', label: '[ˈka.sɐ] (surda)', isCorrect: false },
            { id: 'c', label: '[ˈkɐ.ʃɐ]', isCorrect: false },
          ],
        },
        {
          id: 'e6_3',
          stimulusDisplay: 'ninho',
          prompt: 'Qual o símbolo AFI exato para o dígrafo "nh" em "ninho"?',
          options: [
            { id: 'a', label: '[ˈni.ɲu]', isCorrect: true },
            { id: 'b', label: '[ˈni.nu]', isCorrect: false },
            { id: 'c', label: '[ˈni.ʎu]', isCorrect: false },
          ],
        },
        {
          id: 'e6_4',
          stimulusDisplay: 'pão',
          prompt: 'Qual a transcrição AFI do ditongo nasal em "pão"?',
          options: [
            { id: 'a', label: '[ˈpɐ̃w̃]', isCorrect: true },
            { id: 'b', label: '[ˈpau]', isCorrect: false },
            { id: 'c', label: '[ˈbɐ̃w̃]', isCorrect: false },
          ],
        },
      ];
    case 'exp7':
      return [
        {
          id: 'e7_1',
          stimulusDisplay: 'BORBOLETA',
          prompt: 'Quantas sílabas fonológicas existem na palavra "borboleta"?',
          playAudio: () => acousticEngine.speakPortuguese('borboleta', 'pt-PT', 0.85),
          options: [
            { id: '4', label: '4 sílabas (bor-bo-le-ta)', isCorrect: true },
            { id: '3', label: '3 sílabas', isCorrect: false },
            { id: '5', label: '5 sílabas', isCorrect: false },
          ],
        },
        {
          id: 'e7_2',
          stimulusDisplay: 'JANELA',
          prompt: 'Se retirarmos o ataque inicial /ʒ/ de "janela", que sequência sonora sobra?',
          playAudio: () => acousticEngine.speakPortuguese('janela', 'pt-PT', 0.85),
          options: [
            { id: 'anela', label: 'anela', isCorrect: true },
            { id: 'nela', label: 'nela', isCorrect: false },
            { id: 'jane', label: 'jane', isCorrect: false },
          ],
        },
        {
          id: 'e7_3',
          stimulusDisplay: 'PATO · GATO · RATO · MESA',
          prompt: 'Qual palavra NÃO partilha a mesma rima final (-ato)?',
          options: [
            { id: 'mesa', label: 'MESA', isCorrect: true },
            { id: 'gato', label: 'GATO', isCorrect: false },
            { id: 'rato', label: 'RATO', isCorrect: false },
          ],
        },
      ];
  }
}

export const ExperimentalLab: React.FC<ExperimentalLabProps> = ({
  userId,
  userTrials,
  cohortStats,
  onRecordTrial,
  onSignInPrompt,
  onTrackActivity,
}) => {
  const [activeExpId, setActiveExpId] = useState<ExperimentDefinition['id']>('exp1');
  const [stepIdx, setStepIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [savingToFirebase, setSavingToFirebase] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [audioPulseUntil, setAudioPulseUntil] = useState<number>(0);

  const itemStartRef = useRef<number>(performance.now());
  const oscCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeExp = EXPERIMENTS_CATALOG.find((e) => e.id === activeExpId) || EXPERIMENTS_CATALOG[0];
  const questions = useMemo(() => buildQuestionsForExperiment(activeExpId), [activeExpId]);
  const currentQ = questions[stepIdx];

  useEffect(() => {
    const canvas = oscCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#071222';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const active = now < audioPulseUntil;
      const amp = active ? 22 : 5;
      const votShift = currentQ?.votMs !== undefined ? Math.min(0.45, currentQ.votMs / 100) : 0;

      ctx.beginPath();
      ctx.strokeStyle = active ? '#22d3ee' : '#38bdf8';
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += 3) {
        const nx = x / w;
        let yOffset = 0;
        if (currentQ?.votMs !== undefined && nx < votShift) {
          // Unvoiced aspiration noise burst prior to voicing onset
          yOffset = Math.sin(nx * 140 + now * 0.04) * (amp * 0.45);
        } else {
          yOffset =
            Math.sin(nx * 24 + now * 0.015) * amp * Math.sin(nx * Math.PI) +
            Math.cos(nx * 48 - now * 0.01) * (amp * 0.3);
        }
        const y = h / 2 + yOffset;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [audioPulseUntil, currentQ]);

  const resetRun = (expId: ExperimentDefinition['id'] = activeExpId) => {
    setActiveExpId(expId);
    setStepIdx(0);
    setCorrectCount(0);
    setReactionTimes([]);
    setSessionFinished(false);
    setLastFeedback(null);
    setSaveBanner(null);
    itemStartRef.current = performance.now();
  };

  const handleAnswer = async (isCorrect: boolean, label: string) => {
    if (sessionFinished) return;
    const elapsedMs = Math.max(120, Math.round(performance.now() - itemStartRef.current));
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const nextTimes = [...reactionTimes, elapsedMs];

    setCorrectCount(nextCorrect);
    setReactionTimes(nextTimes);
    setLastFeedback(
      `${isCorrect ? 'Resposta precisa' : 'Resposta divergente'} (${label}) · Latência: ${elapsedMs} ms`
    );

    if (stepIdx + 1 < questions.length) {
      setStepIdx((i) => i + 1);
      itemStartRef.current = performance.now();
    } else {
      setSessionFinished(true);
      const accuracy = Math.round((nextCorrect / questions.length) * 100);
      const avgReactionMs = Math.round(
        nextTimes.reduce((acc, v) => acc + v, 0) / nextTimes.length
      );
      const summaryMetric =
        activeExpId === 'exp2'
          ? `${avgReactionMs} ms médios (${accuracy}% acerto)`
          : `${accuracy}% acerto (${nextCorrect}/${questions.length})`;

      onTrackActivity?.(
        'experimento',
        `Concluiu Experiência ${activeExp.number}: ${activeExp.title}`,
        summaryMetric,
        'experimentos'
      );

      if (userId) {
        setSavingToFirebase(true);
        try {
          await onRecordTrial({
            experimentId: activeExpId,
            accuracy,
            avgReactionMs,
            totalItems: questions.length,
            correctItems: nextCorrect,
            summaryMetric,
          });
          setSaveBanner('Resultados guardados com segurança na nuvem Firebase Firestore.');
        } catch {
          setSaveBanner('Não foi possível gravar no Firebase neste momento.');
        } finally {
          setSavingToFirebase(false);
        }
      } else {
        setSaveBanner('Sessão concluída localmente em memória. Inicie sessão com Google para gravar na nuvem Firebase.');
      }
    }
  };

  const expUserTrials = userTrials.filter((t) => t.experimentId === activeExpId);
  const activeCohort = cohortStats[activeExpId];
  const cohortAvgAcc =
    activeCohort && activeCohort.totalRuns > 0
      ? Math.round(activeCohort.sumAccuracy / activeCohort.totalRuns)
      : null;
  const cohortAvgRt =
    activeCohort && activeCohort.totalRuns > 0
      ? Math.round(activeCohort.sumReactionMs / activeCohort.totalRuns)
      : null;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-blue-700">
            Laboratório Experimental · 7 Protocolos Empíricos
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Experiências Psicolinguísticas e Fonéticas
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Execute protocolos reais de perceção acústica, decisão lexical cronometrada, limiar VOT, ambiguidades e transcrição AFI. Todos os ensaios registados alimentam gráficos baseados exclusivamente em dados reais.
          </p>
        </div>

        {!userId && (
          <button
            type="button"
            onClick={onSignInPrompt}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Cloud className="w-4 h-4 text-cyan-300" />
            Ligar Firebase para Guardar Registos
          </button>
        )}
      </div>

      {/* Selector of Experiments 1-7 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {EXPERIMENTS_CATALOG.map((exp) => {
          const active = exp.id === activeExpId;
          const runs = cohortStats[exp.id]?.totalRuns || 0;
          return (
            <button
              key={exp.id}
              type="button"
              onClick={() => resetRun(exp.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 hover:border-blue-600 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className={active ? 'text-cyan-300 font-semibold' : 'text-blue-700 font-semibold'}>
                  Experiência {exp.number}
                </span>
                <span className={`font-mono-tabular ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {runs} execuções
                </span>
              </div>
              <div className="text-sm font-bold leading-snug">{exp.title}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Active Trial Runner */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4 space-y-1">
            <div className="text-xs font-semibold text-cyan-700">
              Experiência {activeExp.number} · {activeExp.subtitle}
            </div>
            <h2 className="text-xl font-bold text-slate-900">{activeExp.title}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{activeExp.instructions}</p>
          </div>

          {!sessionFinished ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono-tabular font-semibold text-slate-900">
                  Ensaio {stepIdx + 1} de {questions.length}
                </span>
                <span className="font-mono-tabular">
                  Acertos acumulados: {correctCount}
                </span>
              </div>

              {/* Dynamic Acoustic Waveform Visualizer */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Oscilograma Acústico em Tempo Real</span>
                  {currentQ.votMs !== undefined && (
                    <span className="font-mono-tabular text-cyan-700 font-semibold">
                      VOT: {currentQ.votMs} ms
                    </span>
                  )}
                </div>
                <canvas
                  ref={oscCanvasRef}
                  width={560}
                  height={68}
                  className="w-full h-auto rounded-lg border border-slate-800"
                />
              </div>

              {currentQ.stimulusDisplay && (
                <div className="p-6 rounded-xl bg-slate-950 text-white text-center text-2xl sm:text-3xl font-extrabold tracking-wide font-mono-tabular">
                  {currentQ.stimulusDisplay}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900 flex-1">{currentQ.prompt}</p>
                {currentQ.playAudio && (
                  <button
                    type="button"
                    onClick={() => {
                      setAudioPulseUntil(performance.now() + 900);
                      currentQ.playAudio?.();
                      itemStartRef.current = performance.now();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Ouvir Estímulo
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {currentQ.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handleAnswer(opt.isCorrect, opt.label)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-600 hover:bg-blue-50/40 text-sm font-semibold text-slate-900 transition-colors cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {lastFeedback && (
                <p className="text-xs font-mono-tabular text-slate-600 pt-1">{lastFeedback}</p>
              )}
            </div>
          ) : (
            <div className="space-y-5 py-2">
              <div className="p-5 rounded-xl bg-slate-950 text-white space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 text-sm font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  Protocolo Experimental Concluído
                </div>
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div>
                    <div className="text-xs text-slate-400">Precisão</div>
                    <div className="text-2xl font-bold font-mono-tabular">
                      {Math.round((correctCount / questions.length) * 100)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Acertos</div>
                    <div className="text-2xl font-bold font-mono-tabular">
                      {correctCount}/{questions.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Latência Média</div>
                    <div className="text-2xl font-bold font-mono-tabular">
                      {Math.round(
                        reactionTimes.reduce((a, b) => a + b, 0) / Math.max(1, reactionTimes.length)
                      )}{' '}
                      ms
                    </div>
                  </div>
                </div>
              </div>

              {savingToFirebase && (
                <p className="text-xs text-blue-700 font-medium">A sincronizar com Firebase Firestore...</p>
              )}
              {saveBanner && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {saveBanner}
                </p>
              )}

              <button
                type="button"
                onClick={() => resetRun(activeExpId)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Repetir Experiência
              </button>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-900">Fundamentação Teórica:</strong> {activeExp.theoreticalBasis}
          </div>
        </div>

        {/* Right: Genuine Recorded Cohort & User Statistics (Zero Fabricated Numbers) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-700" />
                <h3 className="text-base font-bold text-slate-900">
                  Estatísticas Reais (Firebase Firestore)
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-slate-500">
                Sem dados simulados
              </span>
            </div>

            {!userId ? (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-3">
                <p>
                  Os resultados individuais e da coorte global são armazenados exclusivamente na nuvem Firebase (nunca localmente no dispositivo). Inicie sessão com Google para gravar e consultar os registos históricos.
                </p>
                <button
                  type="button"
                  onClick={onSignInPrompt}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Entrar com Google
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Sessões Coorte</div>
                    <div className="text-xl font-bold font-mono-tabular text-slate-900">
                      {activeCohort?.totalRuns ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Média Acerto</div>
                    <div className="text-xl font-bold font-mono-tabular text-slate-900">
                      {cohortAvgAcc !== null ? `${cohortAvgAcc}%` : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Latência Média</div>
                    <div className="text-xl font-bold font-mono-tabular text-slate-900">
                      {cohortAvgRt !== null ? `${cohortAvgRt}ms` : '—'}
                    </div>
                  </div>
                </div>

                {/* Real User History SVG Bar Chart */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    As Suas Últimas Execuções ({activeExp.title})
                  </div>
                  {expUserTrials.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-lg border border-slate-200">
                      Ainda não existem sessões gravadas por si nesta experiência. Complete o protocolo ao lado para gerar o gráfico real.
                    </p>
                  ) : (
                    <svg viewBox="0 0 360 130" className="w-full h-auto bg-slate-50 border border-slate-200 rounded-lg">
                      {expUserTrials.slice(0, 8).reverse().map((tr, i) => {
                        const barH = Math.max(6, (tr.accuracy / 100) * 85);
                        const x = 18 + i * 42;
                        const y = 104 - barH;
                        return (
                          <g key={tr.trialId}>
                            <rect x={x} y={y} width={26} height={barH} rx={4} fill="#0284c7" />
                            <text
                              x={x + 13}
                              y={y - 4}
                              textAnchor="middle"
                              fontSize="9"
                              fill="#0f172a"
                              fontWeight="600"
                            >
                              {tr.accuracy}%
                            </text>
                            <text
                              x={x + 13}
                              y={120}
                              textAnchor="middle"
                              fontSize="8.5"
                              fill="#64748b"
                            >
                              #{i + 1}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
