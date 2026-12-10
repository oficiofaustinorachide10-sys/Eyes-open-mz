import React, { useState } from 'react';
import { BookOpen, MonitorPlay, Plus, Presentation, Trash2 } from 'lucide-react';
import type { LabSectionId, TeacherLessonPlan } from '../types/lab';
import { downloadScientificWorksheetPdf } from '../utils/pdfGenerator';

interface TeachersAreaProps {
  userId: string | null;
  authorName: string;
  lessonPlans: TeacherLessonPlan[];
  onSavePlan: (input: {
    title: string;
    targetLevel: TeacherLessonPlan['targetLevel'];
    moduleFocus: string;
    objectives: string;
    activities: string[];
    notes: string;
    isShared: boolean;
  }) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onLaunchDemo: (section: LabSectionId) => void;
  onSignInPrompt: () => void;
}

const PRESET_DIDACTIC_GUIDES = [
  {
    id: 'guide_fonetica',
    title: 'Aula Prática de Fonética Articulatória (Ensino Secundário e Superior)',
    targetSection: 'modulo2' as LabSectionId,
    summary:
      'Utilize o modelo 3D/4D do aparelho fonador em sala projetada, isole a laringe e as pregas vocais para contrastar /s/ vs /z/ e demonstre a descida do palato mole nas vogais nasais.',
  },
  {
    id: 'guide_alfabetizacao',
    title: 'Oficina de Consciência Fonológica para o 1.º Ciclo',
    targetSection: 'modulo6' as LabSectionId,
    summary:
      'Combine os blocos silábicos do Módulo VI com ditado oral lento para associar grafemas a fonemas sem confundir letras mudas e dígrafos (ch, nh, lh).',
  },
  {
    id: 'guide_neuro',
    title: 'Seminário de Neurolinguística: Redes de Broca, Wernicke e Fascículo Arqueado',
    targetSection: 'modulo1' as LabSectionId,
    summary:
      'Ative a camada vascular e a animação do circuito da fala no Módulo I para explicar por que lesões de substância branca afetam a repetição (afasia de condução).',
  },
];

