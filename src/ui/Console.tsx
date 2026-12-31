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
import { StationIdentity } from './Chrome'
import { CommsPanel, DamagePanel, LogPanel, ShipPanel, WeaponPanel } from './Panels'
import { MissileScreen, TorpedoScreen } from './WeaponScreens'
import { StrategicScreen } from './StrategicScreen'
import type { JSX } from 'react'

const COMPRESSIONS = [1, 2, 4, 8, 16, 32, 60]

function pictureState(snap: SimSnapshot): string {
  if (snap.ended) return 'SECURE'
  if (snap.paused) return 'HOLD'
  if (snap.tracks.some((t) => t.master)) return 'MASTER'
  if (snap.tracks.length > 0) return 'TRACKING'
  return 'SEARCH'
}

function ledClass(state: 'on' | 'warn' | 'bad' | 'off'): string {
  return `led ${state}`
}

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
  const masters = snap.tracks.filter((t) => t.master).length
  const tubesReady = snap.own.tubes.filter((t) => t.state === 'door-open' || t.state === 'equalised' || t.state === 'flooded').length
  const sonarHeld = snap.tracks.filter((t) => !t.lost).length

  return (
    <div className={`console layout-${settings.layout}`}>
      <StationIdentity
        subtitle={`Submarine combat station · ${snap.own.name} · ${region?.name ?? snap.regionId}`}
        extraClock={`SIM ${formatTime(snap.time)}  ${snap.paused ? 'HOLD' : `${snap.compression}×`}`}
        tiles={[
          { key: 'trk', value: String(snap.tracks.length).padStart(2, '0'), caption: 'Tracks' },
          { key: 'mst', value: String(masters).padStart(2, '0'), caption: 'Masters' },
          { key: 'tub', value: String(tubesReady).padStart(2, '0'), caption: 'Tubes ready' },
          { key: 'hul', value: `${snap.own.health.toFixed(0)}%`, caption: 'Hull' },
          { key: 'pic', value: pictureState(snap), caption: 'Picture' },
        ]}
      />

      <div className="sensorbar">
        <span className="chain-label">SENSOR CHAIN</span>
        <span className={ledClass(sonarHeld > 0 ? 'on' : 'off')}>■ SONAR {sonarHeld > 0 ? 'HOLD' : 'SEARCH'}</span>
        <span className={ledClass(snap.own.quietMode ? 'on' : snap.own.cavitation ? 'bad' : 'warn')}>
          ■ {snap.own.quietMode ? 'QUIET' : snap.own.cavitation ? 'CAVITATION' : 'NOISE'}
        </span>
        <span className={ledClass(snap.own.mastRaised ? 'warn' : 'on')}>■ MASTS {snap.own.mastRaised ? 'RAISED' : 'HOUSED'}</span>
        <span className={ledClass(snap.own.floatingWire ? 'on' : 'off')}>■ WIRE {snap.own.floatingWire ? 'STREAMED' : 'STOWED'}</span>
        <span className={ledClass(snap.own.tubes.some((t) => t.state === 'door-open') ? 'warn' : 'on')}>
          ■ TUBES {snap.own.tubes.some((t) => t.state === 'door-open') ? 'DOOR OPEN' : 'SHUT'}
        </span>
        <span className={ledClass(snap.own.reactorOk ? 'on' : 'bad')}>■ REACTOR {snap.own.reactorOk ? 'ONLINE' : 'SCRAM'}</span>
        <span className={ledClass(snap.own.propulsionOk ? 'on' : 'warn')}>■ PROP {snap.own.propulsionOk ? 'AVAIL' : 'LIMITED'}</span>
        <span className={ledClass(snap.own.grounded ? 'bad' : 'on')}>■ HULL {snap.own.grounded ? 'GROUNDING' : 'CLEAR'}</span>
        <span className={ledClass(snap.casualty.kind !== 'none' && !snap.casualty.resolved ? 'bad' : 'on')}>
          ■ DC {snap.casualty.kind !== 'none' && !snap.casualty.resolved ? snap.casualty.kind.toUpperCase() : 'CLEAR'}
        </span>
        <span className={ledClass(snap.roe === 'weapons-free' ? 'warn' : 'on')}>■ ROE {snap.roe.replace('weapons-', '').toUpperCase()}</span>
      </div>

      {snap.drill.live ? <div className="live-banner">LIVE</div> : null}
      <div className={`alert-strip ${snap.alerts.length ? 'hot' : ''}`}>
        {snap.alerts.length ? snap.alerts[snap.alerts.length - 1] : 'Weapon status: tubes loaded, outer doors shut.'}
      </div>

      <div className="ops-bar">
        <span className="ops-meta">{snap.drill.live ? 'LIVE PATROL' : snap.drill.name}</span>
        {COMPRESSIONS.map((n) => (
          <button key={n} type="button" className={`btn ${snap.compression === n ? 'primary' : ''}`} onClick={() => sim.setCompression(n)}>
            {n}×
          </button>
        ))}
        <button type="button" className="btn" onClick={() => sim.setPaused(!snap.paused)}>{snap.paused ? 'Run' : 'Pause'}</button>
        <button type="button" className="btn" onClick={onSave}>Save</button>
        <button type="button" className="btn danger" onClick={onAbort}>Secure</button>
      </div>

      <div className="console-grid">
        <aside className="panel contact-list">
          <div className="panel-title">Track store</div>
          <div className="track-store">
            <table>
              <thead>
                <tr>
                  <th>TN</th>
                  <th>BRG</th>
                  <th>CLASS</th>
                  <th>SNR</th>
                  <th>ST</th>
                </tr>
              </thead>
              <tbody>
                {snap.tracks.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No tracks held.</td>
                  </tr>
                ) : null}
                {snap.tracks.map((tr) => (
                  <tr
                    key={tr.id}
                    className={`${snap.selectedTrackId === tr.id ? 'sel' : ''} ${tr.master ? 'master' : ''}`}
                    onClick={() => sim.selectTrack(tr.id)}
                  >
                    <td>{tr.number}{tr.master ? ' M' : ''}</td>
                    <td>{tr.lastBearing.toFixed(1)}°</td>
                    <td>{tr.classification || '—'}</td>
                    <td>{tr.lastSnr.toFixed(0)}</td>
                    <td>{tr.lost ? 'LOST' : 'HOLD'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selected ? (
            <div className="track-actions">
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
            {tab === 'strategic' ? <StrategicScreen sim={sim} snap={snap} /> : null}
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
        <span>CSE <b>{snap.own.courseDeg.toFixed(0)}°</b></span>
        <span>SPD <b>{snap.own.speedKt.toFixed(1)} kt</b></span>
        <span>DEP <b>{snap.own.depthM.toFixed(0)} m</b></span>
        <span>SEABED <b>{seabed.toFixed(0)} m</b></span>
        <span>LAYER <b>{snap.env.layerDepthM} m</b></span>
        <span>SS <b>{snap.env.seaState}</b></span>
        <span>HULL <b>{snap.own.health.toFixed(0)}%</b></span>
        {snap.own.cavitation ? <span className="lamp warn">CAVITATION</span> : <span className="lamp on">QUIET ENOUGH</span>}
        <span style={{ marginLeft: 'auto' }}>TAB cycle · SPACE hold · 1–6 time</span>
      </footer>
    </div>
  )
}

export function pingAlert(sound: boolean): void {
  if (sound) sfx.alert()
}
