/** Units that content may use. The symbols are the same in every supported language. */
type Dimension = 'length' | 'mass' | 'time' | 'current' | 'amount'
export type Dimensions = Partial<Record<Dimension, number>>
interface Unit { symbol: string; dimensions: Dimensions }

const energy = { mass: 1, length: 2, time: -2 }
const power = { mass: 1, length: 2, time: -3 }

export const units = {
  mm: { symbol: 'mm', dimensions: { length: 1 } },
  cm: { symbol: 'cm', dimensions: { length: 1 } },
  m: { symbol: 'm', dimensions: { length: 1 } },
  km: { symbol: 'km', dimensions: { length: 1 } },
  cm2: { symbol: 'cm²', dimensions: { length: 2 } },
  km2: { symbol: 'km²', dimensions: { length: 2 } },
  s: { symbol: 's', dimensions: { time: 1 } },
  min: { symbol: 'min', dimensions: { time: 1 } },
  h: { symbol: 'h', dimensions: { time: 1 } },
  m_s: { symbol: 'm/s', dimensions: { length: 1, time: -1 } },
  km_min: { symbol: 'km/min', dimensions: { length: 1, time: -1 } },
  km_h: { symbol: 'km/h', dimensions: { length: 1, time: -1 } },
  m_s2: { symbol: 'm/s²', dimensions: { length: 1, time: -2 } },
  g: { symbol: 'g', dimensions: { mass: 1 } },
  kg: { symbol: 'kg', dimensions: { mass: 1 } },
  J: { symbol: 'J', dimensions: energy },
  kcal: { symbol: 'kcal', dimensions: energy },
  kWh: { symbol: 'kWh', dimensions: energy },
  kW: { symbol: 'kW', dimensions: power },
  W: { symbol: 'W', dimensions: power },
  V: { symbol: 'V', dimensions: { ...power, current: -1 } },
  A: { symbol: 'A', dimensions: { current: 1 } },
  ohm: { symbol: 'Ω', dimensions: { ...power, current: -2 } },
  mol: { symbol: 'mol', dimensions: { amount: 1 } },
  g_mol: { symbol: 'g/mol', dimensions: { mass: 1, amount: -1 } },
  mL: { symbol: 'mL', dimensions: { length: 3 } },
  L: { symbol: 'L', dimensions: { length: 3 } },
  g_L: { symbol: 'g/L', dimensions: { mass: 1, length: -3 } },
  mol_L: { symbol: 'mol/L', dimensions: { amount: 1, length: -3 } },
  percent: { symbol: '%', dimensions: {} },
} as const satisfies Record<string, Unit>

export type UnitId = keyof typeof units
export const unitIds = Object.keys(units) as [UnitId, ...UnitId[]]
