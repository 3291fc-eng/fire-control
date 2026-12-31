import { PRESET_DRILLS } from '../data/drills'
import { GLOSSARY } from '../data/glossary'
import { PLATFORMS } from '../data/platforms'
import { SURFACE } from '../data/surface'
import { WEAPONS } from '../data/weapons'
import { loadCustomDrills, loadSave } from '../storage'
import type { DrillDef, GameScreen, Settings } from '../sim/types'
import { MenuFrame, RadarMark } from './Chrome'
import type { JSX } from 'react'

export function MainMenu(props: {
  settings: Settings
  onNavigate: (s: GameScreen) => void
  onStartDrill: (d: DrillDef) => void
  onLive: () => void
  onContinue: () => void
}): JSX.Element {
  const custom = loadCustomDrills()
  const hasSave = Boolean(loadSave())
  return (
    <MenuFrame>
      <div className="menu-brand">
        <RadarMark size={48} />
        <div>
          <h1 className="hero-title">Fire Control</h1>
          <p>Submarine combat station</p>
        </div>
      </div>
        <div className="menu-actions">
          <button type="button" className="btn primary" onClick={props.onLive}>LIVE</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('briefing')}>Drill</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('tutorial')}>Instruction</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('editor')}>Drill editor</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('custom')}>Fit and display</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('database')}>Platform database</button>
          <button type="button" className="btn" onClick={() => props.onNavigate('glossary')}>Glossary</button>
          {hasSave ? <button type="button" className="btn" onClick={props.onContinue}>Continue</button> : null}
        </div>
        <h2>Preset drills</h2>
        <div className="drill-list">
          {PRESET_DRILLS.map((d) => (
            <button key={d.id} type="button" className="contact-row" onClick={() => props.onStartDrill(d)}>
              <strong>{d.name}</strong>
              <span>{d.summary}</span>
            </button>
          ))}
          {custom.map((d) => (
            <button key={d.id} type="button" className="contact-row" onClick={() => props.onStartDrill(d)}>
              <strong>{d.name}</strong>
              <span>{d.summary || 'Custom drill'}</span>
            </button>
          ))}
        </div>
    </MenuFrame>
  )
}

export function Briefing(props: { drill: DrillDef; live?: boolean; onStart: () => void; onBack: () => void }): JSX.Element {
  return (
    <MenuFrame subtitle={props.live ? 'LIVE patrol briefing' : 'Drill briefing'}>
      <div className={`briefing ${props.live ? 'live-brief' : ''}`}>
        {props.live ? <div className="live-banner">LIVE</div> : null}
        <h1 className="hero-title">{props.drill.name}</h1>
        <pre className="brief-text">{props.drill.briefing}</pre>
        <p>ROE {props.drill.roe} · time limit {Math.round(props.drill.timeLimitSec / 60)} min</p>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={props.onStart}>Proceed</button>
          <button type="button" className="btn" onClick={props.onBack}>Back</button>
        </div>
      </div>
    </MenuFrame>
  )
}

