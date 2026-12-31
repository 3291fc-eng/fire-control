import { useEffect, useRef, useState } from 'react'
import type { JSX, PointerEvent as ReactPointerEvent, RefObject, WheelEvent as ReactWheelEvent } from 'react'
import { REGION_BY_ID } from '../data/regions'
import { bearingRateDegPerMin, ekelundRangeNm } from '../sim/tma'
import { clamp, destPoint, formatBearing, formatTime, wrap180, wrap360 } from '../sim/math'
import type { Entity, SimSnapshot, Track } from '../sim/types'

export type DisplayTab = 'geo' | 'waterfall' | 'lofar' | 'btime' | 'tma' | 'scope' | 'torpedo' | 'missile' | 'strategic'

export const DISPLAY_TABS: { id: DisplayTab; label: string }[] = [
  { id: 'geo', label: '01 Tactical plot' },
  { id: 'waterfall', label: '02 Broadband BTR' },
  { id: 'lofar', label: '03 LOFAR' },
  { id: 'btime', label: '04 Bearing-time' },
  { id: 'tma', label: '05 Fire control' },
  { id: 'scope', label: '06 Periscope / ESM' },
  { id: 'torpedo', label: '07 Torpedo' },
  { id: 'missile', label: '08 Missile' },
  { id: 'strategic', label: '09 Strategic' },
]

interface Palette {
  bg: string
  fg: string
  dim: string
  grid: string
  warn: string
  bad: string
  own: string
  hostile: string
  master: string
  water: string
  ring: string
  ring2: string
  sweep: string
  hud: string
  phosphor: string
  glass: string
}

function readPalette(el: HTMLElement): Palette {
  const cs = getComputedStyle(el)
  const v = (name: string, fallback: string): string => {
    const x = cs.getPropertyValue(name).trim()
    return x || fallback
  }
  return {
    bg: v('--console-bg', '#010705'),
    fg: v('--console-fg', '#3dff7a'),
    dim: v('--console-dim', '#6f90a8'),
    grid: v('--console-grid', '#1f7a50'),
    warn: v('--console-warn', '#f2b632'),
    bad: v('--console-bad', '#ff5a4a'),
    own: v('--console-own', '#7dffb2'),
    hostile: v('--console-hostile', '#ff7a62'),
    master: v('--console-master', '#f2b632'),
    water: v('--console-water', '#04170f'),
    ring: v('--ring', '#1f7a50'),
    ring2: v('--ring2', '#124a31'),
    sweep: v('--sweep', '#7dffb2'),
    hud: v('--hud', '#9bbcd2'),
    phosphor: v('--phosphor', '#3dff7a'),
    glass: v('--scope-glass', '#04170f'),
  }
}

function currentTheme(): 'raf' | 'green' | 'amber' | 'ice' {
  const cls = document.body.className
  if (cls.includes('theme-amber')) return 'amber'
  if (cls.includes('theme-ice')) return 'ice'
  if (cls.includes('theme-green')) return 'green'
  return 'raf'
}

function sizeCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const parent = canvas.parentElement
  if (!parent) return null
  const dpr = Math.max(1, window.devicePixelRatio || 1)
  const w = Math.max(32, parent.clientWidth)
  const h = Math.max(32, parent.clientHeight)
  const pw = Math.floor(w * dpr)
  const ph = Math.floor(h * dpr)
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw
    canvas.height = ph
  }
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, w, h }
}

function useCanvasDraw(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement) => void,
  revision: unknown,
): {
  wrapRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
} {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawRef = useRef(draw)
  drawRef.current = draw

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const paint = (): void => {
      const sized = sizeCanvas(canvas)
      if (!sized) return
      drawRef.current(sized.ctx, sized.w, sized.h, canvas)
    }
    paint()
    const ro = new ResizeObserver(paint)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [revision])

  return { wrapRef, canvasRef }
}

function selectedTrack(snap: SimSnapshot): Track | null {
  if (!snap.selectedTrackId) return snap.tracks[0] ?? null
  return snap.tracks.find((t) => t.id === snap.selectedTrackId) ?? null
}

function entityForTrack(snap: SimSnapshot, track: Track): Entity | undefined {
  return snap.entities.find((e) => e.id === track.contactId)
}

function sampleBathy(snap: SimSnapshot, xNm: number, yNm: number): number {
  const region = REGION_BY_ID[snap.regionId] ?? REGION_BY_ID.natlantic
  const w = Math.max(2, snap.bathyW)
  const h = Math.max(2, snap.bathyH)
  const grid = snap.bathy
  if (!grid || grid.length < w * h) return region.baseDepthM
  const u = ((xNm + region.widthNm / 2) / region.widthNm) * (w - 1)
  const v = ((yNm + region.heightNm / 2) / region.heightNm) * (h - 1)
  const x0 = clamp(Math.floor(u), 0, w - 2)
  const y0 = clamp(Math.floor(v), 0, h - 2)
  const fx = clamp(u - x0, 0, 1)
  const fy = clamp(v - y0, 0, 1)
  const d00 = grid[y0 * w + x0] ?? region.baseDepthM
  const d10 = grid[y0 * w + x0 + 1] ?? d00
  const d01 = grid[(y0 + 1) * w + x0] ?? d00
  const d11 = grid[(y0 + 1) * w + x0 + 1] ?? d00
  return d00 * (1 - fx) * (1 - fy) + d10 * fx * (1 - fy) + d01 * (1 - fx) * fy + d11 * fx * fy
}

