import { WEAPONS, WEAPON_BY_ID } from '../data/weapons'
import { formatTime } from '../sim/math'
import type { FireControlSim } from '../sim/engine'
import type { Settings, SimSnapshot } from '../sim/types'
import { sfx } from '../audio/sound'
import type { JSX } from 'react'

function click(sound: boolean): void {
  if (sound) sfx.click()
}

export function ShipPanel(props: { sim: FireControlSim; snap: SimSnapshot; sound: boolean }): JSX.Element {
  const { sim, snap, sound } = props
  const o = snap.own
  return (
    <section className="panel">
      <div className="panel-title">Ship control</div>
      <label className="field">
        Course °
        <input
          type="number"
          defaultValue={Math.round(o.orderedCourse)}
          onBlur={(e) => {
            click(sound)
            sim.orderCourse(Number(e.target.value))
          }}
        />
      </label>
      <label className="field">
        Speed kt
        <input
          type="number"
          defaultValue={Math.round(o.orderedSpeed)}
          onBlur={(e) => {
            click(sound)
            sim.orderSpeed(Number(e.target.value))
          }}
        />
      </label>
      <label className="field">
        Depth m
        <input
          type="number"
          defaultValue={Math.round(o.orderedDepth)}
          onBlur={(e) => {
            click(sound)
            sim.orderDepth(Number(e.target.value))
          }}
        />
      </label>
      <div className="btn-row">
        <button type="button" className={`btn ${o.quietMode ? 'primary' : ''}`} onClick={() => { click(sound); sim.setQuiet(!o.quietMode) }}>
          Quiet
        </button>
        <button type="button" className={`btn ${o.mastRaised ? 'primary' : ''}`} onClick={() => { click(sound); sim.raiseMast(!o.mastRaised) }}>
          Masts
        </button>
        <button type="button" className={`btn ${o.floatingWire ? 'primary' : ''}`} onClick={() => { click(sound); sim.deployWire(!o.floatingWire) }}>
          Wire
        </button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.deployBuoy() }}>Buoy</button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.pingActive(); if (sound) sfx.ping() }}>Active ping</button>
      </div>
      <div className="btn-row">
        <button type="button" className="btn danger" onClick={() => { click(sound); sim.emergencyDeep() }}>Emergency deep</button>
        <button type="button" className="btn danger" onClick={() => { click(sound); sim.emergencyBlow() }}>Emergency blow</button>
      </div>
      <p className="hint">
        Actual {o.courseDeg.toFixed(0)}° / {o.speedKt.toFixed(1)} kt / {o.depthM.toFixed(0)} m
        {o.cavitation ? ' · cavitation' : ''}
        {o.grounded ? ' · grounding' : ''}
      </p>
    </section>
  )
}

export function WeaponPanel(props: { sim: FireControlSim; snap: SimSnapshot; sound: boolean }): JSX.Element {
  const { sim, snap, sound } = props
  const tube = snap.own.tubes[snap.selectedTube]
  const preset = snap.preset
  return (
    <section className="panel">
      <div className="panel-title">Weapon control</div>
      <div className="tube-row">
        {snap.own.tubes.map((t) => (
          <button
            key={t.index}
            type="button"
            className={`btn tube-btn ${t.state === 'door-open' ? 'primary' : ''} ${snap.selectedTube === t.index ? 'selected' : ''}`}
            onClick={() => { click(sound); sim.selectTube(t.index) }}
          >
            T{t.index + 1} {t.state}
          </button>
        ))}
      </div>
      <label className="field">
        Load
        <select
          value={tube?.weaponId ?? ''}
          onChange={(e) => {
            click(sound)
            sim.loadTube(snap.selectedTube, e.target.value)
          }}
        >
          {WEAPONS.filter((w) => w.kind !== 'slbm').map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
      </label>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => { click(sound); sim.floodTube(snap.selectedTube); if (sound) sfx.flood() }}>Flood</button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.equaliseTube(snap.selectedTube) }}>Equalise</button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.openDoor(snap.selectedTube) }}>Open door</button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.shutDoor(snap.selectedTube) }}>Shut door</button>
      </div>
      <label className="field">
        Run-to-enable yd
        <input type="number" value={preset.runToEnableYd} onChange={(e) => sim.setPreset({ runToEnableYd: Number(e.target.value) })} />
      </label>
      <label className="field">
        Search depth m
        <input type="number" value={preset.searchDepthM} onChange={(e) => sim.setPreset({ searchDepthM: Number(e.target.value) })} />
      </label>
      <label className="field">
        Ceiling m
        <input type="number" value={preset.ceilingM} onChange={(e) => sim.setPreset({ ceilingM: Number(e.target.value) })} />
      </label>
      <label className="field">
        Floor m
        <input type="number" value={preset.floorM} onChange={(e) => sim.setPreset({ floorM: Number(e.target.value) })} />
      </label>
      <label className="field">
        Seeker
        <select value={preset.seeker} onChange={(e) => sim.setPreset({ seeker: e.target.value as typeof preset.seeker })}>
          <option value="passive">Passive</option>
          <option value="active">Active</option>
          <option value="both">Active / passive</option>
        </select>
      </label>
      <div className="btn-row">
        <button type="button" className={`btn ${preset.wireGuide ? 'primary' : ''}`} onClick={() => sim.setPreset({ wireGuide: !preset.wireGuide })}>Wire guide</button>
        <button type="button" className={`btn ${preset.snapshot ? 'primary' : ''}`} onClick={() => sim.setPreset({ snapshot: !preset.snapshot })}>Snapshot</button>
        <button type="button" className="btn" onClick={() => sim.setPreset({ speedMode: preset.speedMode === 'high' ? 'low' : 'high' })}>
          Speed {preset.speedMode}
        </button>
      </div>
      <div className="btn-row">
        <button
          type="button"
          className="btn danger"
          onClick={() => {
            click(sound)
            if (window.confirm('Fire selected tube?')) {
              const msg = sim.fireTube(snap.selectedTube)
              if (sound) sfx.launch()
              if (msg !== 'Fired.') window.alert(msg)
            }
          }}
        >
          Fire
        </button>
        <button type="button" className="btn" onClick={() => { click(sound); sim.launchDecoy() }}>Decoy ({snap.own.decoys})</button>
        <button type="button" className="btn" onClick={() => sim.cutWire()}>Cut wire</button>
      </div>
      <label className="field">
        Wire steer °
        <input type="number" defaultValue={Math.round(snap.own.courseDeg)} onBlur={(e) => sim.steerWeapon(Number(e.target.value))} />
      </label>
      <p className="hint">{tube?.weaponId ? WEAPON_BY_ID[tube.weaponId]?.name : 'Tube empty'} · ROE {snap.roe}</p>
      <p className="hint">Open the Torpedo or Missile tab to set run, seeker, flight and calibration.</p>
    </section>
  )
}