export const TeachersArea: React.FC<TeachersAreaProps> = ({
  userId,
  authorName,
  lessonPlans,
  onSavePlan,
  onDeletePlan,
  onLaunchDemo,
  onSignInPrompt,
}) => {
  const [presentationMode, setPresentationMode] = useState(false);
  const [title, setTitle] = useState('');
  const [targetLevel, setTargetLevel] = useState<TeacherLessonPlan['targetLevel']>('basico');
  const [moduleFocus, setModuleFocus] = useState('Módulo III — Alfabeto Fonético (AFI)');
  const [objectives, setObjectives] = useState('');
  const [activitiesRaw, setActivitiesRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [isShared, setIsShared] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || title.trim().length < 3 || objectives.trim().length < 5) return;
    setSaving(true);
    try {
      const activities = activitiesRaw
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await onSavePlan({
        title,
        targetLevel,
        moduleFocus,
        objectives,
        activities,
        notes,
        isShared,
      });
      setTitle('');
      setObjectives('');
      setActivitiesRaw('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-blue-700">
            Centro Pedagógico · Apoio ao Laboratório Físico e Sala de Aula
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Área dos Professores e Formadores
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Recursos estruturados para professores de Língua Portuguesa, Linguística, Terapia da Fala e Alfabetização. Crie planos de aula armazenados no Firebase Firestore ou inicie demonstrações 3D em modo de projeção.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPresentationMode((p) => !p)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            presentationMode
              ? 'bg-cyan-600 text-white'
              : 'bg-slate-900 hover:bg-blue-800 text-white'
          }`}
        >
          <Presentation className="w-4 h-4" />
          {presentationMode ? 'Sair do Modo Projeção' : 'Ativar Modo Apresentação'}
        </button>
      </div>

      {/* Classroom Presentation Showcase */}
      <section className={`grid grid-cols-1 md:grid-cols-3 gap-5 ${presentationMode ? 'text-base' : ''}`}>
        {PRESET_DIDACTIC_GUIDES.map((g) => (
          <div key={g.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-cyan-700">Roteiro de Sala de Aula</div>
              <h2 className="text-lg font-bold text-slate-900">{g.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{g.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchDemo(g.targetSection)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4 text-cyan-300" />
              Projetar Demonstração Interativa
            </button>
          </div>
        ))}
      </section>

      {/* Physical Laboratory Integration Guide + Cloud Lesson Plan Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-950 text-white border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-cyan-300 text-sm font-bold">
              <BookOpen className="w-4 h-4" />
              Guia de Integração com Laboratório Físico
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
              <li>
                <strong>Estação 1 (Laringe e Vibração):</strong> Combine o Módulo II (pregas vocais em 360°) com palpação manual da cartilagem tiroideia ao pronunciar /ssss/ vs /zzzz/.
              </li>
              <li>
                <strong>Estação 2 (Ressoadores Nasais):</strong> Utilize espelho de Glatzel ou estetoscópio nasal juntamente com o Triângulo Vocálico (Módulo IV) para observar a saída de ar em [ɐ̃, õ].
              </li>
              <li>
                <strong>Estação 3 (Acústica Experimental):</strong> Execute as Experiências 3 e 5 em pares de alunos para registar curvas VOT e comparar com os dados da turma no Firebase.
              </li>
            </ul>
            <button
              type="button"
              onClick={() =>
                downloadScientificWorksheetPdf(
                  'guia_laboratorio_fisico_docentes.pdf',
                  'Guia Pratico para Professores - Laboratorio Linguistico',
                  'Integracao Digital e Laboratorio Fisico Escolar/Universitario',
                  [
                    {
                      heading: 'Protocolos Praticos em Sala',
                      bullets: [
                        'Demonstracao tactil de sonoridade glotal (/f/ vs /v/, /s/ vs /z/) com projecao 3D da laringe.',
                        'Analise contrastiva de vogais orais e nasais do portugues atraves do Triangulo Vocalico.',
                        'Rastreio educativo de consciencia fonologica com contagem silabica e rimas.',
                      ],
                    },
                  ]
                )
              }
              className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Exportar Guia do Laboratório (PDF)
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Planificador de Aulas (Firebase Firestore)
              </h2>
              <p className="text-xs text-slate-500">
                Autor ativo: {authorName || 'Visitante'}
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-slate-600">
              {lessonPlans.length} planos disponíveis
            </span>
          </div>

          {!userId ? (
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-3">
              <p>
                Inicie sessão com Google para criar, partilhar com outros docentes e consultar planos de aula guardados na base de dados Firebase do Laboratório.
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
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    placeholder="Título da aula (ex.: Introdução ao AFI)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                  />
                  <select
                    value={targetLevel}
                    onChange={(e) => setTargetLevel(e.target.value as TeacherLessonPlan['targetLevel'])}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                  >
                    <option value="infantil">Ensino Infantil</option>
                    <option value="basico">Ensino Básico / Fundamental</option>
                    <option value="secundario">Ensino Secundário / Médio</option>
                    <option value="superior">Ensino Superior / Universitário</option>
                  </select>
                </div>

                <input
                  type="text"
                  required
                  maxLength={80}
                  value={moduleFocus}
                  onChange={(e) => setModuleFocus(e.target.value)}
                  placeholder="Módulo principal em foco"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                />

                <textarea
                  required
                  minLength={5}
                  maxLength={1200}
                  rows={2}
                  value={objectives}
                  onChange={(e) => setObjectives(e.target.value)}
                  placeholder="Objetivos pedagógicos e competências linguísticas..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                />

                <textarea
                  rows={2}
                  value={activitiesRaw}
                  onChange={(e) => setActivitiesRaw(e.target.value)}
                  placeholder="Passos da aula (um por linha)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isShared}
                      onChange={(e) => setIsShared(e.target.checked)}
                    />
                    Partilhar plano com outros docentes no Firebase
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {saving ? 'A guardar...' : 'Publicar Plano de Aula'}
                  </button>
                </div>
              </form>

              <div className="space-y-3 max-h-72 overflow-y-auto">
                {lessonPlans.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Nenhum plano registado ainda. Crie o primeiro plano acima.
                  </p>
                ) : (
                  lessonPlans.map((plan) => (
                    <div key={plan.planId} className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-blue-700 font-semibold">
                            {plan.targetLevel.toUpperCase()} · {plan.moduleFocus} · Por {plan.authorName}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 mt-0.5">{plan.title}</h3>
                        </div>
                        {plan.authorUid === userId && (
                          <button
                            type="button"
                            onClick={() => void onDeletePlan(plan.planId)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remover plano"
                            aria-label="Remover plano"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700">{plan.objectives}</p>
                      {plan.activities.length > 0 && (
                        <ul className="text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                          {plan.activities.map((a, idx) => (
                            <li key={idx}>{a}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
