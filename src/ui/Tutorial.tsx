import { useState } from 'react'
import { DRILL_BY_ID } from '../data/drills'
import type { DrillDef } from '../sim/types'
import { MenuFrame } from './Chrome'
import type { JSX } from 'react'

const STEPS = [
  {
    title: 'Bearings only',
    body: 'Passive sonar gives a bearing, not a range. A contact on a steady bearing may be close and slow, or distant and fast. Do not fire on bearing alone.',
  },
  {
    title: 'Own-ship manoeuvre',
    body: 'Hold a first leg on a steady course and speed. Then alter course or speed. The change in bearing rate after the manoeuvre is what lets you resolve range.',
  },
  {
    title: 'Two legs and Ekelund',
    body: 'Compare bearing rates on the two legs. Ekelund ranging uses the change in own across-LOS speed divided by the change in bearing rate. Treat the figure as a starting range, then refine.',
  },
  {
    title: 'Residuals',
    body: 'Enter range, course and speed at the TMA station. The dot stack shows measured minus predicted bearing. A good solution keeps the dots near zero without a trend.',
  },
  {
    title: 'The layer',
    body: 'Sound bends with depth. Crossing the layer can hide a contact or reveal it. In deep water, convergence zones may give a second chance around 30 nautical miles, with a shadow zone in between.',
  },
  {
    title: 'Weapon safety',
    body: 'Flood, equalise, then open the outer door. Set run-to-enable so the seeker does not look back at own ship. Snapshot fire is for a close threat when there is no time for a full solution.',
  },
]

export function Tutorial(props: { onStart: (d: DrillDef) => void; onBack: () => void }): JSX.Element {
  const [i, setI] = useState(0)
  const step = STEPS[i]
  return (
    <MenuFrame subtitle="Instruction">
        <h1 className="hero-title">Instruction</h1>
        <p>Step {i + 1} of {STEPS.length}</p>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="btn-row">
          <button type="button" className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
          {i < STEPS.length - 1 ? (
            <button type="button" className="btn primary" onClick={() => setI(i + 1)}>Next</button>
          ) : (
            <button type="button" className="btn primary" onClick={() => props.onStart(DRILL_BY_ID['tma-merchant'])}>Start merchant TMA</button>
          )}
          <button type="button" className="btn" onClick={props.onBack}>Back</button>
        </div>
    </MenuFrame>
  )
}
