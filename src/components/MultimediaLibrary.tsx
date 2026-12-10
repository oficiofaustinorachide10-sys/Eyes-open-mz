import React, { useState } from 'react';
import { BookMarked, Download, FileText, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { ScientificVideoPlayer } from './ScientificVideoPlayer';
import { VERIFIED_BIBLIOGRAPHY } from '../data/libraryAndGlossaryData';
import { downloadScientificWorksheetPdf } from '../utils/pdfGenerator';
import type { ActivityCategory, LabNote } from '../types/lab';
import { LAB_MEDIA } from '../data/mediaAssets';

interface MultimediaLibraryProps {
  userId: string | null;
  notes: LabNote[];
  onSaveNote: (moduleId: string, title: string, content: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onSignInPrompt: () => void;
  onTrackActivity?: (
    category: ActivityCategory,
    action: string,
    detail: string,
    moduleId: string
  ) => void;
}

const PDF_SHEETS = [
  {
    id: 'pdf_afi',
    filename: 'ficha_alfabeto_fonetico_portugues.pdf',
    title: 'Quadro Resumo do Alfabeto Fonético Internacional (Português)',
    subtitle: 'Síntese Articulatória e Transcrição Fonética · Módulo III e IV',
    sections: [
      {
        heading: '1. Consoantes Pulmónicas e Ponto de Articulação',
        bullets: [
          'Bilabiais: [p] (surda), [b] (sonora), [m] (nasal). Ex.: pato, bota, mata.',
          'Labiodentais: [f] (surda), [v] (sonora). Ex.: faca, vaca.',
          'Dentais / Alveolares: [t], [d], [s], [z], [n], [l], [r/tepe].',
          'Pós-alveolares e Palatais: [sh/ch], [j], [nh], [lh].',
          'Velares e Uvulares: [k], [g], fricativa uvular [R].',
        ],
      },
      {
        heading: '2. Vogais Orais e Nasais do Português',
        bullets: [
          'Orais tónicas principais: [i, e, eh, a, oh, o, u] + [i-central] átona em PE.',
          'Vogais nasais acopladas pelo abaixamento do véu palatino: [i~, e~, a~, o~, u~].',
        ],
      },
    ],
  },
  {
    id: 'pdf_brain',
    filename: 'atlas_neurolinguistico_linguagem.pdf',
    title: 'Atlas Neuroanatómico das Redes da Linguagem',
    subtitle: 'Redes Corticais, Vascularização e Tratos de Substância Branca · Módulo I',
    sections: [
      {
        heading: 'Principais Estruturas do Circuito Linguístico',
        bullets: [
          'Córtex Auditivo Primário (BA 41/42): análise espectro-temporal de formantes e ritmo.',
          'Área de Wernicke (BA 22): acesso fonológico-lexical e compreensão.',
          'Giro Angular (BA 39): integração multimodal leitura–som–semântica.',
          'Fascículo Arqueado: via dorsal conectando temporal posterior e frontal inferior.',
          'Área de Broca (BA 44/45) e Córtex Motor (BA 4): programação sintática-fonológica e comando orofacial.',
        ],
      },
    ],
  },
  {
    id: 'pdf_literacy',
    filename: 'caderno_consciencia_fonologica_infantil.pdf',
    title: 'Caderno Didático de Consciência Fonológica e Alfabetização',
    subtitle: 'Atividades para Crianças e Educadores · Módulo VI',
    sections: [
      {
        heading: 'Sequência Pedagógica Recomendada',
        bullets: [
          'Etapa 1: Segmentação silábica batendo palmas (BO-LA, MA-CA-CO, BO-RBO-LE-TA).',
          'Etapa 2: Reconhecimento de rimas finais (balão/coração; pato/gato/rato).',
          'Etapa 3: Identificação do fonema inicial e contraste surdo/sonoro (faca vs vaca).',
          'Etapa 4: Associação grafema-fonema e construção de sílabas simples CV.',
        ],
      },
    ],
  },
];

const HIGH_RES_PLATES = [
  {
    src: LAB_MEDIA.heroBrainVocalTract,
    title: 'Sistema Integrado Cérebro–Trato Vocal',
    caption: 'Ligação neural da intenção cognitiva até aos pulmões e cavidades supralaríngeas.',
  },
  {
    src: LAB_MEDIA.brainNetworksAnatomy,
    title: 'Hemisfério Esquerdo e Vascularização Cerebral',
    caption: 'Córtex cerebral com artérias e veias piais, crânio e fascículo arqueado.',
  },
  {
    src: LAB_MEDIA.vocalTractSagittal,
    title: 'Secção Sagital Completa do Aparelho Fonador',
    caption: 'Vértebras cervicais, osso hioide, vasos do pescoço, laringe, língua e pulmões.',
  },
  {
    src: LAB_MEDIA.clinicalNeuroMri,
    title: 'Neuroimagem Funcional de Linguagem (RM)',
    caption: 'Mapeamento funcional clínico de ativação fronto-temporal durante a produção verbal.',
  },
];

export const MultimediaLibrary: React.FC<MultimediaLibraryProps> = ({
  userId,
  notes,
  onSaveNote,
  onDeleteNote,
  onSignInPrompt,
  onTrackActivity,
}) => {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteModule, setNoteModule] = useState('Módulo I — Cérebro');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || noteTitle.trim().length < 2 || !noteContent.trim()) return;
    setSavingNote(true);
    try {
      await onSaveNote(noteModule, noteTitle, noteContent);
      setNoteTitle('');
      setNoteContent('');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-10 animate-lab-in">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="text-xs font-semibold text-blue-700">Acervo Científico · Vídeos, Atlas e Bibliografia</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Biblioteca Multimédia e Caderno de Investigação
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Assista aos documentários animados da plataforma, descarregue fichas científicas em formato PDF real, consulte a bibliografia universitária verificada e guarde anotações de estudo no Firebase.
        </p>
      </div>

      {/* Section 1: Educational Video Studio */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Série Documental Educativa</h2>
        <ScientificVideoPlayer />
      </section>

      {/* Section 2: High-Resolution Anatomical Atlas */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Pranchas Anatómicas e Científicas</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {HIGH_RES_PLATES.map((plate) => (
            <div key={plate.title} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <img
                src={plate.src}
                alt={plate.title}
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover"
              />
              <div className="p-4 space-y-1.5 flex-1">
                <h3 className="text-sm font-bold text-slate-900">{plate.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{plate.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Printable PDF Worksheets + Firebase Researcher Notes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">Fichas Científicas Descarregáveis (PDF)</h2>
          </div>

          <div className="space-y-3">
            {PDF_SHEETS.map((sheet) => (
              <div
                key={sheet.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">{sheet.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{sheet.subtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadScientificWorksheetPdf(
                      sheet.filename,
                      sheet.title,
                      sheet.subtitle,
                      sheet.sections
                    );
                    onTrackActivity?.(
                      'biblioteca',
                      `Descarregou PDF: ${sheet.title}`,
                      sheet.filename,
                      'biblioteca'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descarregar PDF
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Cloud Lab Notes synced in Firestore */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <NotebookPen className="w-5 h-5 text-cyan-700" />
              <h2 className="text-lg font-bold text-slate-900">Caderno de Campo (Firebase Cloud)</h2>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500">{notes.length} notas</span>
          </div>

          {!userId ? (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-3">
              <p>
                As anotações de estudo são guardadas exclusivamente na sua conta Firebase Firestore (nunca no armazenamento local do dispositivo).
              </p>
              <button
                type="button"
                onClick={onSignInPrompt}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Iniciar Sessão Google
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={(e) => void handleAddNote(e)} className="space-y-3 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="Título da observação..."
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                  />
                  <select
                    value={noteModule}
                    onChange={(e) => setNoteModule(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                  >
                    <option>Módulo I — Cérebro</option>
                    <option>Módulo II — Aparelho Fonador</option>
                    <option>Módulo III — Alfabeto Fonético</option>
                    <option>Módulo IV — Vogais</option>
                    <option>Módulo V — Comunicação Animal</option>
                    <option>Módulo VI — Alfabetização</option>
                    <option>Módulo VII — Linguística Clínica</option>
                    <option>Experimentos</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  maxLength={2000}
                  placeholder="Registe conclusões experimentais, dúvidas ou apontamentos de aula..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingNote ? 'A gravar...' : 'Guardar Nota no Firebase'}
                </button>
              </form>

              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {notes.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">Ainda sem anotações guardadas.</p>
                ) : (
                  notes.map((n) => (
                    <div key={n.noteId} className="p-3.5 rounded-lg border border-slate-200 flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-blue-700 font-semibold">{n.moduleId}</div>
                        <div className="text-sm font-bold text-slate-900">{n.title}</div>
                        <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{n.content}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(n.noteId)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Eliminar anotação"
                        aria-label="Eliminar anotação"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Section 4: Verified Academic Bibliography & Anatomical Open Data Attribution */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-blue-700" />
          <h2 className="text-lg font-bold text-slate-900">Referências Bibliográficas e Fontes Anatómicas Abertas</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VERIFIED_BIBLIOGRAPHY.map((bib) => (
            <div key={bib.id} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-xs font-semibold text-cyan-800">{bib.area} · {bib.year}</div>
              <div className="text-sm font-bold text-slate-900">
                {bib.authors} — <em>{bib.title}</em>
              </div>
              <div className="text-xs text-slate-500">{bib.publisherOrJournal}</div>
              <p className="text-xs text-slate-700 pt-1">{bib.relevance}</p>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-lg bg-slate-900 text-slate-200 text-xs leading-relaxed border border-slate-800">
          <strong className="text-cyan-300 block mb-1">Atribuição dos Modelos Anatómicos Médicos 3D:</strong>
          Os modelos tridimensionais do encéfalo e do aparelho fonador humano integram dados abertos de <strong>Z-Anatomy</strong> (CC BY-SA 4.0) e <strong>BodyParts3D / Database Center for Life Science (DBCLS)</strong> (CC BY-SA 2.1 Japan).
        </div>
      </section>
    </div>
  );
};
