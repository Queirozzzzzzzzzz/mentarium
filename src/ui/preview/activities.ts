/**
 * Sample activities for the Phase 1 design review. Phase 2 content files and
 * the Phase 3 engine replace this folder.
 */
import type { Locale } from '../../i18n/index.ts'

interface NumericActivity { id: string; type: 'numeric'; answer: number; tolerance: number; commonMistake: number; steps: readonly number[] }
interface ChoiceActivity { id: string; type: 'choice'; options: readonly string[]; answer: string; steps: readonly number[] }
export type Activity = NumericActivity | ChoiceActivity

export const minutes = 5
export const activities: readonly Activity[] = [
  { id: 'discounts', type: 'numeric', answer: 162, tolerance: 0.005, commonMistake: 160, steps: [200, 180, 162] },
  { id: 'upAndDown', type: 'choice', options: ['same', 'lower', 'higher', 'muchLower'], answer: 'lower', steps: [100, 120, 96] },
]

export interface ActivityText { prompt: string; options?: Record<string, string>; explanation: string; mistake: string }
interface PreviewText { topic: string; objective: string; activities: Record<string, ActivityText> }

export const previewText: Record<Locale, PreviewText> = {
  'pt-BR': {
    topic: 'Variações percentuais sucessivas',
    objective: 'Descobrir o que acontece quando um percentual vem depois do outro.',
    activities: {
      discounts: {
        prompt: 'Uma mochila custa R$\u00a0200,00 e recebe dois descontos seguidos de 10%. Qual é o preço final?',
        explanation: 'Cada desconto deixa 90% do preço anterior. O segundo incide sobre R$\u00a0180,00, não sobre R$\u00a0200,00.',
        mistake: 'Somar 10% + 10% trataria os dois descontos como se incidissem sobre R$\u00a0200,00. O segundo incide sobre o preço já reduzido.',
      },
      upAndDown: {
        prompt: 'Um preço de R$\u00a0100,00 sobe 20% e depois cai 20%. Como o preço final se compara ao inicial?',
        options: { same: 'É igual ao inicial', lower: 'É 4% menor', higher: 'É 4% maior', muchLower: 'É 20% menor' },
        explanation: 'A queda de 20% incide sobre R$\u00a0120,00, um valor maior. Por isso ela retira R$\u00a024,00, mais do que os R$\u00a020,00 que a alta acrescentou.',
        mistake: 'Os dois percentuais são iguais, mas incidem sobre valores diferentes. Calcule 20% de R$\u00a0120,00 e compare com a alta.',
      },
    },
  },
  'en-US': {
    topic: 'Successive percentage changes',
    objective: 'Discover what happens when one percentage follows another.',
    activities: {
      discounts: {
        prompt: 'A backpack costs R$200.00 and gets two successive discounts of 10%. What is the final price?',
        explanation: 'Each discount leaves 90% of the previous price. The second one applies to R$180.00, not to R$200.00.',
        mistake: 'Adding 10% + 10% would treat both discounts as if they applied to R$200.00. The second one applies to the already reduced price.',
      },
      upAndDown: {
        prompt: 'A price of R$100.00 rises 20% and then falls 20%. How does the final price compare with the original?',
        options: { same: 'It is the same', lower: 'It is 4% lower', higher: 'It is 4% higher', muchLower: 'It is 20% lower' },
        explanation: 'The 20% fall applies to R$120.00, a larger amount. So it removes R$24.00, more than the R$20.00 the rise added.',
        mistake: 'The two percentages are equal, but they apply to different amounts. Work out 20% of R$120.00 and compare it with the rise.',
      },
    },
  },
}
