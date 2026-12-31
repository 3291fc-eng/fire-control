import { PLATFORM_BY_ID } from '../data/platforms'
import { REGION_BY_ID } from '../data/regions'
import { DEFAULT_STRATEGIC_CONFIG, WARHEAD_OPTIONS } from '../data/strategic'
import { SURFACE_BY_ID } from '../data/surface'
import { WEAPON_BY_ID } from '../data/weapons'
import { BATHY_H, BATHY_W, generateBathymetry, sampleDepth } from './bathy'
import {
  approach,
  bearingDeg,
  clamp,
  destPoint,
  gaussian,
  hashString,
  knotsToNmPerSec,
  mulberry32,
  rangeNm,
  turnToward,
  wrap180,
  wrap360,
} from './math'
import { bearingSigma, classifyFromSignature, detectionThreshold, snrFor, sourceLevel } from './sonar'
import { autoSolution, bearingRateDegPerMin, residualsFor, solutionQuality } from './tma'
import type {
  Casualty,
  DrillDef,
  EamMessage,
  Entity,
  HistoryFrame,
  LogEntry,
  OwnShip,
  Settings,
  SimSnapshot,
  Solution,
  StrategicConfig,
  Track,
  Tube,
  WeaponPreset,
} from './types'

const WATERFALL_ROWS = 180
const WATERFALL_BINS = 360
const LOFAR_ROWS = 160
const LOFAR_BINS = 160

function blankEntity(partial: Partial<Entity> & Pick<Entity, 'id' | 'name' | 'kind' | 'allegiance'>): Entity {
  return {
    platformId: null,
    x: 0,
    y: 0,
    depthM: 0,
    courseDeg: 0,
    speedKt: 0,
    orderedCourse: 0,
    orderedSpeed: 0,
    orderedDepth: 0,
    maxSpeedKt: 20,
    maxDepthM: 300,
    noiseQuietDb: 120,
    noiseFlankDb: 145,
    sensorQuality: 1,
    quietSpeedKt: 6,
    alive: true,
    detectedByPlayer: false,
    detectedPlayer: false,
    aiState: 'patrol',
    aiTimer: 0,
    pingTimer: 20,
    health: 100,
    signature: 'unknown',
    bladeRateHz: 8,
    machineryHz: [50, 120],
    heloParentId: null,
    weaponDefId: null,
    targetId: null,
    wireGuided: false,
    enabled: false,
    fuelNm: 0,
    seeker: 'both',
    searchDepthM: 80,
    ceilingM: 20,
    floorM: 200,
    runToEnableNm: 0.6,
    travelledNm: 0,
    mineKind: null,
    mineArmed: false,
    ...partial,
  }
}

export class FireControlSim {
  drill: DrillDef
  settings: Settings
  time = 0
  paused = false
  compression = 1
  own: OwnShip
  entities: Entity[] = []
  tracks: Track[] = []
  solutions: Solution[] = []
  selectedTrackId: string | null = null
  selectedTube = 0
  preset: WeaponPreset = {
    runToEnableYd: 1200,
    searchDepthM: 80,
    ceilingM: 20,
    floorM: 220,
    seeker: 'both',
    wireGuide: true,
    speedMode: 'high',
    snapshot: false,
    gyroAngleDeg: 0,
    searchPattern: 'snake',
    snakeWidthDeg: 30,
    depthBiasM: 0,
    gyroBiasDeg: 0,
    speedTrimKt: 0,
    missileProfile: 'sea-skim',
    missileAltM: 15,
    missileEnableNm: 8,
    missileBearingDeg: 0,
    missileRangeNm: 20,
    headingBiasDeg: 0,
    altTrimM: 0,
  }
  strategic: StrategicConfig = { ...DEFAULT_STRATEGIC_CONFIG }
  logs: LogEntry[] = []
  eams: EamMessage[] = []
  casualty: Casualty = { kind: 'none', severity: 0, startedAt: 0, resolved: true, tubeIndex: null }
  history: HistoryFrame[] = []
  waterfall: number[][] = []
  lofar: number[][] = []
  ended = false
  outcome: SimSnapshot['outcome'] = 'none'
  outcomeReason = ''
  bathy: Float32Array
  alerts: string[] = []
  tutorialStep = 0
  private rng: () => number
  private nextId = 1
  private sierra = 1
  private master = 1
  private ownHist: { t: number; x: number; y: number }[] = []
  private lastHist = -999
  private lastWaterfall = -999
  private detectHold = new Map<string, number>()
  private firedOnNeutral = false
  private quietBroken = false
  private detectedAt: number | null = null
  private launchDone = false
  private hostileShot = false

  constructor(drill: DrillDef, settings: Settings) {
    this.drill = structuredClone(drill)
    this.settings = settings
    this.rng = mulberry32(hashString(drill.id + String(drill.contacts.length) + settings.ownPlatformId))
    this.bathy = generateBathymetry(drill.regionId)
    const plat = PLATFORM_BY_ID[settings.ownPlatformId] ?? PLATFORM_BY_ID[drill.ownPlatformId] ?? PLATFORM_BY_ID.astute
    const loadout = settings.loadout.length ? settings.loadout : plat.defaultLoadout
    const tubes: Tube[] = Array.from({ length: plat.tubes }, (_, i) => ({
      index: i,
      weaponId: loadout[i % loadout.length] ?? 'spearfish',
      state: 'dry',
      timer: 0,
    }))
    this.own = {
      platformId: plat.id,
      name: plat.name,
      x: 0,
      y: -8,
      depthM: drill.environment.iceCover ? 80 : 60,
      courseDeg: 0,
      speedKt: 6,
      orderedCourse: 0,
      orderedSpeed: 6,
      orderedDepth: drill.environment.iceCover ? 80 : 60,
      maxSpeedKt: plat.maxSpeedKt,
      maxDepthM: plat.maxDepthM,
      tubes,
      loadout,
      decoys: 6,
      health: 100,
      flooding: 0,
      fire: 0,
      reactorOk: true,
      propulsionOk: true,
      emergencyBlow: false,
      mastRaised: false,
      floatingWire: false,
      buoyDeployed: false,
      activeSonar: false,
      quietMode: false,
      cavitation: false,
      grounded: false,
      underIce: drill.environment.iceCover,
      slbmReady: plat.slbmTubes > 0,
      launchAuthorised: false,
    }
    this.waterfall = []
    this.lofar = []
    this.spawnDrill()
    this.log('Control', `${plat.name} manned and ready. Depth ${this.own.depthM.toFixed(0)} metres.`)
    this.log('Sonar', 'Broadband watch set. Report new contacts.')
    this.log('Weps', 'Tubes loaded. Outer doors shut.')
  }

