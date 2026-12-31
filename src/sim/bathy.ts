import { REGION_BY_ID } from '../data/regions'
import { hashString, mulberry32 } from './math'

export const BATHY_W = 96
export const BATHY_H = 80

export function generateBathymetry(regionId: string): Float32Array {
  const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.natlantic
  const rng = mulberry32(hashString(region.id + '-bathy'))
  const grid = new Float32Array(BATHY_W * BATHY_H)
  const seamounts = Array.from({ length: region.shelf ? 5 : 7 }, () => ({
    x: rng() * BATHY_W,
    y: rng() * BATHY_H,
    r: 4 + rng() * 10,
    h: 400 + rng() * (region.baseDepthM * 0.45),
  }))
  const trench = {
    x0: rng() * BATHY_W,
    y0: 0,
    x1: rng() * BATHY_W,
    y1: BATHY_H,
    w: 3 + rng() * 4,
    d: 400 + rng() * 900,
  }

  for (let y = 0; y < BATHY_H; y++) {
    for (let x = 0; x < BATHY_W; x++) {
      let depth = region.baseDepthM
      const nx = x / BATHY_W
      const ny = y / BATHY_H
      depth += Math.sin(nx * 9.2 + ny * 3.1) * region.baseDepthM * 0.08
      depth += Math.cos(ny * 7.4 - nx * 2.2) * region.baseDepthM * 0.06
      if (region.shelf) {
        const shelf = Math.max(0, 1 - ny * 1.4)
        depth = depth * (1 - shelf * 0.72) + 40 * shelf
      }
      if (region.id === 'barents') {
        depth = 80 + ny * 220 + Math.sin(nx * 12) * 30
      }
      if (region.id === 'arctic' && ny > 0.82) {
        depth = Math.min(depth, 180 + (1 - ny) * 400)
      }
      for (const s of seamounts) {
        const d = Math.hypot(x - s.x, y - s.y)
        if (d < s.r) depth -= s.h * (1 - d / s.r) ** 1.4
      }
      const tx = trench.x0 + (trench.x1 - trench.x0) * ny
      const distT = Math.abs(x - tx)
      if (distT < trench.w) depth += trench.d * (1 - distT / trench.w)
      depth += (rng() - 0.5) * 18
      grid[y * BATHY_W + x] = Math.max(18, depth)
    }
  }
  return grid
}

export function sampleDepth(
  grid: Float32Array,
  regionId: string,
  xNm: number,
  yNm: number,
): number {
  const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.natlantic
  const u = ((xNm + region.widthNm / 2) / region.widthNm) * (BATHY_W - 1)
  const v = ((yNm + region.heightNm / 2) / region.heightNm) * (BATHY_H - 1)
  const x0 = Math.max(0, Math.min(BATHY_W - 2, Math.floor(u)))
  const y0 = Math.max(0, Math.min(BATHY_H - 2, Math.floor(v)))
  const fx = Math.max(0, Math.min(1, u - x0))
  const fy = Math.max(0, Math.min(1, v - y0))
  const d00 = grid[y0 * BATHY_W + x0]
  const d10 = grid[y0 * BATHY_W + x0 + 1]
  const d01 = grid[(y0 + 1) * BATHY_W + x0]
  const d11 = grid[(y0 + 1) * BATHY_W + x0 + 1]
  return d00 * (1 - fx) * (1 - fy) + d10 * fx * (1 - fy) + d01 * (1 - fx) * fy + d11 * fx * fy
}
