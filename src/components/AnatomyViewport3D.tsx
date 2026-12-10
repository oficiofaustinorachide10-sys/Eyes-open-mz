import React, { useEffect, useRef, useState } from 'react';
import { Eye, Layers, MoveUpRight, RotateCcw, RotateCw, Scissors } from 'lucide-react';
import {
  AnatomyStudio3D,
  type AnatomyLayers,
  type AnatomyMode,
  type ArticulatoryPose,
  type PhonationDemoState,
} from '../three/AnatomyStudio3D';
import type { CutPlaneMode } from '../types/lab';

interface AnatomyViewport3DProps {
  mode: AnatomyMode;
  selectedPartId: string | null;
  extractedPartId: string | null;
  phonationState?: PhonationDemoState;
  articulatoryPose?: ArticulatoryPose | null;
  initialCutPlane?: CutPlaneMode;
  compact?: boolean;
  onSelectPart: (partId: string) => void;
  onToggleExtract: (partId: string | null) => void;
  onViewportAction?: (action: string, detail: string) => void;
  selectedPartLabel?: string;
}

const CUT_LABELS: { id: CutPlaneMode; label: string }[] = [
  { id: 'none', label: 'Completo' },
  { id: 'sagittal', label: 'Sagital' },
  { id: 'coronal', label: 'Coronal' },
  { id: 'axial', label: 'Axial' },
];