  snapshot(): SimSnapshot {
    return {
      time: this.time,
      paused: this.paused,
      compression: this.compression,
      own: structuredClone(this.own),
      entities: structuredClone(this.entities),
      tracks: structuredClone(this.tracks),
      solutions: structuredClone(this.solutions),
      selectedTrackId: this.selectedTrackId,
      selectedTube: this.selectedTube,
      preset: { ...this.preset },
      strategic: { ...this.strategic },
      env: { ...this.drill.environment },
      regionId: this.drill.regionId,
      roe: this.drill.roe,
      logs: this.logs.slice(-80),
      eams: structuredClone(this.eams),
      casualty: { ...this.casualty },
      objectives: structuredClone(this.drill.objectives),
      history: this.history.slice(),
      waterfall: this.waterfall.map((r) => r.slice()),
      lofar: this.lofar.map((r) => r.slice()),
      ended: this.ended,
      outcome: this.outcome,
      outcomeReason: this.outcomeReason,
      drill: structuredClone(this.drill),
      realism: this.settings.realism,
      difficulty: this.settings.difficulty,
      bathy: this.bathy,
      bathyW: BATHY_W,
      bathyH: BATHY_H,
      alerts: this.alerts.slice(-8),
      tutorialStep: this.tutorialStep,
    }
  }

  tick(dtRealSec: number): void {
    if (this.paused || this.ended) return
    const steps = Math.max(1, Math.min(12, Math.round(this.compression)))
    const dt = (dtRealSec * this.compression) / steps
    for (let i = 0; i < steps; i++) this.step(dt)
  }

  setPaused(p: boolean): void {
    this.paused = p
    this.log('Control', p ? 'Time frozen.' : 'Time running.')
  }

  setCompression(n: number): void {
    this.compression = clamp(n, 1, 60)
  }

  orderCourse(deg: number): void {
    this.own.orderedCourse = wrap360(deg)
    this.log('Control', `Steer ${this.own.orderedCourse.toFixed(0)}.`)
  }

  orderSpeed(kt: number): void {
    this.own.orderedSpeed = clamp(kt, 0, this.own.maxSpeedKt)
    if (this.own.orderedSpeed > 12) this.quietBroken = true
    this.log('Control', `Make ${this.own.orderedSpeed.toFixed(0)} knots.`)
  }

  orderDepth(m: number): void {
    const iceMin = this.drill.environment.iceCover ? 25 : 8
    this.own.orderedDepth = clamp(m, iceMin, this.own.maxDepthM)
    this.log('Control', `Make depth ${this.own.orderedDepth.toFixed(0)} metres.`)
  }

  setQuiet(on: boolean): void {
    this.own.quietMode = on
    if (on && this.own.orderedSpeed > 8) this.own.orderedSpeed = 6
    this.log('Control', on ? 'Quiet state.' : 'Quiet state relaxed.')
  }

  raiseMast(on: boolean): void {
    if (on && this.own.depthM > 22) {
      this.alert('Come to periscope depth before raising masts.')
      return
    }
    this.own.mastRaised = on
    this.log('Control', on ? 'Masts raised.' : 'Masts housed.')
  }

  deployWire(on: boolean): void {
    this.own.floatingWire = on
    this.log('Comms', on ? 'Floating wire streamed.' : 'Floating wire recovered.')
  }

  deployBuoy(): void {
    this.own.buoyDeployed = true
    this.log('Comms', 'Communications buoy released.')
  }

  pingActive(): void {
    this.own.activeSonar = true
    this.log('Sonar', 'Active ping.')
    for (const e of this.entities) {
      if (!e.alive) continue
      const r = rangeNm(this.own.x, this.own.y, e.x, e.y)
      if (r < 12) e.detectedPlayer = true
    }
    setTimeout(() => {
      this.own.activeSonar = false
    }, 400)
  }

  selectTrack(id: string): void {
    this.selectedTrackId = id
  }

  promoteMaster(id: string): void {
    const tr = this.tracks.find((t) => t.id === id)
    if (!tr || tr.master) return
    tr.master = true
    tr.number = `M${this.master++}`
    tr.promotedAt = this.time
    this.log('FC', `${tr.number} designated master.`)
  }

  classifyTrack(id: string, label: string): void {
    const tr = this.tracks.find((t) => t.id === id)
    if (!tr) return
    tr.classification = label
    tr.confidence = Math.max(tr.confidence, 0.7)
    this.log('Sonar', `${tr.number} classified ${label}.`)
  }

  setSolution(trackId: string, range: number, course: number, speed: number): void {
    const tr = this.tracks.find((t) => t.id === trackId)
    if (!tr) return
    const sol: Solution = {
      trackId,
      rangeNm: clamp(range, 0.2, 80),
      courseDeg: wrap360(course),
      speedKt: clamp(speed, 0, 40),
      updatedAt: this.time,
      residuals: [],
    }
    const origin = destPoint(this.own.x, this.own.y, tr.lastBearing, sol.rangeNm)
    sol.residuals = residualsFor(tr.bearings, (t) => this.ownAt(t), { x: origin.x, y: origin.y, t: this.time }, sol)
    this.solutions = this.solutions.filter((s) => s.trackId !== trackId).concat(sol)
    this.log('FC', `Solution ${tr.number}: ${sol.rangeNm.toFixed(1)} nm, course ${sol.courseDeg.toFixed(0)}, ${sol.speedKt.toFixed(1)} kt.`)
  }

  autoTma(trackId: string): string {
    if (this.settings.realism === 'manual') return 'Manual TMA only.'
    const tr = this.tracks.find((t) => t.id === trackId)
    if (!tr) return 'No track.'
    const fit = autoSolution(this.own, tr.bearings, (t) => this.ownAt(t))
    if (!fit) return 'Insufficient bearings. Manoeuvre and hold the contact.'
    this.setSolution(trackId, fit.rangeNm, fit.courseDeg, fit.speedKt)
    return `Auto solution ${fit.rangeNm.toFixed(1)} nm / ${fit.courseDeg.toFixed(0)}° / ${fit.speedKt.toFixed(1)} kt.`
  }

  selectTube(i: number): void {
    this.selectedTube = clamp(i, 0, this.own.tubes.length - 1)
  }

  loadTube(i: number, weaponId: string): void {
    const tube = this.own.tubes[i]
    if (!tube || tube.state !== 'dry' && tube.state !== 'empty') return
    tube.weaponId = weaponId
    tube.state = 'dry'
    this.log('Weps', `Tube ${i + 1} loaded ${WEAPON_BY_ID[weaponId]?.name ?? weaponId}.`)
  }

  floodTube(i: number): void {
    const tube = this.own.tubes[i]
    if (!tube || (tube.state !== 'dry' && tube.state !== 'empty')) return
    tube.state = 'flooding'
    tube.timer = 8
    this.log('Weps', `Flooding tube ${i + 1}.`)
  }

  equaliseTube(i: number): void {
    const tube = this.own.tubes[i]
    if (!tube || tube.state !== 'flooded') return
    tube.state = 'equalising'
    tube.timer = 5
    this.log('Weps', `Equalising tube ${i + 1}.`)
  }

  openDoor(i: number): void {
    const tube = this.own.tubes[i]
    if (!tube || tube.state !== 'equalised') return
    tube.state = 'door-open'
    this.log('Weps', `Outer door ${i + 1} open.`)
  }

  shutDoor(i: number): void {
    const tube = this.own.tubes[i]
    if (!tube) return
    if (tube.state === 'door-open' || tube.state === 'hot-run') {
      tube.state = tube.weaponId ? 'equalised' : 'empty'
      this.log('Weps', `Outer door ${i + 1} shut.`)
    }
  }

  setPreset(p: Partial<WeaponPreset>): void {
    this.preset = { ...this.preset, ...p }
  }

