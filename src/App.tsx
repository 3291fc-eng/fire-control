import { useEffect, useRef, useState } from 'react'
import { FireControlSim } from './sim/engine'
import { generateLiveDrill } from './sim/live'
import type { DrillDef, GameScreen, Settings, SimSnapshot } from './sim/types'
import { loadSave, loadSettings, saveGame, saveSettings } from './storage'
import { setSoundEnabled, stopAmbient } from './audio/sound'
import { Console } from './ui/Console'
import { Debrief } from './ui/Debrief'
import { Editor } from './ui/Editor'
import { Briefing, Customisation, Database, GlossaryScreen, MainMenu } from './ui/Menus'
import { applyTheme } from './ui/Panels'
import { Tutorial } from './ui/Tutorial'
import './App.css'

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [screen, setScreen] = useState<GameScreen>('menu')
  const [drill, setDrill] = useState<DrillDef | null>(null)
  const [snap, setSnap] = useState<SimSnapshot | null>(null)
  const simRef = useRef<FireControlSim | null>(null)
  const lastRef = useRef<number>(0)
  const [sim, setSim] = useState<FireControlSim | null>(null)

  useEffect(() => {
    applyTheme(settings)
    setSoundEnabled(settings.sound)
    saveSettings(settings)
    if (!settings.sound) stopAmbient()
  }, [settings])

  useEffect(() => {
    let raf = 0
    const loop = (now: number): void => {
      const sim = simRef.current
      if (sim && screen === 'console') {
        const dt = lastRef.current ? Math.min(0.25, (now - lastRef.current) / 1000) : 0.05
        lastRef.current = now
        sim.tick(dt)
        const next = sim.snapshot()
        setSnap(next)
        if (next.ended) setScreen('debrief')
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [screen])

  const start = (d: DrillDef): void => {
    const sim = new FireControlSim(d, { ...settings, realism: d.realism || settings.realism, difficulty: d.difficulty || settings.difficulty })
    simRef.current = sim
    setSim(sim)
    setDrill(d)
    setSnap(sim.snapshot())
    lastRef.current = 0
    setScreen('console')
  }

  const updateSettings = (s: Settings): void => setSettings(s)

  return (
    <>
      {screen === 'menu' ? (
        <MainMenu
          settings={settings}
          onNavigate={setScreen}
          onStartDrill={(d) => { setDrill(d); setScreen('briefing') }}
          onLive={() => { const d = generateLiveDrill(settings); setDrill(d); setScreen('live-brief') }}
          onContinue={() => {
            const raw = loadSave()
            if (!raw) return
            try {
              const parsed = JSON.parse(raw) as { drill?: DrillDef }
              if (parsed.drill) start(parsed.drill)
            } catch {
              /* ignore */
            }
          }}
        />
      ) : null}
      {screen === 'briefing' && drill ? <Briefing drill={drill} onStart={() => start(drill)} onBack={() => setScreen('menu')} /> : null}
      {screen === 'live-brief' && drill ? <Briefing drill={drill} live onStart={() => start(drill)} onBack={() => setScreen('menu')} /> : null}
      {screen === 'console' && sim && snap ? (
        <Console
          sim={sim}
          snap={snap}
          settings={settings}
          onSettings={updateSettings}
          onSave={() => saveGame(sim.serialize())}
          onAbort={() => {
            sim.abort()
            setSnap(sim.snapshot())
            setScreen('debrief')
          }}
        />
      ) : null}
      {screen === 'debrief' && snap ? (
        <Debrief
          snap={snap}
          onMenu={() => { simRef.current = null; setSim(null); setScreen('menu') }}
          onRetry={() => { if (drill) start(drill) }}
        />
      ) : null}
      {screen === 'editor' ? <Editor settings={settings} onPlay={(d) => { setDrill(d); setScreen('briefing') }} onBack={() => setScreen('menu')} /> : null}
      {screen === 'tutorial' ? <Tutorial onStart={(d) => { setDrill(d); setScreen('briefing') }} onBack={() => setScreen('menu')} /> : null}
      {screen === 'glossary' ? <GlossaryScreen onBack={() => setScreen('menu')} /> : null}
      {screen === 'custom' ? <Customisation settings={settings} onSettings={updateSettings} onBack={() => setScreen('menu')} /> : null}
      {screen === 'database' ? <Database onBack={() => setScreen('menu')} /> : null}
      {screen !== 'menu' && screen !== 'briefing' && screen !== 'live-brief' && screen !== 'console' && screen !== 'debrief' && screen !== 'editor' && screen !== 'tutorial' && screen !== 'glossary' && screen !== 'custom' && screen !== 'database' ? (
        <MainMenu
          settings={settings}
          onNavigate={setScreen}
          onStartDrill={(d) => { setDrill(d); setScreen('briefing') }}
          onLive={() => { const d = generateLiveDrill(settings); setDrill(d); setScreen('live-brief') }}
          onContinue={() => setScreen('menu')}
        />
      ) : null}
      {(screen === 'console' && (!sim || !snap)) || ((screen === 'briefing' || screen === 'live-brief' || screen === 'debrief') && !(screen === 'debrief' ? snap : drill)) ? (
        <MainMenu
          settings={settings}
          onNavigate={setScreen}
          onStartDrill={(d) => { setDrill(d); setScreen('briefing') }}
          onLive={() => { const d = generateLiveDrill(settings); setDrill(d); setScreen('live-brief') }}
          onContinue={() => setScreen('menu')}
        />
      ) : null}
    </>
  )
}
