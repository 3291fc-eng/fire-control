import { useMemo, useState } from 'react'
import { scoreDebrief } from '../sim/scoring'
import { formatTime } from '../sim/math'
import type { SimSnapshot } from '../sim/types'
import { MenuFrame } from './Chrome'
import type { JSX } from 'react'

export function Debrief(props: { snap: SimSnapshot; onMenu: () => void; onRetry: () => void }): JSX.Element {
  const score = useMemo(() => scoreDebrief(props.snap), [props.snap])
  const [frame, setFrame] = useState(Math.max(0, props.snap.history.length - 1))
  const h = props.snap.history[frame]
  return (
    <MenuFrame wide subtitle="Debrief">
        <h1 className="hero-title">Debrief</h1>
        <p>{props.snap.outcomeReason}</p>
        <div className="score-grid">
          <div>Total<strong>{score.total}</strong></div>
          <div>Detection<strong>{score.detection}</strong></div>
          <div>Classification<strong>{score.classification}</strong></div>
          <div>Solution<strong>{score.solution}</strong></div>
          <div>Weapons<strong>{score.weapons}</strong></div>
          <div>Survival<strong>{score.survival}</strong></div>
          <div>Stealth<strong>{score.stealth}</strong></div>
          <div>ROE<strong>{score.roe}</strong></div>
          <div>Objectives<strong>{score.objectives}</strong></div>
        </div>
        <ul>
          {score.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
        <h2>Objectives</h2>
        <ul>
          {props.snap.objectives.map((o) => <li key={o.label}>{o.done ? 'Met' : 'Open'} — {o.label}</li>)}
        </ul>
        <h2>Solution error</h2>
        <svg className="spark" viewBox="0 0 400 80" width="100%" height="80">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            points={props.snap.history.map((fr, i) => {
              const x = (i / Math.max(1, props.snap.history.length - 1)) * 400
              const y = 70 - Math.min(60, (fr.solutionErrorNm ?? 0) * 4)
              return `${x},${y}`
            }).join(' ')}
          />
        </svg>
        <h2>Replay</h2>
        <input type="range" min={0} max={Math.max(0, props.snap.history.length - 1)} value={frame} onChange={(e) => setFrame(Number(e.target.value))} />
        {h ? (
          <p>
            {formatTime(h.t)} · own {h.ownX.toFixed(1)}, {h.ownY.toFixed(1)} · depth {h.ownDepth.toFixed(0)} m · contacts {h.contacts.filter((c) => c.alive).length}
          </p>
        ) : null}
        <svg className="replay" viewBox="-40 -40 80 80" width="100%" height="240">
          {props.snap.history.slice(0, frame + 1).map((fr, i) => (
            <circle key={i} cx={fr.ownX} cy={-fr.ownY} r="0.4" fill="currentColor" />
          ))}
          {h?.contacts.map((c) => (
            <circle key={c.id} cx={c.x} cy={-c.y} r="0.8" fill={c.alive ? '#ff7a62' : '#666'} />
          ))}
        </svg>
        <h2>Timeline</h2>
        <div className="log">
          {props.snap.logs.map((l, i) => (
            <div key={i}>{formatTime(l.t)} {l.station} {l.text}</div>
          ))}
        </div>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={props.onRetry}>Repeat</button>
          <button type="button" className="btn" onClick={props.onMenu}>Menu</button>
        </div>
    </MenuFrame>
  )
}