  setStrategicConfig(p: Partial<StrategicConfig>): void {
    this.strategic = { ...this.strategic, ...p }
  }

  launchStrategic(): string {
    if (!this.own.slbmReady) return 'No strategic missiles embarked.'
    if (!this.own.launchAuthorised) return 'Launch not authorised. Authenticate a launch EAM as both officers.'
    if (this.own.depthM > 60 || this.own.depthM < 30) return 'Come to launch depth, 30 to 60 metres.'
    const cfg = this.strategic
    const def = WEAPON_BY_ID[cfg.missileId]
    if (!def || def.kind !== 'slbm') return 'Select a strategic missile.'
    const vehicles = cfg.warhead === 'multiple' ? Math.min(8, Math.max(2, Math.round(cfg.vehicles))) : 1
    const rangeNm = cfg.rangeNm > 0 ? Math.min(def.rangeNm, cfg.rangeNm) : def.rangeNm
    for (let v = 0; v < vehicles; v += 1) {
      const bearing = wrap360(cfg.bearingDeg + (v - (vehicles - 1) / 2) * 1.5)
      this.entities.push(blankEntity({
        id: `wpn-${this.nextId++}`,
        name: def.name,
        kind: 'missile',
        allegiance: 'own',
        x: this.own.x,
        y: this.own.y,
        depthM: this.own.depthM,
        courseDeg: bearing,
        speedKt: def.speedKt,
        orderedCourse: bearing,
        orderedSpeed: def.speedKt,
        weaponDefId: def.id,
        enabled: true,
        fuelNm: rangeNm,
        runToEnableNm: 0,
        noiseQuietDb: 150,
        noiseFlankDb: 158,
        quietSpeedKt: 20,
      }))
    }
    this.launchDone = true
    const warhead = WARHEAD_OPTIONS.find((w) => w.id === cfg.warhead)?.label ?? cfg.warhead
    this.log('Weps', `Strategic launch: ${def.name}, ${vehicles} vehicle(s), bearing ${cfg.bearingDeg.toFixed(0)}°, range ${rangeNm.toFixed(0)} nm, ${warhead}${cfg.warhead === 'inert' ? '' : `, ${cfg.yieldKt} kt notional`}.`)
    this.alert('Strategic launch sequence complete.')
    this.markObjective('launch-drill')
    return 'Launch sequence complete.'
  }

  fireTube(i: number): string {
    if (this.drill.roe === 'weapons-hold' && !this.preset.snapshot) {
      return 'Weapons hold. Fire not authorised.'
    }
    const tube = this.own.tubes[i]
    if (!tube || tube.state !== 'door-open' || !tube.weaponId) return 'Tube not ready.'
    const def = WEAPON_BY_ID[tube.weaponId]
    if (!def) return 'Unknown weapon.'
    if (def.kind === 'slbm') return 'Use the launch panel for strategic weapons.'
    const track = this.tracks.find((t) => t.id === this.selectedTrackId)
    const sol = this.solutions.find((s) => s.trackId === this.selectedTrackId)
    let aim = this.own.courseDeg
    let targetId: string | null = null
    if (sol && track) {
      const origin = destPoint(this.own.x, this.own.y, track.lastBearing, sol.rangeNm)
      const lead = destPoint(origin.x, origin.y, sol.courseDeg, (sol.speedKt * (sol.rangeNm / Math.max(20, def.speedKt))) )
      aim = bearingDeg(this.own.x, this.own.y, lead.x, lead.y)
      targetId = track.contactId
    } else if (track) {
      aim = track.lastBearing
      targetId = track.contactId
    }
    if (this.drill.roe === 'weapons-tight' && track) {
      const tgt = this.entities.find((e) => e.id === track.contactId)
      if (tgt && tgt.allegiance === 'neutral') {
        this.firedOnNeutral = true
        this.alert('ROE breach: weapon released against a neutral.')
      }
      if (tgt && tgt.allegiance !== 'hostile' && trClassUnknown(track)) {
        return 'Weapons tight: classify the contact before firing.'
      }
    }
    const isMissile = def.kind === 'cruise' || def.kind === 'asuw'
    if (isMissile && this.preset.missileRangeNm > 0) {
      aim = wrap360(this.preset.missileBearingDeg + this.preset.headingBiasDeg)
    } else {
      aim = wrap360(aim + this.preset.gyroBiasDeg + this.preset.gyroAngleDeg)
    }
    const speed = (this.preset.speedMode === 'high' ? def.speedKt : def.speedKt * 0.7) + (isMissile ? 0 : this.preset.speedTrimKt)
    const w = blankEntity({
      id: `wpn-${this.nextId++}`,
      name: def.name,
      kind: def.kind === 'torpedo' || def.kind === 'asw-torpedo' ? 'torpedo' : 'missile',
      allegiance: 'own',
      x: this.own.x,
      y: this.own.y,
      depthM: isMissile ? Math.max(5, this.preset.missileAltM + this.preset.altTrimM) : this.own.depthM,
      courseDeg: aim,
      speedKt: Math.max(5, speed),
      orderedCourse: aim,
      orderedSpeed: Math.max(5, speed),
      weaponDefId: def.id,
      targetId,
      wireGuided: def.wireGuided && this.preset.wireGuide,
      enabled: this.preset.snapshot,
      fuelNm: isMissile ? Math.min(def.rangeNm, Math.max(1, this.preset.missileRangeNm || def.rangeNm)) : def.rangeNm,
      seeker: this.preset.seeker,
      searchDepthM: this.preset.searchDepthM + this.preset.depthBiasM,
      ceilingM: this.preset.ceilingM,
      floorM: this.preset.floorM,
      runToEnableNm: this.preset.snapshot ? 0.15 : (isMissile ? this.preset.missileEnableNm : this.preset.runToEnableYd / 2000),
      noiseQuietDb: 150,
      noiseFlankDb: 158,
      quietSpeedKt: 20,
    })
    this.entities.push(w)
    tube.weaponId = null
    tube.state = 'empty'
    this.log('Weps', `${def.name} away, tube ${i + 1}, bearing ${aim.toFixed(0)}.`)
    this.alert('Weapon in the water.')
    return 'Fired.'
  }

  cutWire(): void {
    for (const e of this.entities) {
      if (e.kind === 'torpedo' && e.allegiance === 'own') e.wireGuided = false
    }
    this.log('Weps', 'Guide wire cut.')
  }

  steerWeapon(courseDeg: number): void {
    for (const e of this.entities) {
      if (e.kind === 'torpedo' && e.allegiance === 'own' && e.wireGuided && e.alive) {
        e.orderedCourse = wrap360(courseDeg)
      }
    }
  }

  launchDecoy(): void {
    if (this.own.decoys <= 0) {
      this.alert('No decoys remaining.')
      return
    }
    this.own.decoys -= 1
    this.entities.push(blankEntity({
      id: `decoy-${this.nextId++}`,
      name: 'Decoy',
      kind: 'decoy',
      allegiance: 'own',
      x: this.own.x,
      y: this.own.y,
      depthM: this.own.depthM,
      courseDeg: wrap360(this.own.courseDeg + 180),
      speedKt: 6,
      orderedCourse: wrap360(this.own.courseDeg + 180),
      orderedSpeed: 6,
      noiseQuietDb: 155,
      noiseFlankDb: 160,
      fuelNm: 2,
    }))
    this.log('Weps', 'Decoy launched.')
  }

