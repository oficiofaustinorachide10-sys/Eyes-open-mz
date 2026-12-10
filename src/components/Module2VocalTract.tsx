import React, { useState } from 'react';
import { Bookmark, Wind } from 'lucide-react';
import { VOCAL_ORGANS } from '../data/vocalTractData';
import { AnatomyViewport3D } from './AnatomyViewport3D';
import type { PhonationDemoState } from '../three/AnatomyStudio3D';
import { acousticEngine } from '../audio/acousticEngine';
import { LAB_MEDIA } from '../data/mediaAssets';
import type { ActivityCategory } from '../types/lab';

interface Module2VocalTractProps {
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

const PHONATION_MODES: {
  id: PhonationDemoState;
  label: string;
  desc: string;
  soundTrigger?: () => void;
}[] = [
  {
    id: 'repouso',
    label: 'Respiração Basal',
    desc: 'Diafragma e brônquios em ciclo respiratório; glote entreaberta e véu palatino relaxado.',
  },
  {
    id: 'sonoro',
    label: 'Som Sonoro [z, v, b]',
    desc: 'Pregas vocais aduzidas vibrando periodicamente sob pressão subglótica.',
    soundTrigger: () => acousticEngine.playFricative(4800, true, 0.55),
  },
  {
    id: 'surdo',
    label: 'Som Surdo [s, f, p]',
    desc: 'Pregas vocais afastadas (sem vibração glotal); ruído gerado apenas na cavidade oral.',
    soundTrigger: () => acousticEngine.playFricative(5400, false, 0.55),
  },
  {
    id: 'vogal_a',
    label: 'Vogal Aberta [a]',
    desc: 'Língua baixa e retraída, mandíbula aberta, véu palatino elevado selando a cavidade nasal.',
    soundTrigger: () => acousticEngine.playFormantVowel(760, 1280, 2500, false),
  },
  {
    id: 'vogal_i',
    label: 'Vogal Fechada [i]',
    desc: 'Língua elevada anteriormente junto ao palato duro; lábios distendidos.',
    soundTrigger: () => acousticEngine.playFormantVowel(280, 2250, 2900, false),
  },
  {
    id: 'nasal',
    label: 'Vogal/Consoante Nasal [ɐ̃, m]',
    desc: 'Palato mole e úvula descem, abrindo passagem acústica pela cavidade nasal.',
    soundTrigger: () => acousticEngine.playFormantVowel(540, 1340, 2500, true),
  },
];

const SYSTEM_GROUPS = [
  { id: 'all', label: 'Todos (17)' },
  { id: 'respiratorio', label: 'Respiratório' },
  { id: 'fonatorio', label: 'Fonatório' },
  { id: 'ressonador', label: 'Ressonadores' },
  { id: 'articulador_ativo', label: 'Artic. Ativos' },
  { id: 'articulador_passivo', label: 'Artic. Passivos' },
] as const;

export const Module2VocalTract: React.FC<Module2VocalTractProps> = ({
  bookmarkedIds,
  onToggleBookmark,
  onTrackActivity,
}) => {
  const [selectedId, setSelectedId] = useState<string>('pregas_vocais');
  const [extractedId, setExtractedId] = useState<string | null>(null);
  const [phonationState, setPhonationState] = useState<PhonationDemoState>('sonoro');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const selectedOrgan = VOCAL_ORGANS.find((o) => o.id === selectedId) || VOCAL_ORGANS[0];
  const filteredOrgans =
    groupFilter === 'all'
      ? VOCAL_ORGANS
      : VOCAL_ORGANS.filter((o) => o.systemGroup === groupFilter);

  const activePhonationObj =
    PHONATION_MODES.find((p) => p.id === phonationState) || PHONATION_MODES[0];

  const handleSelectOrgan = (id: string) => {
    setSelectedId(id);
    const org = VOCAL_ORGANS.find((o) => o.id === id);
    if (org) {
      setPhonationState(org.phonationDemoState);
      onTrackActivity?.(
        'anatomia3d',
        `Inspecionou órgão fonador: ${org.name}`,
        `Sistema ${org.systemGroup.replace('_', ' ')}`,
        'modulo2'
      );
    }
    if (extractedId && extractedId !== id) {
      setExtractedId(id);
    }
  };

  const isBookmarked = bookmarkedIds.includes(`vocal_${selectedOrgan.id}`);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-cyan-700">
            Módulo II · Anatomia Médica BodyParts3D e Fisiologia 4D (17 Estruturas)
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Aparelho Fonador: Da Coluna de Ar à Articulação
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Inspecione os 17 órgãos reais do trato vocal com ossos (mandíbula, hioide, vértebras cervicais), artérias carótidas, veias jugulares, fluxo de ar 4D e corte sagital interativo.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <AnatomyViewport3D
            mode="vocal"
            initialCutPlane="sagittal"
            selectedPartId={selectedId}
            extractedPartId={extractedId}
            phonationState={phonationState}
            selectedPartLabel={selectedOrgan.name}
            onSelectPart={(id) => handleSelectOrgan(id)}
            onToggleExtract={(id) => {
              setExtractedId(id);
              if (id) {
                onTrackActivity?.(
                  'anatomia3d',
                  `Isolou estrutura fonadora: ${selectedOrgan.name}`,
                  'Foco 360° no trato vocal BodyParts3D',
                  'modulo2'
                );
              }
            }}
            onViewportAction={(act, det) =>
              onTrackActivity?.('anatomia3d', act, det, 'modulo2')
            }
          />

          {/* 4D Phonation Animation Simulator */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Wind className="w-4 h-4 text-cyan-700" />
                Simulação Fisiológica em 4D (Respiração, Glote, Língua e Véu Palatino)
              </div>
              <span className="text-xs text-slate-500">
                Áudio por síntese acústica de formantes
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {PHONATION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPhonationState(m.id);
                    m.soundTrigger?.();
                    onTrackActivity?.(
                      'fonetica',
                      `Simulou estado fisiológico: ${m.label}`,
                      m.desc,
                      'modulo2'
                    );
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    phonationState === m.id
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <strong>Estado ativo ({activePhonationObj.label}):</strong> {activePhonationObj.desc}
            </p>
          </div>
        </div>

        {/* Right Side: All 17 Organs Picker + Details */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap gap-1">
              {SYSTEM_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    groupFilter === g.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
              {filteredOrgans.map((organ) => (
                <button
                  key={organ.id}
                  type="button"
                  onClick={() => handleSelectOrgan(organ.id)}
                  className={`text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    organ.id === selectedId
                      ? 'bg-cyan-700 text-white font-semibold'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 hover:border-cyan-600'
                  }`}
                >
                  {organ.name}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-cyan-700 capitalize">
                  Sistema: {selectedOrgan.systemGroup.replace('_', ' ')}
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">{selectedOrgan.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => onToggleBookmark(`vocal_${selectedOrgan.id}`)}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-cyan-600 bg-cyan-50 text-cyan-700'
                    : 'border-slate-200 text-slate-500 hover:text-slate-900'
                }`}
                title="Guardar nos favoritos Firebase"
                aria-label="Guardar órgão fonador"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-700 border-y border-slate-200 py-3 leading-relaxed">
              <div>
                <strong className="text-slate-900">Estrutura tecidular:</strong> {selectedOrgan.anatomicalComposition}
              </div>
              <div>
                <strong className="text-slate-900">Ossos, cartilagens e vascularização:</strong>{' '}
                {selectedOrgan.vascularAndBoneNote}
              </div>
            </div>

            <div className="text-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900 block mb-1">Função Fonética e Acústica</strong>
              {selectedOrgan.phoneticFunction}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
              <strong className="text-slate-900">Sons produzidos / modulados:</strong>{' '}
              {selectedOrgan.producedSoundsExamples.join(' · ')}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  acousticEngine.speakPortuguese(
                    `${selectedOrgan.name}. ${selectedOrgan.phoneticFunction}`,
                    'pt-PT'
                  );
                  onTrackActivity?.(
                    'fonetica',
                    `Ouviu descrição do órgão: ${selectedOrgan.name}`,
                    'Síntese vocal em Português Europeu',
                    'modulo2'
                  );
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Ouvir Descrição (Síntese PT)
              </button>
              <button
                type="button"
                onClick={() => setExtractedId(extractedId === selectedId ? null : selectedId)}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:border-cyan-600 text-slate-800 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {extractedId === selectedId ? 'Mostrar Contexto Completo' : 'Isolar Região em 360°'}
              </button>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden text-white">
            <img
              src={LAB_MEDIA.vocalTractSagittal}
              alt="Prancha anatómica sagital completa da cabeça, pescoço, ossos, artérias, veias e pulmões"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover"
            />
            <div className="p-3 text-xs text-slate-300">
              Corte sagital de referência anatómica: maxila, mandíbula, vértebras cervicais C1–C7, osso hioide, artéria carótida, veia jugular, laringe, traqueia e árvore brônquica.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