function matrixShape(m: number[][]): { rows: number; cols: number } {
  const rows = m.length
  const cols = rows > 0 ? (m[0]?.length ?? 0) : 0
  return { rows, cols }
}

function sonarColour(t: number): [number, number, number] {
  const x = clamp(t, 0, 1)
  const theme = currentTheme()
  if (theme === 'amber') {
    if (x < 0.18) {
      const u = x / 0.18
      return [Math.floor(8 + u * 18), Math.floor(4 + u * 10), Math.floor(1 + u * 2)]
    }
    if (x < 0.55) {
      const u = (x - 0.18) / 0.37
      return [Math.floor(26 + u * 90), Math.floor(14 + u * 50), Math.floor(3 + u * 8)]
    }
    if (x < 0.82) {
      const u = (x - 0.55) / 0.27
      return [Math.floor(116 + u * 100), Math.floor(64 + u * 80), Math.floor(11 + u * 30)]
    }
    const u = (x - 0.82) / 0.18
    return [Math.floor(216 + u * 39), Math.floor(144 + u * 80), Math.floor(41 + u * 90)]
  }
  if (theme === 'ice') {
    if (x < 0.18) {
      const u = x / 0.18
      return [Math.floor(2 + u * 6), Math.floor(8 + u * 18), Math.floor(14 + u * 28)]
    }
    if (x < 0.55) {
      const u = (x - 0.18) / 0.37
      return [Math.floor(8 + u * 20), Math.floor(26 + u * 70), Math.floor(42 + u * 90)]
    }
    if (x < 0.82) {
      const u = (x - 0.55) / 0.27
      return [Math.floor(28 + u * 70), Math.floor(96 + u * 80), Math.floor(132 + u * 70)]
    }
    const u = (x - 0.82) / 0.18
    return [Math.floor(98 + u * 120), Math.floor(176 + u * 50), Math.floor(202 + u * 40)]
  }
  if (x < 0.18) {
    const u = x / 0.18
    return [Math.floor(2 + u * 6), Math.floor(10 + u * 28), Math.floor(8 + u * 14)]
  }
  if (x < 0.55) {
    const u = (x - 0.18) / 0.37
    return [Math.floor(8 + u * 20), Math.floor(38 + u * 140), Math.floor(22 + u * 30)]
  }
  if (x < 0.82) {
    const u = (x - 0.55) / 0.27
    return [Math.floor(28 + u * 180), Math.floor(178 + u * 60), Math.floor(52 + u * 20)]
  }
  const u = (x - 0.82) / 0.18
  return [Math.floor(208 + u * 47), Math.floor(238 + u * 17), Math.floor(72 + u * 140)]
}

function paintGram(
  ctx: CanvasRenderingContext2D,
  data: number[][],
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const { rows, cols } = matrixShape(data)
  if (rows === 0 || cols === 0) return
  const img = ctx.createImageData(cols, rows)
  let peak = 1e-6
  for (let r = 0; r < rows; r++) {
    const row = data[r]
    if (!row) continue
    for (let c = 0; c < cols; c++) peak = Math.max(peak, row[c] ?? 0)
  }
  for (let r = 0; r < rows; r++) {
    const row = data[r] ?? []
    for (let c = 0; c < cols; c++) {
      const raw = clamp((row[c] ?? 0) / peak, 0, 1)
      const t = clamp(Math.pow(raw, 0.55) * 1.05, 0, 1)
      const [cr, cg, cb] = sonarColour(t)
      const i = (r * cols + c) * 4
      img.data[i] = cr
      img.data[i + 1] = cg
      img.data[i + 2] = cb
      img.data[i + 3] = 255
    }
  }
  const off = document.createElement('canvas')
  off.width = cols
  off.height = rows
  const octx = off.getContext('2d')
  if (!octx) return
  octx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(off, x, y, w, h)
}