  emergencyDeep(): void {
    this.orderDepth(Math.min(this.own.maxDepthM - 10, this.own.depthM + 80))
    this.orderSpeed(Math.min(this.own.maxSpeedKt, 18))
    this.log('Control', 'Emergency deep.')
  }

  emergencyBlow(): void {
    this.own.emergencyBlow = true
    this.own.orderedDepth = this.drill.environment.iceCover ? 25 : 12
    this.own.orderedSpeed = 8
    this.log('Control', 'Emergency blow.')
    this.alert('Emergency blow. Boat going shallow.')
  }

  damageAction(action: string): void {
    if (this.casualty.kind === 'none' || this.casualty.resolved) return
    if (action === 'fight-fire' && this.casualty.kind === 'fire') {
      this.own.fire = Math.max(0, this.own.fire - 35)
      this.casualty.severity -= 40
    } else if (action === 'isolate-flood' && this.casualty.kind === 'flooding') {
      this.own.flooding = Math.max(0, this.own.flooding - 30)
      this.casualty.severity -= 40
    } else if (action === 'shut-door' && this.casualty.kind === 'hot-run') {
      if (this.casualty.tubeIndex !== null) this.shutDoor(this.casualty.tubeIndex)
      this.casualty.severity = 0
    } else if (action === 'recover-scram' && this.casualty.kind === 'scram') {
      this.own.reactorOk = true
      this.own.propulsionOk = true
      this.casualty.severity = 0
    } else {
      this.casualty.severity -= 10
    }
    if (this.casualty.severity <= 0) {
      this.casualty.resolved = true
      this.casualty.kind = 'none'
      this.log('DC', 'Casualty under control.')
    } else {
      this.log('DC', `Damage control: ${action}.`)
    }
  }

  authenticateEam(id: string, officer: 'A' | 'B', code: string): string {
    const msg = this.eams.find((e) => e.id === id)
    if (!msg || !msg.received) return 'No message.'
    if (code.trim().toUpperCase() !== msg.authenticator) return 'Authenticator rejected.'
    if (officer === 'A') msg.officerA = true
    else msg.officerB = true
    if (msg.officerA && msg.officerB) {
      msg.authenticated = true
      if (msg.order === 'launch-drill') this.own.launchAuthorised = true
      if (msg.order === 'roe-free') this.drill.roe = 'weapons-free'
      if (msg.order === 'roe-hold') this.drill.roe = 'weapons-hold'
      this.log('Comms', `${msg.title} authenticated.`)
      return 'Authenticated.'
    }
    this.log('Comms', `Officer ${officer} authenticated.`)
    return 'First authentication accepted. Second officer required.'
  }

  launchDrill(): string {
    if (!this.own.slbmReady) return 'No strategic missiles embarked.'
    if (!this.own.launchAuthorised) return 'Launch not authorised.'
    if (this.own.depthM > 60 || this.own.depthM < 30) return 'Come to launch depth, 30 to 60 metres.'
    this.launchDone = true
    this.log('Weps', 'Strategic launch sequence complete.')
    this.markObjective('launch-drill')
    return 'Launch sequence complete.'
  }

  abort(): void {
    this.ended = true
    this.outcome = 'aborted'
    this.outcomeReason = 'Exercise terminated by the operator.'
  }

  serialize(): string {
    return JSON.stringify({
      drill: this.drill,
      settings: this.settings,
      time: this.time,
      own: this.own,
      entities: this.entities,
      tracks: this.tracks,
      solutions: this.solutions,
      logs: this.logs,
      eams: this.eams,
      casualty: this.casualty,
      history: this.history,
      ended: this.ended,
      outcome: this.outcome,
      outcomeReason: this.outcomeReason,
    })
  }

  private spawnDrill(): void {
    for (const c of this.drill.contacts) {
      this.entities.push(this.makeContact(c.platformId, c.kind, c.allegiance, c.x, c.y, c.depthM, c.courseDeg, c.speedKt, c.name))
      if (c.kind === 'carrier') {
        this.entities.push(this.makeContact('burke', 'warship', c.allegiance, c.x + 4, c.y - 3, 0, c.courseDeg, c.speedKt, 'Screen destroyer'))
        this.entities.push(this.makeContact('type23', 'warship', c.allegiance, c.x - 5, c.y + 2, 0, c.courseDeg, c.speedKt, 'Screen frigate'))
      }
    }
    for (const m of this.drill.mines) {
      this.entities.push(blankEntity({
        id: `mine-${this.nextId++}`,
        name: `${m.kind} mine`,
        kind: 'mine',
        allegiance: 'hostile',
        x: m.x,
        y: m.y,
        depthM: m.kind === 'bottom' ? sampleDepth(this.bathy, this.drill.regionId, m.x, m.y) - 2 : m.depthM,
        mineKind: m.kind,
        mineArmed: true,
        noiseQuietDb: 70,
        noiseFlankDb: 80,
        speedKt: 0,
      }))
    }
    if (this.drill.id === 'snapshot') {
      // hostile will fire via scripted event
    }
  }

  private makeContact(
    platformId: string,
    kind: Entity['kind'],
    allegiance: Entity['allegiance'],
    x: number,
    y: number,
    depthM: number,
    courseDeg: number,
    speedKt: number,
    name?: string,
  ): Entity {
    const plat = PLATFORM_BY_ID[platformId]
    const surf = SURFACE_BY_ID[platformId]
    const id = `c-${this.nextId++}`
    if (plat) {
      return blankEntity({
        id,
        name: name ?? plat.name,
        kind: 'submarine',
        allegiance,
        platformId,
        x, y, depthM, courseDeg, speedKt,
        orderedCourse: courseDeg,
        orderedSpeed: speedKt,
        orderedDepth: depthM,
        maxSpeedKt: plat.maxSpeedKt,
        maxDepthM: plat.maxDepthM,
        noiseQuietDb: plat.noiseQuietDb,
        noiseFlankDb: plat.noiseFlankDb,
        sensorQuality: plat.sensorQuality,
        quietSpeedKt: plat.quietSpeedKt,
        signature: plat.hull,
        bladeRateHz: 6 + (hashString(id) % 7),
        machineryHz: [48 + (hashString(id) % 20), 110 + (hashString(id) % 40)],
      })
    }
    const noise = surf?.noiseDb ?? 150
    return blankEntity({
      id,
      name: name ?? surf?.name ?? platformId,
      kind,
      allegiance,
      platformId,
      x, y,
      depthM: 0,
      courseDeg, speedKt,
      orderedCourse: courseDeg,
      orderedSpeed: speedKt,
      orderedDepth: 0,
      maxSpeedKt: surf?.maxSpeedKt ?? 16,
      maxDepthM: 0,
      noiseQuietDb: noise - 8,
      noiseFlankDb: noise,
      sensorQuality: surf?.asw ? 1 : 0.4,
      quietSpeedKt: 8,
      signature: surf?.kind ?? kind,
      bladeRateHz: kind === 'merchant' ? 4 + (hashString(id) % 4) : 10,
      machineryHz: [60, 120, 180],
    })
  }

