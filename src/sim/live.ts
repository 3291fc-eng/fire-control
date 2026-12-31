import { PLATFORM_BY_ID } from '../data/platforms'
import { REGIONS, REGION_BY_ID } from '../data/regions'
import { SURFACE_BY_ID } from '../data/surface'
import { clamp, destPoint, mulberry32 } from './math'
import type {
  Allegiance,
  ContactKind,
  DrillContact,
  DrillDef,
  DrillMine,
  Environment,
  MineKind,
  Objective,
  Roe,
  ScriptedEvent,
  Settings,
} from './types'

const HOSTILE_SUBS = [
  'akula', 'yasen', 'improved-kilo', 'kilo', 'victor-iii', 'oscar-ii',
  'shang', 'yuan', 'song', 'sierra', 'borei',
]

const HOSTILE_WARSHIPS = [
  'udaloy', 'sovremenny', 'type055', 'type052d',
]

const HOSTILE_CARRIERS = ['kuznetsov', 'liaoning']

const MERCHANTS = ['merchant', 'tanker', 'container']
const FISHING = ['fishing', 'trawler']

const MERCHANT_NAMES = [
  'MV Atlantic Trader', 'MV Northern Grain', 'MT Solent Star', 'MV Cape Wrath',
  'MV Hebridean', 'MT Western Approaches', 'MV Celtic Dawn', 'MV Faroe Bank',
]

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)] as T
}

function randRange(rng: () => number, lo: number, hi: number): number {
  return lo + rng() * (hi - lo)
}

function randInt(rng: () => number, lo: number, hi: number): number {
  return Math.floor(randRange(rng, lo, hi + 1))
}

function placeContact(
  rng: () => number,
  regionId: string,
  minNm: number,
  maxNm: number,
): { x: number; y: number } {
  const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.natlantic
  const brg = rng() * 360
  const dist = randRange(rng, minNm, maxNm)
  const p = destPoint(0, 0, brg, dist)
  const hx = region.widthNm * 0.42
  const hy = region.heightNm * 0.42
  return { x: clamp(p.x, -hx, hx), y: clamp(p.y, -hy, hy) }
}

function envForRegion(rng: () => number, regionId: string): Environment {
  const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.natlantic
  const weathers: Environment['weather'][] = region.ice
    ? ['clear', 'overcast', 'fog']
    : ['clear', 'overcast', 'rain', 'fog', 'storm']
  const times: Environment['timeOfDay'][] = ['day', 'night', 'twilight']
  return {
    seaState: region.ice ? randInt(rng, 1, 3) : randInt(rng, 2, 6),
    layerDepthM: Math.round(region.typicalLayerM + randRange(rng, -12, 18)),
    ambientDb: Math.round(randRange(rng, 64, 78)),
    weather: pick(rng, weathers),
    timeOfDay: pick(rng, times),
    iceCover: region.ice,
  }
}

function contact(
  platformId: string,
  kind: ContactKind,
  allegiance: Allegiance,
  x: number,
  y: number,
  depthM: number,
  courseDeg: number,
  speedKt: number,
  name: string,
): DrillContact {
  return { platformId, kind, allegiance, x, y, depthM, courseDeg, speedKt, name }
}

function hostileSub(rng: () => number, regionId: string): DrillContact {
  const id = pick(rng, HOSTILE_SUBS)
  const plat = PLATFORM_BY_ID[id]
  const pos = placeContact(rng, regionId, 10, 28)
  const depth = plat ? Math.min(plat.maxDepthM * 0.45, randRange(rng, 50, 160)) : 90
  const quiet = plat?.quietSpeedKt ?? 6
  return contact(
    id,
    'submarine',
    'hostile',
    pos.x,
    pos.y,
    Math.round(depth),
    rng() * 360,
    randRange(rng, Math.max(3, quiet - 2), quiet + 3),
    plat ? `Hostile ${plat.hull}` : 'Hostile submarine',
  )
}

