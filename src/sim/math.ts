export const DEG = Math.PI / 180
export const NM_PER_DEG_LAT = 60

export function wrap360(d: number): number {
  return ((d % 360) + 360) % 360
}

export function wrap180(d: number): number {
  const x = wrap360(d)
  return x > 180 ? x - 360 : x
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function bearingDeg(x1: number, y1: number, x2: number, y2: number): number {
  return wrap360(Math.atan2(x2 - x1, y2 - y1) / DEG)
}

export function rangeNm(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1)
}

export function destPoint(x: number, y: number, courseDeg: number, distNm: number): { x: number; y: number } {
  const r = courseDeg * DEG
  return { x: x + Math.sin(r) * distNm, y: y + Math.cos(r) * distNm }
}

export function knotsToNmPerSec(kt: number): number {
  return kt / 3600
}

export function leadAngleDeg(
  ownX: number,
  ownY: number,
  tgtX: number,
  tgtY: number,
  tgtCourse: number,
  tgtSpeed: number,
  weaponSpeed: number,
): number {
  const brg = bearingDeg(ownX, ownY, tgtX, tgtY)
  const los = brg * DEG
  const tc = tgtCourse * DEG
  const vt = tgtSpeed
  const vw = Math.max(1, weaponSpeed)
  const rel = Math.sin(tc - los) * vt
  const s = clamp(rel / vw, -0.95, 0.95)
  return Math.asin(s) / DEG
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function gaussian(rng: () => number): number {
  const u = Math.max(1e-9, rng())
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export function formatBearing(b: number): string {
  return `${wrap360(b).toFixed(1).padStart(5, '0')}°`
}

export function latLonFromNm(
  originLat: number,
  originLon: number,
  xNm: number,
  yNm: number,
): { lat: number; lon: number } {
  const lat = originLat + yNm / NM_PER_DEG_LAT
  const lon = originLon + xNm / (NM_PER_DEG_LAT * Math.cos(originLat * DEG))
  return { lat, lon }
}

export function formatLatLon(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(3)}°${ns}  ${Math.abs(lon).toFixed(3)}°${ew}`
}

export function turnToward(current: number, ordered: number, maxStep: number): number {
  const d = wrap180(ordered - current)
  if (Math.abs(d) <= maxStep) return wrap360(ordered)
  return wrap360(current + Math.sign(d) * maxStep)
}

export function approach(current: number, ordered: number, maxStep: number): number {
  const d = ordered - current
  if (Math.abs(d) <= maxStep) return ordered
  return current + Math.sign(d) * maxStep
}
