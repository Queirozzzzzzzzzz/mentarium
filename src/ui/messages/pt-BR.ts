import { defineTranslation } from '../../i18n/index.ts'
import type { enUS } from './en-US.ts'

export const ptBR = defineTranslation<typeof enUS>()({
  appName: 'Mentarium',

  today: 'Hoje',
  duration: { one: 'Cerca de {count} minuto', other: 'Cerca de {count} minutos' },
  start: 'Começar estudo',
  resume: 'Continuar estudo',
  sessionProgress: 'Progresso da sessão',
  stepOf: 'Atividade {step} de {total}',

  navigation: 'Navegação principal',
  history: 'Histórico',
  progress: 'Progresso',
  world: 'Mundo',
  settings: 'Configurações',
  comingSoon: 'Este lugar ainda está em construção. Ele será aberto em uma próxima versão do Mentarium.',
  close: 'Fechar',

  language: 'Idioma',
  languageAuto: 'Igual ao aparelho',
  examLanguageNote: 'Suas provas são em português. Estudar em inglês é confortável, mas não treina a leitura delas.',
  visualStyle: 'Estilo visual',
  styleModern: 'Moderno',
  styleAero: 'Frutiger Aero',
  appearance: 'Claro e escuro',
  themeAuto: 'Automático',
  themeLight: 'Claro',
  themeDark: 'Escuro',
  animations: 'Movimento suave',

  previewBadge: 'Prévia do design',
  previewNote: 'Uma atividade de exemplo para mostrar o design. Nada é registrado.',

  pause: 'Pausar',
  answerLabel: 'Sua resposta',
  answerInReais: 'Sua resposta, em reais',
  readAs: 'Lido como {value}',
  notANumber: 'Digite um número, como {example}',
  check: 'Conferir',
  continue: 'Continuar',
  finish: 'Concluir',
  correct: 'Isso mesmo',
  notYet: 'Ainda não',
  chooseOne: 'Escolha uma opção',
})
