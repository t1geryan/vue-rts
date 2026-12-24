import { type World, gridSize, worldToScreen } from './map'

export type Terrain = 'land' | 'water'
export const lake = { left: -400, right: 0, top: 80, bottom: 480 }

const cell = (value: number, extent: number) => Math.floor((value + extent / 2) / gridSize)
const ground = (world: World, x: number, y: number): Terrain => {
  const map = world.map
  if (!map) {
    return x >= lake.left && x <= lake.right && y >= lake.top && y <= lake.bottom ? 'water' : 'land'
  }
  const col = Math.min(map.size - 1, cell(x, world.width))
  const row = Math.min(map.size - 1, cell(y, world.height))
  return map.water[row * map.size + col] ? 'water' : 'land'
}

// Мост занимает 4 × 2 секции. По настилу можно пройти, но строить на воде нельзя.
export const getTerrain = (world: World, x: number, y: number): Terrain => {
  const terrain = ground(world, x, y)
  if (
    terrain === 'water' &&
    world.map?.bridges?.some(
      (bridge) =>
        x >= bridge.x - 2 * gridSize &&
        x < bridge.x + 2 * gridSize &&
        y >= bridge.y - gridSize &&
        y < bridge.y + gridSize,
    )
  ) {
    return 'land'
  }
  return terrain
}

export const overlapsWater = (world: World, left: number, top: number, right: number, bottom: number) => {
  if (!world.map) {
    return left < lake.right && right > lake.left && top < lake.bottom && bottom > lake.top
  }
  for (let y = top + gridSize / 2; y < bottom; y += gridSize) {
    for (let x = left + gridSize / 2; x < right; x += gridSize) {
      if (ground(world, x, y) === 'water') {
        return true
      }
    }
  }
  return false
}

const outline = (left: number, top: number, right: number, bottom: number) =>
  'M' +
  [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ]
    .map(([x, y]) => {
      const p = worldToScreen(x, y)
      return p.x + ',' + p.y
    })
    .join(' ') +
  'Z'

export const waterPath = (world: World) => {
  const map = world.map
  if (!map) {
    return outline(lake.left, lake.top, lake.right, lake.bottom)
  }
  return map.water
    .map((wet, index) => {
      if (!wet) {
        return ''
      }
      const x = (index % map.size) * gridSize - world.width / 2
      const y = Math.floor(index / map.size) * gridSize - world.height / 2
      return outline(x, y, x + gridSize, y + gridSize)
    })
    .join('')
}
