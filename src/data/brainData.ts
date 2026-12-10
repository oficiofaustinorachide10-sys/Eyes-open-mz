import type { BrainRegionInfo } from '../types/lab';

export const BRAIN_REGIONS: BrainRegionInfo[] = [
  {
    id: 'auditory',
    name: 'Córtex Auditivo Primário',
    anatomicalLocation: 'Giro Temporal Transverso (Giro de Heschl), no lobo temporal superior',
    brodmannOrTract: 'Áreas de Brodmann 41 e 42',
    vascularSupply: 'Ramos temporais da artéria cerebral média',
    languageFunctions: [
      'Decodificação inicial de frequências acústicas, intensidade e ritmo da fala',
      'Discriminação de formantes vocálicos e transições consonânticas rápidas',
      'Envio do sinal acústico estruturado para o córtex temporal associativo',
    ],
    scientificExplanation:
      'Antes de qualquer reconhecimento de palavras, o sinal sonoro captado pela cóclea chega ao córtex auditivo primário. Aqui, os padrões espectro-temporais são analisados em milissegundos, permitindo distinguir contrastes como /p/ vs /b/ ou /i/ vs /u/.',
    pathwayStepOrder: 1,
    pathwayRole: 'Entrada e análise espectro-temporal do sinal acústico',
    colorHex: '#2563eb',
  },
  {
    id: 'wernicke',
    name: 'Área de Wernicke',
    anatomicalLocation: 'Porção posterior do giro temporal superior esquerdo (estendendo-se ao plano temporal)',
    brodmannOrTract: 'Área de Brodmann 22 (posterior)',
    vascularSupply: 'Divisão inferior da artéria cerebral média esquerda',
    languageFunctions: [
      'Acesso fonológico-lexical e compreensão da linguagem falada',
      'Seleção de representações fonémicas adequadas antes da produção oral',
      'Interface com a rede semântica distribuída nos lobos temporal e parietal',
    ],
    scientificExplanation:
      'Na neurociência contemporânea (modelo de dupla via de Hickok e Poeppel), a região posterior temporal atua como nó crítico de mapeamento som-significado e som-articulação, integrando palavras faladas num contexto semântico.',
    pathwayStepOrder: 2,
    pathwayRole: 'Compreensão fonológica e ativação lexical',
    colorHex: '#0d9488',
  },
  {
    id: 'angular',
    name: 'Giro Angular',
    anatomicalLocation: 'Lóbulo parietal inferior, na junção têmporo-parieto-occipital',
    brodmannOrTract: 'Área de Brodmann 39',
    vascularSupply: 'Ramo angular da artéria cerebral média',
    languageFunctions: [
      'Integração multimodal entre informação visual (escrita), auditiva e semântica',
      'Conversão grafema-fonema na leitura e processamento lexical complexo',
      'Apoio ao raciocínio metafórico e memória semântica',
    ],
    scientificExplanation:
      'Situado estrategicamente entre os lobos occipital, temporal e parietal, o giro angular atua como centro integrador que liga palavras escritas (visuais) às suas representações sonoras e concetuais.',
    pathwayStepOrder: 3,
    pathwayRole: 'Integração multimodal, leitura e rede semântica',
    colorHex: '#7c3aed',
  },
  {
    id: 'arcuate',
    name: 'Fascículo Arqueado',
    anatomicalLocation: 'Trato curvo de substância branca subcortical conectando os lobos temporal e frontal',
    brodmannOrTract: 'Via Dorsal da Linguagem (fibras de associação longa)',
    vascularSupply: 'Perfuração profunda da artéria cerebral média',
    languageFunctions: [
      'Transmissão bidirecional rápida entre compreensão temporal e planeamento frontal',
      'Suporte direto à repetição de palavras e pseudopalavras',
      'Calibração auditivo-motora durante a fala e aquisição infantil de vocabulário',
    ],
    scientificExplanation:
      'A linguagem não reside em ilhas anatómicas isoladas: o fascículo arqueado forma a principal autoestrada dorsal de substância branca que integra perceção fonológica (lobo temporal/parietal) e programação articulatória (lobo frontal).',
    pathwayStepOrder: 4,
    pathwayRole: 'Conexão dorsal som-articulação entre córtex posterior e frontal',
    colorHex: '#06b6d4',
  },
  {
    id: 'prefrontal',
    name: 'Córtex Pré-Frontal',
    anatomicalLocation: 'Porção anterior do lobo frontal (região dorsolateral e ventrolateral)',
    brodmannOrTract: 'Áreas de Brodmann 9, 10, 46 e 47',
    vascularSupply: 'Artérias cerebrais anterior e média',
    languageFunctions: [
      'Planeamento discursivo, intenção comunicativa e seleção lexical em contexto',
      'Memória de trabalho verbal para processar orações subordinadas longas',
      'Controlo executivo, monitorização de erros e pragmática social',
    ],
    scientificExplanation:
      'Antes de articular uma frase, o córtex pré-frontal organiza o propósito comunicativo, mantém em memória ativa o tópico do discurso e inibe palavras concorrentes que não se ajustam ao contexto pragmático.',
    pathwayStepOrder: 5,
    pathwayRole: 'Intenção comunicativa, seleção semântica e planeamento sintático',
    colorHex: '#4f46e5',
  },
  {
    id: 'broca',
    name: 'Área de Broca',
    anatomicalLocation: 'Giro frontal inferior esquerdo (pars opercularis e pars triangularis)',
    brodmannOrTract: 'Áreas de Brodmann 44 e 45',
    vascularSupply: 'Divisão superior da artéria cerebral média esquerda',
    languageFunctions: [
      'Programação fonológica e sintática da sequência de sons da fala',
      'Montagem de planos motores articulatórios complexos (silabificação)',
      'Estruturação hierárquica de frases e morfologia gramatical',
    ],
    scientificExplanation:
      'Descrita originalmente por Paul Broca em 1861 e hoje compreendida como parte de uma rede fronto-temporal ampla, esta região converte representações linguísticas abstratas em programas articulatórios temporizados para o córtex motor.',
    pathwayStepOrder: 6,
    pathwayRole: 'Codificação fonológica, sintaxe e programação articulatória',
    colorHex: '#0284c7',
  },
  {
    id: 'motor',
    name: 'Córtex Motor Primário (Face e Laringe)',
    anatomicalLocation: 'Terço ventral do giro pré-central no lobo frontal posterior',
    brodmannOrTract: 'Área de Brodmann 4 (somatotopia orofacial e laríngea)',
    vascularSupply: 'Ramos pré-centrais da artéria cerebral média',
    languageFunctions: [
      'Execução direta de comandos motores via trato corticobulbar',
      'Coordenação milimétrica dos lábios, língua, mandíbula, véu palatino e laringe',
      'Sincronização entre fluxo expiratório pulmonar e vibração das pregas vocais',
    ],
    scientificExplanation:
      'Constitui a via de saída motora final do cérebro para o aparelho fonador: dezenas de músculos respiratórios, laríngeos e supralaríngeos contraem-se com precisão temporal na ordem dos milissegundos para gerar a fala contínua.',
    pathwayStepOrder: 7,
    pathwayRole: 'Comando neural direto aos músculos do aparelho fonador',
    colorHex: '#d97706',
  },
];