export const AnatomyViewport3D: React.FC<AnatomyViewport3DProps> = ({
  mode,
  selectedPartId,
  extractedPartId,
  phonationState = 'repouso',
  articulatoryPose = null,
  initialCutPlane = 'none',
  compact = false,
  onSelectPart,
  onToggleExtract,
  onViewportAction,
  selectedPartLabel,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const studioRef = useRef<AnatomyStudio3D | null>(null);
  const onSelectRef = useRef(onSelectPart);
  onSelectRef.current = onSelectPart;

  const [fallbackMsg, setFallbackMsg] = useState<string | null>(null);
  const [loadPct, setLoadPct] = useState<number>(0);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(true);
  const [layers, setLayers] = useState<AnatomyLayers>({
    showBones: true,
    showVessels: true,
    showFlow4D: true,
    showOuterCortex: true,
    showRightHemisphere: true,
    xrayContext: false,
    autoRotate: false,
    cutPlane: initialCutPlane,
  });

  useEffect(() => {
    setLayers((prev) => ({ ...prev, cutPlane: initialCutPlane }));
  }, [initialCutPlane, mode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setFallbackMsg(null);
    setIsLoadingModel(true);
    setLoadPct(5);

    const studio = new AnatomyStudio3D(
      host,
      mode,
      {
        onSelectPart: (id) => onSelectRef.current(id),
        onWebGLFallback: (reason) => setFallbackMsg(reason),
        onLoadProgress: (pct, loading, errorMsg) => {
          setLoadPct(pct);
          setIsLoadingModel(loading);
          if (errorMsg) setFallbackMsg(errorMsg);
        },
      },
      initialCutPlane
    );
    studioRef.current = studio;
    return () => {
      studio.dispose();
      studioRef.current = null;
    };
  }, [mode, initialCutPlane]);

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
    studioRef.current?.setArticulatoryPose(articulatoryPose);
  }, [articulatoryPose]);

  useEffect(() => {
    studioRef.current?.updateLayers(layers);
  }, [layers]);

  const toggleLayer = (key: keyof Omit<AnatomyLayers, 'cutPlane'>, labelPt: string) => {
    setLayers((prev) => {
      const nextVal = !prev[key];
      onViewportAction?.(
        `Camada 3D: ${labelPt}`,
        `${nextVal ? 'Ativada' : 'Ocultada'} (${mode === 'brain' ? 'Cérebro' : 'Aparelho Fonador'})`
      );
      return { ...prev, [key]: nextVal };
    });
  };

  const setCutPlane = (cut: CutPlaneMode) => {
    setLayers((prev) => ({ ...prev, cutPlane: cut }));
    onViewportAction?.(
      `Corte Anatómico: ${CUT_LABELS.find((c) => c.id === cut)?.label || cut}`,
      mode === 'brain' ? 'Secção cerebral 3D/4D' : 'Secção do aparelho fonador 3D/4D'
    );
  };

  const isIsolated = Boolean(extractedPartId && extractedPartId === selectedPartId);

  return (
    <div className="bg-[#071222] border border-slate-800 rounded-xl overflow-hidden text-white flex flex-col">
      {/* Top control strip */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-xs font-medium text-slate-300">
          {isIsolated ? (
            <span>
              Foco isolado in-situ: <strong className="text-cyan-300">{selectedPartLabel || extractedPartId}</strong>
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
          {selectedPartId && !compact && (
            <button
              type="button"
              onClick={() => onToggleExtract(isIsolated ? null : selectedPartId)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isIsolated
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              }`}
            >
              <MoveUpRight className="w-3.5 h-3.5" />
              {isIsolated ? 'Mostrar Contexto Completo' : 'Isolar Região (360°)'}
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
      <div className={`relative w-full ${compact ? 'h-[320px] sm:h-[360px]' : 'h-[430px] sm:h-[520px]'}`}>
        {fallbackMsg ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#071222] space-y-3">
            <p className="text-sm font-semibold text-amber-300 max-w-md">{fallbackMsg}</p>
            <p className="text-xs text-slate-400 max-w-md">
              Verifique se o navegador suporta WebGL2 ou recarregue a página para carregar a malha médica 3D (Z-Anatomy / BodyParts3D).
            </p>
          </div>
        ) : (
          <>
            <div ref={hostRef} className="w-full h-full" />
            {isLoadingModel && (
              <div className="absolute inset-0 bg-[#071222]/95 flex flex-col items-center justify-center p-6 space-y-3">
                <div className="text-xs font-semibold text-cyan-300 tracking-wide">
                  A carregar anatomia médica 3D ({mode === 'brain' ? 'Encéfalo Z-Anatomy' : 'Trato Vocal BodyParts3D'}) · {loadPct}%
                </div>
                <div className="w-64 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 transition-all duration-150"
                    style={{ width: `${Math.max(8, loadPct)}%` }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom 4D Layer & Anatomical Cutaway Dock (solid background, no backdrop-blur over WebGL) */}
      <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Anatomical Slicing Plane Selector */}
          <div className="inline-flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-md p-0.5 mr-1">
            <Scissors className="w-3.5 h-3.5 text-cyan-400 ml-1.5 mr-0.5" />
            {CUT_LABELS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCutPlane(c.id)}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  layers.cutPlane === c.id
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {mode === 'brain' ? (
            <>
              <button
                type="button"
                onClick={() => toggleLayer('showOuterCortex', 'Córtex Externo')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layers.showOuterCortex ? 'bg-slate-100 text-slate-900' : 'bg-slate-800 text-slate-400'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Subst. Cinzenta
              </button>
              <button
                type="button"
                onClick={() => toggleLayer('showRightHemisphere', 'Hemisfério Direito')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layers.showRightHemisphere ? 'bg-slate-200 text-slate-900' : 'bg-slate-800 text-slate-400'
                }`}
              >
                Hem. Direito
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => toggleLayer('showBones', 'Ossos e Vértebras')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layers.showBones ? 'bg-slate-100 text-slate-900' : 'bg-slate-800 text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Ossos / Crânio
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleLayer('showVessels', 'Vasos Sanguíneos')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.showVessels ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            Vasos Sanguíneos
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('showFlow4D', mode === 'brain' ? 'Redes 4D' : 'Fluxo Aéreo 4D')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.showFlow4D ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            {mode === 'brain' ? 'Redes 4D' : 'Fluxo Aéreo 4D'}
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('xrayContext', 'Transparência')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layers.xrayContext ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Transparência
          </button>
        </div>

        <button
          type="button"
          onClick={() => toggleLayer('autoRotate', 'Rotação 360°')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