function surfaceGroup(rng: () => number, regionId: string): DrillContact[] {
  const flagCarrier = rng() < 0.28
  const flagId = flagCarrier ? pick(rng, HOSTILE_CARRIERS) : pick(rng, HOSTILE_WARSHIPS)
  const flag = SURFACE_BY_ID[flagId]
  const origin = placeContact(rng, regionId, 14, 32)
  const course = rng() * 360
  const speed = flag ? Math.min(flag.maxSpeedKt - 4, randRange(rng, 12, 18)) : 16
  const contacts: DrillContact[] = [
    contact(
      flagId,
      flag?.kind ?? 'warship',
      'hostile',
      origin.x,
      origin.y,
      0,
      course,
      speed,
      flag?.name ?? 'Hostile warship',
    ),
  ]
  const escorts = randInt(rng, 1, 2)
  for (let i = 0; i < escorts; i++) {
    const escortId = pick(rng, HOSTILE_WARSHIPS)
    const escort = SURFACE_BY_ID[escortId]
    const offset = destPoint(origin.x, origin.y, course + 90, (i === 0 ? 1 : -1) * randRange(rng, 3, 6))
    contacts.push(
      contact(
        escortId,
        'warship',
        'hostile',
        offset.x,
        offset.y,
        0,
        course,
        speed,
        escort?.name ?? 'Escort',
      ),
    )
  }
  return contacts
}

function merchantClutter(rng: () => number, regionId: string): DrillContact[] {
  const n = randInt(rng, 2, 4)
  const out: DrillContact[] = []
  for (let i = 0; i < n; i++) {
    const fishing = rng() < 0.35
    const id = fishing ? pick(rng, FISHING) : pick(rng, MERCHANTS)
    const surf = SURFACE_BY_ID[id]
    const pos = placeContact(rng, regionId, 8, 36)
    out.push(
      contact(
        id,
        fishing ? 'fishing' : 'merchant',
        'neutral',
        pos.x,
        pos.y,
        0,
        rng() * 360,
        fishing ? randRange(rng, 4, 9) : randRange(rng, 10, Math.min(18, surf?.maxSpeedKt ?? 14)),
        fishing ? `FV ${pick(rng, ['Skua', 'Gannet', 'Puffin', 'Kittiwake'])}` : pick(rng, MERCHANT_NAMES),
      ),
    )
  }
  return out
}

function minefield(rng: () => number, regionId: string): DrillMine[] {
  const kinds: MineKind[] = ['moored', 'bottom', 'rising']
  const n = randInt(rng, 4, 8)
  const centre = placeContact(rng, regionId, 6, 18)
  const mines: DrillMine[] = []
  for (let i = 0; i < n; i++) {
    mines.push({
      kind: pick(rng, kinds),
      x: centre.x + randRange(rng, -5, 5),
      y: centre.y + randRange(rng, -5, 5),
      depthM: Math.round(randRange(rng, 25, 90)),
    })
  }
  return mines
}

function roeLabel(roe: Roe): string {
  if (roe === 'weapons-hold') return 'Weapons hold'
  if (roe === 'weapons-free') return 'Weapons free'
  return 'Weapons tight'
}

function buildBriefing(
  regionName: string,
  boatName: string,
  env: Environment,
  roe: Roe,
  hasHostileSub: boolean,
  hasSurface: boolean,
  hasMines: boolean,
  hasEam: boolean,
  hasCasualty: boolean,
): { summary: string; briefing: string } {
  const picture: string[] = []
  if (hasHostileSub) picture.push('a possible hostile submarine')
  if (hasSurface) picture.push('a hostile surface group')
  if (picture.length === 0) picture.push('unidentified contacts')
  const summary = `LIVE patrol in the ${regionName}. ${picture.join(' and ')} reported.`

  const lines = [
    `OPERATIONAL TASKING — IMMEDIATE`,
    ``,
    `${boatName}, you are on patrol in the ${regionName}. Command has released you to prosecute contacts of interest under standing orders.`,
    ``,
    `Sonic layer is assessed near ${Math.round(env.layerDepthM)} metres. Sea state ${env.seaState}. Weather ${env.weather}. Watch ${env.timeOfDay}.`,
    env.iceCover ? `Ice canopy is present. Limit depth excursions and treat keel clearance as a ship-safety constraint.` : `Use depth, the layer and a quiet approach to hold the tactical picture.`,
    ``,
    `Rules of engagement: ${roeLabel(roe)}. Classify before you fire unless you are under attack.`,
    `Remain covert. Self-noise, cavitation, active sonar and raised masts will compromise the boat.`,
    ``,
    `Passive sonar will give bearing only. Manoeuvre to resolve range, course and speed before committing a weapon.`,
  ]
  if (hasMines) {
    lines.push(``, `A mine danger area is suspected on the transit. Slow down, use bathymetry, and do not close unknown bottom contacts.`)
  }
  if (hasEam) {
    lines.push(``, `Communications staff will pass Emergency Action Message traffic when the boat can safely come to communications depth. Authenticate before acting.`)
  }
  if (hasCasualty) {
    lines.push(``, `Engineering reports a possible defect later in the watch. Fight the boat and keep the tactical picture.`)
  }
  lines.push(
    ``,
    `No further amplifying marks will be issued. Build the picture from sonar, plot and fire control. Proceed when ready.`,
  )
  return { summary, briefing: lines.join('\n') }
}

