import type { SurfaceClass } from '../sim/types'

export const SURFACE: SurfaceClass[] = [
  { id: 'type23', name: 'Type 23 frigate', navy: 'Royal Navy', nation: 'UK', kind: 'warship', maxSpeedKt: 28, noiseDb: 148, asw: true, helo: true, activeSonar: true, notes: 'ASW frigate with towed array and Merlin/Wildcat.' },
  { id: 'type26', name: 'Type 26 frigate', navy: 'Royal Navy', nation: 'UK', kind: 'warship', maxSpeedKt: 26, noiseDb: 142, asw: true, helo: true, activeSonar: true, notes: 'quiet ASW frigate.' },
  { id: 'burke', name: 'Arleigh Burke destroyer', navy: 'United States Navy', nation: 'US', kind: 'warship', maxSpeedKt: 30, noiseDb: 150, asw: true, helo: true, activeSonar: true, notes: 'Aegis destroyer with ASW suite.' },
  { id: 'ticonderoga', name: 'Ticonderoga cruiser', navy: 'United States Navy', nation: 'US', kind: 'warship', maxSpeedKt: 30, noiseDb: 152, asw: true, helo: true, activeSonar: true, notes: 'cruiser escort.' },
  { id: 'fremm', name: 'FREMM frigate', navy: 'Marine nationale', nation: 'FR', kind: 'warship', maxSpeedKt: 27, noiseDb: 144, asw: true, helo: true, activeSonar: true, notes: 'European ASW frigate.' },
  { id: 'horizon', name: 'Horizon destroyer', navy: 'Marine nationale', nation: 'FR', kind: 'warship', maxSpeedKt: 29, noiseDb: 148, asw: true, helo: true, activeSonar: true, notes: 'air-defence destroyer with ASW fit.' },
  { id: 'udaloy', name: 'Udaloy destroyer', navy: 'Russian Navy', nation: 'RU', kind: 'warship', maxSpeedKt: 29, noiseDb: 154, asw: true, helo: true, activeSonar: true, notes: 'ASW destroyer.' },
  { id: 'sovremenny', name: 'Sovremenny destroyer', navy: 'Russian Navy', nation: 'RU', kind: 'warship', maxSpeedKt: 32, noiseDb: 156, asw: false, helo: true, activeSonar: true, notes: 'anti-surface destroyer.' },
  { id: 'type055', name: 'Type 055 destroyer', navy: 'PLAN', nation: 'CN', kind: 'warship', maxSpeedKt: 30, noiseDb: 148, asw: true, helo: true, activeSonar: true, notes: 'large PLAN destroyer.' },
  { id: 'type052d', name: 'Type 052D destroyer', navy: 'PLAN', nation: 'CN', kind: 'warship', maxSpeedKt: 30, noiseDb: 150, asw: true, helo: true, activeSonar: true, notes: 'PLAN destroyer.' },
  { id: 'nimitz', name: 'Nimitz-class carrier', navy: 'United States Navy', nation: 'US', kind: 'carrier', maxSpeedKt: 30, noiseDb: 162, asw: true, helo: true, activeSonar: false, notes: 'Carrier group flag; escorts spawned nearby.' },
  { id: 'qnlz', name: 'Queen Elizabeth-class carrier', navy: 'Royal Navy', nation: 'UK', kind: 'carrier', maxSpeedKt: 25, noiseDb: 158, asw: true, helo: true, activeSonar: false, notes: 'Carrier group flag; escorts spawned nearby.' },
  { id: 'kuznetsov', name: 'Kuznetsov-type carrier', navy: 'Russian Navy', nation: 'RU', kind: 'carrier', maxSpeedKt: 29, noiseDb: 164, asw: false, helo: true, activeSonar: false, notes: 'carrier; noisy.' },
  { id: 'liaoning', name: 'Type 001 carrier', navy: 'PLAN', nation: 'CN', kind: 'carrier', maxSpeedKt: 29, noiseDb: 162, asw: false, helo: true, activeSonar: false, notes: 'PLAN carrier.' },
  { id: 'merchant', name: 'Bulk carrier', navy: 'Civilian', nation: 'CIV', kind: 'merchant', maxSpeedKt: 14, noiseDb: 168, asw: false, helo: false, activeSonar: false, notes: 'Neutral merchant traffic; loud broadband.' },
  { id: 'tanker', name: 'Crude tanker', navy: 'Civilian', nation: 'CIV', kind: 'merchant', maxSpeedKt: 15, noiseDb: 170, asw: false, helo: false, activeSonar: false, notes: 'Neutral tanker; very loud.' },
  { id: 'container', name: 'Container ship', navy: 'Civilian', nation: 'CIV', kind: 'merchant', maxSpeedKt: 20, noiseDb: 166, asw: false, helo: false, activeSonar: false, notes: 'Fast merchant; distinctive blade rate.' },
  { id: 'fishing', name: 'Fishing vessel', navy: 'Civilian', nation: 'CIV', kind: 'fishing', maxSpeedKt: 10, noiseDb: 152, asw: false, helo: false, activeSonar: false, notes: 'Clutter contact; nets and diesel noise.' },
  { id: 'trawler', name: 'Stern trawler', navy: 'Civilian', nation: 'CIV', kind: 'fishing', maxSpeedKt: 11, noiseDb: 154, asw: false, helo: false, activeSonar: false, notes: 'Clutter; may mask quieter contacts.' },
]

export const SURFACE_BY_ID: Record<string, SurfaceClass> = Object.fromEntries(SURFACE.map((s) => [s.id, s]))
