import React, { useEffect, useRef, useState } from 'react';
import { Eye, Layers, MoveUpRight, RotateCcw, RotateCw } from 'lucide-react';
import {
  AnatomyStudio3D,
  type AnatomyLayers,
  type AnatomyMode,
  type PhonationDemoState,
} from '../three/AnatomyStudio3D';
import { LAB_MEDIA } from '../data/mediaAssets';

interface AnatomyViewport3DProps {
  mode: AnatomyMode;
  selectedPartId: string | null;
  extractedPartId: string | null;
  phonationState?: PhonationDemoState;
  onSelectPart: (partId: string) => void;
  onToggleExtract: (partId: string | null) => void;
  selectedPartLabel?: string;
}

export const AnatomyViewport3D: React.FC<AnatomyViewport3DProps> = ({
  mode,
  selectedPartId,
  extractedPartId,
  phonationState = 'repouso',
  onSelectPart,
  onToggleExtract,
  selectedPartLabel,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const studioRef = useRef<AnatomyStudio3D | null>(null);
  const onSelectRef = useRef(onSelectPart);
  onSelectRef.current = onSelectPart;

  const [fallbackMsg, setFallbackMsg] = useState<string | null>(null);
  const [layers, setLayers] = useState<AnatomyLayers>({
    showBones: true,
    showVessels: true,
    showFlow4D: true,
    xrayContext: false,
    autoRotate: false,
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const studio = new AnatomyStudio3D(host, mode, {
      onSelectPart: (id) => onSelectRef.current(id),
      onWebGLFallback: (reason) => setFallbackMsg(reason),
    });
    studioRef.current = studio;
    return () => {
      studio.dispose();
      studioRef.current = null;
    };
  }, [mode]);

  useEffect(() => {
    studioRef.current?.setSelectedPart(selectedPartId);
  }, [selectedPartId]);

  useEffect(() => {
    studioRef.current?.setExtractedPart(extractedPartId);
  }, [extractedPartId]);

  useEffect(() => {
    studioRef.current?.setPhonationState(phonationState);
  }, [phonationState]);

  useEffect(() => {
    studioRef.current?.updateLayers(layers);
  }, [layers]);

  const toggleLayer = (key: keyof AnatomyLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isExtracted = Boolean(extractedPartId && extractedPartId === selectedPartId);

  return (
    <div className="bg-[#071222] border border-slate-800 rounded-xl overflow-hidden text-white flex flex-col">
      {/* Top concise control strip */}
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-300">
          {isExtracted ? (
            <span>
              Inspeção 360° isolada: <strong className="text-cyan-300">{selectedPartLabel || extractedPartId}</strong>
            </span>
          ) : selectedPartLabel ? (
            <span>
              Estrutura ativa: <strong className="text-cyan-300">{selectedPartLabel}</strong>
            </span>
          ) : (
            <span>Arraste para rodar 360° · Clique numa estrutura anatómica</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedPartId && (
            <button
              type="button"
              onClick={() => onToggleExtract(isExtracted ? null : selectedPartId)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isExtracted
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              }`}
            >
              <MoveUpRight className="w-3.5 h-3.5" />
              {isExtracted ? 'Recolocar na Anatomia' : 'Retirar do Lugar (360°)'}
            </button>
          )}

          <button
            type="button"
            onClick={() => studioRef.current?.resetCamera()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Repor Vista
          </button>
        </div>
      </div>

      {/* Isolated 3D WebGL Canvas Stage */}
      <div className="relative h-[430px] sm:h-[520px] w-full">
        {fallbackMsg ? (
          <div className="w-full h-full relative">
            <img
              src={
                mode === 'brain'
                  ? LAB_MEDIA.brainNetworksAnatomy
                  : LAB_MEDIA.vocalTractSagittal
              }
              alt="Vista anatómica de alta resolução"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-slate-950/90 p-3 text-xs text-slate-200 border-t border-slate-800">
              {fallbackMsg} A exibir prancha anatómica em alta definição.
            </div>
          </div>
        ) : (
          <div ref={hostRef} className="w-full h-full" />
        )}
      </div>

      {/* Bottom 4D Layer Dock (no backdrop-blur over WebGL) */}
      <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleLayer('showBones')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.showBones ? 'bg-slate-100 text-slate-900' : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Ossos / Crânio
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('showVessels')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.showVessels ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            Veias e Sangue 4D
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('showFlow4D')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.showFlow4D ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            {mode === 'brain' ? 'Sinais Neurais 4D' : 'Fluxo Aéreo 4D'}
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('xrayContext')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.xrayContext ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Transparência
          </button>
        </div>

        <button
          type="button"
          onClick={() => toggleLayer('autoRotate')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            layers.autoRotate ? 'bg-cyan-500 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          Girar 360°
        </button>
      </div>
    </div>
  );
};
