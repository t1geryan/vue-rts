import { worldFor, type TileMap, worldToScreen } from './map'
import {
  canOccupy,
  distanceToObject,
  objectHalf,
  UNIT_RADIUS,
  type Building,
  type MapObject,
  type ResourceNode,
} from './occupancy'
import { findPath } from './pathfinding'
import {
  emptyStock,
  GATHER_INTERVAL,
  resourceTypes,
  stockAmount,
  WORKER_CAPACITY,
  type GatherEvent,
} from './resources'
import { statsOf, type Stats } from './stats'
import { getTerrain } from './terrain'
import type { MoveEvent, Unit } from './Unit'

type GatheringState = {
  scenario: { map?: TileMap }
  units: Unit[]
  objects: MapObject[]
  events: MoveEvent[]
  gathering: GatherEvent[]
  stats: Stats
}

const WORK_RANGE = UNIT_RADIUS + 14
const EDGE_GAP = 20

const distance = (x: number, y: number, object: MapObject) => {
  const point = worldToScreen(x, y)
  return distanceToObject(point, point, object)
}

const stopMoving = (state: GatheringState, id: number) => {
  state.events = state.events.filter((event) => event.unitId !== id)
}

const workPoints = (object: MapObject, unit: Unit) => {
  const half = objectHalf(object)
  const edge = half + EDGE_GAP
  const from = worldToScreen(unit.x, unit.y)
  // Sample all four sides of the footprint, then try the closest spots first.
  return [-half, -half / 2, 0, half / 2, half]
    .flatMap((offset) => [
      { x: object.x - edge, y: object.y + offset },
      { x: object.x + edge, y: object.y + offset },
      { x: object.x + offset, y: object.y - edge },
      { x: object.x + offset, y: object.y + edge },
    ])
    .map((point) => {
      const screen = worldToScreen(point.x, point.y)
      return { point, distance: Math.hypot(screen.x - from.x, screen.y - from.y) }
    })
    .sort((a, b) => a.distance - b.distance)
    .map((candidate) => candidate.point)
}

const planWorkRoute = (state: GatheringState, unit: Unit, targets: MapObject[]) => {
  const world = worldFor(state.scenario)
  const reserved = state.events.map(({ x, y }) => ({ x, y, radius: UNIT_RADIUS }))
  for (const target of targets) {
    const points = workPoints(target, unit).filter(
      ({ x, y }) =>
        getTerrain(world, x, y) === unit.terrain &&
        canOccupy(world, x, y, UNIT_RADIUS, state.units, state.objects, [unit.id], reserved),
    )
    const path = findPath(world, unit, points, state.objects, unit.terrain)
    if (path) {
      const destination = path[path.length - 1]
      return { destinationId: target.id, move: { unitId: unit.id, ...destination, waypoints: path } }
    }
  }
  return null
}

// Возвращаем объект, с которым уже можно работать. В пути или при ожидании места — null.
const approach = <Target extends MapObject>(
  state: GatheringState,
  unit: Unit,
  job: GatherEvent,
  targets: Target[],
  delta: number,
): Target | null => {
  if (state.events.some((event) => event.unitId === unit.id)) {
    if (targets.some((target) => target.id === job.destinationId)) {
      return null
    }
    stopMoving(state, unit.id)
    job.retry = 0
  }
  const nearby = targets.find((target) => distance(unit.x, unit.y, target) <= WORK_RANGE)
  if (nearby) {
    job.retry = 0
    return nearby
  }
  job.retry = Math.max(0, job.retry - delta)
  if (!targets.length || job.retry > 0) {
    return null
  }
  const route = planWorkRoute(state, unit, targets)
  if (route) {
    job.destinationId = route.destinationId
    state.events.push(route.move)
  }
  job.retry = 1
  return null
}

const findSource = (state: GatheringState, id: number | null) =>
  state.objects.find((object): object is ResourceNode => object.id === id && object.kind === 'resource')

export const updateGathering = (state: GatheringState, delta: number) => {
  if (!state.gathering.length) {
    return
  }
  state.gathering = state.gathering.filter((job) => {
    const unit = state.units.find((unit) => unit.id === job.unitId)
    if (!unit) {
      return false
    }
    const source = findSource(state, job.sourceId)
    const cargo = unit.cargo
    let load = cargo ? stockAmount(cargo) : 0
    // All resource types share the same cargo capacity.
    if (cargo && (!source || load >= WORKER_CAPACITY)) {
      job.elapsed = null
      const warehouses = state.objects
        .filter(
          (object): object is Extract<Building, { kind: 'warehouse' }> =>
            object.kind === 'warehouse' && object.group === unit.group,
        )
        .sort((a, b) => distance(unit.x, unit.y, a) - distance(unit.x, unit.y, b))
      const requested = warehouses.find((warehouse) => warehouse.id === job.warehouseId)
      const warehouse = approach(state, unit, job, requested ? [requested] : warehouses, delta)
      if (!warehouse) {
        return true
      }

      resourceTypes.forEach((type) => {
        warehouse.stock[type] += cargo[type]
      })
      unit.cargo = null
      return !!source
    }

    if (!source) {
      stopMoving(state, unit.id)
      return false
    }
    if (!approach(state, unit, job, [source], delta)) {
      job.elapsed = null
      return true
    }

    job.elapsed = (job.elapsed ?? 0) + delta
    while (job.elapsed >= GATHER_INTERVAL && source.remaining && load < WORKER_CAPACITY) {
      job.elapsed -= GATHER_INTERVAL
      const currentCargo = (unit.cargo ??= emptyStock())
      currentCargo[source.resource]++
      load++
      statsOf(state.stats, unit.group).gathered[source.resource]++
      source.remaining--
    }
    if (!source.remaining) {
      state.objects = state.objects.filter((object) => object.id !== source.id)
    }
    if (!source.remaining || load === WORKER_CAPACITY) {
      job.elapsed = null
    }
    return true
  })
}
