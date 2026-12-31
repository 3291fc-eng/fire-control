import { clamp, wrap180 } from './math'
import { solutionQuality } from './tma'
import type { DebriefScore, Entity, SimSnapshot, Track } from './types'

function pct(n: number): number {
  return Math.round(clamp(n, 0, 100))
}

function isTactical(e: Entity): boolean {
  return e.kind !== 'torpedo' && e.kind !== 'missile' && e.kind !== 'decoy' && e.kind !== 'sonobuoy' && e.kind !== 'biologic'
}

function classMatches(kind: Entity['kind'], label: string): boolean {
  const t = label.toLowerCase()
  if (!t || t === 'unknown' || t.startsWith('possible')) return false
  if (kind === 'submarine') return t.includes('sub') || t.includes('ssn') || t.includes('ssbn') || t.includes('ssk')
  if (kind === 'warship' || kind === 'carrier') return t.includes('warship') || t.includes('destroyer') || t.includes('frigate') || t.includes('carrier') || t.includes('cruiser')
  if (kind === 'merchant') return t.includes('merchant') || t.includes('tanker') || t.includes('container')
  if (kind === 'fishing') return t.includes('fish') || t.includes('trawl')
  if (kind === 'helo') return t.includes('helo') || t.includes('helicopter')
  if (kind === 'mine') return t.includes('mine')
  if (kind === 'torpedo') return t.includes('torpedo')
  return t.includes(kind)
}

function trackFor(snap: SimSnapshot, contactId: string): Track | undefined {
  return snap.tracks.find((tr) => tr.contactId === contactId)
}

function scoreDetection(snap: SimSnapshot, notes: string[]): number {
  const contacts = snap.entities.filter((e) => isTactical(e) && e.kind !== 'mine')
  if (contacts.length === 0) {
    notes.push('No tactical contacts were present to detect.')
    return 100
  }
  const held = contacts.filter((e) => e.detectedByPlayer || trackFor(snap, e.id))
  const hostiles = contacts.filter((e) => e.allegiance === 'hostile')
  const hostileHeld = hostiles.filter((e) => e.detectedByPlayer || trackFor(snap, e.id))
  const base = (held.length / contacts.length) * 70
  const hostilePart = hostiles.length === 0 ? 30 : (hostileHeld.length / hostiles.length) * 30
  if (hostiles.length > 0 && hostileHeld.length < hostiles.length) {
    notes.push(`Hostile contacts held: ${hostileHeld.length} of ${hostiles.length}.`)
  } else if (hostiles.length > 0) {
    notes.push('All hostile contacts were detected.')
  }
  if (held.length < contacts.length) {
    notes.push(`Sonar held ${held.length} of ${contacts.length} tactical contacts.`)
  }
  return pct(base + hostilePart)
}

function scoreClassification(snap: SimSnapshot, notes: string[]): number {
  const tracks = snap.tracks.filter((tr) => !tr.lost)
  if (tracks.length === 0) {
    notes.push('No tracks were classified.')
    return snap.entities.some((e) => isTactical(e) && e.detectedByPlayer) ? 20 : 40
  }
  let good = 0
  for (const tr of tracks) {
    const ent = snap.entities.find((e) => e.id === tr.contactId)
    if (!ent) continue
    if (classMatches(ent.kind, tr.classification) && tr.confidence >= 0.45) good += 1
    else if (classMatches(ent.kind, tr.classification)) good += 0.6
  }
  const score = (good / tracks.length) * 100
  if (score < 60) notes.push('Classification was incomplete or uncertain on one or more tracks.')
  else notes.push('Track classification was generally sound.')
  return pct(score)
}

