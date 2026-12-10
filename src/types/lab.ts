export type LabSectionId =
  | 'inicio'
  | 'modulo1'
  | 'modulo2'
  | 'modulo3'
  | 'modulo4'
  | 'modulo5'
  | 'modulo6'
  | 'modulo7'
  | 'experimentos'
  | 'biblioteca'
  | 'professores'
  | 'historico';

export type CutPlaneMode = 'none' | 'sagittal' | 'coronal' | 'axial';

export type ActivityCategory =
  | 'navegacao'
  | 'anatomia3d'
  | 'fonetica'
  | 'experimento'
  | 'clinica'
  | 'biblioteca'
  | 'docente'
  | 'conta';

export interface ActivityHistoryEvent {
  eventId: string;
  ownerUid: string;
  category: ActivityCategory;
  action: string;
  detail: string;
  moduleId: string;
  createdAt?: unknown;
}

export type PortugueseVariety = 'pt-PT' | 'pt-BR' | 'internacional';

export interface BrainRegionInfo {
  id: string;
  name: string;
  anatomicalLocation: string;
  brodmannOrTract: string;
  vascularSupply: string;
  languageFunctions: string[];
  scientificExplanation: string;
  pathwayStepOrder: number;
  pathwayRole: string;
  colorHex: string;
}

export interface VocalOrganInfo {
  id: string;
  name: string;
  systemGroup: 'respiratorio' | 'fonatorio' | 'articulador_ativo' | 'articulador_passivo' | 'ressonador';
  anatomicalComposition: string;
  vascularAndBoneNote: string;
  phoneticFunction: string;
  producedSoundsExamples: string[];
  phonationDemoState: 'repouso' | 'vogal_a' | 'vogal_i' | 'nasal' | 'sonoro' | 'surdo';
}

export interface IPASymbolInfo {
  id: string;
  symbol: string;
  category: 'pulmonic_consonant' | 'non_pulmonic' | 'vowel' | 'diphthong';
  namePt: string;
  place: string;
  manner: string;
  voicing: 'sonoro' | 'surdo' | 'não aplicável';
  nasality: 'oral' | 'nasal';
  articulatoryDescription: string;
  exampleWord: string;
  exampleTranscription: string;
  variety: 'Português Europeu' | 'Português Brasileiro' | 'Português (Comum)' | 'Internacional';
  formantsHz?: [number, number, number];
  synthesisSpec: {
    type: 'vowel' | 'plosive' | 'fricative' | 'nasal' | 'liquid' | 'click_implosive';
    voiced: boolean;
    f1?: number;
    f2?: number;
    f3?: number;
    noiseFreq?: number;
    burstCenterHz?: number;
    votMs?: number;
    nasalPole?: boolean;
    ttsHint: string;
  };
}

export interface VowelPointInfo {
  id: string;
  symbol: string;
  namePt: string;
  height: 'fechada' | 'semifechada' | 'média' | 'semiaberta' | 'aberta';
  backness: 'anterior' | 'central' | 'posterior';
  rounding: 'não-arredondada' | 'arredondada';
  nasality: 'oral' | 'nasal';
  triX: number; // Normalized 0..1 on Triangle view
  triY: number; // Normalized 0..1 on Triangle view
  quadX: number; // Normalized 0..1 on IPA Quadrilateral view
  quadY: number; // Normalized 0..1 on IPA Quadrilateral view
  f1: number;
  f2: number;
  f3: number;
  tongueHeight: number; // 0 (open) .. 1 (high)
  tongueAdvance: number; // 0 (back) .. 1 (front)
  lipRounding: number; // 0 .. 1
  velumLowered: boolean;
  exampleWord: string;
  exampleIpa: string;
  variety: 'Português Europeu' | 'Português Brasileiro' | 'Português (Comum)';
}

export interface AnimalCommunicationCase {
  id: string;
  speciesCommon: string;
  speciesScientific: string;
  group: 'primata' | 'cetaceo' | 'ave' | 'humano';
  vocalOrgan: string;
  cognitiveCapacities: string[];
  vocalLearning: string;
  structuralLimitsVsHuman: string;
  spectrogramSignature: {
    fundamentalHzRange: [number, number];
    harmonicRichness: number;
    modulationHz: number;
    patternType: 'call_burst' | 'whistle_sweep' | 'song_phrase' | 'speech_formant';
  };
}

export interface SpeechDisorderInfo {
  id: string;
  title: string;
  domain: 'fala' | 'linguagem' | 'voz' | 'motor_neural';
  anatomicalOrigin: string;
  keyCharacteristics: string[];
  differentialFocus: string;
  educationalNote: string;
  highlightedPartId: string;
  visualSystem: 'brain' | 'vocal';
}

export interface ExperimentDefinition {
  id: 'exp1' | 'exp2' | 'exp3' | 'exp4' | 'exp5' | 'exp6' | 'exp7';
  number: number;
  title: string;
  subtitle: string;
  theoreticalBasis: string;
  instructions: string;
  metricUnit: string;
}

export interface ExperimentTrial {
  trialId: string;
  uid: string;
  experimentId: 'exp1' | 'exp2' | 'exp3' | 'exp4' | 'exp5' | 'exp6' | 'exp7';
  accuracy: number;
  avgReactionMs: number;
  totalItems: number;
  correctItems: number;
  summaryMetric: string;
  createdAt?: unknown;
}

export interface CohortStat {
  experimentId: 'exp1' | 'exp2' | 'exp3' | 'exp4' | 'exp5' | 'exp6' | 'exp7';
  totalRuns: number;
  sumAccuracy: number;
  sumReactionMs: number;
  lastTrialId: string;
  updatedAt?: unknown;
}

export interface LabProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  role: 'student' | 'teacher' | 'researcher';
  institution: string;
  preferredVariety: PortugueseVariety;
  completedModuleIds: string[];
  bookmarkedItemIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LabNote {
  noteId: string;
  ownerUid: string;
  moduleId: string;
  title: string;
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherLessonPlan {
  planId: string;
  authorUid: string;
  authorName: string;
  title: string;
  targetLevel: 'infantil' | 'basico' | 'secundario' | 'superior';
  moduleFocus: string;
  objectives: string;
  activities: string[];
  notes: string;
  isShared: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  discipline: string;
  definition: string;
  distinctionFromPeers: string;
  exampleInPractice: string;
  relatedModuleId: LabSectionId;
}

export interface BibliographyEntry {
  id: string;
  authors: string;
  year: number;
  title: string;
  publisherOrJournal: string;
  area: string;
  relevance: string;
}
