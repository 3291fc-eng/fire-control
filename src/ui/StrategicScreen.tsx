import { PLATFORM_BY_ID } from '../data/platforms'
import { DEFAULT_STRATEGIC_CONFIG, STRATEGIC_PRESETS, WARHEAD_OPTIONS, YIELD_OPTIONS } from '../data/strategic'
import { WEAPONS, WEAPON_BY_ID } from '../data/weapons'
import { useEffect } from 'react'
import type { FireControlSim } from '../sim/engine'
import type { SimSnapshot, StrategicWarhead } from '../sim/types'
import type { JSX } from 'react'

export function StrategicScreen(props: { sim: FireControlSim; snap: SimSnapshot }): JSX.Element {
  const { sim, snap } = props
  const cfg = snap.strategic
  const platform = PLATFORM_BY_ID[snap.own.platformId]
  const slbms = WEAPONS.filter((w) => w.kind === 'slbm' && (w.nation === platform?.nation || w.nation === 'NATO'))
  const loaded = WEAPON_BY_ID[cfg.missileId]
  useEffect(() => {
    const own = PLATFORM_BY_ID[snap.own.platformId]
    const options = WEAPONS.filter((w) => w.kind === 'slbm' && (w.nation === own?.nation || w.nation === 'NATO'))
    if (!options.some((w) => w.id === cfg.missileId)) {
      sim.setStrategicConfig({ missileId: options[0]?.id ?? DEFAULT_STRATEGIC_CONFIG.missileId })
    }
  }, [cfg.missileId, sim, snap.own.platformId])
  const depthOk = snap.own.depthM >= 30 && snap.own.depthM <= 60
  const launchEams = snap.eams.filter((e) => e.order === 'launch-drill')
  const warhead = WARHEAD_OPTIONS.find((w) => w.id === cfg.warhead)
  return (
    <div className="weapon-screen">
      <div className="panel-title">Strategic launch config</div>
      <p className="hint">Game module for submarine-launched ballistic missiles. Warhead yields and vehicle counts are notional game figures, not real system data. Release requires launch-depth and two-officer EAM authentication.</p>
      <div className="weapon-screen-grid">
        <section className="panel">
          <div className="panel-title">Missile and aim</div>
          <label className="field">
            Configuration preset
            <select
              value=""
              onChange={(e) => {
                const preset = STRATEGIC_PRESETS.find((p) => p.id === e.target.value)
                if (preset) sim.setStrategicConfig(preset.config)
              }}
            >
              <option value="">Apply a preset…</option>
              {STRATEGIC_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <p className="hint">{STRATEGIC_PRESETS.find((p) => p.config.warhead === cfg.warhead && p.config.yieldKt === cfg.yieldKt)?.summary ?? 'Custom configuration.'}</p>
          <label className="field">
            Strategic missile
            <select value={cfg.missileId} onChange={(e) => sim.setStrategicConfig({ missileId: e.target.value })}>
              {slbms.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </label>
          <p className="hint">{loaded && loaded.kind === 'slbm' ? `${loaded.name} · ${loaded.nation} · ${loaded.rangeNm} nm max · ${loaded.speedKt} kt` : 'No strategic missile selected.'}</p>
          <label className="field">Aim bearing °<input type="number" value={cfg.bearingDeg} onChange={(e) => sim.setStrategicConfig({ bearingDeg: Number(e.target.value) })} /></label>
          <label className="field">Aim range nm<input type="number" value={cfg.rangeNm} onChange={(e) => sim.setStrategicConfig({ rangeNm: Number(e.target.value) })} /></label>
          <button
            type="button"
            className="btn"
            onClick={() => sim.setStrategicConfig({ bearingDeg: Math.round(snap.own.courseDeg) })}
          >
            Align to own course
          </button>
        </section>

        <section className="panel">
          <div className="panel-title">Warhead configuration</div>
          <label className="field">
            Warhead
            <select value={cfg.warhead} onChange={(e) => sim.setStrategicConfig({ warhead: e.target.value as StrategicWarhead })}>
              {WARHEAD_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>{w.label}</option>
              ))}
            </select>
          </label>
          <p className="hint">{warhead?.note}</p>
          <label className="field">
            Yield (notional)
            <select value={cfg.yieldKt} disabled={cfg.warhead === 'inert'} onChange={(e) => sim.setStrategicConfig({ yieldKt: Number(e.target.value) })}>
              {YIELD_OPTIONS.map((y) => (
                <option key={y.kt} value={y.kt}>{y.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Reentry vehicles
            <input type="number" min={2} max={8} value={cfg.vehicles} disabled={cfg.warhead !== 'multiple'} onChange={(e) => sim.setStrategicConfig({ vehicles: Number(e.target.value) })} />
          </label>
          <p className="hint">Multiple warhead ripples launch 2–8 vehicles with a 1.5° bearing spread.</p>
        </section>

        <section className="panel">
          <div className="panel-title">Release status</div>
          <p className={`lamp ${snap.own.slbmReady ? 'on' : 'bad'}`}>Strategic missiles {snap.own.slbmReady ? 'embarked' : 'not embarked'}</p>
          <p className={`lamp ${snap.own.launchAuthorised ? 'on' : 'warn'}`}>Launch {snap.own.launchAuthorised ? 'authorised' : 'not authorised'}</p>
          <p className={`lamp ${depthOk ? 'on' : 'warn'}`}>Depth {snap.own.depthM.toFixed(0)} m {depthOk ? '(launch depth)' : '(require 30–60 m)'}</p>
          <p className="hint">
            {launchEams.length === 0
              ? 'No launch EAM traffic. A FLASH EAM with the launch-drill order must be received and authenticated by both officers.'
              : `${launchEams.filter((e) => e.authenticated).length} of ${launchEams.length} launch EAM(s) authenticated. Authenticate in the communications panel.`}
          </p>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              if (window.confirm('Launch strategic missile?')) window.alert(sim.launchStrategic())
            }}
          >
            Launch
          </button>
        </section>
      </div>
    </div>
  )
}