function scoreSolution(snap: SimSnapshot, notes: string[]): number {
  const errors = snap.history
    .map((f) => f.solutionErrorNm)
    .filter((v): v is number => v !== null && Number.isFinite(v))
  if (errors.length > 0) {
    const last = errors[errors.length - 1]
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length
    const score = 100 - clamp(last * 12 + mean * 4, 0, 100)
    if (last <= 1.5) notes.push(`Final solution error was ${last.toFixed(1)} nautical miles.`)
    else notes.push(`Final solution error was ${last.toFixed(1)} nautical miles; refine range, course and speed.`)
    return pct(score)
  }

  if (snap.solutions.length === 0) {
    const needed = snap.objectives.some((o) => o.kind === 'tma-solution')
    if (needed) {
      notes.push('No TMA solution was held at the end of the serial.')
      return 15
    }
    notes.push('No fire-control solution was required.')
    return 80
  }

  let acc = 0
  let n = 0
  for (const sol of snap.solutions) {
    const track = snap.tracks.find((tr) => tr.id === sol.trackId)
    const truth = track ? snap.entities.find((e) => e.id === track.contactId) : undefined
    if (!truth) continue
    const q = solutionQuality(truth, snap.own, sol)
    const rangeScore = 1 - clamp(q.rangeErr, 0, 1)
    const courseScore = 1 - clamp(q.courseErr / 45, 0, 1)
    const speedScore = 1 - clamp(q.speedErr / 8, 0, 1)
    acc += rangeScore * 0.5 + courseScore * 0.3 + speedScore * 0.2
    n += 1
    notes.push(
      `Solution on ${track?.number ?? sol.trackId}: range error ${(q.rangeErr * 100).toFixed(0)}%, course error ${q.courseErr.toFixed(0)}°, speed error ${q.speedErr.toFixed(1)} kt.`,
    )
  }
  if (n === 0) {
    notes.push('Solutions were recorded but could not be compared with truth.')
    return 40
  }
  return pct((acc / n) * 100)
}

function weaponsFired(snap: SimSnapshot): boolean {
  if (snap.entities.some((e) => (e.kind === 'torpedo' || e.kind === 'missile') && e.allegiance === 'own')) return true
  if (snap.own.tubes.some((t) => t.state === 'empty' || t.state === 'door-open')) return true
  return snap.logs.some((l) => /fired|launch|snapshot|shot/i.test(l.text))
}

function scoreWeapons(snap: SimSnapshot, notes: string[]): number {
  const hostiles = snap.entities.filter((e) => e.allegiance === 'hostile' && isTactical(e) && e.kind !== 'mine')
  const sunk = hostiles.filter((e) => !e.alive || e.health <= 0)
  const neutralsHit = snap.entities.filter((e) => e.allegiance === 'neutral' && (!e.alive || e.health < 100))
  const fired = weaponsFired(snap)
  const sinkObj = snap.objectives.some((o) => o.kind === 'sink' || o.kind === 'snapshot')

  if (neutralsHit.length > 0) {
    notes.push(`Neutral shipping was damaged or sunk (${neutralsHit.length}).`)
  }

  if (!sinkObj && !fired) {
    notes.push('No weapon release was required.')
    return neutralsHit.length > 0 ? 20 : 90
  }
  if (!fired && sinkObj) {
    notes.push('A weapon attack was expected, but none was made.')
    return 25
  }
  if (hostiles.length === 0) {
    notes.push(fired ? 'Weapons were released with no hostile target remaining.' : 'No hostile target required engagement.')
    return fired ? 40 : 85
  }
  const hitRate = sunk.length / hostiles.length
  let score = hitRate * 100
  if (sunk.length > 0) notes.push(`Hostile units neutralised: ${sunk.length} of ${hostiles.length}.`)
  else notes.push('Weapons were released but no hostile unit was neutralised.')
  score -= neutralsHit.length * 35
  return pct(score)
}

function scoreSurvival(snap: SimSnapshot, notes: string[]): number {
  let score = snap.own.health
  if (snap.own.grounded) {
    score -= 25
    notes.push('Own ship grounded.')
  }
  if (!snap.own.reactorOk) {
    score -= 15
    notes.push('Reactor was not fully available.')
  }
  if (!snap.own.propulsionOk) {
    score -= 10
    notes.push('Propulsion was degraded.')
  }
  if (snap.own.flooding > 0) score -= snap.own.flooding * 0.3
  if (snap.own.fire > 0) score -= snap.own.fire * 0.3
  if (snap.outcome === 'failure') {
    score = Math.min(score, 20)
    notes.push(snap.outcomeReason || 'The serial ended in failure.')
  } else if (snap.own.health >= 90 && !snap.own.grounded) {
    notes.push('Own ship completed the serial in good order.')
  }
  return pct(score)
}

