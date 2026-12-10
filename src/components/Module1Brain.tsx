import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Brain, Play, Square } from 'lucide-react';
import { BRAIN_REGIONS } from '../data/brainData';
import { AnatomyViewport3D } from './AnatomyViewport3D';
import { acousticEngine } from '../audio/acousticEngine';
import { LAB_MEDIA } from '../data/mediaAssets';
import type { ActivityCategory } from '../types/lab';

interface Module1BrainProps {
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

export const Module1Brain: React.FC<Module1BrainProps> = ({
  bookmarkedIds,
  onToggleBookmark,
  onTrackActivity,
}) => {
  const [selectedId, setSelectedId] = useState<string>('broca');
  const [extractedId, setExtractedId] = useState<string | null>(null);
  const [pathwayPlaying, setPathwayPlaying] = useState(false);

  const selectedRegion = BRAIN_REGIONS.find((r) => r.id === selectedId) || BRAIN_REGIONS[0];
  const orderedPathway = useMemo(
    () => [...BRAIN_REGIONS].sort((a, b) => a.pathwayStepOrder - b.pathwayStepOrder),
    []
  );

  // Automated sequential 4D cortical pathway demonstration
  useEffect(() => {
    if (!pathwayPlaying) return;
    let idx = 0;
    setSelectedId(orderedPathway[0].id);
    setExtractedId(null);

    const timer = window.setInterval(() => {
      idx = (idx + 1) % orderedPathway.length;
      setSelectedId(orderedPathway[idx].id);
    }, 2600);

    return () => window.clearInterval(timer);
  }, [pathwayPlaying, orderedPathway]);

  const handleSelectRegion = (id: string) => {
    setPathwayPlaying(false);
    setSelectedId(id);
    if (extractedId && extractedId !== id) {
      setExtractedId(id);
    }
    const reg = BRAIN_REGIONS.find((r) => r.id === id);
    if (reg) {
      onTrackActivity?.(
        'anatomia3d',
        `Inspecionou região cerebral: ${reg.name}`,
        `${reg.brodmannOrTract} · ${reg.pathwayRole}`,
        'modulo1'
      );
    }
  };

  const handleToggleIsolate = (id: string | null) => {
    setExtractedId(id);
    if (id) {
      const reg = BRAIN_REGIONS.find((r) => r.id === id);
      onTrackActivity?.(
        'anatomia3d',
        `Isolou em 360°: ${reg?.name || id}`,
        'Inspeção anatómica detalhada em contexto cerebral',
        'modulo1'
      );
    }
  };

  const isBookmarked = bookmarkedIds.includes(`brain_${selectedRegion.id}`);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-blue-700">Módulo I · Neurolinguística 3D e 4D (Atlas Z-Anatomy)</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Cérebro e Linguagem: Anatomia Humana e Redes Neurais
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Explore os giros e sulcos cerebrais reais, cerebelo, tronco cerebral, substância branca (fascículo arqueado), artérias e seios venosos. Realize cortes sagitais, coronais ou axiais e acompanhe a propagação 4D da fala.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !pathwayPlaying;
            setPathwayPlaying(next);
            if (next) {
              onTrackActivity?.(
                'anatomia3d',
                'Iniciou circuito guiado da linguagem',
                'Sequência Auditivo → Wernicke → Giro Angular → Fascículo Arqueado → Broca → Motor',
                'modulo1'
              );
            }
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            pathwayPlaying
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-slate-900 hover:bg-blue-800 text-white'
          }`}
        >
          {pathwayPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {pathwayPlaying ? 'Parar Circuito Guiado' : 'Animar Percurso da Linguagem'}
        </button>
      </div>

      {/* Two-zone scientific stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <AnatomyViewport3D
            mode="brain"
            selectedPartId={selectedId}
            extractedPartId={extractedId}
            selectedPartLabel={selectedRegion.name}
            onSelectPart={(id) => handleSelectRegion(id)}
            onToggleExtract={(id) => handleToggleIsolate(id)}
            onViewportAction={(act, det) =>
              onTrackActivity?.('anatomia3d', act, det, 'modulo1')
            }
          />

          {/* Sequential Neural Pathway Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Percurso Funcional da Linguagem (Da Perceção à Produção)
              </span>
              <span className="text-slate-500">Modelo de Rede Cortical Distribuída</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {orderedPathway.map((step) => {
                const active = step.id === selectedId;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleSelectRegion(step.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 hover:border-blue-500 text-slate-800'
                    }`}
                  >
                    <div className="text-xs font-mono-tabular opacity-75">
                      0{step.pathwayStepOrder}
                    </div>
                    <div className="text-xs font-semibold mt-0.5 line-clamp-2">
                      {step.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Structural & Functional Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* Region List Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
            <h2 className="text-sm font-bold text-slate-900 mb-2">Estruturas Neuroanatómicas</h2>
            <div className="flex flex-wrap gap-1.5">
              {BRAIN_REGIONS.map((region) => (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => handleSelectRegion(region.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    region.id === selectedId
                      ? 'bg-blue-700 text-white font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {region.name}
                </button>
              ))}
            </div>
          </div>

          {/* Selected Region Scientific Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono-tabular text-blue-700 font-semibold">
                  {selectedRegion.brodmannOrTract} · Etapa {selectedRegion.pathwayStepOrder}/7
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedRegion.name}</h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleBookmark(`brain_${selectedRegion.id}`);
                  onTrackActivity?.(
                    'anatomia3d',
                    `Marcador cerebral: ${selectedRegion.name}`,
                    isBookmarked ? 'Removido dos favoritos' : 'Adicionado aos favoritos',
                    'modulo1'
                  );
                }}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-500 hover:text-slate-900'
                }`}
                title="Guardar nos favoritos Firebase"
                aria-label="Guardar estrutura cerebral"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 border-y border-slate-200 py-3">
              <div>
                <strong className="text-slate-900">Localização anatómica:</strong> {selectedRegion.anatomicalLocation}
              </div>
              <div>
                <strong className="text-slate-900">Irrigação vascular:</strong> {selectedRegion.vascularSupply}
              </div>
              <div>
                <strong className="text-slate-900">Papel no circuito:</strong> {selectedRegion.pathwayRole}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Funções Linguísticas Principais
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {selectedRegion.languageFunctions.map((fn, i) => (
                  <li key={i}>{fn}</li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900 block mb-1">Explicação Científica</strong>
              {selectedRegion.scientificExplanation}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  acousticEngine.speakPortuguese(
                    `${selectedRegion.name}. ${selectedRegion.scientificExplanation}`,
                    'pt-PT'
                  );
                  onTrackActivity?.(
                    'fonetica',
                    `Ouviu síntese explicativa: ${selectedRegion.name}`,
                    'Áudio explicativo em Português Europeu',
                    'modulo1'
                  );
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Ouvir Explicação (Síntese PT)
              </button>
              <button
                type="button"
                onClick={() => handleToggleIsolate(extractedId === selectedId ? null : selectedId)}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:border-blue-600 text-slate-800 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {extractedId === selectedId ? 'Mostrar Contexto Completo' : 'Isolar Região em 360°'}
              </button>
            </div>
          </div>

          {/* Reference Anatomical Plate + Network Consensus Note */}
          <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
            <img
              src={LAB_MEDIA.brainNetworksAnatomy}
              alt="Prancha anatómica do cérebro com vasos piais, crânio e fascículo arqueado"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover"
            />
            <div className="p-4 flex items-start gap-3">
              <Brain className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong>Consenso Neurocientífico Atual:</strong> A linguagem humana não opera em caixas rígidas isoladas, mas através de redes neurais altamente interconectadas (via dorsal fonológica–articulatória e via ventral léxico–semântica) integradas em ambos os hemisférios.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
