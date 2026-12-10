import React from 'react';
import { BookOpen, Clock, FlaskConical, GraduationCap, Library, LogIn, LogOut, Search } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { LabProfile, LabSectionId } from '../types/lab';

interface NavigationShellProps {
  activeSection: LabSectionId;
  onSelectSection: (section: LabSectionId) => void;
  onOpenSearch: () => void;
  onOpenGlossary: () => void;
  user: User | null;
  profile: LabProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

const MODULE_LINKS: { id: LabSectionId; shortLabel: string; fullLabel: string }[] = [
  { id: 'inicio', shortLabel: 'Início', fullLabel: 'Início' },
  { id: 'modulo1', shortLabel: 'I. Cérebro', fullLabel: 'Módulo I · Cérebro e Linguagem' },
  { id: 'modulo2', shortLabel: 'II. Fonador', fullLabel: 'Módulo II · Aparelho Fonador' },
  { id: 'modulo3', shortLabel: 'III. AFI', fullLabel: 'Módulo III · Alfabeto Fonético (AFI)' },
  { id: 'modulo4', shortLabel: 'IV. Vogais', fullLabel: 'Módulo IV · Triângulo Vocálico' },
  { id: 'modulo5', shortLabel: 'V. Evolução', fullLabel: 'Módulo V · Humana vs Animal' },
  { id: 'modulo6', shortLabel: 'VI. Aquisição', fullLabel: 'Módulo VI · Aquisição e Alfabetização' },
  { id: 'modulo7', shortLabel: 'VII. Dificuldades', fullLabel: 'Módulo VII · Fala e Linguagem' },
  { id: 'experimentos', shortLabel: 'Experimentos', fullLabel: 'Laboratório Experimental (1–7)' },
  { id: 'biblioteca', shortLabel: 'Biblioteca', fullLabel: 'Biblioteca Multimédia' },
  { id: 'professores', shortLabel: 'Professores', fullLabel: 'Área dos Professores' },
  { id: 'historico', shortLabel: 'Histórico', fullLabel: 'Histórico Cronológico de Movimentos' },
];

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeSection,
  onSelectSection,
  onOpenSearch,
  onOpenGlossary,
  user,
  profile,
  onSignIn,
  onSignOut,
  authLoading,
}) => {
  return (
    <div className="no-print sticky top-0 z-40 bg-white border-b border-slate-200">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectSection('inicio')}
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Laboratório Linguístico
        </button>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onSelectSection('modulo1')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'modulo1' || activeSection === 'modulo2'
                ? 'text-blue-700 font-semibold'
                : ''
            }`}
          >
            Anatomia 3D/4D
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('experimentos')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'experimentos' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            Experimentos
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('biblioteca')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'biblioteca' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            Biblioteca
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('historico')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'historico' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            Histórico
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => onSelectSection('historico')}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Ver Histórico Cronológico"
              >
                <Clock className="w-3.5 h-3.5" />
                Histórico
              </button>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authLoading}
                title={`Sessão Google ativa (${profile?.displayName || user.displayName || 'Utilizador'}) — Clique para sair`}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user.photoURL && (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover"
                  />
                )}
                <span className="max-w-[130px] truncate">{profile?.displayName || user.displayName || 'Conta Google'}</span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-300" />
              {authLoading ? 'A ligar...' : 'Criar conta / Entrar (Google)'}
            </button>
          )}
        </div>
      </header>

      {/* Workspace Module Toolbar below header */}
      <div className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {MODULE_LINKS.map((link) => {
              const active = activeSection === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onSelectSection(link.id)}
                  title={link.fullLabel}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {link.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenGlossary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-700" />
              Glossário
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-cyan-700" />
              Pesquisar
            </button>
          </div>
        </div>
      </div>

      {/* Quick contextual mobile shortcuts if needed */}
      <div className="sr-only">
        <FlaskConical />
        <Library />
        <GraduationCap />
      </div>
    </div>
  );
};
