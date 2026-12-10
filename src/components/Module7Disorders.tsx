import React, { useState } from 'react';
import { AlertCircle, ArrowUpRight, Brain, Mic } from 'lucide-react';
import { CLINICAL_CONCEPTS_EDUCATIONAL } from '../data/pathologyData';
import type { ActivityCategory, LabSectionId, SpeechDisorderInfo } from '../types/lab';
import { LAB_MEDIA } from '../data/mediaAssets';
import { AnatomyViewport3D } from './AnatomyViewport3D';

interface Module7DisordersProps {
  onNavigateModule: (section: LabSectionId) => void;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

export const Module7Disorders: React.FC<Module7DisordersProps> = ({
  onNavigateModule,
  onTrackActivity,
}) => {
  const [selected, setSelected] = useState<SpeechDisorderInfo>(CLINICAL_CONCEPTS_EDUCATIONAL[0]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="text-xs font-semibold text-blue-700">Módulo VII · Linguística Clínica (Carácter Educacional)</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Dificuldades da Fala, da Voz e da Linguagem
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Compreenda a base anatómica e cognitiva de perturbações como afasia, disartria, apraxia da fala e perturbação do desenvolvimento da linguagem, distinguindo claramente fala, linguagem e voz.
        </p>
      </div>

      {/* Clinical MRI Banner + Mandatory Ethical Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-950">
          <img
            src={LAB_MEDIA.clinicalNeuroMri}
            alt="Ressonância magnética funcional cerebral de estudo clínico da linguagem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[180px] max-h-[220px]"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-amber-950">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm leading-relaxed">
              <strong>Nota Científica e Ética Obrigatória:</strong> Este módulo tem finalidade exclusivamente educacional e académica. Não fornece diagnósticos médicos, fonoaudiológicos ou neuropsicológicos nem substitui a avaliação presencial por profissionais de saúde especializados.
            </div>
          </div>

          {/* Speech vs Language vs Voice Comparison Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs font-bold text-blue-700">Sistema Simbólico</div>
              <h2 className="text-base font-bold text-slate-900">Linguagem</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Léxico, sintaxe e semântica. Afetada na <strong>Afasia</strong> e na <strong>PDL</strong>.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs font-bold text-cyan-700">Execução Motora</div>
              <h2 className="text-base font-bold text-slate-900">Fala</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Planeamento e articulação física. Afetada na <strong>Apraxia</strong> e <strong>Disartria</strong>.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs font-bold text-slate-700">Fonação Glótica</div>
              <h2 className="text-base font-bold text-slate-900">Voz</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Vibração das pregas vocais. Alterada nas <strong>Disfonias</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Explorer with Embedded Real Medical 3D Localization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 px-1 pb-1">Quadros Estudados</h3>
          {CLINICAL_CONCEPTS_EDUCATIONAL.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelected(item);
                onTrackActivity?.(
                  'clinica',
                  `Estudou quadro clínico: ${item.title}`,
                  item.anatomicalOrigin,
                  'modulo7'
                );
              }}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                selected.id === item.id
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-slate-50 border-slate-200 hover:border-blue-500 text-slate-900'
              }`}
            >
              <div className="text-sm font-bold">{item.title}</div>
              <div
                className={`text-xs mt-1 ${
                  selected.id === item.id ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                Domínio: {item.domain.replace('_', ' / ')}
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 space-y-5">
          {/* Embedded 3D Anatomical Localization Stage */}
          <AnatomyViewport3D
            mode={selected.visualSystem}
            initialCutPlane={selected.visualSystem === 'vocal' ? 'sagittal' : 'none'}
            compact
            selectedPartId={selected.highlightedPartId}
            extractedPartId={null}
            selectedPartLabel={`Localização anatómica: ${selected.title}`}
            onSelectPart={() => {}}
            onToggleExtract={() => {}}
          />

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs font-semibold text-blue-700 capitalize">
                  Origem anatómica · Sistema {selected.visualSystem === 'brain' ? 'Nervoso Central' : 'Fonador'}
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">{selected.title}</h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigateModule(selected.visualSystem === 'brain' ? 'modulo1' : 'modulo2')
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                {selected.visualSystem === 'brain' ? (
                  <Brain className="w-4 h-4 text-cyan-300" />
                ) : (
                  <Mic className="w-4 h-4 text-cyan-300" />
                )}
                Abrir Atlas Completo 3D/4D
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900 block mb-1">Localização / Base Fisiológica</strong>
              {selected.anatomicalOrigin}
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Características Principais
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {selected.keyCharacteristics.map((ch, idx) => (
                  <li key={idx}>{ch}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900 block mb-1">Foco Diferencial</strong>
                {selected.differentialFocus}
              </div>
              <div className="p-4 rounded-lg bg-blue-50/60 border border-blue-200 text-xs text-slate-800 leading-relaxed">
                <strong className="text-blue-900 block mb-1">Relevância Científica</strong>
                {selected.educationalNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
