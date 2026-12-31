import { DEFAULT_OWN_PLATFORM, PLATFORM_BY_ID } from './data/platforms'
import type {
  Allegiance,
  ContactKind,
  Difficulty,
  DrillContact,
  DrillDef,
  DrillMine,
  Environment,
  MineKind,
  Objective,
  ObjectiveKind,
  Realism,
  Roe,
  ScriptedEvent,
  Settings,
  ThemeId,
} from './sim/types'

export const SETTINGS_KEY = 'fc.settings'
export const SAVE_KEY = 'fc.save'
export const DRILLS_KEY = 'fc.custom-drills'

const THEMES: ThemeId[] = ['raf', 'green', 'amber', 'ice']
const REALISMS: Realism[] = ['assisted', 'standard', 'manual']
const DIFFICULTIES: Difficulty[] = ['training', 'standard', 'veteran', 'elite']
const LAYOUTS: Settings['layout'][] = ['standard', 'sonar-focus', 'weapons-focus']
const ROES: Roe[] = ['weapons-hold', 'weapons-tight', 'weapons-free']
const ALLEGIANCES: Allegiance[] = ['own', 'hostile', 'neutral', 'unknown']
const CONTACT_KINDS: ContactKind[] = [
  'submarine', 'warship', 'carrier', 'merchant', 'fishing',
  'helo', 'mpa', 'torpedo', 'missile', 'decoy', 'mine', 'sonobuoy', 'biologic',
]
const MINE_KINDS: MineKind[] = ['moored', 'bottom', 'rising']
const OBJECTIVE_KINDS: ObjectiveKind[] = [
  'tma-solution', 'classify', 'sink', 'survive', 'evade-detect',
  'transit', 'launch-drill', 'snapshot', 'remain-quiet', 'avoid-mines',
]
const EVENT_KINDS: ScriptedEvent['kind'][] = ['eam', 'casualty', 'spawn', 'roe', 'message']
const WEATHERS: Environment['weather'][] = ['clear', 'overcast', 'rain', 'fog', 'storm']
const TIMES: Environment['timeOfDay'][] = ['day', 'night', 'twilight']

function astuteLoadout(): string[] {
  const boat = PLATFORM_BY_ID[DEFAULT_OWN_PLATFORM]
  return boat ? [...boat.defaultLoadout] : ['spearfish', 'spearfish', 'tomahawk', 'harpoon']
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'raf',
  realism: 'assisted',
  sound: true,
  ownPlatformId: 'astute',
  layout: 'standard',
  difficulty: 'standard',
  loadout: astuteLoadout(),
}

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* quota or private mode */
  }
}

