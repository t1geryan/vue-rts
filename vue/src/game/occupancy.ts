import { type World, gridSize, worldToScreen, screenToWorld } from './map'
import { emptyStock, type ResourceStock, type ResourceType } from './resources'
import { overlapsWater } from './terrain'
import type { Unit } from './Unit'

// Collision radius in projected SVG units.
export const UNIT_RADIUS = 11

type Footprint = {
  x: number
  y: number
  size: number
}

export const buildingNames = { building: 'Здание', warehouse: 'Склад', market: 'Рынок' }

export type Building = Footprint & {
  id: number
  group: number
  maxHealth: number
  health: number
} & ({ kind: 'building' | 'market' } | { kind: 'warehouse'; stock: ResourceStock })

export type BuildingSetup = Footprint & { group: number; kind?: Building['kind'] }

export const createBuilding = (id: number, setup: BuildingSetup): Building => {
  const { x, y, group, size, kind = 'building' } = setup
  const health = 150 * size
  const base = { id, x, y, group, size, health, maxHealth: health }
  return kind === 'warehouse' ? { ...base, kind, stock: emptyStock() } : { ...base, kind }
}

export type ResourceNode = Footprint & {
  id: number
  kind: 'resource'
  resource: ResourceType
  remaining: number
}

export type MapObject = Building | ResourceNode

type Point = {
  x: number
  y: number
}

type Place = Point & { radius: number }

export const objectHalf = (object: { size: number }) => (object.size * gridSize) / 2

export const objectCorners = (object: Point & { size: number }) => {
  const half = objectHalf(object)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) => worldToScreen(object.x + sx * half, object.y + sy * half))
}

const pointToSegment = (point: Point, a: Point, b: Point) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const part = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  )
  return Math.hypot(point.x - a.x - dx * part, point.y - a.y - dy * part)
}

const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

const crosses = (a: Point, b: Point, c: Point, d: Point) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

const isInside = (point: Point, object: Footprint) => {
  const world = screenToWorld(point.x, point.y)
  const half = objectHalf(object)
  return Math.abs(world.x - object.x) <= half && Math.abs(world.y - object.y) <= half
}

// Screen distance between a segment (from, to) and the building footprint.
export const distanceToObject = (from: Point, to: Point, object: Footprint) => {
  if (isInside(from, object) || isInside(to, object)) {
    return 0
  }
  const corners = objectCorners(object)
  const edges = corners.map((corner, index) => [corner, corners[(index + 1) % corners.length]])
  if (edges.some(([c, d]) => crosses(from, to, c, d))) {
    return 0
  }
  return Math.min(
    ...edges.map(([c, d]) => Math.min(pointToSegment(from, c, d), pointToSegment(to, c, d))),
    ...corners.map((corner) => pointToSegment(corner, from, to)),
  )
}

export const canOccupy = (
  world: World,
  x: number,
  y: number,
  radius: number,
  units: Unit[],
  objects: MapObject[],
  ignoredUnitIds: number[] = [],
  reserved: Place[] = [],
) => {
  if (Math.abs(x) > world.width / 2 || Math.abs(y) > world.height / 2) {
    return false
  }
  const point = worldToScreen(x, y)
  const overlaps = (other: Place) => {
    const otherPoint = worldToScreen(other.x, other.y)
    return Math.hypot(point.x - otherPoint.x, point.y - otherPoint.y) < radius + other.radius - 0.01
  }

  return (
    !units.some(
      (unit) => !ignoredUnitIds.includes(unit.id) && overlaps({ x: unit.x, y: unit.y, radius: UNIT_RADIUS }),
    ) &&
    !objects.some((object) => distanceToObject(point, point, object) < radius - 0.01) &&
    !reserved.some(overlaps)
  )
}

export const snapObject = (world: World, x: number, y: number, size: number) => {
  const left = Math.round((x + world.width / 2) / gridSize - size / 2) * gridSize - world.width / 2
  const top = Math.round((y + world.height / 2) / gridSize - size / 2) * gridSize - world.height / 2
  return { x: left + (size * gridSize) / 2, y: top + (size * gridSize) / 2 }
}

export const canPlaceObject = (
  world: World,
  object: Point & { size: number },
  units: Unit[],
  objects: MapObject[],
) => {
  const half = objectHalf(object)
  if (Math.abs(object.x) + half > world.width / 2 || Math.abs(object.y) + half > world.height / 2) {
    return false
  }
  if (overlapsWater(world, object.x - half, object.y - half, object.x + half, object.y + half)) {
    return false
  }
  return (
    !objects.some((other) => {
      const limit = half + objectHalf(other)
      return Math.abs(other.x - object.x) < limit && Math.abs(other.y - object.y) < limit
    }) &&
    !units.some((unit) => {
      const point = worldToScreen(unit.x, unit.y)
      return distanceToObject(point, point, object) < UNIT_RADIUS
    })
  )
}

export const findFreePosition = (
  world: World,
  x: number,
  y: number,
  units: Unit[],
  objects: MapObject[],
  ignoredUnitIds: number[],
  reserved: Place[],
  allowed: (x: number, y: number) => boolean = () => true,
) => {
  const center = worldToScreen(x, y)
  const step = UNIT_RADIUS * 2

  for (let ring = 0; ring <= 8; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) {
          continue
        }

        const point = screenToWorld(center.x + dx * step, center.y + dy * step)
        if (Math.abs(point.x) > world.width / 2 || Math.abs(point.y) > world.height / 2) {
          continue
        }
        if (
          canOccupy(world, point.x, point.y, UNIT_RADIUS, units, objects, ignoredUnitIds, reserved) &&
          allowed(point.x, point.y)
        ) {
          return point
        }
      }
    }
  }

  return null
}
