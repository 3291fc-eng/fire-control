import type { WeaponDef } from '../sim/types'

export const WEAPONS: WeaponDef[] = [
  { id: 'mk48', name: 'Mk 48 ADCAP', nation: 'US', kind: 'torpedo', speedKt: 55, rangeNm: 20, seeker: 'wire-passive-active', wireGuided: true, notes: 'Heavyweight, wire-guided, active/passive seeker.' },
  { id: 'spearfish', name: 'Spearfish', nation: 'UK', kind: 'torpedo', speedKt: 60, rangeNm: 25, seeker: 'wire-passive-active', wireGuided: true, notes: 'RN heavyweight, high speed, wire guidance.' },
  { id: 'f21', name: 'F21 Artémis', nation: 'FR', kind: 'torpedo', speedKt: 50, rangeNm: 27, seeker: 'wire-passive-active', wireGuided: true, notes: 'French heavyweight torpedo.' },
  { id: 'tigerfish', name: 'Tigerfish (legacy)', nation: 'UK', kind: 'torpedo', speedKt: 35, rangeNm: 12, seeker: 'wire-passive-active', wireGuided: true, notes: 'Older RN heavyweight.' },
  { id: 'ugst', name: 'UGST / Futlyar', nation: 'RU', kind: 'torpedo', speedKt: 50, rangeNm: 22, seeker: 'wire-passive-active', wireGuided: true, notes: 'Russian heavyweight family.' },
  { id: 'type53', name: 'Type 53-65', nation: 'RU', kind: 'torpedo', speedKt: 45, rangeNm: 12, seeker: 'wake', wireGuided: false, notes: 'Wake-homing heavyweight.' },
  { id: 'yu6', name: 'Yu-6', nation: 'CN', kind: 'torpedo', speedKt: 50, rangeNm: 20, seeker: 'wire-passive-active', wireGuided: true, notes: 'Chinese heavyweight torpedo.' },
  { id: 'type89', name: 'Type 89', nation: 'JP', kind: 'torpedo', speedKt: 55, rangeNm: 20, seeker: 'wire-passive-active', wireGuided: true, notes: 'Japanese heavyweight torpedo.' },
  { id: 'dm2a4', name: 'DM2A4 Seehecht', nation: 'DE', kind: 'torpedo', speedKt: 50, rangeNm: 27, seeker: 'wire-passive-active', wireGuided: true, notes: 'German heavyweight torpedo.' },
  { id: 'blackshark', name: 'Black Shark', nation: 'IT', kind: 'torpedo', speedKt: 50, rangeNm: 27, seeker: 'wire-passive-active', wireGuided: true, notes: 'Italian heavyweight torpedo.' },
  { id: 'tp62', name: 'Torped 62', nation: 'SE', kind: 'torpedo', speedKt: 45, rangeNm: 20, seeker: 'wire-passive-active', wireGuided: true, notes: 'Swedish heavyweight torpedo.' },
  { id: 'k745', name: 'K745 Blue Shark', nation: 'KR', kind: 'torpedo', speedKt: 45, rangeNm: 12, seeker: 'active', wireGuided: false, notes: 'Lightweight ASW torpedo.' },
  { id: 'mk54', name: 'Mk 54', nation: 'US', kind: 'asw-torpedo', speedKt: 40, rangeNm: 6, seeker: 'active', wireGuided: false, notes: 'Air- and surface-launched lightweight ASW torpedo.' },
  { id: 'stingray', name: 'Sting Ray', nation: 'UK', kind: 'asw-torpedo', speedKt: 45, rangeNm: 6, seeker: 'active', wireGuided: false, notes: 'RN lightweight ASW torpedo.' },
  { id: 'harpoon', name: 'UGM-84 Harpoon', nation: 'US', kind: 'asuw', speedKt: 460, rangeNm: 70, seeker: 'active', wireGuided: false, notes: 'Encapsulated anti-ship missile.' },
  { id: 'tomahawk', name: 'BGM/UGM-109 Tomahawk', nation: 'US', kind: 'cruise', speedKt: 480, rangeNm: 800, seeker: 'inertial-gps', wireGuided: false, notes: 'Land-attack cruise missile.' },
  { id: 'exocet', name: 'SM39 Exocet', nation: 'FR', kind: 'asuw', speedKt: 500, rangeNm: 27, seeker: 'active', wireGuided: false, notes: 'Submarine-launched anti-ship missile.' },
  { id: 'kalibr', name: '3M-54 Kalibr', nation: 'RU', kind: 'cruise', speedKt: 500, rangeNm: 800, seeker: 'inertial-gps', wireGuided: false, notes: 'Cruise missile family.' },
  { id: 'yj18', name: 'YJ-18', nation: 'CN', kind: 'asuw', speedKt: 500, rangeNm: 120, seeker: 'active', wireGuided: false, notes: 'Anti-ship missile.' },
  { id: 'nsm', name: 'Naval Strike Missile', nation: 'NATO', kind: 'asuw', speedKt: 500, rangeNm: 100, seeker: 'passive', wireGuided: false, notes: 'Anti-ship missile.' },
  { id: 'trident2', name: 'Trident II D5', nation: 'US', kind: 'slbm', speedKt: 12000, rangeNm: 4000, seeker: 'none', wireGuided: false, notes: 'Submarine-launched ballistic missile.' },
  { id: 'm51', name: 'M51', nation: 'FR', kind: 'slbm', speedKt: 12000, rangeNm: 4000, seeker: 'none', wireGuided: false, notes: 'Submarine-launched ballistic missile.' },
  { id: 'bulava', name: 'RSM-56 Bulava', nation: 'RU', kind: 'slbm', speedKt: 12000, rangeNm: 4000, seeker: 'none', wireGuided: false, notes: 'Submarine-launched ballistic missile.' },
  { id: 'jl2', name: 'JL-2', nation: 'CN', kind: 'slbm', speedKt: 11000, rangeNm: 3500, seeker: 'none', wireGuided: false, notes: 'Submarine-launched ballistic missile.' },
  { id: 'k4', name: 'K-4', nation: 'IN', kind: 'slbm', speedKt: 10000, rangeNm: 1800, seeker: 'none', wireGuided: false, notes: 'Submarine-launched ballistic missile.' },
  { id: 'decoy', name: 'Acoustic decoy', nation: 'NATO', kind: 'decoy', speedKt: 8, rangeNm: 2, seeker: 'none', wireGuided: false, notes: 'Acoustic noisemaker and mobile decoy.' },
  { id: 'russian-decoy', name: 'MG-type decoy', nation: 'RU', kind: 'decoy', speedKt: 8, rangeNm: 2, seeker: 'none', wireGuided: false, notes: 'Acoustic decoy.' },
]

export const WEAPON_BY_ID: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((w) => [w.id, w]))

export function weaponsForNation(nation: string): WeaponDef[] {
  return WEAPONS.filter((w) => w.nation === nation || w.nation === 'NATO')
}
