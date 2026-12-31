import type { StrategicConfig, StrategicWarhead } from '../sim/types'

export const WARHEAD_OPTIONS: { id: StrategicWarhead; label: string; note: string }[] = [
  { id: 'inert', label: 'Inert (drill)', note: 'No warhead. Tracking and launch-sequence drill only.' },
  { id: 'single', label: 'Single warhead', note: 'Notional game figure, not real system data.' },
  { id: 'multiple', label: 'Multiple reentry vehicles', note: 'Ripple launch with bearing spread. Notional game figures.' },
]

export const YIELD_OPTIONS: { kt: number; label: string }[] = [
  { kt: 100, label: '100 kt (notional)' },
  { kt: 300, label: '300 kt (notional)' },
  { kt: 500, label: '500 kt (notional)' },
  { kt: 800, label: '800 kt (notional)' },
]

export interface StrategicPreset {
  id: string
  name: string
  summary: string
  config: Partial<StrategicConfig>
}

export const STRATEGIC_PRESETS: StrategicPreset[] = [
  {
    id: 'drill-inert',
    name: 'Launch drill — inert',
    summary: 'Inert vehicle for launch-sequence and tracking drills.',
    config: { warhead: 'inert', yieldKt: 0, vehicles: 1 },
  },
  {
    id: 'training-single',
    name: 'Training — single warhead',
    summary: 'Single notional warhead for training scenarios.',
    config: { warhead: 'single', yieldKt: 100, vehicles: 1 },
  },
  {
    id: 'exercise-multiple',
    name: 'Exercise — multiple reentry',
    summary: 'Three-vehicle ripple with notional yields.',
    config: { warhead: 'multiple', yieldKt: 300, vehicles: 3 },
  },
]

export const DEFAULT_STRATEGIC_CONFIG: StrategicConfig = {
  missileId: 'trident2',
  bearingDeg: 0,
  rangeNm: 1200,
  warhead: 'inert',
  yieldKt: 0,
  vehicles: 1,
}
