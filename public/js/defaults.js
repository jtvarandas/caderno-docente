// Default initial vault data tailored to the user's inspected Additio structure.
// PRIVACY: Contains ZERO real student names, photos, or personal records — only generic example placeholders.

export const DAILY_QUOTES = [
  { text: 'A vida é uma jornada, não um destino.', author: 'Ralph Waldo Emerson' },
  { text: 'A educação é a arma mais poderosa que podes usar para mudar o mundo.', author: 'Nelson Mandela' },
  { text: 'Ensinar é aprender duas vezes.', author: 'Joseph Joubert' },
  { text: 'A curiosidade é o motor do conhecimento científico.', author: 'Marie Curie' },
  { text: 'Pequenos progressos todos os dias levam a grandes resultados.', author: 'Provérbio' }
];

export const GROUP_PALETTE = [
  '#007681', // Teal (10ºA FQ A)
  '#8F7B20', // Warm Olive Gold (EQ 7)
  '#5D7034', // Olive Green (EduQA / TC)
  '#E54858', // Additio Coral
  '#1E6FB8', // Ocean Blue
  '#6B4C9A', // Deep Violet
  '#C85A17', // Burnt Orange
  '#2E7D6F', // Pine Teal
  '#3F51B5', // Indigo
  '#607D8B'  // Slate
];

export const DEFAULT_ATTENDANCE_STATUSES = [
  { id: 'att_presente', name: 'Presente', symbol: '✓', color: '#1B8A4B', bg: '#E6F6EC', numericValue: 5 },
  { id: 'att_falta', name: 'Falta', symbol: '✕', color: '#D93025', bg: '#FCE8E6', numericValue: -0.5 },
  { id: 'att_atrasado', name: 'Atrasado', symbol: '◔', color: '#D97706', bg: '#FEF3C7', numericValue: -0.2 },
  { id: 'att_falta_just', name: 'Falta justificada', symbol: 'FJ', color: '#2563EB', bg: '#DBEAFE', numericValue: 0 },
  { id: 'att_atraso_just', name: 'Atraso justificado', symbol: 'AJ', color: '#0284C7', bg: '#E0F2FE', numericValue: 0 },
  { id: 'att_retirado', name: 'Retirado temporariamente', symbol: '↗', color: '#B45309', bg: '#FFEDD5', numericValue: -1 },
  { id: 'att_expulso', name: 'Expulso', symbol: '⛔', color: '#991B1B', bg: '#FEE2E2', numericValue: -2 },
  { id: 'att_tpc', name: 'TPC', symbol: '✎', color: '#7C3AED', bg: '#EDE9FE', numericValue: -1 },
  { id: 'att_conversador', name: 'Conversador', symbol: '💬', color: '#C2410C', bg: '#FFEDD5', numericValue: -1 },
  { id: 'att_perturbador', name: 'Perturbador', symbol: '!', color: '#B91C1C', bg: '#FEE2E2', numericValue: -2 },
  { id: 'att_nao_trab', name: 'Não trabalhador', symbol: '—', color: '#6D28D9', bg: '#F3E8FF', numericValue: -1 },
  { id: 'att_distraido', name: 'Distraído', symbol: '◌', color: '#A16207', bg: '#FEF9C3', numericValue: -1 },
  { id: 'att_material', name: 'Falta Material', symbol: '❏', color: '#BE185D', bg: '#FCE7F3', numericValue: -1 },
  { id: 'att_falta_teste', name: 'Falta de teste', symbol: 'FT', color: '#9F1239', bg: '#FFE4E6', numericValue: -1 }
];

export const DEFAULT_MARK_TYPES = [
  { id: 'mt_0_20', name: 'Nota 0-20', kind: 'numeric', min: 0, max: 20, step: 0.1 },
  { id: 'mt_0_100', name: 'Seletor de nota 0 - 100', kind: 'numeric', min: 0, max: 100, step: 1 },
  { id: 'mt_0_10', name: 'Seletor de nota 0 - 10', kind: 'numeric', min: 0, max: 10, step: 0.5 },
  {
    id: 'mt_qual',
    name: 'Conceitos qualitativos',
    kind: 'selector',
    options: [
      { label: 'Não Satisfaz', value: 'NS', color: '#D93025' },
      { label: 'Satisfaz', value: 'S', color: '#D97706' },
      { label: 'Bom', value: 'B', color: '#0284C7' },
      { label: 'Muito Bom', value: 'MB', color: '#1B8A4B' }
    ]
  },
  { id: 'mt_text', name: 'Texto livre', kind: 'text' },
  { id: 'mt_icons', name: 'Ícones / Comportamento', kind: 'icons' },
  { id: 'mt_rubric', name: 'Rubrica', kind: 'rubric' },
  { id: 'mt_formula', name: 'Fórmula / Média ponderada', kind: 'formula' }
];

