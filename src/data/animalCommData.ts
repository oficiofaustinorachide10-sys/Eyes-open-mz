import type { AnimalCommunicationCase } from '../types/lab';

export const ANIMAL_COMPARISON_CASES: AnimalCommunicationCase[] = [
  {
    id: 'human',
    speciesCommon: 'Ser Humano',
    speciesScientific: 'Homo sapiens',
    group: 'humano',
    vocalOrgan: 'Laringe descida, trato supralaríngeo em proporção ~1:1 (cavidade oral/faríngea) e controlo cortical direto (córtex motor → núcleo ambíguo)',
    cognitiveCapacities: [
      'Dualidade de padronização (combinação de fonemas sem significado em morfemas e frases infinitas)',
      'Recursividade sintática e deslocamento referencial (passado, futuro, hipóteses abstratas)',
      'Aprendizagem vocal social contínua e leitura intencional cooperativa (atenção partilhada)',
    ],
    vocalLearning: 'Aprendizagem vocal aberta e generativa desde os primeiros meses de vida.',
    structuralLimitsVsHuman: 'Referência comparativa: única espécie conhecida a combinar sintaxe hierárquica aberta, léxico simbólico arbitrário expansível e trato fonador flexível.',
    spectrogramSignature: {
      fundamentalHzRange: [110, 260],
      harmonicRichness: 0.92,
      modulationHz: 4.5,
      patternType: 'speech_formant',
    },
  },
  {
    id: 'chimpanzee',
    speciesCommon: 'Chimpanzé',
    speciesScientific: 'Pan troglodytes',
    group: 'primata',
    vocalOrgan: 'Laringe posicionada mais alta no pescoço; sacos aéreos laríngeos; menor flexibilidade de projeção fina da língua na cavidade faríngea',
    cognitiveCapacities: [
      'Comunicação gestual altamente intencional e flexível (dezenas de gestos direcionados ao recetor)',
      'Sinais vocais diferenciados para alarme, alimento e coesão social ("pant-hoot")',
      'Capacidade de compreender associações simbólicas visuais em contextos experimentais controlados',
    ],
    vocalLearning: 'Repertório vocal em grande medida inato com modulação social limitada (divergente da fala humana aberta).',
    structuralLimitsVsHuman: 'Embora possuam um trato vocal que teoricamente produziria vários contrastes vocálicos, faltam-lhes circuitos córtico-laríngeos finos para aprendizagem vocal espontânea e gramática recursiva produtiva.',
    spectrogramSignature: {
      fundamentalHzRange: [280, 920],
      harmonicRichness: 0.58,
      modulationHz: 3.1,
      patternType: 'call_burst',
    },
  },
  {
    id: 'dolphin',
    speciesCommon: 'Golfinho-roaz',
    speciesScientific: 'Tursiops truncatus',
    group: 'cetaceo',
    vocalOrgan: 'Lábios fónicos na passagem nasal (abaixo do espiráculo) e melão lipídico focalizador de feixes sonoros',
    cognitiveCapacities: [
      'Assobios de assinatura individuais usados como marcadores identitários sociais',
      'Ecolocalização acústica de altíssima precisão espacial e discriminação de materiais',
      'Imitação vocal e coordenação cooperativa em grupo complexo',
    ],
    vocalLearning: 'Elevada aprendizagem vocal (especialmente nos assobios de contacto e imitação acústica).',
    structuralLimitsVsHuman: 'Possuem inteligência social e aprendizagem vocal notáveis, mas os seus sinais não evidenciam morfologia composicional nem sintaxe hierárquica aberta comparável às línguas humanas.',
    spectrogramSignature: {
      fundamentalHzRange: [3200, 14500],
      harmonicRichness: 0.35,
      modulationHz: 1.8,
      patternType: 'whistle_sweep',
    },
  },
  {
    id: 'songbird',
    speciesCommon: 'Aves Canoras (Estorninho / Tentilhão)',
    speciesScientific: 'Passeriformes (Oscines)',
    group: 'ave',
    vocalOrgan: 'Siringe bipartida situada na base da traqueia (permite produzir duas frequências independentes em simultâneo)',
    cognitiveCapacities: [
      'Aquisição do canto por imitação de tutores durante períodos críticos do desenvolvimento',
      'Variação dialetal geográfica e organização sequencial de motivos sonoros',
      'Integração sensório-motora entre áreas auditivas e núcleos motores análogos funcionais aos circuitos humanos (evolução convergente, incluindo papel do gene FOXP2)',
    ],
    vocalLearning: 'Aprendizagem vocal avançada por prática juvenil ("subcanto" análogo ao balbucio infantil).',
    structuralLimitsVsHuman: 'As sequências fonológicas do canto têm estrutura sintática fonotática, mas transmitem sobretudo identidade, território e aptidão reprodutiva — sem semântica proposicional aberta.',
    spectrogramSignature: {
      fundamentalHzRange: [1800, 6800],
      harmonicRichness: 0.72,
      modulationHz: 7.4,
      patternType: 'song_phrase',
    },
  },
];

export const EVOLUTION_PILLARS = [
  {
    title: 'Anatomia vs. Circuito Neural',
    summary:
      'Investigações comparativas recentes (como análises de raios X em macacos por Fitch e colaboradores) mostraram que muitos primatas têm anatomia capaz de gerar várias vogais. O fator decisivo humano foi a evolução das conexões neurais diretas entre o córtex motor e os neurónios motores da laringe e da língua.',
  },
  {
    title: 'Produtividade e Dualidade de Padronização',
    summary:
      'Os sistemas animais combinam geralmente um número finito de sinais ligados a estados imediatos. A linguagem humana combina um inventário reduzido de fonemas (/p, a, t, o/) para construir milhares de palavras e infinitas proposições novas.',
  },
  {
    title: 'Deslocamento e Cooperação Intencional',
    summary:
      'Segundo Michael Tomasello e psicólogos evolutivos, a comunicação humana assenta numa intenção partilhada única: apontar, ensinar e falar sobre eventos passados, futuros, ausentes ou contrafactuais.',
  },
];
