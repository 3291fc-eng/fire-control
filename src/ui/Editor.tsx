import { useState } from 'react'
import { PLATFORMS } from '../data/platforms'
import { REGIONS } from '../data/regions'
import { SURFACE } from '../data/surface'
import { exportDrillJson, loadCustomDrills, parseDrillJson, saveCustomDrills } from '../storage'
import type { DrillContact, DrillDef, DrillMine, Settings } from '../sim/types'
import { MenuFrame } from './Chrome'
import type { JSX } from 'react'

function blankDrill(settings: Settings): DrillDef {
  return {
    id: `custom-${Date.now()}`,
    name: 'Custom drill',
    summary: 'Operator-built drill',
    briefing: 'Proceed as briefed. Build the picture and meet the objectives.',
    regionId: 'natlantic',
    ownPlatformId: settings.ownPlatformId,
    environment: { seaState: 3, layerDepthM: 60, ambientDb: 70, weather: 'overcast', timeOfDay: 'day', iceCover: false },
    roe: 'weapons-tight',
    difficulty: settings.difficulty,
    timeLimitSec: 45 * 60,
    realism: settings.realism,
    contacts: [],
    mines: [],
    objectives: [
      { kind: 'survive', label: 'Own ship survives', done: false },
      { kind: 'classify', label: 'Classify contacts', done: false },
    ],
    events: [],
    live: false,
    custom: true,
  }
}

