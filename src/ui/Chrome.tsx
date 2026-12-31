import { useEffect, useState } from 'react'
import type { JSX, ReactNode } from 'react'

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export function formatZulu(now = new Date()): { dtg: string; clock: string } {
  const dd = String(now.getUTCDate()).padStart(2, '0')
  const hh = String(now.getUTCHours()).padStart(2, '0')
  const mm = String(now.getUTCMinutes()).padStart(2, '0')
  const ss = String(now.getUTCSeconds()).padStart(2, '0')
  const mon = MONTHS[now.getUTCMonth()] ?? 'JAN'
  const yy = String(now.getUTCFullYear()).slice(-2)
  return {
    dtg: `${dd}${hh}${mm}Z ${mon} ${yy}`,
    clock: `${hh}${mm}${ss}Z`,
  }
}

export function useZuluClock(): { dtg: string; clock: string } {
  const [zulu, setZulu] = useState(() => formatZulu())
  useEffect(() => {
    const id = window.setInterval(() => setZulu(formatZulu()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return zulu
}

export function RadarMark(props: { size?: number }): JSX.Element {
  const size = props.size ?? 36
  return <img className="radar-mark" src={`${import.meta.env.BASE_URL}firecontrol.png`} width={size} height={size} alt="" />
}

export function StationIdentity(props: {
  subtitle: string
  tiles?: { key: string; value: string; caption: string }[]
  extraClock?: string
}): JSX.Element {
  const zulu = useZuluClock()
  return (
    <header className="identity-bar">
      <div className="brand-block">
        <RadarMark />
        <div>
          <div className="brand">
            FIRE CONTROL <small>V10.2</small>
          </div>
          <div className="unit-sub">{props.subtitle}</div>
        </div>
      </div>
      {props.tiles && props.tiles.length > 0 ? (
        <div className="tiles">
          {props.tiles.map((tile) => (
            <div key={tile.key} className="tile">
              <div className="v">{tile.value}</div>
              <div className="c">{tile.caption}</div>
            </div>
          ))}
        </div>
      ) : null}
      <div className="clock">
        <div className="z">{zulu.clock}</div>
        <div className="l">{zulu.dtg}</div>
        {props.extraClock ? <div className="l">{props.extraClock}</div> : null}
      </div>
    </header>
  )
}

export function MenuFrame(props: { subtitle?: string; wide?: boolean; children: ReactNode }): JSX.Element {
  return (
    <div className="menu">
      <StationIdentity subtitle={props.subtitle ?? 'Submarine combat station'} />
      <div className="menu-body">
        <div className={`menu-card ${props.wide ? 'wide' : ''}`}>{props.children}</div>
      </div>
    </div>
  )
}
