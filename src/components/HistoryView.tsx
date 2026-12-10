import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Brain,
  Clock,
  FlaskConical,
  LogIn,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ActivityCategory,
  ActivityHistoryEvent,
  LabProfile,
  LabSectionId,
  PortugueseVariety,
} from '../types/lab';

interface HistoryViewProps {
  user: User | null;
  profile: LabProfile | null;
  historyEvents: ActivityHistoryEvent[];
  authLoading: boolean;
  onSignIn: () => void;
  onUpdateProfile: (updates: Partial<Pick<LabProfile, 'role' | 'preferredVariety'>>) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onNavigate: (section: LabSectionId) => void;
}

const CATEGORY_FILTERS: { id: 'all' | ActivityCategory; label: string }[] = [
  { id: 'all', label: 'Todos os Movimentos' },
  { id: 'anatomia3d', label: 'Anatomia 3D/4D' },
  { id: 'fonetica', label: 'Fonética & AFI' },
  { id: 'experimento', label: 'Experimentos' },
  { id: 'clinica', label: 'Clínica' },
  { id: 'navegacao', label: 'Navegação' },
  { id: 'biblioteca', label: 'Biblioteca' },
  { id: 'docente', label: 'Docentes' },
  { id: 'conta', label: 'Conta' },
];

const CATEGORY_BADGE_MAP: Record<ActivityCategory, string> = {
  anatomia3d: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  fonetica: 'bg-blue-50 text-blue-800 border-blue-200',
  experimento: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  clinica: 'bg-amber-50 text-amber-800 border-amber-200',
  navegacao: 'bg-slate-100 text-slate-700 border-slate-200',
  biblioteca: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  docente: 'bg-violet-50 text-violet-800 border-violet-200',
  conta: 'bg-sky-50 text-sky-800 border-sky-200',
};

function formatFirestoreDate(val: unknown): string {
  try {
    if (!val) return 'Agora mesmo';
    if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      const d = (val as { toDate: () => Date }).toDate();
      return d.toLocaleString('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }
    if (val instanceof Date) {
      return val.toLocaleString('pt-PT');
    }
    return 'Registado';
  } catch {
    return 'Registado';
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  user,
  profile,
  historyEvents,
  authLoading,
  onSignIn,
  onUpdateProfile,
  onDeleteEvent,
  onNavigate,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | ActivityCategory>('all');
  const [savingPref, setSavingPref] = useState(false);

  const filtered = useMemo(() => {
    if (catFilter === 'all') return historyEvents;
    return historyEvents.filter((ev) => ev.category === catFilter);
  }, [catFilter, historyEvents]);

  if (!user) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 animate-lab-in">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-cyan-300 flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Histórico Cronológico de Atividade
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Crie uma conta ou inicie sessão com Google para que todos os seus movimentos no Laboratório Linguístico — módulos visitados, estruturas anatómicas 3D/4D exploradas, sons reproduzidos, experiências concluídas e notas — fiquem guardados ordenados <strong>dos mais recentes aos mais antigos</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-bold cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-cyan-300" />
              {authLoading ? 'A ligar ao Google...' : 'Criar conta ou Entrar com Google'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8 animate-lab-in">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-semibold text-blue-700">
            Conta Google · Registo Cronológico Contínuo
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Histórico de Movimentos no Laboratório
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Todos os seus movimentos estão sincronizados em Firebase Firestore por ordem cronológica inversa (dos mais recentes no topo aos mais antigos em baixo).
          </p>
        </div>

        <div className="text-xs font-mono-tabular bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-slate-700">
          Total registado nesta sessão/acervo: <strong className="text-slate-900">{historyEvents.length}</strong>
        </div>
      </div>

      {/* User Profile Card + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-3.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || user.displayName || 'Utilizador'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-slate-900 text-cyan-300 flex items-center justify-center font-bold text-lg">
                {(profile?.displayName || user.displayName || 'L').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 truncate">
                {profile?.displayName || user.displayName || 'Investigador'}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                Conta Google verificada
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-200 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Perfil Académico</span>
              <select
                value={profile?.role || 'student'}
                disabled={savingPref}
                onChange={(e) => {
                  const val = e.target.value as LabProfile['role'];
                  setSavingPref(true);
                  void onUpdateProfile({ role: val }).finally(() => setSavingPref(false));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                <option value="student">Estudante / Investigador</option>
                <option value="teacher">Professor / Educador</option>
                <option value="researcher">Investigador Sénior</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Variedade Fonética Preferida</span>
              <select
                value={profile?.preferredVariety || 'pt-PT'}
                disabled={savingPref}
                onChange={(e) => {
                  const val = e.target.value as PortugueseVariety;
                  setSavingPref(true);
                  void onUpdateProfile({ preferredVariety: val }).finally(() => setSavingPref(false));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                <option value="pt-PT">Português Europeu</option>
                <option value="pt-BR">Português Brasileiro</option>
                <option value="internacional">Comparação Internacional</option>
              </select>
            </label>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">Módulos visitados</span>
            <span className="font-mono-tabular font-bold text-slate-900">
              {profile?.completedModuleIds.length || 0} / 7
            </span>
          </div>
        </div>

        {/* Chronological Timeline List (Most Recent -> Oldest) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="w-4 h-4 text-blue-700" />
              Linha Temporal (Mais Recentes → Mais Antigos)
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_FILTERS.map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setCatFilter(cf.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    catFilter === cf.id
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Brain className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">
                Ainda não existem movimentos registados nesta categoria. Explore qualquer módulo 3D/4D ou experiência para ver o histórico crescer em tempo real.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('modulo1')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5 text-cyan-300" />
                Explorar Módulo I (Cérebro 3D/4D)
              </button>
            </div>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {filtered.map((ev, index) => {
                const badgeStyle = CATEGORY_BADGE_MAP[ev.category] || CATEGORY_BADGE_MAP.navegacao;
                const validTarget = (
                  ['inicio', 'modulo1', 'modulo2', 'modulo3', 'modulo4', 'modulo5', 'modulo6', 'modulo7', 'experimentos', 'biblioteca', 'professores'] as string[]
                ).includes(ev.moduleId);

                return (
                  <div
                    key={ev.eventId}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {index === 0 && (
                          <span className="px-2 py-0.5 rounded bg-cyan-600 text-white font-semibold">
                            Mais recente
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded border font-semibold ${badgeStyle}`}>
                          {ev.category}
                        </span>
                        <span className="font-mono-tabular text-slate-500">
                          {formatFirestoreDate(ev.createdAt)}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-slate-900">{ev.action}</div>
                      {ev.detail && (
                        <p className="text-xs text-slate-600 leading-relaxed">{ev.detail}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {validTarget && (
                        <button
                          type="button"
                          onClick={() => onNavigate(ev.moduleId as LabSectionId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-blue-600 text-xs font-medium text-slate-700 cursor-pointer"
                          title="Abrir secção correspondente"
                        >
                          Abrir
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteEvent(ev.eventId)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remover registo do histórico"
                        aria-label="Remover registo do histórico"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
