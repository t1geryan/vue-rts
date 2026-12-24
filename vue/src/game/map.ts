export const gridSize = 40
export const tileWidth = 64
export const tileHeight = 32

export type TileMap = {
  size: number
  water: boolean[]
  bridges?: { x: number; y: number }[]
}

export const validMapSize = (size: number) => Number.isInteger(size) && size >= 1 && size <= 80
export const validTileMap = ({ size, water, bridges }: TileMap) =>
  validMapSize(size) &&
  Array.isArray(water) &&
  water.length === size * size &&
  water.every((cell) => typeof cell === 'boolean') &&
  (bridges === undefined ||
    (Array.isArray(bridges) && bridges.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))))

export type World = { width: number; height: number; map?: TileMap }

export const worldFor = ({ map }: { map?: TileMap }): World => ({
  width: map ? map.size * gridSize : 3200,
  height: map ? map.size * gridSize : 2400,
  map,
})

export const worldToScreen = (x: number, y: number) => {
  return {
    x: (((x - y) / gridSize) * tileWidth) / 2,
    y: (((x + y) / gridSize) * tileHeight) / 2,
  }
}

export const screenToWorld = (x: number, y: number) => {
  return {
    x: (x / tileWidth + y / tileHeight) * gridSize,
    y: (y / tileHeight - x / tileWidth) * gridSize,
  }
}

export const mapOutline = (world: World) =>
  [
    worldToScreen(-world.width / 2, -world.height / 2),
    worldToScreen(world.width / 2, -world.height / 2),
    worldToScreen(world.width / 2, world.height / 2),
    worldToScreen(-world.width / 2, world.height / 2),
  ]
    .map((point) => `${point.x},${point.y}`)
    .join(' ')

type Point = {
  x: number
  y: number
}

type GridLine = {
  start: Point
  end: Point
  isAxis: boolean
}

export const gridLines = (world: World) => {
  const vertical = Array.from({ length: Math.ceil(world.width / gridSize) - 1 }, (_, index): GridLine => {
    const x = -world.width / 2 + (index + 1) * gridSize
    return {
      start: worldToScreen(x, -world.height / 2),
      end: worldToScreen(x, world.height / 2),
      isAxis: x === 0,
    }
  })
  const horizontal = Array.from({ length: Math.ceil(world.height / gridSize) - 1 }, (_, index): GridLine => {
    const y = -world.height / 2 + (index + 1) * gridSize
    return {
      start: worldToScreen(-world.width / 2, y),
      end: worldToScreen(world.width / 2, y),
      isAxis: y === 0,
    }
  })
  return [...vertical, ...horizontal]
}
