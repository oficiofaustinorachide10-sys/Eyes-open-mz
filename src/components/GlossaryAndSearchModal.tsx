import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { GLOSSARY_TERMS, SEARCHABLE_MODULES_INDEX } from '../data/libraryAndGlossaryData';
import { BRAIN_REGIONS } from '../data/brainData';
import { VOCAL_ORGANS } from '../data/vocalTractData';
import { IPA_SYMBOLS } from '../data/ipaData';
import type { LabSectionId } from '../types/lab';

interface GlossaryAndSearchModalProps {
  mode: 'glossary' | 'search' | null;
  onClose: () => void;
  onNavigate: (section: LabSectionId) => void;
}

export const GlossaryAndSearchModal: React.FC<GlossaryAndSearchModalProps> = ({
  mode,
  onClose,
  onNavigate,
}) => {
  const [queryText, setQueryText] = useState('');

  const searchResults = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    const results: { title: string; subtitle: string; section: LabSectionId }[] = [];

    SEARCHABLE_MODULES_INDEX.forEach((m) => {
      if (m.title.toLowerCase().includes(q) || m.keywords.toLowerCase().includes(q)) {
        results.push({ title: m.title, subtitle: 'Módulo principal da plataforma', section: m.id });
      }
    });
    BRAIN_REGIONS.forEach((b) => {
      if (b.name.toLowerCase().includes(q) || b.scientificExplanation.toLowerCase().includes(q)) {
        results.push({
          title: b.name,
          subtitle: `Módulo I · ${b.anatomicalLocation}`,
          section: 'modulo1',
        });
      }
    });
    VOCAL_ORGANS.forEach((v) => {
      if (v.name.toLowerCase().includes(q) || v.phoneticFunction.toLowerCase().includes(q)) {
        results.push({
          title: v.name,
          subtitle: `Módulo II · Aparelho Fonador (${v.systemGroup})`,
          section: 'modulo2',
        });
      }
    });
    IPA_SYMBOLS.forEach((s) => {
      if (
        s.symbol.toLowerCase().includes(q) ||
        s.namePt.toLowerCase().includes(q) ||
        s.exampleWord.toLowerCase().includes(q)
      ) {
        results.push({
          title: `[${s.symbol}] — ${s.namePt}`,
          subtitle: `Módulo III · Exemplo: "${s.exampleWord}" (${s.variety})`,
          section: 'modulo3',
        });
      }
    });
    GLOSSARY_TERMS.forEach((g) => {
      if (g.term.toLowerCase().includes(q) || g.definition.toLowerCase().includes(q)) {
        results.push({
          title: `Conceito: ${g.term}`,
          subtitle: `${g.discipline} · ${g.definition.slice(0, 90)}...`,
          section: g.relatedModuleId,
        });
      }
    });

    return results.slice(0, 18);
  }, [queryText]);

  if (!mode) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-start justify-center p-4 sm:p-8 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            {mode === 'glossary' ? <BookOpen className="w-5 h-5 text-cyan-400" /> : <Search className="w-5 h-5 text-cyan-400" />}
            <h2 className="text-lg font-semibold">
              {mode === 'glossary'
                ? 'Glossário Científico e Rigor Conceptual'
                : 'Pesquisa Rápida no Laboratório Linguístico'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'search' ? (
          <div className="p-6 space-y-5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                autoFocus
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Pesquisar áreas cerebrais, órgãos fonadores, símbolos AFI, afasia, VOT..."
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:border-blue-600 text-sm text-slate-900"
              />
            </div>

            {!queryText.trim() ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">Acesso direto aos domínios científicos</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SEARCHABLE_MODULES_INDEX.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className="text-left p-3 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">{item.keywords}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : searchResults.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Nenhum registo encontrado para "{queryText}". Experimente termos como "Broca", "laringe", "VOT", "vogais" ou "afasia".
              </p>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[55vh] overflow-y-auto">
                {searchResults.map((res, idx) => (
                  <button
                    key={`${res.section}_${idx}`}
                    type="button"
                    onClick={() => {
                      onNavigate(res.section);
                      onClose();
                    }}
                    className="w-full text-left py-3 px-2 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{res.title}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{res.subtitle}</div>
                    </div>
                    <span className="text-xs font-medium text-blue-700 shrink-0">Abrir módulo →</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
            <p className="text-sm text-slate-600 leading-relaxed">
              Em ciências da linguagem, a precisão terminológica evita confusões entre faculdade cognitiva, código social, realização motora e disciplina científica. Compare abaixo os nove conceitos fundamentais:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {GLOSSARY_TERMS.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">{item.term}</h3>
                      <span className="text-xs text-slate-500">{item.discipline}</span>
                    </div>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed">{item.definition}</p>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      <strong className="text-slate-800">Distinção essencial:</strong> {item.distinctionFromPeers}
                    </p>
                    <p className="text-xs text-cyan-800 mt-1.5">
                      <strong>Exemplo:</strong> {item.exampleInPractice}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.relatedModuleId);
                      onClose();
                    }}
                    className="self-start text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Explorar no módulo correspondente →
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
