import { gridSize, worldFor, type World, type TileMap, worldToScreen } from './map'
import type { MapObject } from './occupancy'
import type { Unit } from './Unit'

type Footprint = { x: number; y: number; size?: number }
export type Sight = {
  tiles: Uint8Array
  sources: string
  memory: Map<number, MapObject>
}

export type NationSight = Record<number, Sight>
export const unknown = 0,
  explored = 1,
  visible = 2

const columns = (world: World) => world.width / gridSize
const rows = (world: World) => world.height / gridSize
const column = (world: World, x: number) =>
  Math.min(columns(world) - 1, Math.max(0, Math.floor((x + world.width / 2) / gridSize)))
const row = (world: World, y: number) =>
  Math.min(rows(world) - 1, Math.max(0, Math.floor((y + world.height / 2) / gridSize)))

const bounds = (world: World, item: Footprint) => {
  const size = item.size ?? 0
  const left = column(world, item.x - (size * gridSize) / 2)
  const top = row(world, item.y - (size * gridSize) / 2)
  return { left, top, right: left + Math.max(0, size - 1), bottom: top + Math.max(0, size - 1) }
}

export const inSight = (world: World, sight: Sight | undefined, item: Footprint, entire = false) => {
  if (!sight) {
    return false
  }
  const { left, top, right, bottom } = bounds(world, item)
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const seen = x < columns(world) && sight.tiles[y * columns(world) + x] === visible
      if (entire && !seen) {
        return false
      }
      if (!entire && seen) {
        return true
      }
    }
  }
  return entire
}

export const updateSight = (
  state: { scenario: { map?: TileMap }; units: Unit[]; objects: MapObject[]; vision: NationSight },
  objectsChanged = false,
) => {
  const world = worldFor(state.scenario)
  const width = columns(world),
    height = rows(world)
  for (const [key, sight] of Object.entries(state.vision)) {
    const group = Number(key)
    const sources = [
      ...state.units.filter((u) => u.group === group).map((u) => ({ ...bounds(world, u), radius: 5 })),
      ...state.objects.flatMap((o) =>
        o.kind !== 'resource' && o.group === group ? [{ ...bounds(world, o), radius: 4 }] : [],
      ),
    ]
    const signature = sources.map((s) => [s.left, s.top, s.right, s.bottom, s.radius].join(',')).join(';')
    if (signature === sight.sources && !objectsChanged) {
      continue
    }
    if (signature !== sight.sources) {
      const tiles = sight.tiles.map((value) => (value === unknown ? unknown : explored))
      for (const s of sources) {
        for (let y = Math.max(0, s.top - s.radius); y <= Math.min(height - 1, s.bottom + s.radius); y++) {
          for (let x = Math.max(0, s.left - s.radius); x <= Math.min(width - 1, s.right + s.radius); x++) {
            const dx = Math.max(0, s.left - x, x - s.right)
            const dy = Math.max(0, s.top - y, y - s.bottom)
            if (dx * dx + dy * dy <= s.radius * s.radius) {
              tiles[y * width + x] = visible
            }
          }
        }
      }
      sight.tiles = tiles
      sight.sources = signature
    }
    for (const obj of state.objects) {
      if (
        (obj.kind !== 'resource' && obj.group === group) ||
        sight.memory.has(obj.id) ||
        !inSight(world, sight, obj)
      ) {
        continue
      }
      // Only the static model is rendered from memory. Never retain a live stock reference.
      sight.memory.set(obj.id, obj.kind === 'warehouse' ? { ...obj, stock: { ...obj.stock } } : { ...obj })
    }
    const liveIds = new Set(state.objects.map((object) => object.id))
    for (const [id, remembered] of sight.memory) {
      if (inSight(world, sight, remembered) && !liveIds.has(id)) {
        sight.memory.delete(id)
      }
    }
  }
}

export const createVision = (
  scenario: { map?: TileMap },
  groups: number[],
  units: Unit[],
  objects: MapObject[],
): NationSight => {
  const world = worldFor(scenario)
  const vision: NationSight = {}
  groups.forEach((group) => {
    vision[group] = { tiles: new Uint8Array(rows(world) * columns(world)), sources: '', memory: new Map() }
  })
  updateSight({ scenario, vision, units, objects })
  return vision
}

// One SVG subpath per horizontal run of equal tiles, projected from the world grid.
export const fogPaths = (world: World, tiles: Uint8Array) => {
  const paths = ['', '']
  const width = columns(world)
  for (let y = 0; y < rows(world); y++) {
    for (let x = 0; x < width;) {
      const start = x,
        value = tiles[y * width + x++]
      while (x < width && tiles[y * width + x] === value) {
        x++
      }
      if (value === visible) {
        continue
      }
      const origin = worldToScreen(start * gridSize - world.width / 2, y * gridSize - world.height / 2)
      const along = worldToScreen((x - start) * gridSize, 0)
      const down = worldToScreen(0, gridSize)
      paths[value] +=
        'M' +
        origin.x +
        ',' +
        origin.y +
        'l' +
        along.x +
        ',' +
        along.y +
        ' ' +
        down.x +
        ',' +
        down.y +
        ' ' +
        -along.x +
        ',' +
        -along.y +
        'z'
    }
  }
  return paths
}

export type MapEntity =
  { kind: 'unit'; item: Unit; remembered: false } | { kind: 'object'; item: MapObject; remembered: boolean }

export const knownEntities = (
  world: World,
  sight: Sight,
  units: Unit[],
  objects: MapObject[],
): MapEntity[] => {
  const entities: MapEntity[] = []
  objects.forEach((item) => {
    if (inSight(world, sight, item)) {
      entities.push({ kind: 'object', item, remembered: false })
    }
  })
  sight.memory.forEach((item) => {
    if (!inSight(world, sight, item)) {
      entities.push({ kind: 'object', item, remembered: true })
    }
  })
  units.forEach((item) => {
    if (inSight(world, sight, item)) {
      entities.push({ kind: 'unit', item, remembered: false })
    }
  })
  return entities.sort((a, b) => a.item.x + a.item.y - b.item.x - b.item.y)
}
