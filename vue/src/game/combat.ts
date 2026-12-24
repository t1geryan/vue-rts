import type { GameState } from '@/store/game'

import { isEnemy } from './diplomacy'
import { gridSize, worldFor, worldToScreen, screenToWorld } from './map'
import { planMoves } from './movement'
import { UNIT_RADIUS, distanceToObject, objectHalf, type Building } from './occupancy'
import { statsOf } from './stats'
import type { Unit, AttackTarget } from './Unit'
import { inSight, unknown } from './vision'

export const findTarget = (state: GameState, target: AttackTarget) =>
  target.kind === 'unit'
    ? state.units.find((unit) => unit.id === target.id)
    : state.objects.find(
        (object): object is Building => object.id === target.id && object.kind !== 'resource',
      )

const nearestPoint = (x: number, y: number, place: Unit | Building) => {
  if (!('kind' in place)) {
    return { x: place.x, y: place.y }
  }
  const half = objectHalf(place)
  return {
    x: Math.max(place.x - half, Math.min(place.x + half, x)),
    y: Math.max(place.y - half, Math.min(place.y + half, y)),
  }
}

const gapTo = (unit: Unit, place: Unit | Building) => {
  const point = worldToScreen(unit.x, unit.y)
  if ('kind' in place) {
    return distanceToObject(point, point, place) - UNIT_RADIUS
  }
  const other = worldToScreen(place.x, place.y)
  return Math.hypot(point.x - other.x, point.y - other.y) - UNIT_RADIUS * 2
}

const approachPoint = (unit: Unit, place: Unit | Building) => {
  const from = worldToScreen(unit.x, unit.y)
  const near = nearestPoint(unit.x, unit.y, place)
  const to = worldToScreen(near.x, near.y)
  const length = Math.hypot(from.x - to.x, from.y - to.y) || 1
  const reach = ('kind' in place ? UNIT_RADIUS : UNIT_RADIUS * 2) + unit.attackRange * 0.8
  return screenToWorld(to.x + ((from.x - to.x) / length) * reach, to.y + ((from.y - to.y) / length) * reach)
}

const AGGRESSION_INTERVAL = 0.5

export const attackNearestEnemies = (state: GameState, delta: number) => {
  if (!state.aggressiveGroups.length) {
    return
  }
  state.aggressionTimer += delta
  if (state.aggressionTimer < AGGRESSION_INTERVAL) {
    return
  }
  state.aggressionTimer = 0

  const world = worldFor(state.scenario)
  const busy = new Set(
    [...state.events.filter((move) => !move.scouting), ...state.attacks, ...state.gathering].map(
      (event) => event.unitId,
    ),
  )
  state.units.forEach((unit) => {
    if (unit.role === 'worker' || busy.has(unit.id) || !state.aggressiveGroups.includes(unit.group)) {
      return
    }
    const point = worldToScreen(unit.x, unit.y)
    const sight = state.vision[unit.group]
    const candidates = [
      ...state.units.map((other) => ({ kind: 'unit' as const, place: other })),
      ...state.objects
        .filter((object): object is Building => object.kind !== 'resource')
        .map((object) => ({ kind: 'object' as const, place: object })),
    ].filter(
      (candidate) =>
        isEnemy(state.alliances, unit.group, candidate.place.group) && inSight(world, sight, candidate.place),
    )

    let nearest: AttackTarget | null = null
    let nearestDistance = Infinity
    for (const { kind, place } of candidates) {
      const other = worldToScreen(place.x, place.y)
      const distance = Math.hypot(point.x - other.x, point.y - other.y)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearest = { kind, id: place.id }
      }
    }
    if (nearest) {
      state.events = state.events.filter((move) => move.unitId !== unit.id)
      state.attacks.push({ unitId: unit.id, target: nearest })
    } else if (!state.events.some((move) => move.unitId === unit.id)) {
      // Aggressive armies scout the scenario's starting positions without tracking hidden units.
      const destinations = state.scenario.units.filter((start) =>
        isEnemy(state.alliances, unit.group, start.group),
      )
      const destination = destinations.find((start) => {
        const col = Math.floor((start.x + world.width / 2) / gridSize)
        const row = Math.floor((start.y + world.height / 2) / gridSize)
        return sight.tiles[(row * world.width) / gridSize + col] === unknown
      })
      if (destination) {
        planMoves(state, [{ unitId: unit.id, x: destination.x, y: destination.y, scouting: true }])
      }
    }
  })
}

export const removeDead = (state: GameState) => {
  const deadUnits = state.units.filter((unit) => unit.health <= 0).map((unit) => unit.id)
  if (deadUnits.length) {
    state.units = state.units.filter((unit) => !deadUnits.includes(unit.id))
    state.events = state.events.filter((event) => !deadUnits.includes(event.unitId))
    state.attacks = state.attacks.filter((attack) => !deadUnits.includes(attack.unitId))
    state.gathering = state.gathering.filter((job) => !deadUnits.includes(job.unitId))
  }
  if (state.objects.some((object) => object.kind !== 'resource' && object.health <= 0)) {
    state.objects = state.objects.filter((object) => object.kind === 'resource' || object.health > 0)
    if (!state.objects.some((object) => object.id === state.selectedObjectId)) {
      state.selectedObjectId = null
    }
  }
}

export const updateAttacks = (state: GameState, delta: number) => {
  // Смена цели и отмена приказа не ускоряют следующий удар.
  for (const unit of state.units) {
    if (unit.attackCooldown > 0) {
      unit.attackCooldown = Math.max(0, unit.attackCooldown - delta)
    }
  }
  if (!state.attacks.length) {
    return
  }
  const world = worldFor(state.scenario)
  state.attacks = state.attacks.filter((attack) => {
    const unit = state.units.find((unit) => unit.id === attack.unitId)
    const place = findTarget(state, attack.target)
    const move = state.events.find((event) => event.unitId === attack.unitId)
    if (
      !unit ||
      !place ||
      place.health <= 0 ||
      !inSight(world, state.vision[unit.group], place) ||
      !isEnemy(state.alliances, unit.group, place.group)
    ) {
      if (move) {
        state.events = state.events.filter((event) => event !== move)
      }
      return false
    }

    if (gapTo(unit, place) <= unit.attackRange) {
      if (move) {
        state.events = state.events.filter((event) => event !== move)
      }
      if (unit.attackCooldown <= 1e-9) {
        place.health = Math.max(0, place.health - unit.power)
        // only last hit counts
        if (place.health === 0) {
          statsOf(state.stats, unit.group)[attack.target.kind === 'unit' ? 'units' : 'buildings']++
        }
        unit.attackCooldown = 1 / unit.attackSpeed
      }
      return true
    }

    const near = nearestPoint(move?.x ?? unit.x, move?.y ?? unit.y, place)
    const end = worldToScreen(move?.x ?? 0, move?.y ?? 0)
    const nearScreen = worldToScreen(near.x, near.y)
    const reach = (attack.target.kind === 'unit' ? UNIT_RADIUS * 2 : UNIT_RADIUS) + unit.attackRange
    if (move && Math.hypot(end.x - nearScreen.x, end.y - nearScreen.y) <= reach) {
      return true
    }

    const point = approachPoint(unit, place)
    const [planned] = planMoves(state, [{ unitId: unit.id, ...point }])
    if (!planned) {
      return false
    }
    const start = worldToScreen(unit.x, unit.y)
    const finish = worldToScreen(planned.x, planned.y)
    return Math.hypot(start.x - finish.x, start.y - finish.y) > 1
  })
}