export function GeoDisplay(props: { snap: SimSnapshot }): JSX.Element {
  const { snap } = props
  const view = useRef({ panX: 0, panY: 0, zoom: 3.4, centred: false })
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const [, bump] = useState(0)

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    const region = REGION_BY_ID[snap.regionId] ?? REGION_BY_ID.natlantic
    const bezel = Math.max(36, Math.min(w, h) / 2 - 28)
    const ox = w / 2
    const oy = h / 2
    const g = ctx.createRadialGradient(ox, oy, bezel * 0.05, ox, oy, Math.max(w, h) * 0.72)
    g.addColorStop(0, pal.glass)
    g.addColorStop(0.7, pal.water)
    g.addColorStop(1, pal.bg)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    const base = Math.min(w / region.widthNm, h / region.heightNm) * 0.92
    if (!view.current.centred) {
      view.current.panX = -snap.own.x * base * view.current.zoom
      view.current.panY = snap.own.y * base * view.current.zoom
      view.current.centred = true
    }
    const { panX, panY, zoom } = view.current
    const scale = base * zoom
    const cx = w / 2 + panX
    const cy = h / 2 + panY
    const toX = (x: number): number => cx + x * scale
    const toY = (y: number): number => cy - y * scale
    const own = snap.own
    const ownX = toX(own.x)
    const ownY = toY(own.y)

    const stepNm = zoom > 2.4 ? 5 : zoom > 1.2 ? 10 : 20
    ctx.strokeStyle = pal.ring2
    ctx.lineWidth = 1
    ctx.font = '10px ui-monospace, Consolas, monospace'
    ctx.fillStyle = pal.hud
    ctx.globalAlpha = 0.45
    for (let x = -region.widthNm / 2; x <= region.widthNm / 2; x += stepNm) {
      ctx.beginPath()
      ctx.moveTo(toX(x), toY(-region.heightNm / 2))
      ctx.lineTo(toX(x), toY(region.heightNm / 2))
      ctx.stroke()
    }
    for (let y = -region.heightNm / 2; y <= region.heightNm / 2; y += stepNm) {
      ctx.beginPath()
      ctx.moveTo(toX(-region.widthNm / 2), toY(y))
      ctx.lineTo(toX(region.widthNm / 2), toY(y))
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    const contours = [50, 100, 200, 500, 1000, 2000, 3000]
    const nx = 48
    const ny = 40
    for (const depth of contours) {
      ctx.strokeStyle = pal.ring
      ctx.globalAlpha = 0.42
      ctx.beginPath()
      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          const x0 = -region.widthNm / 2 + (ix / nx) * region.widthNm
          const y0 = -region.heightNm / 2 + (iy / ny) * region.heightNm
          const x1 = -region.widthNm / 2 + ((ix + 1) / nx) * region.widthNm
          const y1 = -region.heightNm / 2 + ((iy + 1) / ny) * region.heightNm
          const d00 = sampleBathy(snap, x0, y0)
          const d10 = sampleBathy(snap, x1, y0)
          const d01 = sampleBathy(snap, x0, y1)
          const cross = (a: number, b: number): boolean => (a - depth) * (b - depth) < 0
          if (cross(d00, d10)) {
            const t = (depth - d00) / (d10 - d00)
            ctx.moveTo(toX(x0 + (x1 - x0) * t), toY(y0))
            ctx.lineTo(toX(x0 + (x1 - x0) * t) + 0.1, toY(y0))
          }
          if (cross(d00, d01)) {
            const t = (depth - d00) / (d01 - d00)
            ctx.moveTo(toX(x0), toY(y0 + (y1 - y0) * t))
            ctx.lineTo(toX(x0), toY(y0 + (y1 - y0) * t) + 0.1)
          }
        }
      }
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    ctx.strokeStyle = pal.phosphor
    ctx.globalAlpha = 0.7
    ctx.strokeRect(toX(-region.widthNm / 2), toY(region.heightNm / 2), region.widthNm * scale, region.heightNm * scale)
    ctx.globalAlpha = 1

    const ringStep = zoom > 2.4 ? 5 : zoom > 1.2 ? 10 : 20
    for (let n = 1; n <= 6; n++) {
      const rr = n * ringStep * scale
      ctx.strokeStyle = n % 2 === 0 ? pal.ring : pal.ring2
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(ownX, ownY, rr, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = pal.hud
      ctx.fillText(`${n * ringStep}`, ownX + rr * 0.707 + 2, ownY - rr * 0.707 - 2)
    }

    ctx.strokeStyle = pal.ring2
    ctx.globalAlpha = 0.45
    for (let b = 0; b < 360; b += 30) {
      const rad = (b * Math.PI) / 180
      ctx.beginPath()
      ctx.moveTo(ownX, ownY)
      ctx.lineTo(ownX + Math.sin(rad) * bezel, ownY - Math.cos(rad) * bezel)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    const sweepDeg = ((performance.now() / 1000) * 18) % 360
    ctx.save()
    ctx.translate(ownX, ownY)
    ctx.rotate((sweepDeg * Math.PI) / 180)
    if (typeof ctx.createConicGradient === 'function') {
      const sg = ctx.createConicGradient(-Math.PI / 2, 0, 0)
      sg.addColorStop(0, pal.sweep)
      sg.addColorStop(0.12, 'rgba(0,0,0,0)')
      sg.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = 0.22
      ctx.fillStyle = sg
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, bezel, -Math.PI / 2, -Math.PI / 2 + Math.PI * 0.75, false)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = 0.55
    ctx.strokeStyle = pal.sweep
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -bezel)
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
    ctx.lineWidth = 1

    if (snap.history.length > 1) {
      ctx.strokeStyle = pal.own
      ctx.globalAlpha = 0.45
      ctx.beginPath()
      snap.history.forEach((f, i) => {
        const x = toX(f.ownX)
        const y = toY(f.ownY)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    for (const track of snap.tracks) {
      const sel = track.id === snap.selectedTrackId
      ctx.strokeStyle = track.master ? pal.master : sel ? pal.phosphor : pal.dim
      ctx.lineWidth = sel || track.master ? 1.6 : 1
      ctx.setLineDash(track.lost ? [4, 4] : [])
      const len = Math.max(region.widthNm, region.heightNm)
      const end = destPoint(own.x, own.y, track.lastBearing, len)
      ctx.beginPath()
      ctx.moveTo(ownX, ownY)
      ctx.lineTo(toX(end.x), toY(end.y))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = ctx.strokeStyle
      ctx.fillText(track.number, toX(end.x) + 3, toY(end.y) - 3)
    }

    for (const sol of snap.solutions) {
      const track = snap.tracks.find((t) => t.id === sol.trackId)
      if (!track) continue
      const pos = destPoint(own.x, own.y, track.lastBearing, sol.rangeNm)
      const aged = destPoint(pos.x, pos.y, sol.courseDeg, (sol.speedKt * Math.max(0, snap.time - sol.updatedAt)) / 3600)
      const sx = toX(aged.x)
      const sy = toY(aged.y)
      ctx.strokeStyle = pal.master
      ctx.beginPath()
      ctx.arc(sx, sy, 7, 0, Math.PI * 2)
      ctx.stroke()
      const nose = destPoint(aged.x, aged.y, sol.courseDeg, 2.2)
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(toX(nose.x), toY(nose.y))
      ctx.stroke()
      ctx.fillStyle = pal.master
      ctx.fillText(`${sol.rangeNm.toFixed(1)} nm  ${sol.courseDeg.toFixed(0)}°  ${sol.speedKt.toFixed(0)} kt`, sx + 9, sy - 4)
      if (track.id === snap.selectedTrackId) {
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
          const bx = sx + dx * 11
          const by = sy + dy * 11
          ctx.beginPath()
          ctx.moveTo(bx, by)
          ctx.lineTo(bx - dx * 5, by)
          ctx.moveTo(bx, by)
          ctx.lineTo(bx, by - dy * 5)
          ctx.stroke()
        }
        ctx.lineWidth = 1
      }
    }

    const ahead = destPoint(own.x, own.y, own.courseDeg, 4)
    ctx.strokeStyle = pal.own
    ctx.beginPath()
    ctx.moveTo(ownX, ownY)
    ctx.lineTo(toX(ahead.x), toY(ahead.y))
    ctx.stroke()

    for (const e of snap.entities) {
      if (!e.alive) continue
      const ownWeapon = e.allegiance === 'own' && (e.kind === 'torpedo' || e.kind === 'missile' || e.kind === 'decoy')
      const showMine = e.kind === 'mine' && e.detectedByPlayer
      if (!ownWeapon && !showMine) continue
      const x = toX(e.x)
      const y = toY(e.y)
      if (e.kind === 'mine') {
        ctx.fillStyle = pal.warn
        ctx.beginPath()
        ctx.moveTo(x, y - 5)
        ctx.lineTo(x + 5, y)
        ctx.lineTo(x, y + 5)
        ctx.lineTo(x - 5, y)
        ctx.closePath()
        ctx.fill()
        continue
      }
      ctx.fillStyle = e.allegiance === 'own' ? pal.own : e.allegiance === 'hostile' ? pal.hostile : pal.fg
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate((e.courseDeg * Math.PI) / 180)
      ctx.beginPath()
      if (e.kind === 'torpedo' || e.kind === 'missile') {
        ctx.moveTo(0, -7)
        ctx.lineTo(3, 6)
        ctx.lineTo(-3, 6)
      } else if (e.kind === 'helo' || e.kind === 'mpa') {
        ctx.moveTo(0, -5)
        ctx.lineTo(6, 4)
        ctx.lineTo(-6, 4)
      } else {
        ctx.rect(-4, -6, 8, 12)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = pal.dim
      ctx.fillText(e.name, x + 7, y + 3)
    }

    ctx.save()
    ctx.translate(ownX, ownY)
    ctx.rotate((own.courseDeg * Math.PI) / 180)
    ctx.fillStyle = pal.own
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.lineTo(6, 9)
    ctx.lineTo(0, 5)
    ctx.lineTo(-6, 9)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = pal.ring
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(ox, oy, bezel, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.font = '9px ui-monospace, Consolas, monospace'
    ctx.textAlign = 'center'
    for (let b = 0; b < 360; b += 5) {
      const major = b % 30 === 0
      const ln = major ? 10 : b % 10 === 0 ? 6 : 3
      const rad = (b * Math.PI) / 180
      const s = Math.sin(rad)
      const c = Math.cos(rad)
      ctx.strokeStyle = major ? pal.hud : pal.dim
      ctx.beginPath()
      ctx.moveTo(ox + s * (bezel + 3), oy - c * (bezel + 3))
      ctx.lineTo(ox + s * (bezel + 3 + ln), oy - c * (bezel + 3 + ln))
      ctx.stroke()
      if (major) {
        ctx.fillStyle = pal.hud
        ctx.fillText(String(b).padStart(3, '0'), ox + s * (bezel + 20), oy - c * (bezel + 20) + 3)
      }
    }
    ctx.textAlign = 'left'

    ctx.fillStyle = pal.hud
    ctx.font = '10px ui-monospace, Consolas, monospace'
    ctx.fillText(`RANGE RINGS ${ringStep} NM`, 10, 16)
    ctx.fillText(region.name.toUpperCase(), 10, 28)
    ctx.fillText(`OWN ${formatBearing(own.courseDeg)}  ${own.speedKt.toFixed(1)} KT  ${own.depthM.toFixed(0)} M`, 10, 40)
    ctx.textAlign = 'right'
    ctx.fillText(`TRK ${String(snap.tracks.length).padStart(2, '0')}  MST ${String(snap.tracks.filter((t) => t.master).length).padStart(2, '0')}`, w - 10, 16)
    ctx.fillText('TACTICAL PLOT  PHOSPHOR', w - 10, 28)
    ctx.textAlign = 'left'

    const scaleNm = scale > 8 ? 5 : scale > 3 ? 10 : 20
    const bar = scaleNm * scale
    ctx.strokeStyle = pal.hud
    ctx.beginPath()
    ctx.moveTo(12, h - 16)
    ctx.lineTo(12 + bar, h - 16)
    ctx.moveTo(12, h - 20)
    ctx.lineTo(12, h - 12)
    ctx.moveTo(12 + bar, h - 20)
    ctx.lineTo(12 + bar, h - 12)
    ctx.stroke()
    ctx.fillStyle = pal.hud
    ctx.fillText(`${scaleNm} nm`, 14, h - 22)
  }

  const { wrapRef, canvasRef } = useCanvasDraw(draw, `${snap.time}:${view.current.panX}:${view.current.panY}:${view.current.zoom}`)

  const onWheel = (ev: ReactWheelEvent<HTMLCanvasElement>): void => {
    ev.preventDefault()
    const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12
    view.current.zoom = clamp(view.current.zoom * factor, 0.45, 12)
    bump((n) => n + 1)
  }

  const onPointerDown = (ev: ReactPointerEvent<HTMLCanvasElement>): void => {
    ev.currentTarget.setPointerCapture(ev.pointerId)
    drag.current = { x: ev.clientX, y: ev.clientY, panX: view.current.panX, panY: view.current.panY }
  }

  const onPointerMove = (ev: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (!drag.current) return
    view.current.panX = drag.current.panX + (ev.clientX - drag.current.x)
    view.current.panY = drag.current.panY + (ev.clientY - drag.current.y)
    bump((n) => n + 1)
  }

  const onPointerUp = (): void => {
    drag.current = null
  }

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </div>
  )
}

export function WaterfallDisplay(props: { snap: SimSnapshot }): JSX.Element {
  const { snap } = props
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    const left = 42
    const top = 22
    const plotW = w - 78
    const plotH = h - 48
    ctx.fillStyle = pal.phosphor
    ctx.font = '11px ui-monospace, Consolas, monospace'
    ctx.fillText('BROADBAND BEARING-TIME RECORD', left, 14)
    ctx.fillStyle = pal.hud
    ctx.fillText(`OS ${formatBearing(snap.own.courseDeg)}  ${snap.own.speedKt.toFixed(1)} kt`, w - 210, 14)
    paintGram(ctx, snap.waterfall, left, top, plotW, plotH)
    ctx.strokeStyle = pal.grid
    ctx.strokeRect(left, top, plotW, plotH)
    ctx.fillStyle = pal.dim
    ctx.font = '10px ui-monospace, Consolas, monospace'
    for (const brg of [0, 90, 180, 270, 359]) {
      const x = left + (brg / 360) * plotW
      ctx.fillText(String(brg).padStart(3, '0'), x - 8, h - 10)
      ctx.beginPath()
      ctx.moveTo(x, top)
      ctx.lineTo(x, top + plotH)
      ctx.strokeStyle = pal.ring2
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(14, top + plotH - 4)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = pal.dim
    ctx.fillText('TIME  →', 0, 0)
    ctx.restore()
    for (const track of snap.tracks) {
      const x = left + (wrap360(track.lastBearing) / 360) * plotW
      ctx.strokeStyle = track.master ? pal.master : pal.fg
      ctx.setLineDash(track.lost ? [3, 3] : [])
      ctx.beginPath()
      ctx.moveTo(x, top)
      ctx.lineTo(x, top + plotH)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = ctx.strokeStyle
      ctx.fillText(track.number, x + 3, top + 12)
    }
    for (let i = 0; i < 48; i++) {
      const [r, g, b] = sonarColour(i / 47)
      ctx.fillStyle = `rgb(${r},${g},${b})`
      ctx.fillRect(w - 22, top + plotH - (i + 1) * (plotH / 48), 10, plotH / 48 + 0.5)
    }
    ctx.fillStyle = pal.dim
    ctx.fillText('HI', w - 24, top - 2)
    ctx.fillText('LO', w - 24, top + plotH + 12)
  }
  const { wrapRef, canvasRef } = useCanvasDraw(draw, snap.time)
  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}

export function LofarDisplay(props: { snap: SimSnapshot }): JSX.Element {
  const { snap } = props
  const track = selectedTrack(snap)
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    const data = snap.lofar
    const rows = data.length
    const cols = rows > 0 ? (data[0]?.length ?? 0) : 0
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = pal.phosphor
    ctx.font = '11px ui-monospace, Consolas, monospace'
    ctx.fillText(track ? `LOFAR  ${track.number}  ${track.classification || 'UNCLASSED'}  ${formatBearing(track.lastBearing)}` : 'LOFAR  no contact selected', 10, 14)
    if (!track || rows === 0 || cols === 0) {
      ctx.fillStyle = pal.dim
      ctx.fillText(track ? 'No narrowband data' : 'Select a contact', 10, 36)
      return
    }
    const left = 44
    const top = 22
    const plotW = w - 58
    const plotH = h - 48
    paintGram(ctx, data, left, top, plotW, plotH)
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = 1
    for (const hz of [0, 50, 100, 150, 200, 250, 300, 350, 400]) {
      const x = left + (hz / 400) * plotW
      ctx.beginPath()
      ctx.moveTo(x, top)
      ctx.lineTo(x, top + plotH)
      ctx.stroke()
    }
    for (let i = 1; i < 6; i++) {
      const y = top + (plotH * i) / 6
      ctx.beginPath()
      ctx.moveTo(left, y)
      ctx.lineTo(left + plotW, y)
      ctx.stroke()
    }
    ctx.strokeStyle = pal.fg
    ctx.strokeRect(left, top, plotW, plotH)
    ctx.fillStyle = pal.hud
    ctx.font = '11px ui-monospace, Consolas, monospace'
    for (const hz of [0, 50, 100, 200, 300, 400]) {
      const x = left + (hz / 400) * plotW
      ctx.fillText(`${hz}`, x - 6, h - 10)
    }
    ctx.fillText('Hz', w - 28, h - 10)
    ctx.save()
    ctx.translate(14, top + plotH - 4)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('TIME', 0, 0)
    ctx.restore()
    const ent = entityForTrack(snap, track)
    if (ent) {
      ctx.fillStyle = pal.master
      ctx.fillText(`Blade rate ${ent.bladeRateHz.toFixed(2)} Hz`, w - 190, 14)
      for (const hz of [ent.bladeRateHz, ent.bladeRateHz * 2, ...ent.machineryHz]) {
        const x = left + (hz / 400) * plotW
        ctx.strokeStyle = 'rgba(255, 236, 140, 0.9)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(x, top)
        ctx.lineTo(x, top + plotH)
        ctx.stroke()
        ctx.lineWidth = 1
      }
    }
  }
  const { wrapRef, canvasRef } = useCanvasDraw(draw, `${snap.time}:${track?.id ?? ''}`)
  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}

export function BearingTimeDisplay(props: { snap: SimSnapshot }): JSX.Element {
  const { snap } = props
  const track = selectedTrack(snap)
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = pal.phosphor
    ctx.font = '11px ui-monospace, Consolas, monospace'
    ctx.fillText(track ? `BEARING-TIME  ${track.number}` : 'BEARING-TIME', 48, 14)
    if (!track || track.bearings.length === 0) {
      ctx.fillStyle = pal.dim
      ctx.fillText('Select a contact with a bearing history', 48, 36)
      return
    }
    const samples = track.bearings
    const t1 = Math.max(snap.time, samples[samples.length - 1]?.t ?? 0)
    const t0 = Math.max(0, t1 - 12 * 60)
    const span = Math.max(1, t1 - t0)
    const left = 44
    const top = 22
    const plotW = w - 58
    const plotH = h - 46
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = 1
    for (let i = 0; i <= 6; i++) {
      const y = top + (plotH * i) / 6
      ctx.beginPath()
      ctx.moveTo(left, y)
      ctx.lineTo(left + plotW, y)
      ctx.stroke()
      ctx.fillStyle = pal.hud
      ctx.font = '11px ui-monospace, Consolas, monospace'
      ctx.fillText(`${(i * 60).toString().padStart(3, '0')}°`, 6, y + 3)
    }
    for (let i = 0; i <= 6; i++) {
      const x = left + (plotW * i) / 6
      ctx.beginPath()
      ctx.moveTo(x, top)
      ctx.lineTo(x, top + plotH)
      ctx.stroke()
    }
    const sol = snap.solutions.find((s) => s.trackId === track.id)
    if (sol) {
      ctx.strokeStyle = pal.master
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      samples.forEach((s, i) => {
        const residual = sol.residuals[Math.max(0, sol.residuals.length - samples.length + i)] ?? 0
        const predicted = wrap360(s.bearing - residual)
        const x = left + ((s.t - t0) / span) * plotW
        const y = top + (predicted / 360) * plotH
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.strokeStyle = pal.phosphor
    ctx.lineWidth = 2
    ctx.beginPath()
    let started = false
    samples.forEach((s) => {
      if (s.t < t0) return
      const x = left + ((s.t - t0) / span) * plotW
      const y = top + (wrap360(s.bearing) / 360) * plotH
      if (!started) {
        ctx.moveTo(x, y)
        started = true
      } else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.fillStyle = pal.fg
    samples.forEach((s) => {
      if (s.t < t0) return
      const x = left + ((s.t - t0) / span) * plotW
      const y = top + (wrap360(s.bearing) / 360) * plotH
      ctx.beginPath()
      ctx.arc(x, y, 2.6, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.lineWidth = 1
    ctx.fillStyle = pal.fg
    ctx.fillText(`${formatBearing(track.lastBearing)}  SNR ${track.lastSnr.toFixed(1)} dB  rate ${bearingRateDegPerMin(track.bearings).toFixed(2)} °/min`, 160, 14)
    ctx.fillStyle = pal.dim
    ctx.fillText(formatTime(t0), left, h - 8)
    ctx.fillText(formatTime(t1), left + plotW - 54, h - 8)
    ctx.fillText('measured', left, h - 20)
    if (sol) ctx.fillText('solution', left + 70, h - 20)
  }
  const { wrapRef, canvasRef } = useCanvasDraw(draw, `${snap.time}:${track?.id ?? ''}`)
  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}

export function DotStack(props: { residuals: number[] }): JSX.Element {
  const { residuals } = props
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    const mid = h / 2
    ctx.strokeStyle = pal.grid
    ctx.beginPath()
    ctx.moveTo(8, mid)
    ctx.lineTo(w - 8, mid)
    ctx.stroke()
    ctx.fillStyle = pal.dim
    ctx.font = '10px ui-monospace, Consolas, monospace'
    ctx.fillText('+5°', 6, 12)
    ctx.fillText('0', 6, mid + 3)
    ctx.fillText('−5°', 6, h - 6)
    if (residuals.length === 0) {
      ctx.fillText('No residuals', 36, mid - 8)
      return
    }
    const n = residuals.length
    residuals.forEach((r, i) => {
      const x = 28 + (i / Math.max(1, n - 1)) * (w - 40)
      const y = mid - clamp(r, -8, 8) * ((h / 2 - 10) / 5)
      ctx.fillStyle = Math.abs(r) > 2.5 ? pal.warn : pal.fg
      ctx.beginPath()
      ctx.arc(x, y, 2.4, 0, Math.PI * 2)
      ctx.fill()
    })
  }
  const { wrapRef, canvasRef } = useCanvasDraw(draw, residuals.join(','))
  return (
    <div className="canvas-wrap dotstack" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}

function ekelundHelper(snap: SimSnapshot, track: Track | null): string {
  if (!track) return 'Select a contact to compute bearing rate.'
  const rate = bearingRateDegPerMin(track.bearings)
  const samples = track.bearings
  if (samples.length < 8) {
    return `Bearing rate ${rate.toFixed(2)} °/min. Hold a steady leg, then alter course or speed and compare rates.`
  }
  const mid = Math.floor(samples.length / 2)
  const first = samples.slice(0, mid)
  const second = samples.slice(mid)
  const r1 = bearingRateDegPerMin(first)
  const r2 = bearingRateDegPerMin(second)
  const hist = snap.history
  const h1 = hist[Math.max(0, hist.length - samples.length)]
  const h2 = hist[hist.length - 1]
  let rangeTxt = ''
  if (h1 && h2) {
    const est = ekelundRangeNm(snap.own.speedKt, snap.own.speedKt, r1, r2, track.lastBearing, h1.ownCourse, h2.ownCourse)
    if (est !== null) rangeTxt = ` Two-leg estimate ${est.toFixed(1)} nm.`
  }
  return `Leg 1 rate ${r1.toFixed(2)} °/min, leg 2 rate ${r2.toFixed(2)} °/min, present ${rate.toFixed(2)} °/min.${rangeTxt} Range follows from the change in own across-LOS speed divided by the change in bearing rate.`
}

export function TmaDisplay(props: {
  snap: SimSnapshot
  rangeNm: string
  courseDeg: string
  speedKt: string
  autoMsg: string
  onRange: (v: string) => void
  onCourse: (v: string) => void
  onSpeed: (v: string) => void
  onApply: () => void
  onAuto: () => void
}): JSX.Element {
  const { snap, rangeNm, courseDeg, speedKt, autoMsg, onRange, onCourse, onSpeed, onApply, onAuto } = props
  const track = selectedTrack(snap)
  const sol = track ? snap.solutions.find((s) => s.trackId === track.id) : undefined
  const assisted = snap.realism === 'assisted'
  return (
    <div className="tma-station">
      <div className="tma-form">
        <div className="panel-title">TMA {track ? track.number : '—'}</div>
        <label className="field">
          Range nm
          <input value={rangeNm} onChange={(e) => onRange(e.target.value)} inputMode="decimal" />
        </label>
        <label className="field">
          Course °
          <input value={courseDeg} onChange={(e) => onCourse(e.target.value)} inputMode="decimal" />
        </label>
        <label className="field">
          Speed kt
          <input value={speedKt} onChange={(e) => onSpeed(e.target.value)} inputMode="decimal" />
        </label>
        <button type="button" className="btn primary" onClick={onApply} disabled={!track}>
          Set solution
        </button>
        {assisted ? (
          <button type="button" className="btn" onClick={onAuto} disabled={!track}>
            Auto TMA
          </button>
        ) : null}
        {autoMsg ? <p className="tma-msg">{autoMsg}</p> : null}
        <p className="ekelund">{ekelundHelper(snap, track)}</p>
        {sol ? (
          <p className="tma-msg">
            Held {sol.rangeNm.toFixed(1)} nm / {sol.courseDeg.toFixed(0)}° / {sol.speedKt.toFixed(1)} kt at {formatTime(sol.updatedAt)}
          </p>
        ) : (
          <p className="tma-msg">No solution on this contact.</p>
        )}
      </div>
      <DotStack residuals={sol?.residuals ?? []} />
    </div>
  )
}

export function ScopeDisplay(props: { snap: SimSnapshot }): JSX.Element {
  const { snap } = props
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, canvas: HTMLCanvasElement): void => {
    const pal = readPalette(canvas)
    const night = snap.env.timeOfDay === 'night'
    ctx.fillStyle = night ? '#02060c' : pal.water
    ctx.fillRect(0, 0, w, h)
    const horizon = h * 0.52
    ctx.fillStyle = night ? '#071018' : '#0a2a38'
    ctx.fillRect(0, 0, w, horizon)
    ctx.fillStyle = night ? '#03140c' : '#062018'
    ctx.fillRect(0, horizon, w, h - horizon)
    ctx.strokeStyle = pal.fg
    ctx.beginPath()
    ctx.moveTo(0, horizon)
    ctx.lineTo(w, horizon)
    ctx.stroke()

    ctx.strokeStyle = pal.dim
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.46, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(w / 2, 8)
    ctx.lineTo(w / 2, h - 8)
    ctx.moveTo(8, h / 2)
    ctx.lineTo(w - 8, h / 2)
    ctx.stroke()

    ctx.fillStyle = pal.fg
    ctx.font = '11px ui-monospace, Consolas, monospace'
    ctx.fillText(`HDG ${formatBearing(snap.own.courseDeg)}`, 12, 18)
    ctx.fillText(snap.own.mastRaised ? 'MAST RAISED' : 'MAST HOUSED', 12, 32)
    ctx.fillText(`ESM  ${snap.env.weather.toUpperCase()}  ${snap.env.timeOfDay.toUpperCase()}`, 12, 46)

    if (!snap.own.mastRaised) {
      ctx.fillStyle = pal.warn
      ctx.fillText('Raise the mast for a visual look. ESM may still show strobes.', 12, h - 16)
    } else {
      const look = snap.own.courseDeg
      for (const e of snap.entities) {
        if (!e.alive || !e.detectedByPlayer) continue
        if (e.kind !== 'warship' && e.kind !== 'carrier' && e.kind !== 'merchant' && e.kind !== 'fishing' && e.kind !== 'helo') continue
        const brg = wrap360((Math.atan2(e.x - snap.own.x, e.y - snap.own.y) * 180) / Math.PI)
        const rel = wrap180(brg - look)
        if (Math.abs(rel) > 40) continue
        const x = w / 2 + (rel / 40) * (w * 0.42)
        const size = e.kind === 'carrier' ? 28 : e.kind === 'merchant' ? 22 : e.kind === 'helo' ? 10 : 16
        ctx.fillStyle = pal.fg
        ctx.fillRect(x - size / 2, horizon - size * 0.35, size, size * 0.35)
        if (e.kind !== 'helo') ctx.fillRect(x - 2, horizon - size * 0.7, 4, size * 0.35)
        ctx.fillStyle = pal.dim
        ctx.fillText(e.name, x - size / 2, horizon + 14)
      }
    }

    for (const track of snap.tracks) {
      const rel = wrap180(track.lastBearing - snap.own.courseDeg)
      if (Math.abs(rel) > 90) continue
      const x = w / 2 + (rel / 90) * (w * 0.46)
      ctx.strokeStyle = track.lastSnr > 8 ? pal.warn : pal.dim
      ctx.beginPath()
      ctx.moveTo(x, 54)
      ctx.lineTo(x, h - 28)
      ctx.stroke()
      ctx.fillStyle = pal.master
      ctx.fillText(`ESM ${track.number}`, x + 3, 66)
    }
  }
  const { wrapRef, canvasRef } = useCanvasDraw(draw, snap.time)
  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}
