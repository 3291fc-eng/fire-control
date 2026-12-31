import { WEAPONS, WEAPON_BY_ID } from '../data/weapons'
import { useEffect } from 'react'
import type { FireControlSim } from '../sim/engine'
import type { SimSnapshot } from '../sim/types'
import type { JSX } from 'react'

const TORPEDOES = WEAPONS.filter((w) => w.kind === 'torpedo' || w.kind === 'asw-torpedo')
const MISSILES = WEAPONS.filter((w) => w.kind === 'cruise' || w.kind === 'asuw')

export function TorpedoScreen(props: { sim: FireControlSim; snap: SimSnapshot }): JSX.Element {
  const { sim, snap } = props
  const p = snap.preset
  const tube = snap.own.tubes[snap.selectedTube]
  const loaded = tube?.weaponId ? WEAPON_BY_ID[tube.weaponId] : undefined
  useEffect(() => {
    if (!loaded || (loaded.kind !== 'torpedo' && loaded.kind !== 'asw-torpedo')) {
      const fallback = TORPEDOES[0]?.id
      if (fallback) sim.loadTube(snap.selectedTube, fallback)
    }
  }, [loaded, sim, snap.selectedTube])
  return (
    <div className="weapon-screen">
      <div className="panel-title">Torpedo configuration</div>
      <p className="hint">Conventional heavyweight and lightweight torpedo presets. Settings apply to the next shot from the selected tube.</p>
      <div className="weapon-screen-grid">
        <section className="panel">
          <div className="panel-title">Weapon and tube</div>
          <label className="field">
            Selected tube
            <select value={snap.selectedTube} onChange={(e) => sim.selectTube(Number(e.target.value))}>
              {snap.own.tubes.map((t) => (
                <option key={t.index} value={t.index}>Tube {t.index + 1} · {t.state}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Torpedo
            <select
              value={loaded && (loaded.kind === 'torpedo' || loaded.kind === 'asw-torpedo') ? loaded.id : TORPEDOES[0]?.id}
              onChange={(e) => sim.loadTube(snap.selectedTube, e.target.value)}
            >
              {TORPEDOES.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </label>
          <p className="hint">{loaded ? `${loaded.name} · ${loaded.speedKt} kt · ${loaded.rangeNm} nm · ${loaded.seeker}` : 'No torpedo in the selected tube.'}</p>
        </section>

        <section className="panel">
          <div className="panel-title">Run and search</div>
          <label className="field">Run-to-enable yd<input type="number" value={p.runToEnableYd} onChange={(e) => sim.setPreset({ runToEnableYd: Number(e.target.value) })} /></label>
          <label className="field">Gyro angle °<input type="number" value={p.gyroAngleDeg} onChange={(e) => sim.setPreset({ gyroAngleDeg: Number(e.target.value) })} /></label>
          <label className="field">
            Search pattern
            <select value={p.searchPattern} onChange={(e) => sim.setPreset({ searchPattern: e.target.value as typeof p.searchPattern })}>
              <option value="straight">Straight</option>
              <option value="snake">Snake</option>
              <option value="circle">Circle</option>
            </select>
          </label>
          <label className="field">Snake width °<input type="number" value={p.snakeWidthDeg} onChange={(e) => sim.setPreset({ snakeWidthDeg: Number(e.target.value) })} /></label>
          <label className="field">Search depth m<input type="number" value={p.searchDepthM} onChange={(e) => sim.setPreset({ searchDepthM: Number(e.target.value) })} /></label>
          <label className="field">Ceiling m<input type="number" value={p.ceilingM} onChange={(e) => sim.setPreset({ ceilingM: Number(e.target.value) })} /></label>
          <label className="field">Floor m<input type="number" value={p.floorM} onChange={(e) => sim.setPreset({ floorM: Number(e.target.value) })} /></label>
        </section>

        <section className="panel">
          <div className="panel-title">Seeker and calibration</div>
          <label className="field">
            Seeker
            <select value={p.seeker} onChange={(e) => sim.setPreset({ seeker: e.target.value as typeof p.seeker })}>
              <option value="passive">Passive</option>
              <option value="active">Active</option>
              <option value="both">Active / passive</option>
            </select>
          </label>
          <label className="field">
            Speed
            <select value={p.speedMode} onChange={(e) => sim.setPreset({ speedMode: e.target.value as typeof p.speedMode })}>
              <option value="low">Low</option>
              <option value="high">High</option>
            </select>
          </label>
          <div className="btn-row">
            <button type="button" className={`btn ${p.wireGuide ? 'primary' : ''}`} onClick={() => sim.setPreset({ wireGuide: !p.wireGuide })}>Wire guide</button>
            <button type="button" className={`btn ${p.snapshot ? 'primary' : ''}`} onClick={() => sim.setPreset({ snapshot: !p.snapshot })}>Snapshot</button>
          </div>
          <label className="field">Gyro bias °<input type="number" step="0.1" value={p.gyroBiasDeg} onChange={(e) => sim.setPreset({ gyroBiasDeg: Number(e.target.value) })} /></label>
          <label className="field">Depth bias m<input type="number" step="1" value={p.depthBiasM} onChange={(e) => sim.setPreset({ depthBiasM: Number(e.target.value) })} /></label>
          <label className="field">Speed trim kt<input type="number" step="0.5" value={p.speedTrimKt} onChange={(e) => sim.setPreset({ speedTrimKt: Number(e.target.value) })} /></label>
          <p className="hint">Calibration trims are applied to the ordered gyro, search depth and run speed.</p>
        </section>
      </div>
    </div>
  )
}

export function MissileScreen(props: { sim: FireControlSim; snap: SimSnapshot }): JSX.Element {
  const { sim, snap } = props
  const p = snap.preset
  const tube = snap.own.tubes[snap.selectedTube]
  const loaded = tube?.weaponId ? WEAPON_BY_ID[tube.weaponId] : undefined
  useEffect(() => {
    if (!loaded || (loaded.kind !== 'cruise' && loaded.kind !== 'asuw')) {
      const fallback = MISSILES[0]?.id
      if (fallback) sim.loadTube(snap.selectedTube, fallback)
    }
  }, [loaded, sim, snap.selectedTube])
  return (
    <div className="weapon-screen">
      <div className="panel-title">Missile configuration</div>
      <p className="hint">Conventional anti-ship and cruise missile presets. No strategic weapons are handled on this screen.</p>
      <div className="weapon-screen-grid">
        <section className="panel">
          <div className="panel-title">Weapon and tube</div>
          <label className="field">
            Selected tube
            <select value={snap.selectedTube} onChange={(e) => sim.selectTube(Number(e.target.value))}>
              {snap.own.tubes.map((t) => (
                <option key={t.index} value={t.index}>Tube {t.index + 1} · {t.state}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Missile
            <select
              value={loaded && (loaded.kind === 'cruise' || loaded.kind === 'asuw') ? loaded.id : MISSILES[0]?.id}
              onChange={(e) => sim.loadTube(snap.selectedTube, e.target.value)}
            >
              {MISSILES.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </label>
          <p className="hint">{loaded && (loaded.kind === 'cruise' || loaded.kind === 'asuw') ? `${loaded.name} · ${loaded.kind} · ${loaded.rangeNm} nm · ${loaded.seeker}` : 'Loading a conventional missile into the selected tube.'}</p>
        </section>

        <section className="panel">
          <div className="panel-title">Flight and search</div>
          <label className="field">
            Profile
            <select value={p.missileProfile} onChange={(e) => sim.setPreset({ missileProfile: e.target.value as typeof p.missileProfile })}>
              <option value="sea-skim">Sea skim</option>
              <option value="cruise">Cruise</option>
            </select>
          </label>
          <label className="field">Cruise altitude m<input type="number" value={p.missileAltM} onChange={(e) => sim.setPreset({ missileAltM: Number(e.target.value) })} /></label>
          <label className="field">Enable range nm<input type="number" value={p.missileEnableNm} onChange={(e) => sim.setPreset({ missileEnableNm: Number(e.target.value) })} /></label>
          <label className="field">Launch bearing °<input type="number" value={p.missileBearingDeg} onChange={(e) => sim.setPreset({ missileBearingDeg: Number(e.target.value) })} /></label>
          <label className="field">Flight range nm<input type="number" value={p.missileRangeNm} onChange={(e) => sim.setPreset({ missileRangeNm: Number(e.target.value) })} /></label>
          <label className="field">
            Seeker
            <select value={p.seeker} onChange={(e) => sim.setPreset({ seeker: e.target.value as typeof p.seeker })}>
              <option value="passive">Passive</option>
              <option value="active">Active</option>
              <option value="both">Active / passive</option>
            </select>
          </label>
        </section>

        <section className="panel">
          <div className="panel-title">Calibration</div>
          <label className="field">Heading bias °<input type="number" step="0.1" value={p.headingBiasDeg} onChange={(e) => sim.setPreset({ headingBiasDeg: Number(e.target.value) })} /></label>
          <label className="field">Altitude trim m<input type="number" step="1" value={p.altTrimM} onChange={(e) => sim.setPreset({ altTrimM: Number(e.target.value) })} /></label>
          <p className="hint">Heading bias is added to the launch bearing. Altitude trim is added to the ordered cruise height.</p>
          <button
            type="button"
            className="btn"
            onClick={() => sim.setPreset({ missileBearingDeg: Math.round(snap.own.courseDeg), missileAltM: p.missileProfile === 'sea-skim' ? 8 : 30 })}
          >
            Align to own course
          </button>
        </section>
      </div>
    </div>
  )
}