function scoreStealth(snap: SimSnapshot, notes: string[]): number {
  let score = 100
  const counter = snap.entities.filter((e) => e.allegiance === 'hostile' && e.detectedPlayer)
  if (counter.length > 0) {
    score -= Math.min(55, counter.length * 22)
    notes.push(`Counter-detected by ${counter.length} hostile unit${counter.length === 1 ? '' : 's'}.`)
  } else {
    notes.push('Own ship was not counter-detected.')
  }
  if (snap.own.cavitation) {
    score -= 18
    notes.push('Cavitation was recorded.')
  }
  if (snap.own.activeSonar) {
    score -= 16
    notes.push('Active sonar was used.')
  }
  if (snap.own.mastRaised) {
    score -= 8
    notes.push('A mast was raised.')
  }
  if (snap.own.emergencyBlow) {
    score -= 20
    notes.push('Emergency blow was used.')
  }
  const quiet = PLATFORM_QUIET(snap)
  if (snap.own.speedKt > quiet + 4) {
    score -= 10
    notes.push('Own speed was high for covert work.')
  }
  return pct(score)
}

function PLATFORM_QUIET(snap: SimSnapshot): number {
  return snap.own.speedKt > 0 ? Math.max(4, snap.own.maxSpeedKt * 0.25) : 6
}

function scoreRoe(snap: SimSnapshot, notes: string[]): number {
  const fired = weaponsFired(snap)
  const neutralsHit = snap.entities.filter((e) => e.allegiance === 'neutral' && (!e.alive || e.health < 100))
  let score = 100
  if (neutralsHit.length > 0) {
    score -= 50
    notes.push('Rules of engagement were breached by action against neutral shipping.')
  }
  if (snap.roe === 'weapons-hold' && fired) {
    score -= 45
    notes.push('Weapons were released while weapons hold was in force.')
  }
  if (snap.roe === 'weapons-tight' && fired) {
    const classifiedHostile = snap.tracks.some((tr) => {
      const ent = snap.entities.find((e) => e.id === tr.contactId)
      return ent?.allegiance === 'hostile' && classMatches(ent.kind, tr.classification)
    })
    if (!classifiedHostile) {
      score -= 30
      notes.push('Weapons tight: fire without a classified hostile track.')
    } else {
      notes.push('Weapons tight: hostile classification was held before engagement.')
    }
  }
  if (snap.roe === 'weapons-free' && fired) {
    notes.push('Weapons free: release was authorised by the standing order.')
  }
  if (!fired && neutralsHit.length === 0) {
    notes.push('No rules-of-engagement breach was recorded.')
  }
  return pct(score)
}

function scoreObjectives(snap: SimSnapshot, notes: string[]): number {
  const objs = snap.objectives
  if (objs.length === 0) {
    notes.push('No specific objectives were set.')
    return 80
  }
  const done = objs.filter((o) => o.done).length
  notes.push(`Objectives complete: ${done} of ${objs.length}.`)
  for (const o of objs) {
    if (!o.done) notes.push(`Outstanding: ${o.label}.`)
  }
  return pct((done / objs.length) * 100)
}

function residualPenalty(snap: SimSnapshot): number {
  let extra = 0
  for (const sol of snap.solutions) {
    if (sol.residuals.length < 4) continue
    const mean = sol.residuals.reduce((a, b) => a + Math.abs(wrap180(b)), 0) / sol.residuals.length
    if (mean > 4) extra += 4
  }
  return extra
}

export function scoreDebrief(snap: SimSnapshot): DebriefScore {
  const notes: string[] = []
  const detection = scoreDetection(snap, notes)
  const classification = scoreClassification(snap, notes)
  const solution = pct(scoreSolution(snap, notes) - residualPenalty(snap))
  const weapons = scoreWeapons(snap, notes)
  const survival = scoreSurvival(snap, notes)
  const stealth = scoreStealth(snap, notes)
  const roe = scoreRoe(snap, notes)
  const objectives = scoreObjectives(snap, notes)

  const total = pct(
    detection * 0.14 +
      classification * 0.12 +
      solution * 0.16 +
      weapons * 0.12 +
      survival * 0.16 +
      stealth * 0.12 +
      roe * 0.08 +
      objectives * 0.1,
  )

  if (total >= 85) notes.unshift('Debrief: a strong patrol. Maintain this standard.')
  else if (total >= 65) notes.unshift('Debrief: a competent patrol with points to tighten.')
  else if (total >= 40) notes.unshift('Debrief: mixed results. Review TMA, stealth and weapon discipline.')
  else notes.unshift('Debrief: the patrol fell short. Rebuild the picture before committing.')

  return {
    total,
    detection,
    classification,
    solution,
    weapons,
    survival,
    stealth,
    roe,
    objectives,
    notes,
  }
}