export const DEFAULT_RUBRICS = [
  {
    id: 'rub_participacao',
    name: 'Participação',
    maxScore: 20,
    criteria: [
      {
        id: 'crit_1',
        name: 'Intervenção nas aulas',
        weight: 50,
        levels: [
          { label: 'Fraco', points: 5, desc: 'Raramente participa ou responde quando solicitado.' },
          { label: 'Suficiente', points: 11, desc: 'Participa quando solicitado com ideias simples.' },
          { label: 'Bom', points: 15, desc: 'Participa regularmente com contributos pertinentes.' },
          { label: 'Excelente', points: 20, desc: 'Participação ativa, rigorosa e construtiva.' }
        ]
      },
      {
        id: 'crit_2',
        name: 'Autonomia e tarefas',
        weight: 50,
        levels: [
          { label: 'Fraco', points: 5, desc: 'Não realiza tarefas propostas.' },
          { label: 'Suficiente', points: 11, desc: 'Realiza tarefas essenciais com orientação.' },
          { label: 'Bom', points: 15, desc: 'Cumpre tarefas com regularidade e autonomia.' },
          { label: 'Excelente', points: 20, desc: 'Elevado empenho, rigor e autonomia exemplar.' }
        ]
      }
    ]
  },
  {
    id: 'rub_oral',
    name: 'Apresentação oral',
    maxScore: 20,
    criteria: [
      {
        id: 'crit_o1',
        name: 'Domínio científico',
        weight: 60,
        levels: [
          { label: 'Fraco', points: 6, desc: 'Imprecisões graves de conteúdo.' },
          { label: 'Suficiente', points: 12, desc: 'Domínio básico dos conceitos essenciais.' },
          { label: 'Bom', points: 16, desc: 'Exposição clara e cientificamente correta.' },
          { label: 'Excelente', points: 20, desc: 'Rigor científico excecional e domínio total.' }
        ]
      },
      {
        id: 'crit_o2',
        name: 'Comunicação e postura',
        weight: 40,
        levels: [
          { label: 'Fraco', points: 6, desc: 'Leitura constante, difícil de acompanhar.' },
          { label: 'Suficiente', points: 12, desc: 'Comunicação compreensível mas pouco fluente.' },
          { label: 'Bom', points: 16, desc: 'Discurso claro, boa gestão do tempo.' },
          { label: 'Excelente', points: 20, desc: 'Discurso cativante, claro e seguro.' }
        ]
      }
    ]
  }
];

export const DEFAULT_HOLIDAYS = [
  { id: 'hol_restauracao', title: 'Restauração da Independência', start: '2026-12-01', end: '2026-12-01' },
  { id: 'hol_imaculada', title: 'Imaculada Conceição', start: '2026-12-08', end: '2026-12-08' },
  { id: 'hol_natal', title: 'Pausa do Natal', start: '2026-12-21', end: '2027-01-01' },
  { id: 'hol_semestres', title: 'Pausa entre semestres (avaliação final 1.º sem.)', start: '2027-02-03', end: '2027-02-05' },
  { id: 'hol_carnaval', title: 'Interrupção do Carnaval', start: '2027-02-08', end: '2027-02-09' },
  { id: 'hol_pascoa', title: 'Reuniões intercalares + Pausa da Páscoa', start: '2027-03-23', end: '2027-04-02' },
  { id: 'hol_liberdade', title: 'Dia da Liberdade', start: '2027-04-25', end: '2027-04-25' },
  { id: 'hol_trabalhador', title: 'Dia do Trabalhador', start: '2027-05-01', end: '2027-05-01' },
  { id: 'hol_municipal', title: 'Feriado Municipal (FM)', start: '2027-05-06', end: '2027-05-06' },
  { id: 'hol_corpo_deus', title: 'Corpo de Deus (CD)', start: '2027-05-27', end: '2027-05-27' },
  { id: 'hol_portugal', title: 'Dia de Portugal', start: '2027-06-10', end: '2027-06-10' }
];

