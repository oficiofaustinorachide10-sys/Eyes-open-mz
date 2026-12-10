import React, { useMemo, useState } from 'react';
import { Volume2, Info } from 'lucide-react';
import { IPA_SYMBOLS } from '../data/ipaData';
import { acousticEngine } from '../audio/acousticEngine';
import type { ActivityCategory, IPASymbolInfo, PortugueseVariety } from '../types/lab';
import { AnatomyViewport3D } from './AnatomyViewport3D';
import type { ArticulatoryPose } from '../three/AnatomyStudio3D';

interface Module3IPAProps {
  preferredVariety: PortugueseVariety;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

const CATEGORIES: { id: 'all' | IPASymbolInfo['category']; label: string }[] = [
  { id: 'all', label: 'Todos os Símbolos' },
  { id: 'pulmonic_consonant', label: 'Consoantes Pulmónicas' },
  { id: 'non_pulmonic', label: 'Consoantes Não-Pulmónicas' },
  { id: 'vowel', label: 'Vogais' },
  { id: 'diphthong', label: 'Ditongos' },
];

function mapIpaToAnatomyAndPose(item: IPASymbolInfo): {
  partId: string;
  pose: ArticulatoryPose;
} {
  const place = item.place.toLowerCase();
  let partId = 'lingua';
  let tongueHeight = 0.52;
  let tongueAdvance = 0.55;
  let lipRounding = 0.15;

  if (place.includes('bilabial')) {
    partId = 'labios';
    tongueHeight = 0.42;
    tongueAdvance = 0.5;
    lipRounding = 0.72;
  } else if (place.includes('labiodental')) {
    partId = 'dentes';
    tongueHeight = 0.45;
    tongueAdvance = 0.62;
    lipRounding = 0.45;
  } else if (place.includes('alveolar') || place.includes('dental')) {
    partId = 'alveolos';
    tongueHeight = 0.74;
    tongueAdvance = 0.85;
  } else if (place.includes('pós-alveolar') || place.includes('palatal')) {
    partId = 'palato_duro';
    tongueHeight = 0.82;
    tongueAdvance = 0.7;
  } else if (place.includes('velar')) {
    partId = 'palato_mole';
    tongueHeight = 0.85;
    tongueAdvance = 0.22;
  } else if (place.includes('uvular')) {
    partId = 'uvula';
    tongueHeight = 0.72;
    tongueAdvance = 0.14;
  } else if (item.category === 'vowel' || item.category === 'diphthong') {
    partId = item.nasality === 'nasal' ? 'cavidade_nasal' : 'lingua';
    const f1 = item.formantsHz?.[0] || 500;
    const f2 = item.formantsHz?.[1] || 1400;
    tongueHeight = Math.max(0.08, Math.min(0.95, 1 - (f1 - 260) / 540));
    tongueAdvance = Math.max(0.1, Math.min(0.95, (f2 - 700) / 1600));
    lipRounding = f2 < 1100 ? 0.8 : 0.15;
  }

  return {
    partId,
    pose: {
      tongueHeight,
      tongueAdvance,
      lipRounding,
      velumLowered: item.nasality === 'nasal',
      voiced: item.voicing === 'sonoro',
    },
  };
}

export const Module3IPA: React.FC<Module3IPAProps> = ({ preferredVariety, onTrackActivity }) => {
  const [activeCat, setActiveCat] = useState<'all' | IPASymbolInfo['category']>('all');
  const [voicingFilter, setVoicingFilter] = useState<'all' | 'sonoro' | 'surdo'>('all');
  const [nasalFilter, setNasalFilter] = useState<'all' | 'oral' | 'nasal'>('all');
  const [selected, setSelected] = useState<IPASymbolInfo>(IPA_SYMBOLS[0]);
  const [audioMethodMsg, setAudioMethodMsg] = useState<string>('');

  const filtered = useMemo(() => {
    return IPA_SYMBOLS.filter((item) => {
      if (activeCat !== 'all' && item.category !== activeCat) return false;
      if (voicingFilter !== 'all' && item.voicing !== voicingFilter) return false;
      if (nasalFilter !== 'all' && item.nasality !== nasalFilter) return false;
      return true;
    });
  }, [activeCat, voicingFilter, nasalFilter]);

  const activeMapping = useMemo(() => mapIpaToAnatomyAndPose(selected), [selected]);

  const playSymbolSound = (item: IPASymbolInfo) => {
    const spec = item.synthesisSpec;
    if (spec.type === 'vowel' || spec.type === 'nasal' || spec.type === 'liquid') {
      const res = acousticEngine.playFormantVowel(
        spec.f1 || 500,
        spec.f2 || 1400,
        spec.f3 || 2450,
        Boolean(spec.nasalPole),
        0.6
      );
      setAudioMethodMsg(res.methodLabel);
    } else if (spec.type === 'plosive' || spec.type === 'click_implosive') {
      const res = acousticEngine.playPlosiveSyllable(
        spec.votMs ?? (spec.voiced ? 0 : 25),
        spec.burstCenterHz || 1500
      );
      setAudioMethodMsg(res.methodLabel);
    } else {
      const res = acousticEngine.playFricative(spec.noiseFreq || 3200, spec.voiced, 0.55);
      setAudioMethodMsg(res.methodLabel);
    }
    onTrackActivity?.(
      'fonetica',
      `Reproduziu símbolo AFI [${item.symbol}] (${item.namePt})`,
      `Exemplo: ${item.exampleWord} ${item.exampleTranscription}`,
      'modulo3'
    );
  };

  const playExampleWord = (item: IPASymbolInfo) => {
    const langChoice =
      item.variety === 'Português Brasileiro'
        ? 'pt-BR'
        : preferredVariety === 'pt-BR'
          ? 'pt-BR'
          : 'pt-PT';
    const method = acousticEngine.speakPortuguese(item.exampleWord.replace(/\(.*\)/, '').trim(), langChoice, 0.88);
    setAudioMethodMsg(method);
    onTrackActivity?.(
      'fonetica',
      `Pronunciou palavra AFI: ${item.exampleWord}`,
      `Símbolo [${item.symbol}] · ${item.variety}`,
      'modulo3'
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="text-xs font-semibold text-blue-700">Módulo III · Fonética Articulatória e Transcrição</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Alfabeto Fonético Internacional (AFI / IPA)
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Cada símbolo representa univocamente um som físico da fala humana. Clique em qualquer símbolo para visualizar em tempo real a articulação sagital 3D no aparelho fonador médico e ouvir a síntese acústica correspondente.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeCat === cat.id
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-slate-600">
            Sonoridade:
            <select
              value={voicingFilter}
              onChange={(e) => setVoicingFilter(e.target.value as 'all' | 'sonoro' | 'surdo')}
              className="border border-slate-300 rounded-md px-2 py-1 text-slate-900 bg-white"
            >
              <option value="all">Todas</option>
              <option value="sonoro">Sonoros</option>
              <option value="surdo">Surdos</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-600">
            Nasalidade:
            <select
              value={nasalFilter}
              onChange={(e) => setNasalFilter(e.target.value as 'all' | 'oral' | 'nasal')}
              className="border border-slate-300 rounded-md px-2 py-1 text-slate-900 bg-white"
            >
              <option value="all">Todas</option>
              <option value="oral">Orais</option>
              <option value="nasal">Nasais</option>
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Symbol Matrix */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
            {filtered.map((item) => {
              const active = item.id === selected.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    playSymbolSound(item);
                  }}
                  className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 hover:border-blue-600 text-slate-900'
                  }`}
                >
                  <div className="text-2xl font-bold font-mono-tabular">[{item.symbol}]</div>
                  <div className={`text-xs mt-1 truncate ${active ? 'text-cyan-300' : 'text-slate-600'}`}>
                    {item.exampleWord.split(' ')[0]}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
            <div>
              <strong>Mecanismo Pulmónico vs. Não-Pulmónico:</strong> A grande maioria dos sons das línguas do mundo (incluindo todo o português) utiliza ar expelido pelos pulmões (<em>egressivos pulmónicos</em>). Sons não-pulmónicos — como cliques <code>[ǀ]</code>, implosivas <code>[ɓ]</code> e ejetivas <code>[kʼ]</code> — criam pressão negativa ou positiva através da língua ou da laringe, sendo cruciais em línguas da África Austral e Oriental, Cáucaso e Américas.
            </div>
          </div>
        </div>

        {/* Detailed Articulatory & 3D Sagittal Inspector */}
        <div className="lg:col-span-6 space-y-5">
          {/* Real 3D BodyParts3D Sagittal Viewport synchronized with IPA symbol */}
          <AnatomyViewport3D
            mode="vocal"
            initialCutPlane="sagittal"
            compact
            selectedPartId={activeMapping.partId}
            extractedPartId={null}
            articulatoryPose={activeMapping.pose}
            selectedPartLabel={`[${selected.symbol}] · ${selected.place} (${selected.manner})`}
            onSelectPart={() => {}}
            onToggleExtract={() => {}}
          />

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs text-slate-500">
                  {selected.category === 'pulmonic_consonant'
                    ? 'Consoante Pulmónica'
                    : selected.category === 'non_pulmonic'
                      ? 'Consoante Não-Pulmónica'
                      : selected.category === 'vowel'
                        ? 'Vogal'
                        : 'Ditongo'}{' '}
                  · {selected.variety}
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">{selected.namePt}</h2>
              </div>

              <div className="px-4 py-2 rounded-xl bg-slate-950 text-cyan-300 text-3xl font-bold font-mono-tabular shrink-0">
                [{selected.symbol}]
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Ponto / Zona</div>
                <div className="font-semibold text-slate-900 mt-0.5">{selected.place}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Modo / Altura</div>
                <div className="font-semibold text-slate-900 mt-0.5">{selected.manner}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Sonoridade Glotal</div>
                <div className="font-semibold text-slate-900 mt-0.5 capitalize">{selected.voicing}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Ressonância</div>
                <div className="font-semibold text-slate-900 mt-0.5 capitalize">{selected.nasality}</div>
              </div>
            </div>

            <div className="text-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900 block mb-1">Descrição Articulatória</strong>
              {selected.articulatoryDescription}
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">Exemplo & Transcrição AFI ({selected.variety})</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {selected.exampleWord}{' '}
                  <span className="font-mono-tabular text-blue-700 ml-1">
                    {selected.exampleTranscription}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => playSymbolSound(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-cyan-300" />
                Ouvir Som Isolado (Síntese)
              </button>
              <button
                type="button"
                onClick={() => playExampleWord(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:border-blue-600 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-blue-700" />
                Pronunciar Palavra (TTS PT)
              </button>
            </div>

            {audioMethodMsg && (
              <p className="text-xs text-slate-500 font-mono-tabular">
                Fonte sonora: {audioMethodMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