export function generateLiveDrill(settings: Settings, seed?: number): DrillDef {
  const rng = mulberry32(seed ?? ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0))
  const region = pick(rng, REGIONS)
  const env = envForRegion(rng, region.id)
  const ownPlatformId = PLATFORM_BY_ID[settings.ownPlatformId] ? settings.ownPlatformId : 'astute'
  const boat = PLATFORM_BY_ID[ownPlatformId]
  const boatName = boat?.name ?? 'Own ship'

  const roll = rng()
  const hasHostileSub = roll < 0.72
  const hasSurface = roll > 0.38
  const contacts: DrillContact[] = []
  if (hasHostileSub) contacts.push(hostileSub(rng, region.id))
  if (hasSurface) contacts.push(...surfaceGroup(rng, region.id))
  contacts.push(...merchantClutter(rng, region.id))

  const mines = rng() < 0.32 ? minefield(rng, region.id) : []
  const ssbn = (boat?.slbmTubes ?? 0) > 0
  const hasEam = rng() < (ssbn ? 0.45 : 0.18)
  const hasCasualty = rng() < 0.22

  const roe: Roe = hasHostileSub || hasSurface
    ? (settings.difficulty === 'elite' || rng() < 0.25 ? 'weapons-free' : 'weapons-tight')
    : 'weapons-hold'

  const objectives: Objective[] = [
    { kind: 'survive', label: 'Own ship survives the patrol', done: false },
    { kind: 'remain-quiet', label: 'Keep radiated noise under control', done: false },
  ]
  if (hasHostileSub || hasSurface) {
    objectives.unshift(
      { kind: 'classify', label: 'Classify hostile contacts', done: false },
      { kind: 'tma-solution', label: 'Hold a fire-control solution on the primary contact', done: false },
    )
    if (roe !== 'weapons-hold') {
      objectives.push({ kind: 'sink', label: 'Neutralise the primary hostile contact if ROE permits', done: false })
    } else {
      objectives.push({ kind: 'evade-detect', label: 'Avoid counter-detection', done: false })
    }
  } else {
    objectives.unshift({ kind: 'classify', label: 'Classify contacts held on sonar', done: false })
  }
  if (mines.length > 0) {
    objectives.push({ kind: 'avoid-mines', label: 'Transit without striking a mine', done: false })
  }
  if (hasEam) {
    objectives.push({ kind: 'launch-drill', label: 'Authenticate Emergency Action Message traffic and complete the directed sequence', done: false })
  }

  const events: ScriptedEvent[] = []
  if (hasEam) {
    events.push({ atSec: randInt(rng, 80, 240), kind: 'eam', payload: ssbn ? 'launch-drill' : pick(rng, ['patrol', 'surface-report', 'roe-hold']), fired: false })
  }
  if (hasCasualty) {
    events.push({
      atSec: randInt(rng, 180, 720),
      kind: 'casualty',
      payload: pick(rng, ['fire', 'flooding', 'hot-run', 'scram']),
      fired: false,
    })
  }
  if (rng() < 0.2) {
    events.push({ atSec: randInt(rng, 300, 900), kind: 'roe', payload: rng() < 0.5 ? 'weapons-free' : 'weapons-tight', fired: false })
  }

  const { summary, briefing } = buildBriefing(
    region.name,
    boatName,
    env,
    roe,
    hasHostileSub,
    hasSurface,
    mines.length > 0,
    hasEam,
    hasCasualty,
  )

  const idSeed = seed ?? Math.floor(rng() * 1e9)
  return {
    id: `live-${idSeed}`,
    name: `LIVE — ${region.name}`,
    summary,
    briefing,
    regionId: region.id,
    ownPlatformId,
    environment: env,
    roe,
    difficulty: settings.difficulty,
    timeLimitSec: randInt(rng, 40, 70) * 60,
    realism: settings.realism,
    contacts,
    mines,
    objectives,
    events,
    live: true,
    custom: false,
  }
}