  private step(dt: number): void {
    this.time += dt
    this.moveOwn(dt)
    this.moveEntities(dt)
    this.updateTubes(dt)
    this.updateSensors(dt)
    this.updateWeapons(dt)
    this.updateMines()
    this.updateAi(dt)
    this.updateCasualty(dt)
    this.fireEvents()
    this.checkObjectives()
    this.recordHistory()
    if (this.time - this.lastWaterfall >= 1.2) {
      this.pushDisplays()
      this.lastWaterfall = this.time
    }
    if (this.time >= this.drill.timeLimitSec) {
      this.finish(this.allObjectivesDone() ? 'success' : 'failure', this.allObjectivesDone() ? 'Time complete. Objectives met.' : 'Time expired.')
    }
    if (this.own.health <= 0) this.finish('failure', 'Own ship lost.')
    if (this.firedOnNeutral && this.drill.roe !== 'weapons-free') {
      this.alert('ROE: neutral shipping engaged.')
    }
  }

  private moveOwn(dt: number): void {
    const turnRate = 1.6 + this.own.speedKt * 0.04
    this.own.courseDeg = turnToward(this.own.courseDeg, this.own.orderedCourse, turnRate * dt)
    const accel = this.own.propulsionOk ? 0.18 : 0.05
    this.own.speedKt = approach(this.own.speedKt, this.own.propulsionOk ? this.own.orderedSpeed : Math.min(this.own.orderedSpeed, 4), accel * dt)
    const dive = this.own.emergencyBlow ? 4.5 : 1.8
    this.own.depthM = approach(this.own.depthM, this.own.orderedDepth, dive * dt)
    if (this.own.emergencyBlow && this.own.depthM <= this.own.orderedDepth + 1) this.own.emergencyBlow = false
    const dist = knotsToNmPerSec(this.own.speedKt) * dt
    const p = destPoint(this.own.x, this.own.y, this.own.courseDeg, dist)
    this.own.x = p.x
    this.own.y = p.y
    const seabed = sampleDepth(this.bathy, this.drill.regionId, this.own.x, this.own.y)
    if (this.own.depthM > seabed - 8) {
      this.own.grounded = true
      this.own.health -= 8 * dt
      this.own.depthM = Math.max(8, seabed - 10)
      this.alert('Grounding. Reduce depth.')
    } else this.own.grounded = false
    if (this.drill.environment.iceCover && this.own.depthM < 22) {
      this.own.health -= 4 * dt
      this.alert('Ice keel strike risk.')
    }
    this.own.cavitation = this.own.speedKt > 16 && this.own.depthM < 50
    if (this.own.mastRaised && this.own.depthM > 22) this.own.mastRaised = false
    this.ownHist.push({ t: this.time, x: this.own.x, y: this.own.y })
    if (this.ownHist.length > 4000) this.ownHist.shift()
  }

  private moveEntities(dt: number): void {
    for (const e of this.entities) {
      if (!e.alive) continue
      if (e.kind === 'mine' || e.kind === 'sonobuoy') continue
      const turn = e.kind === 'torpedo' ? 8 : e.kind === 'helo' ? 12 : 1.4
      e.courseDeg = turnToward(e.courseDeg, e.orderedCourse, turn * dt)
      e.speedKt = approach(e.speedKt, e.orderedSpeed, (e.kind === 'torpedo' ? 4 : 0.2) * dt)
      if (e.kind === 'submarine') e.depthM = approach(e.depthM, e.orderedDepth, 1.2 * dt)
      const p = destPoint(e.x, e.y, e.courseDeg, knotsToNmPerSec(e.speedKt) * dt)
      e.x = p.x
      e.y = p.y
      if (e.kind === 'torpedo' || e.kind === 'missile' || e.kind === 'decoy') {
        e.travelledNm += knotsToNmPerSec(e.speedKt) * dt
        if (e.travelledNm > e.fuelNm) e.alive = false
      }
    }
  }

  private updateTubes(dt: number): void {
    for (const tube of this.own.tubes) {
      if (tube.timer > 0) {
        tube.timer -= dt
        if (tube.timer <= 0) {
          if (tube.state === 'flooding') tube.state = 'flooded'
          if (tube.state === 'equalising') tube.state = 'equalised'
        }
      }
    }
  }

  private updateSensors(dt: number): void {
    const plat = PLATFORM_BY_ID[this.own.platformId]
    const q = plat?.sensorQuality ?? 1
    const thresh = detectionThreshold(this.settings.realism, this.settings.difficulty)
    const seabed = sampleDepth(this.bathy, this.drill.regionId, this.own.x, this.own.y)
    for (const e of this.entities) {
      if (!e.alive || e.allegiance === 'own') continue
      const r = rangeNm(this.own.x, this.own.y, e.x, e.y)
      let snr = snrFor(this.own, e, r, this.drill.environment, seabed, q)
      if (this.own.activeSonar && r < 10) snr += 12
      if (this.own.mastRaised && (e.kind === 'warship' || e.kind === 'carrier' || e.kind === 'merchant' || e.kind === 'fishing') && r < 8) snr += 10
      const hold = (this.detectHold.get(e.id) ?? 0) + (snr > thresh ? dt : -dt * 0.6)
      this.detectHold.set(e.id, clamp(hold, 0, 12))
      if (hold > 2.5) {
        e.detectedByPlayer = true
        this.ensureTrack(e, snr)
      }
      const tr = this.tracks.find((t) => t.contactId === e.id)
      if (tr && snr > thresh - 2) {
        const brg = wrap360(bearingDeg(this.own.x, this.own.y, e.x, e.y) + gaussian(this.rng) * bearingSigma(snr, this.settings.realism))
        tr.lastBearing = brg
        tr.lastSnr = snr
        tr.lost = false
        if (tr.bearings.length === 0 || this.time - tr.bearings[tr.bearings.length - 1].t >= 2) {
          tr.bearings.push({ t: this.time, bearing: brg, snr })
          if (tr.bearings.length > 180) tr.bearings.shift()
        }
        const cls = classifyFromSignature(e.kind, snr)
        if (tr.classification === 'Unknown' || tr.confidence < cls.confidence) {
          tr.classification = cls.label
          tr.confidence = cls.confidence
        }
      } else if (tr && hold <= 0.2) {
        tr.lost = true
      }
    }
    for (const sol of this.solutions) {
      const tr = this.tracks.find((t) => t.id === sol.trackId)
      if (!tr) continue
      const origin = destPoint(this.ownAt(sol.updatedAt).x, this.ownAt(sol.updatedAt).y, tr.bearings.find((b) => b.t >= sol.updatedAt)?.bearing ?? tr.lastBearing, sol.rangeNm)
      sol.residuals = residualsFor(tr.bearings, (t) => this.ownAt(t), { x: origin.x, y: origin.y, t: sol.updatedAt }, sol)
    }
  }

  private ensureTrack(e: Entity, snr: number): void {
    if (this.tracks.some((t) => t.contactId === e.id)) return
    const id = `trk-${e.id}`
    const number = `S${this.sierra++}`
    this.tracks.push({
      id,
      number,
      master: false,
      contactId: e.id,
      bearings: [],
      lastBearing: bearingDeg(this.own.x, this.own.y, e.x, e.y),
      lastSnr: snr,
      classification: 'Unknown',
      confidence: 0.2,
      lost: false,
      promotedAt: null,
    })
    if (!this.selectedTrackId) this.selectedTrackId = id
    this.log('Sonar', `New contact ${number}, bearing ${bearingDeg(this.own.x, this.own.y, e.x, e.y).toFixed(0)}.`)
    this.alert(`New contact ${number}`)
  }

