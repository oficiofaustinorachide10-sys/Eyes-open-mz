import type { VocalOrganInfo } from '../types/lab';

export const VOCAL_ORGANS: VocalOrganInfo[] = [
  {
    id: 'pulmoes',
    name: 'Pulmões',
    systemGroup: 'respiratorio',
    anatomicalComposition: 'Parênquima elástico alveolado envolvido por pleuras dentro da caixa torácica',
    vascularAndBoneNote: 'Irrigação dupla pelas artérias pulmonares e brônquicas; protegidos pelas costelas e esterno.',
    phoneticFunction:
      'Fornecem a coluna de ar egressiva pulmonar que alimenta praticamente todos os sons da língua portuguesa e da maioria das línguas humanas.',
    producedSoundsExamples: ['Base energética para todas as vogais e consoantes egressivas'],
    phonationDemoState: 'repouso',
  },
  {
    id: 'diafragma',
    name: 'Diafragma',
    systemGroup: 'respiratorio',
    anatomicalComposition: 'Músculo esquelético em forma de cúpula que separa o tórax do abdómen',
    vascularAndBoneNote: 'Inserido no esterno, costelas inferiores e vértebras lombares; vascularizado pelas artérias frénicas.',
    phoneticFunction:
      'Controla a inspiração profunda e regula, juntamente com os músculos intercostais e abdominais, a pressão subglótica constante durante frases longas.',
    producedSoundsExamples: ['Regulação da intensidade vocal, acento prosódico e pausas'],
    phonationDemoState: 'repouso',
  },
  {
    id: 'bronquios',
    name: 'Brônquios',
    systemGroup: 'respiratorio',
    anatomicalComposition: 'Ramificações cartilaginosas e musculares lisas provenientes da bifurcação traqueal',
    vascularAndBoneNote: 'Acompanhados pelos vasos hilares pulmonares e artérias brônquicas.',
    phoneticFunction:
      'Canalizam o fluxo aéreo recolhido dos alvéolos pulmonares em direção à traqueia, mantendo o débito uniforme.',
    producedSoundsExamples: ['Fluxo respiratório de base para fonação contínua'],
    phonationDemoState: 'repouso',
  },
  {
    id: 'traqueia',
    name: 'Traqueia',
    systemGroup: 'respiratorio',
    anatomicalComposition: 'Tubo fibrocartilaginoso reforçado por 16 a 20 anéis em C de cartilagem hialina',
    vascularAndBoneNote: 'Desce anteriormente ao esófago entre as vértebras C6 e T4, irrigada por ramos tiroideus.',
    phoneticFunction:
      'Conduz a corrente de ar sob pressão até à base da laringe, atuando também como ressonador subglótico secundário.',
    producedSoundsExamples: ['Sustentação de corrente de ar egresso para /s/, /a/, /p/'],
    phonationDemoState: 'repouso',
  },
  {
    id: 'laringe',
    name: 'Laringe',
    systemGroup: 'fonatorio',
    anatomicalComposition: 'Arcabouço de cartilagens (tiroideia, cricoideia, aritenoides e epiglote) suspenso no osso hioide',
    vascularAndBoneNote: 'Articulada sob o osso hioide; suprida pelas artérias laríngeas superior e inferior.',
    phoneticFunction:
      'Aloja e tensiona as pregas vocais, ajustando altura tonal (frequência fundamental F0) e proteção da via aérea durante a deglutição.',
    producedSoundsExamples: ['Entoação interrogativa vs declarativa; modulação tonal'],
    phonationDemoState: 'sonoro',
  },
  {
    id: 'pregas_vocais',
    name: 'Pregas Vocais',
    systemGroup: 'fonatorio',
    anatomicalComposition: 'Pregas músculo-membranosas estratificadas (músculo vocal, ligamento vocal e mucosa de Reinke)',
    vascularAndBoneNote: 'Inseridas anteriormente na cartilagem tiroideia e posteriormente nas cartilagens aritenoides.',
    phoneticFunction:
      'Ao aproximarem-se (adução) sob fluxo de ar, vibram ciclicamente (efeito Bernoulli), produzindo a sonoridade das vogais e das consoantes sonoras (/b, d, g, v, z, ʒ/). Quando afastadas, geram sons surdos (/p, t, k, f, s, ʃ/).',
    producedSoundsExamples: ['Sonoros [b, v, z, a] vs Surdos [p, f, s]'],
    phonationDemoState: 'sonoro',
  },
  {
    id: 'glote',
    name: 'Glote',
    systemGroup: 'fonatorio',
    anatomicalComposition: 'Espaço anatómico variável compreendido entre as bordas livres das pregas vocais',
    vascularAndBoneNote: 'Delimitada lateralmente pelos processos vocais das aritenoides.',
    phoneticFunction:
      'Atua como válvula aerodinâmica modulando o caudal de ar: abertura ampla para respiração e consoantes surdas, vibração periódica para fonação modal, ou fricção glotal [h].',
    producedSoundsExamples: ['Oclusiva glotal [ʔ], fricativa glotal [h], contraste surdo/sonoro'],
    phonationDemoState: 'surdo',
  },
  {
    id: 'faringe',
    name: 'Faringe',
    systemGroup: 'ressonador',
    anatomicalComposition: 'Tubo músculo-mucoso dividido em nasofaringe, orofaringe e laringofaringe',
    vascularAndBoneNote: 'Apoia-se posteriormente nos corpos das vértebras cervicais C1–C6.',
    phoneticFunction:
      'Principal câmara de ressonância imediatamente acima da laringe; a sua constrição ou expansão altera as frequências dos primeiros formantes vocálicos.',
    producedSoundsExamples: ['Ressonância grave em vogais posteriores [u, o] e consoantes uvulares/faríngeas'],
    phonationDemoState: 'vogal_a',
  },
  {
    id: 'cavidade_oral',
    name: 'Cavidade Oral',
    systemGroup: 'ressonador',
    anatomicalComposition: 'Espaço delimitado pelos lábios, bochechas, palato e soalho da boca',
    vascularAndBoneNote: 'Sustentada pelos ossos maxilares e pela mandíbula móvel.',
    phoneticFunction:
      'Ressonador acústico mais plástico do ser humano: a variação da sua geometria pela língua e mandíbula molda F1 e F2 para criar todas as vogais orais.',
    producedSoundsExamples: ['Vogais orais [a, e, ɛ, i, o, ɔ, u]'],
    phonationDemoState: 'vogal_a',
  },
  {
    id: 'cavidade_nasal',
    name: 'Cavidade Nasal',
    systemGroup: 'ressonador',
    anatomicalComposition: 'Fossas nasais divididas pelo septo ósseo-cartilaginoso com cornetos nasais',
    vascularAndBoneNote: 'Rica rede vascular (plexo de Kiesselbach) aquecendo e filtrando o ar; teto no osso etmoide.',
    phoneticFunction:
      'Quando o véu palatino desce, parte do ar e da energia acústica penetra nesta câmara fixa, gerando o timbre típico das consoantes e vogais nasais do português.',
    producedSoundsExamples: ['Vogais nasais [ɐ̃, ẽ, ĩ, õ, ũ] e consoantes [m, n, ɲ]'],
    phonationDemoState: 'nasal',
  },
  {
    id: 'lingua',
    name: 'Língua',
    systemGroup: 'articulador_ativo',
    anatomicalComposition: 'Órgão hidrostático muscular composto por 8 pares de músculos intrínsecos e extrínsecos',
    vascularAndBoneNote: 'Irrigada pela artéria lingual (ramo da carótida externa); ancorada ao osso hioide e mandíbula.',
    phoneticFunction:
      'Articulador ativo mais ágil e determinante da fala: o ápice, a lâmina, o dorso e a raiz deslocam-se em 3 eixos para formar oclusões, fricções e alturas vocálicas.',
    producedSoundsExamples: ['[t, d, n, l, ɾ] (ápice), [ʃ, ʒ, ʎ, ɲ] (dorso), [i] vs [a] vs [u]'],
    phonationDemoState: 'vogal_i',
  },
  {
    id: 'dentes',
    name: 'Dentes',
    systemGroup: 'articulador_passivo',
    anatomicalComposition: 'Arcadas dentárias superior e inferior compostas por esmalte, dentina e polpa vascularizada',
    vascularAndBoneNote: 'Alojados nos alvéolos ósseos da maxila e da mandíbula.',
    phoneticFunction:
      'Articulador passivo essencial contra o qual atuam os lábios (labiodentais) ou a ponta da língua (dentais), criando turbulência de alta frequência.',
    producedSoundsExamples: ['Labiodentais [f, v] e dentais portuguesas [t, d]'],
    phonationDemoState: 'surdo',
  },
  {
    id: 'labios',
    name: 'Lábios',
    systemGroup: 'articulador_ativo',
    anatomicalComposition: 'Pregas músculo-cutâneas em torno do músculo orbicular da boca',
    vascularAndBoneNote: 'Irrigados pelas artérias labiais superior e inferior.',
    phoneticFunction:
      'Podem selar completamente a cavidade oral (bilabiais), aproximar-se dos dentes (labiodentais) ou projetar-se/arredondar-se, alongando o trato vocal e baixando os formantes.',
    producedSoundsExamples: ['Bilabiais [p, b, m], labiodentais [f, v] e vogais arredondadas [u, o, ɔ]'],
    phonationDemoState: 'vogal_a',
  },
  {
    id: 'alveolos',
    name: 'Alvéolos',
    systemGroup: 'articulador_passivo',
    anatomicalComposition: 'Crista alveolar gengival-óssea situada imediatamente atrás dos incisivos superiores',
    vascularAndBoneNote: 'Revestimento mucoso aderente sobre o processo alveolar do osso maxilar.',
    phoneticFunction:
      'Zona de contacto ou estreitamento para sibilantes, laterais, nasais e vibrantes produzidas com o ápice ou lâmina da língua.',
    producedSoundsExamples: ['[s, z, l, ɾ, n]'],
    phonationDemoState: 'surdo',
  },
  {
    id: 'palato_duro',
    name: 'Palato Duro',
    systemGroup: 'articulador_passivo',
    anatomicalComposition: 'Abóbada óssea revestida por mucosa firme que separa as cavidades oral e nasal',
    vascularAndBoneNote: 'Formado pelos processos palatinos das maxilas e lâminas horizontais dos ossos palatinos.',
    phoneticFunction:
      'Serve de teto rígido para articulações pós-alveolares e palatais, além de refletir ondas sonoras em direção à abertura oral.',
    producedSoundsExamples: ['Palatais e pós-alveolares [ʃ, ʒ, ɲ, ʎ]'],
    phonationDemoState: 'vogal_i',
  },
  {
    id: 'palato_mole',
    name: 'Palato Mole (Véu Palatino)',
    systemGroup: 'articulador_ativo',
    anatomicalComposition: 'Lâmina fibromuscular móvel suspensa posteriormente ao palato duro',
    vascularAndBoneNote: 'Vascularizado pela artéria palatina descendente; elevado pelo músculo levantador do véu palatino.',
    phoneticFunction:
      'Funciona como comporta entre sons orais (elevado, selando a nasofaringe) e sons nasais (abaixado), além de ponto de contacto para oclusivas velares.',
    producedSoundsExamples: ['Velares [k, ɡ], nasais [ɐ̃, m, n, ɲ] vs orais'],
    phonationDemoState: 'nasal',
  },
  {
    id: 'uvula',
    name: 'Úvula',
    systemGroup: 'articulador_ativo',
    anatomicalComposition: 'Prolongamento muscular cónico pendente na linha média posterior do palato mole',
    vascularAndBoneNote: 'Contém o músculo da úvula envolvido por mucosa glândular.',
    phoneticFunction:
      'Auxilia na vedação velofaríngea durante a fala oral e vibra contra o dorso posterior da língua nas vibrantes e fricativas uvulares.',
    producedSoundsExamples: ['Vibrante uvular [ʀ] e fricativa uvular [ʁ] em variedades do português ("rato", "carro")'],
    phonationDemoState: 'nasal',
  },
];
