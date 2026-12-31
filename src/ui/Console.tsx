import { useEffect, useMemo, useState } from 'react'
import { REGION_BY_ID } from '../data/regions'
import { sampleDepth } from '../sim/bathy'
import type { FireControlSim } from '../sim/engine'
import { formatTime } from '../sim/math'
import type { Settings, SimSnapshot } from '../sim/types'
import { sfx, setAmbientLevel, startAmbient } from '../audio/sound'
import {
  BearingTimeDisplay,
  DISPLAY_TABS,
  GeoDisplay,
  LofarDisplay,
  ScopeDisplay,
  TmaDisplay,
  WaterfallDisplay,
  type DisplayTab,
} from './Displays'
import { CommsPanel, DamagePanel, LogPanel, ShipPanel, WeaponPanel } from './Panels'
import { MissileScreen, TorpedoScreen } from './WeaponScreens'
import type { JSX } from 'react'

const COMPRESSIONS = [1, 2, 4, 8, 16, 32, 60]

export function Console(props: {
  sim: FireControlSim
  snap: SimSnapshot
  settings: Settings
  onSave: () => void
  onAbort: () => void
  onSettings: (s: Settings) => void
}): JSX.Element {
  const { sim, snap, settings, onSave, onAbort } = props
  const [tab, setTab] = useState<DisplayTab>('geo')
  const [rangeNm, setRangeNm] = useState('8')
  const [courseDeg, setCourseDeg] = useState('180')
  const [speedKt, setSpeedKt] = useState('8')
  const [autoMsg, setAutoMsg] = useState('')
  const [classify, setClassify] = useState('Submarine')

  const seabed = useMemo(
    () => sampleDepth(snap.bathy, snap.regionId, snap.own.x, snap.own.y),
    [snap],
  )

  useEffect(() => {
    if (settings.sound) {
      startAmbient()
      setAmbientLevel(snap.own.speedKt / 40)
    }
  }, [settings.sound, snap.own.speedKt])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        sim.setPaused(!snap.paused)
      }
      if (e.key >= '1' && e.key <= '6') {
        sim.setCompression(COMPRESSIONS[Number(e.key) - 1] ?? 1)
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        const i = DISPLAY_TABS.findIndex((t) => t.id === tab)
        setTab(DISPLAY_TABS[(i + 1) % DISPLAY_TABS.length].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sim, snap.paused, tab])

  const selected = snap.tracks.find((t) => t.id === snap.selectedTrackId) ?? null
  const region = REGION_BY_ID[snap.regionId]

  return (
    <div className={`console layout-${settings.layout}`}>
      <header className="topbar">
        <strong>{snap.drill.live ? 'LIVE' : snap.drill.name}</strong>
        <span>{region?.name}</span>
        <span>{formatTime(snap.time)}</span>
        <span>{snap.paused ? 'HOLD' : `${snap.compression}×`}</span>
        <div className="btn-row">
          {COMPRESSIONS.map((n) => (
            <button key={n} type="button" className={`btn ${snap.compression === n ? 'primary' : ''}`} onClick={() => sim.setCompression(n)}>
              {n}×
            </button>
          ))}
          <button type="button" className="btn" onClick={() => sim.setPaused(!snap.paused)}>{snap.paused ? 'Run' : 'Pause'}</button>
          <button type="button" className="btn" onClick={onSave}>Save</button>
          <button type="button" className="btn danger" onClick={onAbort}>Secure</button>
        </div>
      </header>

      <div className="live-banner">{snap.alerts.length ? snap.alerts[snap.alerts.length - 1] : 'Weapon status: tubes loaded, outer doors shut.'}</div>

      <div className="console-grid">
        <aside className="panel contact-list">
          <div className="panel-title">Contacts</div>
          {snap.tracks.length === 0 ? <p className="hint">No tracks held.</p> : null}
          {snap.tracks.map((tr) => (
            <button
              key={tr.id}
              type="button"
              className={`contact-row ${snap.selectedTrackId === tr.id ? 'selected' : ''} ${tr.master ? 'master' : ''}`}
              onClick={() => sim.selectTrack(tr.id)}
            >
              <strong>{tr.number}</strong>
              <span>{tr.lastBearing.toFixed(1)}°</span>
              <span>{tr.classification}</span>
              <span>{tr.lost ? 'LOST' : `${tr.lastSnr.toFixed(0)} dB`}</span>
            </button>
          ))}
          {selected ? (
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => sim.promoteMaster(selected.id)}>Promote master</button>
              <select value={classify} onChange={(e) => setClassify(e.target.value)}>
                <option>Submarine</option>
                <option>Warship</option>
                <option>Merchant</option>
                <option>Fishing vessel</option>
                <option>Torpedo</option>
                <option>Mine-like</option>
              </select>
              <button type="button" className="btn" onClick={() => sim.classifyTrack(selected.id, classify)}>Classify</button>
            </div>
          ) : null}
        </aside>

        <main className="panel display-panel">
          <div className="tabs">
            {DISPLAY_TABS.map((t) => (
              <button key={t.id} type="button" className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="display-stage">
            {tab === 'geo' ? <GeoDisplay snap={snap} /> : null}
            {tab === 'waterfall' ? <WaterfallDisplay snap={snap} /> : null}
            {tab === 'lofar' ? <LofarDisplay snap={snap} /> : null}
            {tab === 'btime' ? <BearingTimeDisplay snap={snap} /> : null}
            {tab === 'tma' ? (
              <TmaDisplay
                snap={snap}
                rangeNm={rangeNm}
                courseDeg={courseDeg}
                speedKt={speedKt}
                autoMsg={autoMsg}
                onRange={setRangeNm}
                onCourse={setCourseDeg}
                onSpeed={setSpeedKt}
                onApply={() => {
                  if (!selected) return
                  sim.setSolution(selected.id, Number(rangeNm), Number(courseDeg), Number(speedKt))
                }}
                onAuto={() => {
                  if (!selected) return
                  setAutoMsg(sim.autoTma(selected.id))
                }}
              />
            ) : null}
            {tab === 'scope' ? <ScopeDisplay snap={snap} /> : null}
            {tab === 'torpedo' ? <TorpedoScreen sim={sim} snap={snap} /> : null}
            {tab === 'missile' ? <MissileScreen sim={sim} snap={snap} /> : null}
          </div>
        </main>

        <aside className="right-stack">
          <ShipPanel sim={sim} snap={snap} sound={settings.sound} />
          <WeaponPanel sim={sim} snap={snap} sound={settings.sound} />
          <CommsPanel sim={sim} snap={snap} sound={settings.sound} />
          <DamagePanel sim={sim} snap={snap} sound={settings.sound} />
        </aside>

        <LogPanel snap={snap} />
      </div>

      <footer className="statusbar">
        <span>CSE {snap.own.courseDeg.toFixed(0)}°</span>
        <span>SPD {snap.own.speedKt.toFixed(1)} kt</span>
        <span>DEP {snap.own.depthM.toFixed(0)} m</span>
        <span>SEABED {seabed.toFixed(0)} m</span>
        <span>LAYER {snap.env.layerDepthM} m</span>
        <span>SS {snap.env.seaState}</span>
        <span>HULL {snap.own.health.toFixed(0)}%</span>
        {snap.own.cavitation ? <span className="lamp warn">CAVITATION</span> : <span className="lamp on">QUIET ENOUGH</span>}
      </footer>
    </div>
  )
}

export function pingAlert(sound: boolean): void {
  if (sound) sfx.alert()
}