export function DamagePanel(props: { sim: FireControlSim; snap: SimSnapshot; sound: boolean }): JSX.Element {
  const { sim, snap, sound } = props
  const c = snap.casualty
  return (
    <section className="panel">
      <div className="panel-title">Damage control</div>
      <p>Hull {snap.own.health.toFixed(0)}% · fire {snap.own.fire.toFixed(0)} · flood {snap.own.flooding.toFixed(0)}</p>
      <p>Reactor {snap.own.reactorOk ? 'online' : 'scram'} · propulsion {snap.own.propulsionOk ? 'available' : 'limited'}</p>
      {c.kind !== 'none' && !c.resolved ? (
        <>
          <p className="lamp bad">Casualty: {c.kind} ({c.severity.toFixed(0)})</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => { click(sound); sim.damageAction('fight-fire') }}>Fight fire</button>
            <button type="button" className="btn" onClick={() => { click(sound); sim.damageAction('isolate-flood') }}>Isolate flood</button>
            <button type="button" className="btn" onClick={() => { click(sound); sim.damageAction('shut-door') }}>Shut tube</button>
            <button type="button" className="btn" onClick={() => { click(sound); sim.damageAction('recover-scram') }}>Recover scram</button>
          </div>
        </>
      ) : (
        <p className="hint">No outstanding casualty.</p>
      )}
    </section>
  )
}

export function CommsPanel(props: { sim: FireControlSim; snap: SimSnapshot; sound: boolean }): JSX.Element {
  const { sim, snap, sound } = props
  return (
    <section className="panel">
      <div className="panel-title">Communications</div>
      {snap.eams.length === 0 ? <p className="hint">No traffic.</p> : null}
      {snap.eams.map((eam) => (
        <div key={eam.id} className="eam-card">
          <strong>{eam.title}</strong>
          <p>{eam.received ? eam.body : 'Traffic waiting for a communications path.'}</p>
          {eam.received && !eam.authenticated ? (
            <EamAuth
              authenticatorHint={eam.authenticator}
              onAuth={(officer, code) => {
                click(sound)
                return sim.authenticateEam(eam.id, officer, code)
              }}
            />
          ) : null}
          {eam.authenticated ? <p className="lamp on">Authenticated</p> : null}
        </div>
      ))}
      {snap.own.slbmReady ? (
        <button
          type="button"
          className="btn danger"
          onClick={() => {
            click(sound)
            window.alert(sim.launchDrill())
          }}
        >
          Strategic launch
        </button>
      ) : null}
    </section>
  )
}

function EamAuth(props: { authenticatorHint: string; onAuth: (officer: 'A' | 'B', code: string) => string }): JSX.Element {
  return (
    <form
      className="form-grid"
      onSubmit={(ev) => {
        ev.preventDefault()
        const fd = new FormData(ev.currentTarget)
        const officer = String(fd.get('officer')) === 'B' ? 'B' : 'A'
        const code = String(fd.get('code') ?? '')
        window.alert(props.onAuth(officer, code))
      }}
    >
      <label className="field">
        Officer
        <select name="officer" defaultValue="A">
          <option value="A">Officer A</option>
          <option value="B">Officer B</option>
        </select>
      </label>
      <label className="field">
        Authenticator
        <input name="code" placeholder={props.authenticatorHint.replace(/[A-Z0-9]/g, '·')} />
      </label>
      <button type="submit" className="btn primary">Authenticate</button>
    </form>
  )
}

export function LogPanel(props: { snap: SimSnapshot }): JSX.Element {
  return (
    <div className="log">
      {props.snap.logs.slice().reverse().map((l, i) => (
        <div key={`${l.t}-${i}`}>
          <span>{formatTime(l.t)}</span> <strong>{l.station}</strong> {l.text}
        </div>
      ))}
    </div>
  )
}

export function applyTheme(settings: Settings): void {
  const themes = ['theme-raf', 'theme-green', 'theme-amber', 'theme-ice', 'theme-glass']
  document.body.classList.remove(...themes)
  document.documentElement.classList.remove(...themes)
  const root = document.getElementById('root')
  root?.classList.remove(...themes)
  const cls = `theme-${settings.theme}`
  document.body.classList.add(cls)
  document.documentElement.classList.add(cls)
  root?.classList.add(cls)
}