  private updateWeapons(dt: number): void {
    void dt
    for (const w of this.entities) {
      if (!w.alive || (w.kind !== 'torpedo' && w.kind !== 'missile')) continue
      if (w.kind === 'torpedo' && w.travelledNm >= w.runToEnableNm) w.enabled = true
      if (w.kind === 'missile') {
        const tgt = this.entities.find((e) => e.id === w.targetId && e.alive)
        if (tgt) w.orderedCourse = bearingDeg(w.x, w.y, tgt.x, tgt.y)
        if (tgt && rangeNm(w.x, w.y, tgt.x, tgt.y) < 0.15) this.applyHit(w, tgt)
        continue
      }
      if (!w.enabled) continue
      const candidates = this.entities.filter((e) => e.alive && e.id !== w.id && e.allegiance !== w.allegiance && e.kind !== 'mine' && e.kind !== 'sonobuoy')
      if (w.allegiance === 'hostile') {
        candidates.push()
      }
      let best: Entity | null = null
      let bestR = 2.2
      const huntOwn = w.allegiance === 'hostile'
      if (huntOwn) {
        const decoy = this.entities.find((e) => e.alive && e.kind === 'decoy' && rangeNm(w.x, w.y, e.x, e.y) < 1.6)
        if (decoy && this.rng() < 0.55) best = decoy
        else if (rangeNm(w.x, w.y, this.own.x, this.own.y) < 2.4) {
          const brg = bearingDeg(w.x, w.y, this.own.x, this.own.y)
          if (Math.abs(wrap180(brg - w.courseDeg)) < 50) {
            w.orderedCourse = brg
            w.depthM = approach(w.depthM, this.own.depthM, 2)
            if (rangeNm(w.x, w.y, this.own.x, this.own.y) < 0.08) {
              w.alive = false
              this.own.health -= 55
              this.startCasualty(this.rng() < 0.5 ? 'flooding' : 'fire')
              this.alert('Hit on own ship.')
              this.log('DC', 'Weapon impact. Damage control parties close up.')
            }
          }
        }
      }
      for (const e of candidates) {
        if (e.kind === 'torpedo' || e.kind === 'missile') continue
        const r = rangeNm(w.x, w.y, e.x, e.y)
        const brg = bearingDeg(w.x, w.y, e.x, e.y)
        if (r < bestR && Math.abs(wrap180(brg - w.courseDeg)) < 55) {
          best = e
          bestR = r
        }
      }
      if (best && w.allegiance === 'own') {
        w.orderedCourse = bearingDeg(w.x, w.y, best.x, best.y)
        w.depthM = approach(w.depthM, best.depthM || w.searchDepthM, 2)
        if (bestR < 0.08) this.applyHit(w, best)
      } else if (w.allegiance === 'own' && !w.wireGuided) {
        w.orderedCourse = wrap360(w.courseDeg + Math.sin(this.time / 8) * 8)
      }
    }
  }

  private applyHit(w: Entity, tgt: Entity): void {
    w.alive = false
    tgt.health -= tgt.kind === 'merchant' || tgt.kind === 'fishing' ? 80 : 60
    if (tgt.health <= 0) {
      tgt.alive = false
      this.log('FC', `${tgt.name} destroyed.`)
      if (tgt.allegiance === 'hostile') this.markObjective('sink')
      if (tgt.allegiance === 'neutral') this.firedOnNeutral = true
    } else {
      this.log('FC', `${tgt.name} damaged.`)
    }
  }

  private updateMines(): void {
    for (const m of this.entities) {
      if (!m.alive || m.kind !== 'mine' || !m.mineArmed) continue
      const r = rangeNm(this.own.x, this.own.y, m.x, m.y)
      const dz = Math.abs(this.own.depthM - m.depthM)
      const trigger = m.mineKind === 'bottom' ? r < 0.12 && this.own.depthM > sampleDepth(this.bathy, this.drill.regionId, this.own.x, this.own.y) - 25
        : m.mineKind === 'rising' ? r < 0.35
        : r < 0.1 && dz < 18
      if (r < 0.8) {
        const seabed = sampleDepth(this.bathy, this.drill.regionId, m.x, m.y)
        const snr = snrFor(this.own, m, r, this.drill.environment, seabed, 1)
        if (snr > 1) this.ensureTrack(m, snr)
      }
      if (trigger) {
        m.alive = false
        if (m.mineKind === 'rising') {
          this.spawnHostileTorpedo(m.x, m.y, m.depthM, this.own.x, this.own.y)
          this.alert('Rising mine launched a weapon.')
        } else {
          this.own.health -= 40
          this.startCasualty('flooding')
          this.alert('Mine strike.')
        }
      }
    }
  }