export function Customisation(props: { settings: Settings; onSettings: (s: Settings) => void; onBack: () => void }): JSX.Element {
  const s = props.settings
  const boat = PLATFORMS.find((p) => p.id === s.ownPlatformId) ?? PLATFORMS[0]
  return (
    <MenuFrame subtitle="Fit and display">
        <h1 className="hero-title">Fit and display</h1>
        <div className="form-grid">
          <label className="field">
            Own boat
            <select
              value={s.ownPlatformId}
              onChange={(e) => {
                const p = PLATFORMS.find((x) => x.id === e.target.value)
                props.onSettings({ ...s, ownPlatformId: e.target.value, loadout: p ? [...p.defaultLoadout] : s.loadout })
              }}
            >
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {p.hull}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Theme
            <select value={s.theme} onChange={(e) => props.onSettings({ ...s, theme: e.target.value as Settings['theme'] })}>
              <option value="raf">RAF ops-room</option>
              <option value="green">Green phosphor</option>
              <option value="amber">Amber phosphor</option>
              <option value="ice">Ice sector-ops</option>
            </select>
          </label>
          <label className="field">
            Realism
            <select value={s.realism} onChange={(e) => props.onSettings({ ...s, realism: e.target.value as Settings['realism'] })}>
              <option value="assisted">Assisted</option>
              <option value="standard">Standard</option>
              <option value="manual">Manual TMA</option>
            </select>
          </label>
          <label className="field">
            Difficulty
            <select value={s.difficulty} onChange={(e) => props.onSettings({ ...s, difficulty: e.target.value as Settings['difficulty'] })}>
              <option value="training">Training</option>
              <option value="standard">Standard</option>
              <option value="veteran">Veteran</option>
              <option value="elite">Elite</option>
            </select>
          </label>
          <label className="field">
            Layout
            <select value={s.layout} onChange={(e) => props.onSettings({ ...s, layout: e.target.value as Settings['layout'] })}>
              <option value="standard">Standard</option>
              <option value="sonar-focus">Sonar focus</option>
              <option value="weapons-focus">Weapons focus</option>
            </select>
          </label>
          <label className="field">
            Sound
            <select value={s.sound ? 'on' : 'off'} onChange={(e) => props.onSettings({ ...s, sound: e.target.value === 'on' })}>
              <option value="on">On</option>
              <option value="off">Off</option>
            </select>
          </label>
        </div>
        <p>Loadout for {boat.name}</p>
        <div className="form-grid">
          {s.loadout.map((w, i) => (
            <label key={i} className="field">
              Tube slot {i + 1}
              <select
                value={w}
                onChange={(e) => {
                  const loadout = [...s.loadout]
                  loadout[i] = e.target.value
                  props.onSettings({ ...s, loadout })
                }}
              >
                {WEAPONS.map((wp) => (
                  <option key={wp.id} value={wp.id}>{wp.name}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button type="button" className="btn" onClick={props.onBack}>Back</button>
    </MenuFrame>
  )
}

export function Database(props: { onBack: () => void }): JSX.Element {
  return (
    <MenuFrame wide subtitle="Platform database">
        <h1 className="hero-title">Platform database</h1>
        <table className="table">
          <thead>
            <tr><th>Boat</th><th>Navy</th><th>Hull</th><th>Speed</th><th>Depth</th><th>Tubes</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {PLATFORMS.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td><td>{p.navy}</td><td>{p.hull}</td><td>{p.maxSpeedKt} kt</td><td>{p.maxDepthM} m</td><td>{p.tubes}</td><td>{p.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Surface</h2>
        <table className="table">
          <thead><tr><th>Ship</th><th>Kind</th><th>Speed</th><th>Notes</th></tr></thead>
          <tbody>
            {SURFACE.map((s) => (
              <tr key={s.id}><td>{s.name}</td><td>{s.kind}</td><td>{s.maxSpeedKt} kt</td><td>{s.notes}</td></tr>
            ))}
          </tbody>
        </table>
        <h2>Weapons</h2>
        <table className="table">
          <thead><tr><th>Weapon</th><th>Kind</th><th>Speed</th><th>Range</th><th>Seeker</th></tr></thead>
          <tbody>
            {WEAPONS.map((w) => (
              <tr key={w.id}><td>{w.name}</td><td>{w.kind}</td><td>{w.speedKt} kt</td><td>{w.rangeNm} nm</td><td>{w.seeker}</td></tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn" onClick={props.onBack}>Back</button>
    </MenuFrame>
  )
}

export function GlossaryScreen(props: { onBack: () => void }): JSX.Element {
  return (
    <MenuFrame subtitle="Glossary">
        <h1 className="hero-title">Glossary</h1>
        <dl>
          {GLOSSARY.map((g) => (
            <div key={g.term}>
              <dt>{g.term}</dt>
              <dd>{g.definition}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="btn" onClick={props.onBack}>Back</button>
    </MenuFrame>
  )
}
