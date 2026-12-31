import type { BearingSample, Entity, OwnShip, Solution } from './types'
import { bearingDeg, destPoint, rangeNm, wrap180 } from './math'

export function predictTarget(sol: Solution, dtSec: number): { x: number; y: number } {
  const dist = (sol.speedKt * dtSec) / 3600
  return destPoint(0, 0, sol.courseDeg, dist)
}

export function solutionPosition(
  own: OwnShip,
  sol: Solution,
  now: number,
): { x: number; y: number } {
  const dt = now - sol.updatedAt
  const start = destPoint(own.x, own.y, 0, 0)
  // Solution is stored relative to own position at update time; reconstruct from current own if needed.
  void start
  const travelled = destPoint(0, 0, sol.courseDeg, (sol.speedKt * dt) / 3600)
  return { x: sol.rangeNm * Math.sin(0) + travelled.x, y: travelled.y }
}

export function predictedBearing(
  ownX: number,
  ownY: number,
  tgtX: number,
  tgtY: number,
): number {
  return bearingDeg(ownX, ownY, tgtX, tgtY)
}

export function residualsFor(
  samples: BearingSample[],
  ownAt: (t: number) => { x: number; y: number },
  origin: { x: number; y: number; t: number },
  sol: Solution,
): number[] {
  return samples.slice(-24).map((s) => {
    const own = ownAt(s.t)
    const dt = s.t - origin.t
    const pos = destPoint(origin.x, origin.y, sol.courseDeg, (sol.speedKt * dt) / 3600)
    const pred = bearingDeg(own.x, own.y, pos.x, pos.y)
    return wrap180(s.bearing - pred)
  })
}

export function ekelundRangeNm(
  ownSpeed1: number,
  ownSpeed2: number,
  bearingRate1: number,
  bearingRate2: number,
  losBearing: number,
  ownCourse1: number,
  ownCourse2: number,
): number | null {
  const br1 = (bearingRate1 * Math.PI) / 180 / 60
  const br2 = (bearingRate2 * Math.PI) / 180 / 60
  const dBr = br2 - br1
  if (Math.abs(dBr) < 1e-6) return null
  const los = (losBearing * Math.PI) / 180
  const v1 = ownSpeed1 * Math.sin(((ownCourse1 - losBearing) * Math.PI) / 180)
  const v2 = ownSpeed2 * Math.sin(((ownCourse2 - losBearing) * Math.PI) / 180)
  void los
  const rangeYd = Math.abs((v2 - v1) / dBr) * (2000 / 3600) * 0.5
  const rangeNmEst = rangeYd / 2000
  if (!Number.isFinite(rangeNmEst) || rangeNmEst < 0.2 || rangeNmEst > 80) return null
  return rangeNmEst
}

export function bearingRateDegPerMin(samples: BearingSample[]): number {
  if (samples.length < 4) return 0
  const a = samples[Math.max(0, samples.length - 8)]
  const b = samples[samples.length - 1]
  const dt = Math.max(1, b.t - a.t)
  return (wrap180(b.bearing - a.bearing) / dt) * 60
}

export function autoSolution(
  own: OwnShip,
  samples: BearingSample[],
  ownAt: (t: number) => { x: number; y: number },
): { rangeNm: number; courseDeg: number; speedKt: number; score: number } | null {
  if (samples.length < 10) return null
  const last = samples[samples.length - 1]
  let best: { rangeNm: number; courseDeg: number; speedKt: number; score: number } | null = null
  const ranges = [3, 5, 7, 9, 12, 16, 20, 26]
  const courses = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
  const speeds = [4, 6, 8, 10, 12, 15, 18]
  for (const range of ranges) {
    for (const course of courses) {
      for (const speed of speeds) {
        const originOwn = ownAt(last.t)
        const origin = destPoint(originOwn.x, originOwn.y, last.bearing, range)
        let err = 0
        for (const s of samples.slice(-16)) {
          const o = ownAt(s.t)
          const dt = s.t - last.t
          const pos = destPoint(origin.x, origin.y, course, (speed * dt) / 3600)
          err += wrap180(s.bearing - bearingDeg(o.x, o.y, pos.x, pos.y)) ** 2
        }
        const score = err / 16
        if (!best || score < best.score) best = { rangeNm: range, courseDeg: course, speedKt: speed, score }
      }
    }
  }
  void own
  return best
}

export function solutionQuality(
  truth: Entity,
  own: OwnShip,
  sol: Solution,
): { rangeErr: number; courseErr: number; speedErr: number; rangeNm: number } {
  const truthRange = rangeNm(own.x, own.y, truth.x, truth.y)
  return {
    rangeNm: truthRange,
    rangeErr: Math.abs(sol.rangeNm - truthRange) / Math.max(0.5, truthRange),
    courseErr: Math.abs(wrap180(sol.courseDeg - truth.courseDeg)),
    speedErr: Math.abs(sol.speedKt - truth.speedKt),
  }
}