  private updateAi(dt: number): void {
    const seabed = sampleDepth(this.bathy, this.drill.regionId, this.own.x, this.own.y)
    for (const e of this.entities) {
      if (!e.alive) continue
      e.aiTimer -= dt
      e.pingTimer -= dt
      if (e.kind === 'submarine' && e.allegiance === 'hostile') {
        const r = rangeNm(e.x, e.y, this.own.x, this.own.y)
        const fakeOwn = { ...this.own, speedKt: e.speedKt, depthM: e.depthM, cavitation: false, emergencyBlow: false }
        const snr = snrFor(fakeOwn, blankEntity({
          id: 'own', name: 'own', kind: 'submarine', allegiance: 'own',
          speedKt: this.own.speedKt, depthM: this.own.depthM,
          noiseQuietDb: PLATFORM_BY_ID[this.own.platformId]?.noiseQuietDb ?? 112,
          noiseFlankDb: PLATFORM_BY_ID[this.own.platformId]?.noiseFlankDb ?? 136,
          quietSpeedKt: PLATFORM_BY_ID[this.own.platformId]?.quietSpeedKt ?? 6,
        }), r, this.drill.environment, seabed, e.sensorQuality)
        if (snr > 1 || this.own.activeSonar || this.own.cavitation) {
          if (!e.detectedPlayer) {
            e.detectedPlayer = true
            this.detectedAt = this.time
            this.alert('Counter-detection possible.')
          }
        }
        if (e.detectedPlayer && this.drill.roe !== 'weapons-hold' && e.aiState !== 'evade') {
          e.aiState = 'attack'
        }
        if (e.aiState === 'attack' && e.aiTimer <= 0 && r < 10) {
          this.spawnHostileTorpedo(e.x, e.y, e.depthM, this.own.x, this.own.y)
          e.aiTimer = 90
          e.orderedCourse = wrap360(bearingDeg(e.x, e.y, this.own.x, this.own.y) + 140)
          e.orderedSpeed = Math.min(e.maxSpeedKt, 16)
          this.alert('Hostile launch transient.')
        } else if (e.detectedPlayer && e.aiTimer <= 0) {
          e.aiState = 'evade'
          e.orderedCourse = wrap360(e.courseDeg + 70 + this.rng() * 40)
          e.orderedDepth = clamp(e.depthM + (this.rng() < 0.5 ? 40 : -30), 40, e.maxDepthM - 20)
          e.orderedSpeed = Math.min(e.maxSpeedKt * 0.6, 14)
          e.aiTimer = 40
        } else if (e.aiTimer <= 0) {
          e.orderedCourse = wrap360(e.courseDeg + (this.rng() - 0.5) * 20)
          e.aiTimer = 50 + this.rng() * 40
        }
      }
      if ((e.kind === 'warship' || e.kind === 'carrier') && e.allegiance === 'hostile') {
        const surf = SURFACE_BY_ID[e.platformId ?? '']
        if (surf?.activeSonar && e.pingTimer <= 0) {
          e.pingTimer = 18 + this.rng() * 10
          const r = rangeNm(e.x, e.y, this.own.x, this.own.y)
          if (r < 9) {
            e.detectedPlayer = true
            this.alert('Active sonar transmission.')
          }
        }
        if (e.detectedPlayer && surf?.helo && e.aiTimer <= 0) {
          e.aiTimer = 70
          this.entities.push(blankEntity({
            id: `helo-${this.nextId++}`,
            name: 'ASW helicopter',
            kind: 'helo',
            allegiance: 'hostile',
            x: e.x,
            y: e.y,
            depthM: 0,
            courseDeg: bearingDeg(e.x, e.y, this.own.x, this.own.y),
            speedKt: 90,
            orderedCourse: bearingDeg(e.x, e.y, this.own.x, this.own.y),
            orderedSpeed: 90,
            heloParentId: e.id,
            noiseQuietDb: 140,
            noiseFlankDb: 150,
            maxSpeedKt: 120,
          }))
          this.log('Sonar', 'Rotary wing launch from the surface group.')
        }
        if (e.detectedPlayer && e.aiTimer <= 0) {
          this.spawnHostileTorpedo(e.x, e.y, 20, this.own.x, this.own.y, true)
          e.aiTimer = 80
        }
      }
      if (e.kind === 'helo' && e.alive) {
        const r = rangeNm(e.x, e.y, this.own.x, this.own.y)
        if (r < 0.4 && e.aiState !== 'dip') {
          e.aiState = 'dip'
          e.orderedSpeed = 0
          e.speedKt = 0
          e.aiTimer = 25
          this.entities.push(blankEntity({
            id: `buoy-${this.nextId++}`,
            name: 'Sonobuoy',
            kind: 'sonobuoy',
            allegiance: 'hostile',
            x: e.x,
            y: e.y,
            depthM: 30,
            noiseQuietDb: 80,
          }))
          if (rangeNm(e.x, e.y, this.own.x, this.own.y) < 3) {
            e.detectedPlayer = true
            this.spawnHostileTorpedo(e.x, e.y, 25, this.own.x, this.own.y, true)
            this.alert('Helicopter attack.')
          }
        }
        if (e.aiState === 'dip' && e.aiTimer <= 0) e.alive = false
      }
      if ((e.kind === 'merchant' || e.kind === 'fishing') && e.aiTimer <= 0) {
        e.orderedCourse = wrap360(e.courseDeg + (this.rng() - 0.5) * 8)
        e.aiTimer = 80
      }
    }
  }

  private spawnHostileTorpedo(x: number, y: number, depth: number, tx: number, ty: number, light = false): void {
    const aim = bearingDeg(x, y, tx, ty)
    this.entities.push(blankEntity({
      id: `etor-${this.nextId++}`,
      name: light ? 'ASW torpedo' : 'Hostile torpedo',
      kind: 'torpedo',
      allegiance: 'hostile',
      x, y,
      depthM: depth,
      courseDeg: aim,
      speedKt: light ? 40 : 48,
      orderedCourse: aim,
      orderedSpeed: light ? 40 : 48,
      enabled: true,
      fuelNm: light ? 6 : 16,
      runToEnableNm: 0.2,
      noiseQuietDb: 152,
      noiseFlankDb: 160,
      seeker: 'both',
    }))
    this.hostileShot = true
  }

  private updateCasualty(dt: number): void {
    if (this.casualty.kind === 'none' || this.casualty.resolved) return
    this.casualty.severity += 4 * dt
    if (this.casualty.kind === 'fire') this.own.fire += 3 * dt
    if (this.casualty.kind === 'flooding') this.own.flooding += 3 * dt
    if (this.casualty.kind === 'scram') {
      this.own.reactorOk = false
      this.own.propulsionOk = false
    }
    this.own.health -= 1.2 * dt
    if (this.casualty.severity > 100) this.own.health = 0
  }

  private startCasualty(kind: Casualty['kind']): void {
    this.casualty = { kind, severity: 20, startedAt: this.time, resolved: false, tubeIndex: kind === 'hot-run' ? this.selectedTube : null }
    this.alert(`Casualty: ${kind}.`)
    this.log('DC', `Close up for ${kind}.`)
  }

  private fireEvents(): void {
    for (const ev of this.drill.events) {
      if (ev.fired || this.time < ev.atSec) continue
      ev.fired = true
      if (ev.kind === 'eam') this.receiveEam(ev.payload)
      if (ev.kind === 'casualty') this.startCasualty((ev.payload as Casualty['kind']) || 'fire')
      if (ev.kind === 'roe') this.drill.roe = ev.payload as DrillDef['roe']
      if (ev.kind === 'message' && ev.payload === 'hostile-snapshot') {
        const hostile = this.entities.find((e) => e.allegiance === 'hostile' && e.kind === 'submarine')
        if (hostile) this.spawnHostileTorpedo(hostile.x, hostile.y, hostile.depthM, this.own.x, this.own.y)
      }
      if (ev.kind === 'message') this.log('Comms', ev.payload)
    }
    if (this.canReceiveComms() && this.eams.some((e) => !e.received)) {
      for (const e of this.eams) {
        if (!e.received) {
          e.received = true
          this.log('Comms', `EAM received: ${e.title}`)
          this.alert('EAM traffic.')
        }
      }
    }
  }

  private receiveEam(order: string): void {
    if (!this.canReceiveComms()) {
      this.log('Comms', 'EAM waiting. Come to communications depth, stream the wire, or release a buoy.')
    }
    const auth = `${['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'][Math.floor(this.rng() * 4)]}-${10 + Math.floor(this.rng() * 80)}`
    this.eams.push({
      id: `eam-${this.nextId++}`,
      title: 'FLASH EAM',
      body: order === 'launch-drill'
        ? 'Strategic launch drill authorised on authentication. Two-person rule applies.'
        : 'Command direction follows authentication.',
      authenticator: auth,
      received: this.canReceiveComms(),
      authenticated: false,
      officerA: false,
      officerB: false,
      order: (order as EamMessage['order']) || 'patrol',
      atTime: this.time,
    })
    if (this.canReceiveComms()) this.alert('EAM traffic.')
  }

  private canReceiveComms(): boolean {
    if (this.drill.environment.iceCover && !this.own.buoyDeployed) return this.own.floatingWire
    return (this.own.depthM <= 20 && this.own.mastRaised) || this.own.floatingWire || this.own.buoyDeployed
  }

