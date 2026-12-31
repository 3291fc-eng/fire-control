export type ThemeId = 'raf' | 'green' | 'amber' | 'ice'
export type Realism = 'assisted' | 'standard' | 'manual'
export type Difficulty = 'training' | 'standard' | 'veteran' | 'elite'
export type Nation =
  | 'US' | 'UK' | 'FR' | 'RU' | 'CN' | 'IN' | 'JP' | 'DE' | 'IT'
  | 'AU' | 'IL' | 'KR' | 'SE' | 'KP' | 'IR' | 'NL' | 'NO' | 'BR' | 'PK' | 'ES' | 'GR' | 'TR'
export type HullType = 'SSBN' | 'SSN' | 'SSGN' | 'SSK' | 'SSK-AIP'
export type Allegiance = 'own' | 'hostile' | 'neutral' | 'unknown'
export type ContactKind =
  | 'submarine' | 'warship' | 'carrier' | 'merchant' | 'fishing'
  | 'helo' | 'mpa' | 'torpedo' | 'missile' | 'decoy' | 'mine' | 'sonobuoy' | 'biologic'
export type WeaponKind = 'torpedo' | 'cruise' | 'asuw' | 'slbm' | 'decoy' | 'asw-torpedo'
export type SeekerType = 'passive' | 'active' | 'wire-passive-active' | 'inertial-gps' | 'wake' | 'none'
export type MineKind = 'moored' | 'bottom' | 'rising'
export type Roe = 'weapons-hold' | 'weapons-tight' | 'weapons-free'
export type TubeState = 'dry' | 'flooding' | 'flooded' | 'equalising' | 'equalised' | 'door-open' | 'empty' | 'hot-run'
export type DisplayId = 'geo' | 'waterfall' | 'lofar' | 'btime' | 'tma' | 'scope' | 'esm' | 'torpedo' | 'missile' | 'strategic'
export type StrategicWarhead = 'inert' | 'single' | 'multiple'
export type StationId = 'sonar' | 'tma' | 'weapons' | 'ship' | 'comms' | 'damage' | 'scope'
export type GameScreen =
  | 'menu' | 'briefing' | 'console' | 'debrief' | 'editor' | 'tutorial'
  | 'glossary' | 'custom' | 'database' | 'live-brief'
export type CasualtyKind = 'fire' | 'flooding' | 'hot-run' | 'scram' | 'none'
export type ObjectiveKind =
  | 'tma-solution' | 'classify' | 'sink' | 'survive' | 'evade-detect'
  | 'transit' | 'launch-drill' | 'snapshot' | 'remain-quiet' | 'avoid-mines'

export interface Platform {
  id: string
  name: string
  navy: string
  nation: Nation
  hull: HullType
  className: string
  maxSpeedKt: number
  quietSpeedKt: number
  maxDepthM: number
  tubes: number
  vls: number
  slbmTubes: number
  noiseQuietDb: number
  noiseFlankDb: number
  sensorQuality: number
  displacementT: number
  crew: number
  defaultLoadout: string[]
  notes: string
  inService: string
}

export interface SurfaceClass {
  id: string
  name: string
  navy: string
  nation: Nation | 'CIV'
  kind: 'warship' | 'carrier' | 'merchant' | 'fishing'
  maxSpeedKt: number
  noiseDb: number
  asw: boolean
  helo: boolean
  activeSonar: boolean
  notes: string
}

export interface WeaponDef {
  id: string
  name: string
  nation: Nation | 'NATO'
  kind: WeaponKind
  speedKt: number
  rangeNm: number
  seeker: SeekerType
  wireGuided: boolean
  notes: string
}

export interface RegionDef {
  id: string
  name: string
  originLat: number
  originLon: number
  widthNm: number
  heightNm: number
  baseDepthM: number
  shelf: boolean
  ice: boolean
  typicalLayerM: number
  description: string
}

export interface Environment {
  seaState: number
  layerDepthM: number
  ambientDb: number
  weather: 'clear' | 'overcast' | 'rain' | 'fog' | 'storm'
  timeOfDay: 'day' | 'night' | 'twilight'
  iceCover: boolean
}

export interface Vec2 {
  x: number
  y: number
}

export interface BearingSample {
  t: number
  bearing: number
  snr: number
}

export interface Track {
  id: string
  number: string
  master: boolean
  contactId: string
  bearings: BearingSample[]
  lastBearing: number
  lastSnr: number
  classification: string
  confidence: number
  lost: boolean
  promotedAt: number | null
}

export interface Solution {
  trackId: string
  rangeNm: number
  courseDeg: number
  speedKt: number
  updatedAt: number
  residuals: number[]
}

export interface Tube {
  index: number
  weaponId: string | null
  state: TubeState
  timer: number
}

export interface WeaponPreset {
  runToEnableYd: number
  searchDepthM: number
  ceilingM: number
  floorM: number
  seeker: 'passive' | 'active' | 'both'
  wireGuide: boolean
  speedMode: 'low' | 'high'
  snapshot: boolean
  gyroAngleDeg: number
  searchPattern: 'straight' | 'snake' | 'circle'
  snakeWidthDeg: number
  depthBiasM: number
  gyroBiasDeg: number
  speedTrimKt: number
  missileProfile: 'sea-skim' | 'cruise'
  missileAltM: number
  missileEnableNm: number
  missileBearingDeg: number
  missileRangeNm: number
  headingBiasDeg: number
  altTrimM: number
}