export function Editor(props: { settings: Settings; onPlay: (d: DrillDef) => void; onBack: () => void }): JSX.Element {
  const [drill, setDrill] = useState<DrillDef>(() => blankDrill(props.settings))
  const [saved, setSaved] = useState<DrillDef[]>(() => loadCustomDrills())
  const [jsonText, setJsonText] = useState('')

  const persist = (next: DrillDef): void => {
    const list = saved.filter((d) => d.id !== next.id).concat(next)
    saveCustomDrills(list)
    setSaved(list)
  }

  return (
    <MenuFrame wide subtitle="Drill editor">
        <h1 className="hero-title">Drill editor</h1>
        <div className="form-grid">
          <label className="field">Name<input value={drill.name} onChange={(e) => setDrill({ ...drill, name: e.target.value })} /></label>
          <label className="field">
            Region
            <select value={drill.regionId} onChange={(e) => setDrill({ ...drill, regionId: e.target.value, environment: { ...drill.environment, iceCover: e.target.value === 'arctic' } })}>
              {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <label className="field">
            Own boat
            <select value={drill.ownPlatformId} onChange={(e) => setDrill({ ...drill, ownPlatformId: e.target.value })}>
              {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field">
            ROE
            <select value={drill.roe} onChange={(e) => setDrill({ ...drill, roe: e.target.value as DrillDef['roe'] })}>
              <option value="weapons-hold">Weapons hold</option>
              <option value="weapons-tight">Weapons tight</option>
              <option value="weapons-free">Weapons free</option>
            </select>
          </label>
          <label className="field">Sea state<input type="number" value={drill.environment.seaState} onChange={(e) => setDrill({ ...drill, environment: { ...drill.environment, seaState: Number(e.target.value) } })} /></label>
          <label className="field">Layer m<input type="number" value={drill.environment.layerDepthM} onChange={(e) => setDrill({ ...drill, environment: { ...drill.environment, layerDepthM: Number(e.target.value) } })} /></label>
          <label className="field">Time limit min<input type="number" value={Math.round(drill.timeLimitSec / 60)} onChange={(e) => setDrill({ ...drill, timeLimitSec: Number(e.target.value) * 60 })} /></label>
          <label className="field">
            Difficulty
            <select value={drill.difficulty} onChange={(e) => setDrill({ ...drill, difficulty: e.target.value as DrillDef['difficulty'] })}>
              <option value="training">Training</option>
              <option value="standard">Standard</option>
              <option value="veteran">Veteran</option>
              <option value="elite">Elite</option>
            </select>
          </label>
        </div>
        <label className="field">Briefing<textarea rows={5} value={drill.briefing} onChange={(e) => setDrill({ ...drill, briefing: e.target.value })} /></label>

        <h2>Contacts</h2>
        {drill.contacts.map((c, i) => (
          <div key={i} className="form-grid">
            <select value={c.platformId} onChange={(e) => {
              const contacts = drill.contacts.slice()
              const id = e.target.value
              const plat = PLATFORMS.find((p) => p.id === id)
              const surf = SURFACE.find((s) => s.id === id)
              contacts[i] = { ...c, platformId: id, kind: plat ? 'submarine' : (surf?.kind ?? 'merchant') }
              setDrill({ ...drill, contacts })
            }}>
              {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              {SURFACE.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={c.allegiance} onChange={(e) => {
              const contacts = drill.contacts.slice()
              contacts[i] = { ...c, allegiance: e.target.value as DrillContact['allegiance'] }
              setDrill({ ...drill, contacts })
            }}>
              <option value="hostile">Hostile</option>
              <option value="neutral">Neutral</option>
              <option value="unknown">Unknown</option>
            </select>
            <input type="number" value={c.x} onChange={(e) => { const contacts = drill.contacts.slice(); contacts[i] = { ...c, x: Number(e.target.value) }; setDrill({ ...drill, contacts }) }} />
            <input type="number" value={c.y} onChange={(e) => { const contacts = drill.contacts.slice(); contacts[i] = { ...c, y: Number(e.target.value) }; setDrill({ ...drill, contacts }) }} />
            <input type="number" value={c.courseDeg} onChange={(e) => { const contacts = drill.contacts.slice(); contacts[i] = { ...c, courseDeg: Number(e.target.value) }; setDrill({ ...drill, contacts }) }} />
            <input type="number" value={c.speedKt} onChange={(e) => { const contacts = drill.contacts.slice(); contacts[i] = { ...c, speedKt: Number(e.target.value) }; setDrill({ ...drill, contacts }) }} />
            <button type="button" className="btn" onClick={() => setDrill({ ...drill, contacts: drill.contacts.filter((_, j) => j !== i) })}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setDrill({
          ...drill,
          contacts: drill.contacts.concat({ platformId: 'merchant', kind: 'merchant', allegiance: 'neutral', x: 10, y: 12, depthM: 0, courseDeg: 270, speedKt: 12, name: 'Contact' }),
        })}>Add contact</button>

        <h2>Mines</h2>
        {drill.mines.map((m, i) => (
          <div key={i} className="form-grid">
            <select value={m.kind} onChange={(e) => { const mines = drill.mines.slice(); mines[i] = { ...m, kind: e.target.value as DrillMine['kind'] }; setDrill({ ...drill, mines }) }}>
              <option value="moored">Moored</option>
              <option value="bottom">Bottom</option>
              <option value="rising">Rising</option>
            </select>
            <input type="number" value={m.x} onChange={(e) => { const mines = drill.mines.slice(); mines[i] = { ...m, x: Number(e.target.value) }; setDrill({ ...drill, mines }) }} />
            <input type="number" value={m.y} onChange={(e) => { const mines = drill.mines.slice(); mines[i] = { ...m, y: Number(e.target.value) }; setDrill({ ...drill, mines }) }} />
            <button type="button" className="btn" onClick={() => setDrill({ ...drill, mines: drill.mines.filter((_, j) => j !== i) })}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setDrill({ ...drill, mines: drill.mines.concat({ kind: 'moored', x: 0, y: 10, depthM: 40 }) })}>Add mine</button>

        <h2>Saved drills</h2>
        {saved.map((d) => (
          <button key={d.id} type="button" className="contact-row" onClick={() => setDrill(d)}>{d.name}</button>
        ))}

        <label className="field">JSON<textarea rows={6} value={jsonText} onChange={(e) => setJsonText(e.target.value)} /></label>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => persist(drill)}>Save</button>
          <button type="button" className="btn" onClick={() => setJsonText(exportDrillJson(drill))}>Export JSON</button>
          <button type="button" className="btn" onClick={() => { const parsed = parseDrillJson(jsonText); if (parsed) setDrill(parsed) }}>Import JSON</button>
          <button type="button" className="btn primary" onClick={() => props.onPlay(drill)}>Play</button>
          <button type="button" className="btn" onClick={props.onBack}>Back</button>
        </div>
    </MenuFrame>
  )
}