  private checkObjectives(): void {
    for (const obj of this.drill.objectives) {
      if (obj.done) continue
      if (obj.kind === 'classify') {
        obj.done = this.tracks.some((t) => t.classification !== 'Unknown' && t.confidence > 0.45)
      } else if (obj.kind === 'tma-solution') {
        obj.done = this.solutions.some((sol) => {
          const tr = this.tracks.find((t) => t.id === sol.trackId)
          const tgt = this.entities.find((e) => e.id === tr?.contactId)
          if (!tgt) return false
          const q = solutionQuality(tgt, this.own, sol)
          return q.rangeErr < 0.25 && q.courseErr < 30 && q.speedErr < 4
        })
      } else if (obj.kind === 'survive') {
        obj.done = this.own.health > 0 && !this.ended
      } else if (obj.kind === 'remain-quiet') {
        obj.done = !this.quietBroken
      } else if (obj.kind === 'evade-detect') {
        obj.done = this.detectedAt === null && this.time > 20 * 60
      } else if (obj.kind === 'transit') {
        obj.done = this.own.y > 28
      } else if (obj.kind === 'avoid-mines') {
        obj.done = this.own.health > 70 && this.own.y > 20
      } else if (obj.kind === 'launch-drill') {
        obj.done = this.launchDone
      } else if (obj.kind === 'snapshot') {
        obj.done = this.hostileShot && this.own.health > 0 && this.time > 90
      } else if (obj.kind === 'sink') {
        obj.done = this.entities.some((e) => e.allegiance === 'hostile' && !e.alive && (e.kind === 'submarine' || e.kind === 'warship' || e.kind === 'carrier'))
      }
    }
    if (this.allObjectivesDone() && this.time > 30) {
      this.finish('success', 'All objectives met.')
    }
  }

  private markObjective(kind: DrillDef['objectives'][number]['kind']): void {
    for (const o of this.drill.objectives) if (o.kind === kind) o.done = true
  }

  private allObjectivesDone(): boolean {
    return this.drill.objectives.every((o) => o.kind === 'survive' || o.done)
  }

  private finish(outcome: SimSnapshot['outcome'], reason: string): void {
    if (this.ended) return
    this.ended = true
    this.outcome = outcome
    this.outcomeReason = reason
    for (const o of this.drill.objectives) {
      if (o.kind === 'survive') o.done = this.own.health > 0
    }
    this.log('Control', reason)
  }

  private recordHistory(): void {
    if (this.time - this.lastHist < 2) return
    this.lastHist = this.time
    let err: number | null = null
    const sol = this.solutions[0]
    if (sol) {
      const tr = this.tracks.find((t) => t.id === sol.trackId)
      const tgt = this.entities.find((e) => e.id === tr?.contactId)
      if (tgt) err = Math.abs(sol.rangeNm - rangeNm(this.own.x, this.own.y, tgt.x, tgt.y))
    }
    this.history.push({
      t: this.time,
      ownX: this.own.x,
      ownY: this.own.y,
      ownCourse: this.own.courseDeg,
      ownDepth: this.own.depthM,
      contacts: this.entities.filter((e) => e.kind !== 'torpedo' && e.kind !== 'missile').map((e) => ({
        id: e.id, x: e.x, y: e.y, kind: e.kind, alive: e.alive,
      })),
      weapons: this.entities.filter((e) => e.kind === 'torpedo' || e.kind === 'missile').map((e) => ({
        id: e.id, x: e.x, y: e.y, allegiance: e.allegiance,
      })),
      solutionErrorNm: err,
    })
    if (this.history.length > 1800) this.history.shift()
  }

  private pushDisplays(): void {
    const sea = this.drill.environment.seaState
    const ownNoise = 0.06 + this.own.speedKt * 0.004 + (this.own.cavitation ? 0.08 : 0)
    const row = Array.from({ length: WATERFALL_BINS }, (_, bin) => {
      const bearing = (bin / WATERFALL_BINS) * 360
      const rel = Math.abs(wrap180(bearing - this.own.courseDeg))
      const baffle = rel > 150 ? 0.07 : 0
      const beam = 0.035 + this.rng() * 0.045 + sea * 0.008 + ownNoise + baffle
      return beam
    })
    for (const tr of this.tracks) {
      if (tr.lost) continue
      const centre = wrap360(tr.lastBearing)
      const amp = clamp(0.18 + tr.lastSnr / 18, 0.12, 1)
      const width = tr.lastSnr > 10 ? 2.2 : tr.lastSnr > 5 ? 3.4 : 5.2
      for (let bin = 0; bin < WATERFALL_BINS; bin++) {
        const bearing = (bin / WATERFALL_BINS) * 360
        const d = Math.abs(wrap180(bearing - centre))
        if (d > width * 3) continue
        const lobe = amp * Math.exp(-(d * d) / (2 * width * width))
        row[bin] = Math.max(row[bin], lobe)
      }
    }
    this.waterfall.push(row)
    if (this.waterfall.length > WATERFALL_ROWS) this.waterfall.shift()

    const lrow = Array.from({ length: LOFAR_BINS }, (_, bin) => {
      const hz = (bin / LOFAR_BINS) * 400
      const floor = 0.04 + this.rng() * 0.035 + sea * 0.004
      const flow = hz < 40 ? 0.03 : 0
      return floor + flow
    })
    const tr = this.tracks.find((t) => t.id === this.selectedTrackId)
    const tgt = this.entities.find((e) => e.id === tr?.contactId)
    if (tgt && tr && !tr.lost) {
      const tones = [tgt.bladeRateHz, tgt.bladeRateHz * 2, tgt.bladeRateHz * 3, ...tgt.machineryHz]
      tones.forEach((hz, idx) => {
        const strength = clamp((0.55 + tr.lastSnr / 22) * (idx === 0 ? 1 : 0.72), 0.2, 1)
        for (let bin = 0; bin < LOFAR_BINS; bin++) {
          const f = (bin / LOFAR_BINS) * 400
          const d = Math.abs(f - hz)
          if (d > 6) continue
          lrow[bin] = Math.max(lrow[bin], strength * Math.exp(-(d * d) / 2.4))
        }
      })
    }
    this.lofar.push(lrow)
    if (this.lofar.length > LOFAR_ROWS) this.lofar.shift()
  }

  private ownAt(t: number): { x: number; y: number } {
    if (this.ownHist.length === 0) return { x: this.own.x, y: this.own.y }
    let best = this.ownHist[0]
    for (const h of this.ownHist) {
      if (Math.abs(h.t - t) < Math.abs(best.t - t)) best = h
    }
    return { x: best.x, y: best.y }
  }

  private log(station: string, text: string): void {
    this.logs.push({ t: this.time, station, text })
    if (this.logs.length > 200) this.logs.shift()
  }

  private alert(text: string): void {
    this.alerts.push(text)
    if (this.alerts.length > 12) this.alerts.shift()
  }
}

function trClassUnknown(track: Track): boolean {
  return track.classification === 'Unknown' || track.classification.startsWith('Possible')
}

export function seabedAt(sim: FireControlSim, x: number, y: number): number {
  return sampleDepth(sim.bathy, sim.drill.regionId, x, y)
}

export function currentRegionName(sim: FireControlSim): string {
  return REGION_BY_ID[sim.drill.regionId]?.name ?? sim.drill.regionId
}

export { bearingRateDegPerMin, sourceLevel }