export function createInitialState() {
  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    settings: {
      nameOrder: 'first_last',
      randomFullCycle: true,
      hideEmptyDays: false,
      hideWeekends: false,
      showPhotos: true,
      syncEndpoint: '/.netlify/functions/sync'
    },
    attendanceStatuses: structuredClone(DEFAULT_ATTENDANCE_STATUSES),
    markTypes: structuredClone(DEFAULT_MARK_TYPES),
    rubrics: structuredClone(DEFAULT_RUBRICS),
    holidays: structuredClone(DEFAULT_HOLIDAYS),
    groups: [
      {
        id: 'grp_10a_fqa',
        title: '10ºA FQ A',
        subtitle: 'Física e Química A',
        color: '#007681',
        archived: false,
        schedule: [
          { id: 's1', weekday: 2, start: '14:35', end: '15:25', room: 'A21' },
          { id: 's2', weekday: 2, start: '15:35', end: '16:25', room: 'A21' },
          { id: 's3', weekday: 3, start: '11:40', end: '12:30', room: 'A33' },
          { id: 's4', weekday: 3, start: '12:40', end: '13:30', room: 'A33' },
          { id: 's5', weekday: 4, start: '10:40', end: '11:30', room: 'C17' },
          { id: 's6', weekday: 4, start: '11:40', end: '12:30', room: 'C17' },
          { id: 's7', weekday: 4, start: '12:40', end: '13:30', room: 'C17' }
        ],
        students: [
          { id: 'st_demo_1', number: 1, name: 'Aluno Exemplo 1', processNumber: '', birthdate: '', note: 'Registo de demonstração — podes apagar ou importar a tua turma.', photo: '' },
          { id: 'st_demo_2', number: 2, name: 'Aluno Exemplo 2', processNumber: '', birthdate: '', note: '', photo: '' },
          { id: 'st_demo_3', number: 3, name: 'Aluno Exemplo 3', processNumber: '', birthdate: '', note: '', photo: '' },
          { id: 'st_demo_4', number: 4, name: 'Aluno Exemplo 4', processNumber: '', birthdate: '', note: '', photo: '' },
          { id: 'st_demo_5', number: 5, name: 'Aluno Exemplo 5', processNumber: '', birthdate: '', note: '', photo: '' }
        ],
        randomPickedIds: [],
        tabs: [
          {
            id: 'tab_10a_1',
            title: '1.º Semestre',
            columns: [
              {
                id: 'col_t1',
                title: 'Teste 1',
                subtitle: '0-20',
                markTypeId: 'mt_0_20',
                type: 'numeric',
                min: 0,
                max: 20,
                values: { st_demo_1: '15.4', st_demo_2: '13.8', st_demo_3: '17.2', st_demo_4: '11.5', st_demo_5: '16.0' }
              },
              {
                id: 'col_lab',
                title: 'Lab 1.1',
                subtitle: '0-20',
                markTypeId: 'mt_0_20',
                type: 'numeric',
                min: 0,
                max: 20,
                values: { st_demo_1: '17.0', st_demo_2: '15.5', st_demo_3: '18.0', st_demo_4: '14.0', st_demo_5: '16.5' }
              },
              {
                id: 'col_part',
                title: 'Participação',
                subtitle: 'Rubrica',
                markTypeId: 'mt_rubric',
                type: 'rubric',
                rubricId: 'rub_participacao',
                values: {}
              },
              {
                id: 'col_media',
                title: 'Média',
                subtitle: '70% / 30%',
                markTypeId: 'mt_formula',
                type: 'formula',
                formulaMode: 'weighted',
                formulaWeights: { col_t1: 70, col_lab: 30 },
                values: {}
              }
            ]
          }
        ],
        attendanceColumns: [
          {
            id: 'att_c1',
            date: '2026-12-15',
            time: '14:35',
            values: {
              st_demo_1: 'att_presente',
              st_demo_2: 'att_presente',
              st_demo_3: 'att_atrasado',
              st_demo_4: 'att_presente',
              st_demo_5: 'att_falta'
            }
          },
          {
            id: 'att_c2',
            date: '2026-12-16',
            time: '11:40',
            values: {
              st_demo_1: 'att_presente',
              st_demo_2: 'att_presente',
              st_demo_3: 'att_presente',
              st_demo_4: 'att_material',
              st_demo_5: 'att_presente'
            }
          }
        ],
        notes: [
          {
            id: 'gn_1',
            title: 'Lembrete de laboratório',
            body: 'Preparar bicos de Bunsen e sais metálicos para atividade prática.',
            createdAt: '2026-12-14T09:00:00Z'
          }
        ],
        resources: [],
        units: [
          { id: 'u_1', title: 'Módulo 1 — Elementos químicos e sua organização', sessionsPlanned: 18, notes: 'Massa e tamanho dos átomos, espetros atómicos, energia dos eletrões.' },
          { id: 'u_2', title: 'Módulo 2 — Propriedades e transformações da matéria', sessionsPlanned: 16, notes: 'Ligação química, geometria molecular e reações.' }
        ]
      },
      {
        id: 'grp_eq7',
        title: 'EQ 7',
        subtitle: 'Equipa Educativa 7.º Ano',
        color: '#8F7B20',
        archived: false,
        schedule: [
          { id: 's_eq1', weekday: 3, start: '15:35', end: '17:15', room: '' }
        ],
        students: [],
        randomPickedIds: [],
        tabs: [{ id: 'tab_eq7_1', title: 'Primeiro separador', columns: [] }],
        attendanceColumns: [],
        notes: [],
        resources: [],
        units: []
      },
      {
        id: 'grp_eduqa',
        title: 'EduQA',
        subtitle: 'Coordenação e Projeto',
        color: '#5D7034',
        archived: false,
        schedule: [
          { id: 's_ed1', weekday: 4, start: '16:30', end: '18:00', room: '' },
          { id: 's_ed2', weekday: 5, start: '11:30', end: '13:30', room: '' }
        ],
        students: [],
        randomPickedIds: [],
        tabs: [{ id: 'tab_eduqa_1', title: 'Primeiro separador', columns: [] }],
        attendanceColumns: [],
        notes: [],
        resources: [],
        units: []
      },
      {
        id: 'grp_tc',
        title: 'TC',
        subtitle: 'Trabalho Colaborativo',
        color: '#5D7034',
        archived: false,
        schedule: [
          { id: 's_tc1', weekday: 3, start: '14:35', end: '15:25', room: '' }
        ],
        students: [],
        randomPickedIds: [],
        tabs: [{ id: 'tab_tc_1', title: 'Primeiro separador', columns: [] }],
        attendanceColumns: [],
        notes: [],
        resources: [],
        units: []
      }
    ],
    planning: {
      'grp_10a_fqa__2026-12-15__14:35': {
        title: '63 Preparação e esclarecimento de dúvidas para a ficha.',
        sections: [
          { id: 'sec_1', title: 'Objetivos', content: 'Consolidar conteúdos sobre energia dos eletrões nos átomos.' },
          { id: 'sec_2', title: 'Recursos', content: 'Manual e ficha de revisão.' },
          { id: 'sec_3', title: 'Atividades', content: 'Resolução orientada de exercícios.' },
          { id: 'sec_4', title: 'Acompanhamento', content: '' }
        ]
      },
      'grp_10a_fqa__2026-12-15__15:35': {
        title: '64 Preparação e esclarecimento de dúvidas.',
        sections: [
          { id: 'sec_1', title: 'Objetivos', content: 'Esclarecimento de dúvidas individuais.' },
          { id: 'sec_2', title: 'Recursos', content: '' },
          { id: 'sec_3', title: 'Atividades', content: '' },
          { id: 'sec_4', title: 'Acompanhamento', content: '' }
        ]
      },
      'grp_10a_fqa__2026-12-17__10:40': {
        title: '67 Teste de chama (atividade laboratorial)',
        sections: [
          { id: 'sec_1', title: 'Objetivos', content: 'Identificar catiões metálicos através da cor da chama.' },
          { id: 'sec_2', title: 'Recursos', content: 'Protocolo AL 1.2, laboratório de Química.' },
          { id: 'sec_3', title: 'Atividades', content: 'Execução experimental em grupos.' },
          { id: 'sec_4', title: 'Acompanhamento', content: '' }
        ]
      }
    },
    calendarEvents: [],
    globalNotes: [],
    globalResources: []
  };
}
