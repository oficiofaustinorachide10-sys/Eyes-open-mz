import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { VOWEL_POINTS } from '../data/vowelData';
import { acousticEngine } from '../audio/acousticEngine';
import type { VowelPointInfo } from '../types/lab';

export const Module4VowelTriangle: React.FC = () => {
  const [chartType, setChartType] = useState<'triangle' | 'quadrilateral'>('triangle');
  const [filterNasal, setFilterNasal] = useState<'all' | 'oral' | 'nasal'>('all');
  const [activeVowel, setActiveVowel] = useState<VowelPointInfo>(VOWEL_POINTS[0]);
  const [soundNote, setSoundNote] = useState<string>('');

  const visibleVowels = VOWEL_POINTS.filter((v) =>
    filterNasal === 'all' ? true : v.nasality === filterNasal
  );

  const selectVowel = (v: VowelPointInfo) => {
    setActiveVowel(v);
    const res = acousticEngine.playFormantVowel(v.f1, v.f2, v.f3, v.velumLowered, 0.7);
    setSoundNote(`${res.methodLabel} · F1=${v.f1}Hz, F2=${v.f2}Hz, F3=${v.f3}Hz`);
  };

  // Compute SVG sagittal tongue curve path dynamically from tongueHeight (0..1) and tongueAdvance (0..1)
  const apexX = 120 + (1 - activeVowel.tongueAdvance) * 38;
  const dorsumX = 175 + (1 - activeVowel.tongueAdvance) * 70;
  const dorsumY = 235 - activeVowel.tongueHeight * 88;
  const rootX = 285 + (1 - activeVowel.tongueAdvance) * 20;
  const tonguePath = `M 92 246 Q ${apexX} ${dorsumY + 26} ${dorsumX} ${dorsumY} Q ${rootX} ${dorsumY + 18} 302 285 L 92 285 Z`;

  // Velum path (raised closing nasal port vs lowered opening nasal port)
  const velumPath = activeVowel.velumLowered
    ? 'M 235 126 Q 272 145 292 178'
    : 'M 235 126 Q 276 124 312 134';

  // Lips vertical opening & protrusion
  const lipGap = 14 + (1 - activeVowel.tongueHeight) * 26;
  const lipProtrude = activeVowel.lipRounding * 16;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-cyan-700">Módulo IV · Acústica e Articulação Vocálica</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Triângulo e Quadrilátero Vocálico Interativo
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Clique em qualquer vogal oral ou nasal para ouvir a síntese por formantes (F1/F2/F3) e observar em tempo real o deslocamento da língua, abertura labial e movimento do véu palatino.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setChartType('triangle')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                chartType === 'triangle' ? 'bg-white text-slate-900 font-semibold' : 'text-slate-600'
              }`}
            >
              Triângulo Vocálico
            </button>
            <button
              type="button"
              onClick={() => setChartType('quadrilateral')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                chartType === 'quadrilateral' ? 'bg-white text-slate-900 font-semibold' : 'text-slate-600'
              }`}
            >
              Quadrilátero AFI
            </button>
          </div>

          <div className="flex items-center p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'oral', 'nasal'] as const).map((nf) => (
              <button
                key={nf}
                type="button"
                onClick={() => setFilterNasal(nf)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                  filterNasal === nf ? 'bg-white text-slate-900 font-semibold' : 'text-slate-600'
                }`}
              >
                {nf === 'all' ? 'Orais + Nasais' : nf === 'oral' ? 'Orais' : 'Nasais'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Vowel Space Diagram */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Eixo horizontal: Anterior → Central → Posterior (F2 decrescente)</span>
            <span>Eixo vertical: Fechada → Aberta (F1 crescente)</span>
          </div>

          <svg viewBox="0 0 500 380" className="w-full h-auto bg-slate-50 border border-slate-200 rounded-lg">
            {/* Coordinate Guides */}
            <line x1="70" y1="53" x2="430" y2="53" stroke="#cbd5e1" strokeDasharray="4 4" />
            <line x1="125" y1="152" x2="420" y2="152" stroke="#cbd5e1" strokeDasharray="4 4" />
            <line x1="175" y1="247" x2="410" y2="247" stroke="#cbd5e1" strokeDasharray="4 4" />

            {/* Triangle or Quadrilateral outline */}
            {chartType === 'triangle' ? (
              <polygon
                points="70,53 430,53 250,334"
                fill="rgba(14, 165, 233, 0.05)"
                stroke="#0f172a"
                strokeWidth="2"
              />
            ) : (
              <polygon
                points="80,53 430,53 430,334 240,334"
                fill="rgba(14, 165, 233, 0.05)"
                stroke="#0f172a"
                strokeWidth="2"
              />
            )}

            {/* Labels */}
            <text x="55" y="34" fontSize="11" fill="#475569" fontWeight="600">Anterior</text>
            <text x="228" y="34" fontSize="11" fill="#475569" fontWeight="600">Central</text>
            <text x="400" y="34" fontSize="11" fill="#475569" fontWeight="600">Posterior</text>

            <text x="14" y="58" fontSize="10" fill="#64748b">Fechada</text>
            <text x="14" y="156" fontSize="10" fill="#64748b">Semifechada</text>
            <text x="14" y="250" fontSize="10" fill="#64748b">Semiaberta</text>
            <text x="14" y="336" fontSize="10" fill="#64748b">Aberta</text>

            {/* Vowel nodes */}
            {visibleVowels.map((v) => {
              const cx = (chartType === 'triangle' ? v.triX : v.quadX) * 500;
              const cy = (chartType === 'triangle' ? v.triY : v.quadY) * 380;
              const isSelected = v.id === activeVowel.id;
              return (
                <g
                  key={v.id}
                  className="cursor-pointer"
                  onClick={() => selectVowel(v)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 21 : 17}
                    fill={
                      isSelected
                        ? '#0f172a'
                        : v.nasality === 'nasal'
                          ? '#0e7490'
                          : '#1d4ed8'
                    }
                    stroke={isSelected ? '#22d3ee' : '#ffffff'}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <text
                    x={cx}
                    y={cy + 5}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="700"
                    fill="#ffffff"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {v.symbol}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Dynamic Sagittal Articulation Visualizer + Acoustic Metrics */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 text-white space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-cyan-300">
                Simulador Articulatório Sagital (Língua, Lábios e Véu Palatino)
              </h2>
              <span className="text-xs font-mono-tabular text-slate-400">
                [{activeVowel.symbol}] · {activeVowel.nasality.toUpperCase()}
              </span>
            </div>

            <svg viewBox="0 0 380 300" className="w-full h-auto bg-[#071222] rounded-lg border border-slate-800">
              {/* Nasal Cavity */}
              <path
                d="M 85 95 Q 160 55 280 90 L 315 130 L 235 126 Q 160 112 85 118 Z"
                fill={activeVowel.velumLowered ? 'rgba(34, 211, 238, 0.25)' : 'rgba(148, 163, 184, 0.14)'}
                stroke="#64748b"
                strokeWidth="1.5"
              />
              <text x="155" y="92" fontSize="10" fill="#cbd5e1">Cavidade Nasal</text>

              {/* Hard Palate */}
              <path d="M 92 135 Q 160 108 235 126" fill="none" stroke="#f1f5f9" strokeWidth="6" strokeLinecap="round" />
              <text x="132" y="138" fontSize="9.5" fill="#94a3b8">Palato Duro</text>

              {/* Dynamic Soft Palate / Velum */}
              <path d={velumPath} fill="none" stroke="#fb7185" strokeWidth="7" strokeLinecap="round" />
              <text x="242" y="114" fontSize="9.5" fill="#fda4af">
                {activeVowel.velumLowered ? 'Véu Abaixa (Nasal)' : 'Véu Elevado (Oral)'}
              </text>

              {/* Pharynx posterior wall */}
              <path d="M 322 100 L 322 285" stroke="#475569" strokeWidth="4" />

              {/* Dynamic Tongue */}
              <path d={tonguePath} fill="#e11d48" fillOpacity="0.82" stroke="#fda4af" strokeWidth="2" />
              <text x="175" y="262" fontSize="11" fill="#ffffff" fontWeight="600">Língua</text>

              {/* Dynamic Lips */}
              <ellipse cx={82 - lipProtrude} cy={175 - lipGap / 2} rx={11 + lipProtrude * 0.4} ry="10" fill="#f43f5e" />
              <ellipse cx={82 - lipProtrude} cy={175 + lipGap / 2} rx={11 + lipProtrude * 0.4} ry="10" fill="#f43f5e" />

              {/* Airflow arrows */}
              <path
                d="M 295 275 Q 290 190 215 162 L 105 174"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              {activeVowel.velumLowered && (
                <path
                  d="M 290 195 Q 285 115 210 98 L 95 104"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                />
              )}
            </svg>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500">{activeVowel.variety}</div>
                <h3 className="text-xl font-bold text-slate-900">
                  [{activeVowel.symbol}] — {activeVowel.namePt}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => selectVowel(activeVowel)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4 text-cyan-300" />
                Ouvir Formantes
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">F1 (Abertura)</div>
                <div className="text-lg font-bold font-mono-tabular text-slate-900">{activeVowel.f1} Hz</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">F2 (Anterioridade)</div>
                <div className="text-lg font-bold font-mono-tabular text-slate-900">{activeVowel.f2} Hz</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Lábios</div>
                <div className="text-xs font-bold text-slate-900 mt-1.5 capitalize">{activeVowel.rounding}</div>
              </div>
            </div>

            <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <strong>Exemplo ilustrativo:</strong> {activeVowel.exampleWord}{' '}
              <span className="font-mono-tabular font-semibold text-blue-700 ml-1">
                {activeVowel.exampleIpa}
              </span>
            </div>

            {soundNote && (
              <p className="text-xs text-slate-500 font-mono-tabular">{soundNote}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
