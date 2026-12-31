import type { Entity, Environment, OwnShip } from './types'
import { clamp } from './math'

export function sourceLevel(speedKt: number, quietKt: number, quietDb: number, flankDb: number, depthM: number): number {
  const span = Math.max(1, 30 - quietKt)
  const t = clamp((speedKt - quietKt) / span, 0, 1)
  let sl = quietDb + (flankDb - quietDb) * t * t
  if (speedKt > quietKt + 6 && depthM < 40) sl += 8
  if (speedKt < 3) sl -= 3
  return sl
}

export function selfNoise(own: OwnShip, env: Environment): number {
  const speedTerm = 52 + own.speedKt * 1.35
  const sea = env.seaState * 2.4
  const cav = own.cavitation ? 12 : 0
  const blow = own.emergencyBlow ? 10 : 0
  return speedTerm + sea + cav + blow
}

export function transmissionLoss(
  rangeNm: number,
  ownDepth: number,
  tgtDepth: number,
  env: Environment,
  seabedM: number,
): number {
  const r = Math.max(0.05, rangeNm)
  let tl = 20 * Math.log10(r * 1852) + 0.35 * r
  const layer = env.layerDepthM
  const ownAbove = ownDepth < layer
  const tgtAbove = tgtDepth < layer
  if (ownAbove !== tgtAbove) tl += 14 + env.seaState
  if (!ownAbove && !tgtAbove) tl -= 4
  if (ownAbove && tgtAbove) tl -= 2
  const deep = seabedM > 1800
  if (deep) {
    const cz1 = Math.abs(r - 32)
    const cz2 = Math.abs(r - 64)
    if (cz1 < 3.5) tl -= 12
    else if (cz2 < 4) tl -= 8
    else if (r > 12 && r < 28) tl += 10
  } else if (seabedM < 250) {
    tl += 4 + r * 0.15
  }
  if (env.iceCover) tl -= 2
  return tl
}

export function snrFor(
  own: OwnShip,
  tgt: Entity,
  range: number,
  env: Environment,
  seabedM: number,
  sensorQuality: number,
): number {
  if (!tgt.alive) return -99
  if (tgt.kind === 'mine' && !tgt.mineArmed) return -20
  const sl = tgt.kind === 'mine'
    ? 90
    : sourceLevel(tgt.speedKt, tgt.quietSpeedKt, tgt.noiseQuietDb, tgt.noiseFlankDb, tgt.depthM)
  const tl = transmissionLoss(range, own.depthM, tgt.depthM, env, seabedM)
  const nl = selfNoise(own, env) + env.ambientDb * 0.15
  const di = 26 * sensorQuality
  return sl - tl - nl + di
}

export function detectionThreshold(realism: string, difficulty: string): number {
  let t = -3
  if (realism === 'manual') t += 2
  if (difficulty === 'veteran') t += 1.5
  if (difficulty === 'elite') t += 3
  if (difficulty === 'training') t -= 2
  return t
}

export function bearingSigma(snr: number, realism: string): number {
  const base = snr > 12 ? 0.4 : snr > 6 ? 0.9 : snr > 2 ? 1.8 : 3.2
  if (realism === 'manual') return base * 1.45
  if (realism === 'assisted') return base * 0.7
  return base
}

export function classifyFromSignature(kind: Entity['kind'], snr: number): { label: string; confidence: number } {
  if (snr < 3) return { label: 'Unknown', confidence: 0.2 }
  switch (kind) {
    case 'merchant':
      return { label: 'Merchant', confidence: clamp(0.45 + snr / 30, 0.4, 0.95) }
    case 'fishing':
      return { label: 'Fishing vessel', confidence: clamp(0.4 + snr / 32, 0.35, 0.9) }
    case 'warship':
    case 'carrier':
      return { label: 'Warship', confidence: clamp(0.4 + snr / 28, 0.35, 0.92) }
    case 'submarine':
      return { label: snr > 8 ? 'Submarine' : 'Possible submarine', confidence: clamp(0.3 + snr / 26, 0.25, 0.9) }
    case 'torpedo':
      return { label: 'Torpedo', confidence: clamp(0.5 + snr / 24, 0.45, 0.98) }
    case 'helo':
      return { label: 'Helicopter', confidence: 0.7 }
    case 'decoy':
      return { label: 'Possible decoy', confidence: 0.4 }
    case 'mine':
      return { label: 'Mine-like', confidence: 0.35 }
    default:
      return { label: 'Unknown', confidence: 0.25 }
  }
}