function storageRemove(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function asString(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function asBoolean(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function sanitiseSettings(raw: unknown): Settings {
  const src = isRecord(raw) ? raw : {}
  const themeRaw = src.theme === 'glass' ? 'ice' : src.theme
  const ownPlatformId = asString(src.ownPlatformId, DEFAULT_SETTINGS.ownPlatformId)
  const platform = PLATFORM_BY_ID[ownPlatformId] ?? PLATFORM_BY_ID[DEFAULT_OWN_PLATFORM]
  const loadoutRaw = Array.isArray(src.loadout) ? src.loadout.filter((x): x is string => typeof x === 'string') : []
  return {
    theme: oneOf(themeRaw, THEMES, DEFAULT_SETTINGS.theme),
    realism: oneOf(src.realism, REALISMS, DEFAULT_SETTINGS.realism),
    sound: asBoolean(src.sound, DEFAULT_SETTINGS.sound),
    ownPlatformId: platform?.id ?? DEFAULT_SETTINGS.ownPlatformId,
    loadout: loadoutRaw.length > 0 ? loadoutRaw : [...(platform?.defaultLoadout ?? astuteLoadout())],
    layout: oneOf(src.layout, LAYOUTS, DEFAULT_SETTINGS.layout),
    difficulty: oneOf(src.difficulty, DIFFICULTIES, DEFAULT_SETTINGS.difficulty),
  }
}

export function loadSettings(): Settings {
  try {
    const raw = storageGet(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS, loadout: [...DEFAULT_SETTINGS.loadout] }
    return sanitiseSettings(parseJson(raw))
  } catch {
    return { ...DEFAULT_SETTINGS, loadout: [...DEFAULT_SETTINGS.loadout] }
  }
}

export function saveSettings(settings: Settings): void {
  storageSet(SETTINGS_KEY, JSON.stringify(sanitiseSettings(settings)))
}

export function loadSave(): string | null {
  const raw = storageGet(SAVE_KEY)
  if (!raw) return null
  const parsed = parseJson(raw)
  if (parsed === null && raw !== 'null') return raw.length > 0 ? raw : null
  return raw
}

export function saveGame(stateJson: string): void {
  storageSet(SAVE_KEY, stateJson)
}

export function clearSave(): void {
  storageRemove(SAVE_KEY)
}

function parseEnvironment(raw: unknown): Environment {
  const src = isRecord(raw) ? raw : {}
  return {
    seaState: Math.max(0, Math.min(9, Math.round(asNumber(src.seaState, 3)))),
    layerDepthM: Math.max(5, asNumber(src.layerDepthM, 60)),
    ambientDb: asNumber(src.ambientDb, 70),
    weather: oneOf(src.weather, WEATHERS, 'overcast'),
    timeOfDay: oneOf(src.timeOfDay, TIMES, 'day'),
    iceCover: asBoolean(src.iceCover, false),
  }
}

function parseContact(raw: unknown): DrillContact | null {
  if (!isRecord(raw)) return null
  const platformId = asString(raw.platformId, '')
  if (!platformId) return null
  const contact: DrillContact = {
    platformId,
    kind: oneOf(raw.kind, CONTACT_KINDS, 'merchant'),
    allegiance: oneOf(raw.allegiance, ALLEGIANCES, 'unknown'),
    x: asNumber(raw.x, 0),
    y: asNumber(raw.y, 0),
    depthM: asNumber(raw.depthM, 0),
    courseDeg: asNumber(raw.courseDeg, 0),
    speedKt: asNumber(raw.speedKt, 0),
  }
  if (typeof raw.name === 'string' && raw.name.length > 0) contact.name = raw.name
  return contact
}

function parseMine(raw: unknown): DrillMine | null {
  if (!isRecord(raw)) return null
  return {
    kind: oneOf(raw.kind, MINE_KINDS, 'moored'),
    x: asNumber(raw.x, 0),
    y: asNumber(raw.y, 0),
    depthM: asNumber(raw.depthM, 40),
  }
}

function parseObjective(raw: unknown): Objective | null {
  if (!isRecord(raw)) return null
  const label = asString(raw.label, '')
  if (!label) return null
  const obj: Objective = {
    kind: oneOf(raw.kind, OBJECTIVE_KINDS, 'survive'),
    label,
    done: asBoolean(raw.done, false),
  }
  if (typeof raw.targetHint === 'string' && raw.targetHint.length > 0) obj.targetHint = raw.targetHint
  return obj
}

function parseEvent(raw: unknown): ScriptedEvent | null {
  if (!isRecord(raw)) return null
  return {
    atSec: Math.max(0, asNumber(raw.atSec, 0)),
    kind: oneOf(raw.kind, EVENT_KINDS, 'message'),
    payload: asString(raw.payload, ''),
    fired: asBoolean(raw.fired, false),
  }
}

function parseDrill(raw: unknown): DrillDef | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id, '')
  const name = asString(raw.name, '')
  if (!id || !name) return null
  const contacts = Array.isArray(raw.contacts)
    ? raw.contacts.map(parseContact).filter((c): c is DrillContact => c !== null)
    : []
  const mines = Array.isArray(raw.mines)
    ? raw.mines.map(parseMine).filter((m): m is DrillMine => m !== null)
    : []
  const objectives = Array.isArray(raw.objectives)
    ? raw.objectives.map(parseObjective).filter((o): o is Objective => o !== null)
    : []
  const events = Array.isArray(raw.events)
    ? raw.events.map(parseEvent).filter((e): e is ScriptedEvent => e !== null)
    : []
  return {
    id,
    name,
    summary: asString(raw.summary, ''),
    briefing: asString(raw.briefing, ''),
    regionId: asString(raw.regionId, 'natlantic'),
    ownPlatformId: asString(raw.ownPlatformId, DEFAULT_OWN_PLATFORM),
    environment: parseEnvironment(raw.environment),
    roe: oneOf(raw.roe, ROES, 'weapons-tight'),
    difficulty: oneOf(raw.difficulty, DIFFICULTIES, 'standard'),
    timeLimitSec: Math.max(60, asNumber(raw.timeLimitSec, 45 * 60)),
    realism: oneOf(raw.realism, REALISMS, 'standard'),
    contacts,
    mines,
    objectives,
    events,
    live: asBoolean(raw.live, false),
    custom: asBoolean(raw.custom, true),
  }
}

export function loadCustomDrills(): DrillDef[] {
  const raw = storageGet(DRILLS_KEY)
  if (!raw) return []
  const parsed = parseJson(raw)
  if (!Array.isArray(parsed)) return []
  return parsed.map(parseDrill).filter((d): d is DrillDef => d !== null)
}

export function saveCustomDrills(drills: DrillDef[]): void {
  storageSet(DRILLS_KEY, JSON.stringify(drills))
}

export function exportDrillJson(drill: DrillDef): string {
  return JSON.stringify(drill, null, 2)
}

export function parseDrillJson(text: string): DrillDef | null {
  return parseDrill(parseJson(text))
}
