export interface LiteracyExerciseItem {
  id: string;
  stage:
    | 'identificar_som'
    | 'distinguir_fonemas'
    | 'som_inicial_final'
    | 'grafema_fonema'
    | 'formar_silabas'
    | 'construir_palavras'
    | 'rimas';
  stageTitle: string;
  prompt: string;
  spokenStimulus: string;
  targetPhonemeOrWord: string;
  options: { id: string; label: string; isCorrect: boolean; explanation: string }[];
}

export const LITERACY_STAGES = [
  { id: 'identificar_som', label: '1. Identificar Sons' },
  { id: 'distinguir_fonemas', label: '2. Distinguir Fonemas' },
  { id: 'som_inicial_final', label: '3. Som Inicial e Final' },
  { id: 'grafema_fonema', label: '4. Grafema ↔ Fonema' },
  { id: 'formar_silabas', label: '5. Formar Sílabas' },
  { id: 'construir_palavras', label: '6. Construir Palavras' },
  { id: 'rimas', label: '7. Reconhecer Rimas' },
] as const;

export const LITERACY_EXERCISES: LiteracyExerciseItem[] = [
  {
    id: 'lit_1',
    stage: 'identificar_som',
    stageTitle: 'Consciência Auditiva de Segmentos',
    prompt: 'Ouça a palavra e identifique qual o som consonântico vibrante/fricativo que se prolonga no início:',
    spokenStimulus: 'sol',
    targetPhonemeOrWord: '/s/',
    options: [
      { id: 'a', label: '/s/ — como em sapo', isCorrect: true, explanation: 'Correto! A palavra "sol" inicia com a fricativa alveolar surda /s/.' },
      { id: 'b', label: '/m/ — como em mala', isCorrect: false, explanation: 'O som /m/ fecha os lábios e ressoa pelo nariz, ao contrário de "sol".' },
      { id: 'c', label: '/p/ — como em pato', isCorrect: false, explanation: 'O som /p/ é uma oclusiva breve e explosiva, não contínua como /s/.' },
    ],
  },
  {
    id: 'lit_2',
    stage: 'distinguir_fonemas',
    stageTitle: 'Par Mínimo Fonémico',
    prompt: 'Observe e ouça o contraste entre "faca" e "vaca". O que muda entre o primeiro som de cada palavra?',
    spokenStimulus: 'faca... vaca',
    targetPhonemeOrWord: '/f/ vs /v/',
    options: [
      { id: 'a', label: 'A vibração das pregas vocais (/f/ surdo vs /v/ sonoro)', isCorrect: true, explanation: 'Exato! O ponto de articulação (lábio inferior nos dentes superiores) é igual; apenas /v/ ativa as pregas vocais.' },
      { id: 'b', label: 'A abertura da vogal final', isCorrect: false, explanation: 'Ambas as palavras terminam exatamente com os mesmos sons finais.' },
      { id: 'c', label: 'A nasalidade do palato mole', isCorrect: false, explanation: 'Nem /f/ nem /v/ utilizam a cavidade nasal.' },
    ],
  },
  {
    id: 'lit_3',
    stage: 'som_inicial_final',
    stageTitle: 'Posição Inicial vs Posição Final',
    prompt: 'Qual destas palavras começa com o mesmo fonema inicial de "bola" (/b/)?',
    spokenStimulus: 'bola',
    targetPhonemeOrWord: '/b/',
    options: [
      { id: 'a', label: 'barco', isCorrect: true, explanation: 'Correto! "bola" e "barco" partilham o ataque silábico oclusivo bilabial sonoro /b/.' },
      { id: 'b', label: 'porta', isCorrect: false, explanation: '"porta" começa com /p/ (bilabial surdo), que contrasta com /b/.' },
      { id: 'c', label: 'casa', isCorrect: false, explanation: '"casa" começa com a oclusiva velar surda /k/.' },
    ],
  },
  {
    id: 'lit_4',
    stage: 'som_inicial_final',
    stageTitle: 'Identificação do Som Final',
    prompt: 'Qual é o som final da palavra falada "mar"?',
    spokenStimulus: 'mar',
    targetPhonemeOrWord: '/ɾ/ ou /r/',
    options: [
      { id: 'a', label: 'Consoante líquida vibrante/fricativa (/ɾ/ ou /ʁ/)', isCorrect: true, explanation: 'Muito bem! A coda silábica de "mar" é realizada pela consoante rótica final.' },
      { id: 'b', label: 'Vogal nasal /ã/', isCorrect: false, explanation: 'Na palavra "mar", a vogal /a/ é oral e seguida de consoante rótica.' },
      { id: 'c', label: 'Oclusiva bilabial /m/', isCorrect: false, explanation: '/m/ é o som inicial de "mar", não o som final.' },
    ],
  },
  {
    id: 'lit_5',
    stage: 'grafema_fonema',
    stageTitle: 'Correspondência Grafema–Fonema',
    prompt: 'Em português, qual dígrafo representa regularmente a consoante fricativa pós-alveolar surda /ʃ/ (como em "chuva")?',
    spokenStimulus: 'chuva',
    targetPhonemeOrWord: 'ch → /ʃ/',
    options: [
      { id: 'a', label: 'ch', isCorrect: true, explanation: 'Correto! O dígrafo "ch" representa sempre o fonema /ʃ/ em português padrão.' },
      { id: 'b', label: 'nh', isCorrect: false, explanation: 'O dígrafo "nh" corresponde à nasal palatal /ɲ/ (ex.: "ninho").' },
      { id: 'c', label: 'lh', isCorrect: false, explanation: 'O dígrafo "lh" corresponde à lateral palatal /ʎ/ (ex.: "folha").' },
    ],
  },
  {
    id: 'lit_6',
    stage: 'formar_silabas',
    stageTitle: 'Síntese Silábica (Ataque + Núcleo)',
    prompt: 'Ao unir a consoante nasal bilabial /m/ com a vogal aberta /a/, qual sílaba CV formamos?',
    spokenStimulus: 'ma',
    targetPhonemeOrWord: 'MA [ˈma]',
    options: [
      { id: 'a', label: 'MA (como em "mala")', isCorrect: true, explanation: 'Correto! Consoante + Vogal (CV) forma a sílaba canónica inicial da alfabetização.' },
      { id: 'b', label: 'AM (como em "campo")', isCorrect: false, explanation: 'Aqui a vogal antecede a nasal, invertendo a ordem ataque–núcleo.' },
      { id: 'c', label: 'NA (como em "nada")', isCorrect: false, explanation: '"NA" começa com /n/ alveolar, não /m/ bilabial.' },
    ],
  },
  {
    id: 'lit_7',
    stage: 'construir_palavras',
    stageTitle: 'Segmentação e Montagem de Palavras',
    prompt: 'Ordene mentalmente as três sílabas: [TA] + [PA] + [SA] para formar uma palavra com sentido em português:',
    spokenStimulus: 'sapata... patata... sapato? Não: pa-ta-ta / sa-pa-ta',
    targetPhonemeOrWord: 'SA - PA - TA',
    options: [
      { id: 'a', label: 'PA - TA - SA (não usual) vs SA - PA - TA (sapata)', isCorrect: true, explanation: 'Exato! Recombinar sílabas ensina a criança a perceber que a ordem altera o léxico.' },
      { id: 'b', label: 'TA - TA - PA', isCorrect: false, explanation: 'Esta sequência repete sílabas sem corresponder ao léxico pretendido.' },
      { id: 'c', label: 'PA - SA - MA', isCorrect: false, explanation: 'Inclui uma sílaba /ma/ ausente do conjunto dado.' },
    ],
  },
  {
    id: 'lit_8',
    stage: 'rimas',
    stageTitle: 'Reconhecimento de Rimas (Núcleo + Coda)',
    prompt: 'Qual palavra rima perfeitamente com "balão" (partilhando a rima tónica -ão [ˈɐ̃w̃])?',
    spokenStimulus: 'balão',
    targetPhonemeOrWord: '-ão [ˈɐ̃w̃]',
    options: [
      { id: 'a', label: 'coração', isCorrect: true, explanation: 'Correto! "balão" e "coração" partilham exatamente a mesma rima tónica nasal [ˈɐ̃w̃].' },
      { id: 'b', label: 'bola', isCorrect: false, explanation: '"bola" tem rima tónica -óla [ˈɔ.lɐ], distinta de -ão.' },
      { id: 'c', label: 'balde', isCorrect: false, explanation: '"balde" partilha apenas a sílaba inicial (aliteração), não a rima final.' },
    ],
  },
];

export const SYLLABLE_BUILDER_BANK = [
  { target: 'PATO', syllables: ['PA', 'TO', 'LA', 'MU'], correctOrder: ['PA', 'TO'], ipa: '[ˈpa.tu]' },
  { target: 'JANELA', syllables: ['JA', 'NE', 'LA', 'PO'], correctOrder: ['JA', 'NE', 'LA'], ipa: '[ʒɐ.ˈnɛ.lɐ]' },
  { target: 'MACACO', syllables: ['MA', 'CA', 'CO', 'TE'], correctOrder: ['MA', 'CA', 'CO'], ipa: '[mɐ.ˈka.ku]' },
  { target: 'ESCOLA', syllables: ['ES', 'CO', 'LA', 'VI'], correctOrder: ['ES', 'CO', 'LA'], ipa: '[ɨʃ.ˈkɔ.lɐ]' },
];