export interface StrategicConfig {
  missileId: string
  bearingDeg: number
  rangeNm: number
  warhead: StrategicWarhead
  yieldKt: number
  vehicles: number
}

export interface Entity {
  id: string
  name: string
  kind: ContactKind
  allegiance: Allegiance
  platformId: string | null
  x: number
  y: number
  depthM: number
  courseDeg: number
  speedKt: number
  orderedCourse: number
  orderedSpeed: number
  orderedDepth: number
  maxSpeedKt: number
  maxDepthM: number
  noiseQuietDb: number
  noiseFlankDb: number
  sensorQuality: number
  quietSpeedKt: number
  alive: boolean
  detectedByPlayer: boolean
  detectedPlayer: boolean
  aiState: string
  aiTimer: number
  pingTimer: number
  health: number
  signature: string
  bladeRateHz: number
  machineryHz: number[]
  heloParentId: string | null
  weaponDefId: string | null
  targetId: string | null
  wireGuided: boolean
  enabled: boolean
  fuelNm: number
  seeker: 'passive' | 'active' | 'both'
  searchDepthM: number
  ceilingM: number
  floorM: number
  runToEnableNm: number
  travelledNm: number
  mineKind: MineKind | null
  mineArmed: boolean
}

export interface OwnShip {
  platformId: string
  name: string
  x: number
  y: number
  depthM: number
  courseDeg: number
  speedKt: number
  orderedCourse: number
  orderedSpeed: number
  orderedDepth: number
  maxSpeedKt: number
  maxDepthM: number
  tubes: Tube[]
  loadout: string[]
  decoys: number
  health: number
  flooding: number
  fire: number
  reactorOk: boolean
  propulsionOk: boolean
  emergencyBlow: boolean
  mastRaised: boolean
  floatingWire: boolean
  buoyDeployed: boolean
  activeSonar: boolean
  quietMode: boolean
  cavitation: boolean
  grounded: boolean
  underIce: boolean
  slbmReady: boolean
  launchAuthorised: boolean
}

export interface EamMessage {
  id: string
  title: string
  body: string
  authenticator: string
  received: boolean
  authenticated: boolean
  officerA: boolean
  officerB: boolean
  order: 'launch-drill' | 'roe-free' | 'roe-hold' | 'patrol' | 'surface-report'
  atTime: number
}

export interface Casualty {
  kind: CasualtyKind
  severity: number
  startedAt: number
  resolved: boolean
  tubeIndex: number | null
}

export interface LogEntry {
  t: number
  station: string
  text: string
}

export interface HistoryFrame {
  t: number
  ownX: number
  ownY: number
  ownCourse: number
  ownDepth: number
  contacts: { id: string; x: number; y: number; kind: ContactKind; alive: boolean }[]
  weapons: { id: string; x: number; y: number; allegiance: Allegiance }[]
  solutionErrorNm: number | null
}

export interface Objective {
  kind: ObjectiveKind
  label: string
  targetHint?: string
  done: boolean
}

export interface ScriptedEvent {
  atSec: number
  kind: 'eam' | 'casualty' | 'spawn' | 'roe' | 'message'
  payload: string
  fired: boolean
}

export interface DrillDef {
  id: string
  name: string
  summary: string
  briefing: string
  regionId: string
  ownPlatformId: string
  environment: Environment
  roe: Roe
  difficulty: Difficulty
  timeLimitSec: number
  realism: Realism
  contacts: DrillContact[]
  mines: DrillMine[]
  objectives: Objective[]
  events: ScriptedEvent[]
  live: boolean
  custom: boolean
}

export interface DrillContact {
  platformId: string
  kind: ContactKind
  allegiance: Allegiance
  x: number
  y: number
  depthM: number
  courseDeg: number
  speedKt: number
  name?: string
}

export interface DrillMine {
  kind: MineKind
  x: number
  y: number
  depthM: number
}

export interface Settings {
  theme: ThemeId
  realism: Realism
  sound: boolean
  ownPlatformId: string
  loadout: string[]
  layout: 'standard' | 'sonar-focus' | 'weapons-focus'
  difficulty: Difficulty
}

export interface DebriefScore {
  total: number
  detection: number
  classification: number
  solution: number
  weapons: number
  survival: number
  stealth: number
  roe: number
  objectives: number
  notes: string[]
}

export interface SimSnapshot {
  time: number
  paused: boolean
  compression: number
  own: OwnShip
  entities: Entity[]
  tracks: Track[]
  solutions: Solution[]
  selectedTrackId: string | null
  selectedTube: number
  preset: WeaponPreset
  strategic: StrategicConfig
  env: Environment
  regionId: string
  roe: Roe
  logs: LogEntry[]
  eams: EamMessage[]
  casualty: Casualty
  objectives: Objective[]
  history: HistoryFrame[]
  waterfall: number[][]
  lofar: number[][]
  ended: boolean
  outcome: 'none' | 'success' | 'failure' | 'aborted'
  outcomeReason: string
  drill: DrillDef
  realism: Realism
  difficulty: Difficulty
  bathy: Float32Array
  bathyW: number
  bathyH: number
  alerts: string[]
  tutorialStep: number
}
