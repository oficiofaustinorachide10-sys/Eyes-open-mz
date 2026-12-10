import React from 'react';
import {
  ArrowRight,
  Brain,
  FlaskConical,
  GraduationCap,
  Library,
  Mic,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { LabSectionId } from '../types/lab';
import { ScientificVideoPlayer } from './ScientificVideoPlayer';
import { LAB_MEDIA } from '../data/mediaAssets';

interface WelcomeSplashProps {
  onEnterLab: () => void;
}

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({ onEnterLab }) => {
  return (
    <div className="min-h-screen bg-[#071222] text-white flex flex-col justify-between">
      <div className="max-w-[1440px] mx-auto w-full px-6 sm:px-12 py-10 sm:py-16 flex-1 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch w-full">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-cyan-300 tracking-wide">
              Plataforma Científica e Educacional
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Bem vindo ao Laboratório linguistico
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Da mente à palavra: a ciência por detrás da linguagem humana. Explore redes cerebrais em 3D/4D, anatomia realista do aparelho fonador, síntese acústica e experiências psicolinguísticas.
            </p>

            <div className="pt-2 space-y-4">
              <p className="text-sm font-semibold text-cyan-200">
                Por: Ofício Rachide
              </p>

              <button
                type="button"
                onClick={onEnterLab}
                className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm sm:text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                ENTRAR NO LABORATÓRIO
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            <div className="w-full rounded-2xl overflow-hidden border border-slate-700/80 bg-slate-900">
              <img
                src={LAB_MEDIA.welcomeNeuroscienceLab}
                alt="Corte anatómico científico do cérebro humano com vasos sanguíneos, crânio e ondas acústicas no Laboratório Linguístico"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[300px] lg:min-h-[460px]"
              />
            </div>
          </div>
        </div>
      </div>

      <footer className="border-t border-slate-800/80 py-4 px-6 sm:px-12 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4 max-w-[1440px] mx-auto w-full">
        <span>Laboratório Linguístico · Neurolinguística, Fonética e Aquisição</span>
        <span>Por: Ofício Rachide</span>
      </footer>
    </div>
  );
};

interface LandingHomeProps {
  onSelectSection: (section: LabSectionId) => void;
  completedModules: string[];
}

const MODULE_CARDS: {
  id: LabSectionId;
  code: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'modulo1',
    code: 'Módulo I',
    title: 'Cérebro e Linguagem',
    description: 'Exploração 3D/4D do crânio, vasos sanguíneos e 7 estruturas da rede cortical linguística com extração em 360°.',
    icon: <Brain className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo2',
    code: 'Módulo II',
    title: 'Aparelho Fonador',
    description: 'Todos os 17 órgãos respiratórios, laríngeos e articulatórios com ossos, veias, fluxo de ar 4D e isolamento 360°.',
    icon: <Mic className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo3',
    code: 'Módulo III',
    title: 'Alfabeto Fonético Internacional (AFI)',
    description: 'Tabela interativa categorizada com variedades do português, exemplos articulatórios e síntese acústica.',
    icon: <Volume2 className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo4',
    code: 'Módulo IV',
    title: 'Triângulo e Quadrilátero Vocálico',
    description: 'Simulação em corte sagital da posição da língua, lábios e véu palatino com formantes F1/F2/F3.',
    icon: <Sparkles className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo5',
    code: 'Módulo V',
    title: 'Linguagem Humana vs Comunicação Animal',
    description: 'Por que razão outros animais não falam como os humanos? Anatomia comparativa, primatas, golfinhos e aves.',
    icon: <Brain className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'modulo6',
    code: 'Módulo VI',
    title: 'Aquisição da Linguagem e Alfabetização',
    description: 'Estúdio de consciência fonológica e silábica para crianças e docentes com feedback sonoro imediato.',
    icon: <GraduationCap className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'modulo7',
    code: 'Módulo VII',
    title: 'Dificuldades da Fala e da Linguagem',
    description: 'Compêndio educativo sobre afasias, disartria, apraxia da fala, PDL e distinção fala, língua e voz.',
    icon: <Mic className="w-5 h-5 text-blue-700" />,
  },
  {
    id: 'experimentos',
    code: 'Prática',
    title: 'Laboratório Experimental (Experiências 1–7)',
    description: 'Protocolos reais de decisão lexical, VOT, discriminação surdo/sonoro e transcrição com dados na nuvem Firebase.',
    icon: <FlaskConical className="w-5 h-5 text-cyan-700" />,
  },
  {
    id: 'biblioteca',
    code: 'Acervo',
    title: 'Biblioteca Multimédia e PDFs',
    description: 'Vídeos científicos, atlas anatómicos, fichas imprimíveis em PDF e referências académicas verificadas.',
    icon: <Library className="w-5 h-5 text-blue-700" />,
  },
];

export const LandingHome: React.FC<LandingHomeProps> = ({ onSelectSection, completedModules }) => {
  return (
    <div className="space-y-12 pb-16 animate-lab-in">
      {/* Hero Banner Section */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <div className="text-xs font-semibold text-cyan-300 tracking-wide">
              Por: Ofício Rachide · Investigação e Educação Científica
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              LABORATÓRIO LINGUÍSTICO
            </h1>
            <p className="text-lg sm:text-xl font-medium text-cyan-200">
              Da mente à palavra: a ciência por detrás da linguagem humana.
            </p>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Descubra como o cérebro, a cognição e o aparelho fonador trabalham em conjunto para tornar possível a linguagem humana. Explore os sons, compreenda a produção da fala e investigue os mecanismos que permitem ao ser humano comunicar.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onSelectSection('modulo1')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ENTRAR NO LABORATÓRIO
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#exploracao-modulos"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-700 hover:border-cyan-400 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                EXPLORAR OS MÓDULOS
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
              <img
                src={LAB_MEDIA.heroBrainVocalTract}
                alt="Rede cerebral da linguagem humana ligada ao aparelho fonador sagital e pulmões"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[280px] lg:min-h-[380px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Mission & Documentary Intro Video */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Missão do Laboratório</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Concebido para apoiar tanto o estudo individual quanto laboratórios físicos universitários e escolares, o <strong>Laboratório Linguístico</strong> une modelos anatómicos tridimensionais e temporais (4D) com experimentação psicolinguística empírica.
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            Cada estrutura anatómica — dos giros corticais irrigados por artérias e veias até às cartilagens laríngeas e músculos da língua — pode ser isolada e rodada em 360° para inspeção científica rigorosa.
          </p>
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Módulos visitados na conta</span>
            <span className="font-mono-tabular font-semibold text-slate-900">
              {completedModules.length} / 7
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-xl font-bold text-slate-900">Vídeo Educativo Introdutório</h2>
          <ScientificVideoPlayer compact />
        </div>
      </section>

      {/* Module Navigator Grid */}
      <section id="exploracao-modulos" className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Arquitetura Curricular do Laboratório</h2>
            <p className="text-sm text-slate-600 mt-1">
              Selecione qualquer módulo ou estação experimental para iniciar a investigação.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('professores')}
            className="text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Aceder à Área dos Professores →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULE_CARDS.map((card) => {
            const visited = completedModules.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectSection(card.id)}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{card.code}</span>
                    <span>{visited ? 'Consultado' : 'Disponível'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {card.icon}
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                </div>

                <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 inline-flex items-center gap-1">
                  Abrir estação
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
