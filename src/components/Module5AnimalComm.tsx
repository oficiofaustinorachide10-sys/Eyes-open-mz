import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { ANIMAL_COMPARISON_CASES, EVOLUTION_PILLARS } from '../data/animalCommData';
import { acousticEngine } from '../audio/acousticEngine';
import type { AnimalCommunicationCase } from '../types/lab';
import { LAB_MEDIA } from '../data/mediaAssets';

export const Module5AnimalComm: React.FC = () => {
  const [selectedSpecies, setSelectedSpecies] = useState<AnimalCommunicationCase>(
    ANIMAL_COMPARISON_CASES[0]
  );
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = specCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#071222';
    ctx.fillRect(0, 0, w, h);

    // Subtle scientific coordinate grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const { patternType, harmonicRichness, modulationHz } = selectedSpecies.spectrogramSignature;
    const harmonics = Math.max(2, Math.round(harmonicRichness * 6));

    for (let harm = 1; harm <= harmonics; harm++) {
      ctx.beginPath();
      ctx.strokeStyle =
        harm === 1
          ? '#22d3ee'
          : harm === 2
            ? '#38bdf8'
            : `rgba(125, 211, 252, ${Math.max(0.2, 0.85 - harm * 0.14)})`;
      ctx.lineWidth = harm === 1 ? 3 : 1.6;

      for (let x = 20; x <= w - 20; x += 4) {
        const t = x / w;
        let baseY = h * 0.72;
        if (patternType === 'speech_formant') {
          baseY = h * 0.72 - harm * 24 + Math.sin(t * 14 * modulationHz) * 14;
        } else if (patternType === 'call_burst') {
          const burst = Math.sin(t * Math.PI * 6) > 0 ? 1 : 0.15;
          baseY = h * 0.76 - harm * 20 - burst * 38;
        } else if (patternType === 'whistle_sweep') {
          baseY = h * 0.55 - Math.sin(t * Math.PI * 2.5) * 44 - harm * 18;
        } else {
          baseY = h * 0.68 - harm * 22 + Math.sin(t * 24) * 24 * Math.cos(t * 6);
        }
        if (x === 20) ctx.moveTo(x, baseY);
        else ctx.lineTo(x, baseY);
      }
      ctx.stroke();
    }
  }, [selectedSpecies]);

  const playComparativeDemo = () => {
    const sig = selectedSpecies.spectrogramSignature;
    if (selectedSpecies.id === 'human') {
      acousticEngine.playFormantVowel(520, 1620, 2550, false, 0.65, 136);
    } else if (selectedSpecies.id === 'dolphin') {
      acousticEngine.playFormantVowel(1100, 3400, 4800, false, 0.55, 680);
    } else if (selectedSpecies.id === 'songbird') {
      acousticEngine.playFormantVowel(950, 2800, 4200, false, 0.55, 520);
    } else {
      acousticEngine.playFormantVowel(480, 1220, 2100, false, 0.55, 240);
    }
    void sig;
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="text-xs font-semibold text-blue-700">Módulo V · Linguística Evolutiva e Bioacústica Comparativa</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Por que razão os outros animais não falam como os seres humanos?
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Muitas espécies animais comunicam com notável inteligência social e complexidade sonora. A diferença humana não resulta de "superioridade geral", mas da convergência evolutiva entre controlo cortical fino do trato vocal, aprendizagem vocal aberta e sintaxe recursiva.
        </p>
      </div>

      {/* Comparative Hero Image + Evolutionary Pillars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
          <img
            src={LAB_MEDIA.animalCommunicationScience}
            alt="Comparação científica entre vocalização de chimpanzé, ecolocalização de golfinho-roaz e canto de ave canora"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[260px]"
          />
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 gap-4">
          {EVOLUTION_PILLARS.map((pil) => (
            <div key={pil.title} className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900">{pil.title}</h2>
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{pil.summary}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Species Explorer */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap gap-2">
            {ANIMAL_COMPARISON_CASES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSelectedSpecies(sp)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedSpecies.id === sp.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sp.speciesCommon} ({sp.speciesScientific})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={playComparativeDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            Simular Perfil Acústico
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div>
              <div className="text-xs text-slate-500">Anatomia do Órgão Vocal</div>
              <p className="text-sm font-medium text-slate-900 mt-1 leading-relaxed">
                {selectedSpecies.vocalOrgan}
              </p>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1.5">Capacidades Cognitivas e Comunicativas</div>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {selectedSpecies.cognitiveCapacities.map((cap, idx) => (
                  <li key={idx}>{cap}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div>
                <strong className="text-slate-900">Aprendizagem vocal:</strong> {selectedSpecies.vocalLearning}
              </div>
              <div>
                <strong className="text-slate-900">Comparação estrutural:</strong>{' '}
                {selectedSpecies.structuralLimitsVsHuman}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Representação esquemática de envelope harmónico (simulação educativa)</span>
              <span className="font-mono-tabular">
                F0: {selectedSpecies.spectrogramSignature.fundamentalHzRange[0]}–
                {selectedSpecies.spectrogramSignature.fundamentalHzRange[1]} Hz
              </span>
            </div>
            <canvas
              ref={specCanvasRef}
              width={540}
              height={240}
              className="w-full h-auto rounded-lg border border-slate-800"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
