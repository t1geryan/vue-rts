import type { GameState } from '@/store/game'

import { worldFor } from './map'
import { UNIT_RADIUS, canOccupy, findFreePosition } from './occupancy'
import { findPath } from './pathfinding'
import { getTerrain } from './terrain'
import type { MoveEvent } from './Unit'

const BLOCKED_TIMEOUT = 2

export const planMoves = (state: GameState, moves: MoveEvent[]) => {
  const world = worldFor(state.scenario)
  const ids = moves.map((move) => move.unitId)
  const ongoing = state.events.filter((event) => !ids.includes(event.unitId))
  const reserved = ongoing.map(({ x, y }) => ({ x, y, radius: UNIT_RADIUS }))
  const accepted: MoveEvent[] = []

  moves.forEach((move) => {
    const unit = state.units.find((unit) => unit.id === move.unitId)
    if (!unit) {
      return
    }
    const allowed = (x: number, y: number) => getTerrain(world, x, y) === unit.terrain
    const point = findFreePosition(world, move.x, move.y, state.units, state.objects, ids, reserved, allowed)
    if (!point) {
      return
    }
    const path = findPath(world, unit, [point], state.objects, unit.terrain)
    if (!path) {
      return
    }
    accepted.push({ unitId: move.unitId, ...point, scouting: move.scouting, waypoints: path })
    reserved.push({ x: point.x, y: point.y, radius: UNIT_RADIUS })
  })

  state.events = ongoing.concat(accepted)
  return accepted
}

export const updateMovement = (state: GameState, delta: number) => {
  const world = worldFor(state.scenario)
  state.events = state.events.filter((event) => {
    const unit = state.units.find((unit) => unit.id === event.unitId)
    if (!unit) {
      return false
    }
    const target = event.waypoints?.[0] ?? event
    const status = unit.update(
      delta,
      target.x,
      target.y,
      (x, y) =>
        getTerrain(world, x, y) === unit.terrain &&
        canOccupy(world, x, y, UNIT_RADIUS, state.units, state.objects, [unit.id]),
    )
    if (status === 'arrived') {
      event.waypoints?.shift()
      event.bestDistance = undefined
      event.blockedTime = 0
      return !!event.waypoints?.length
    }
    // Шаг вбок возле занятой точки ещё не означает, что маршрут проходим.
    const distance = Math.hypot(unit.x - target.x, unit.y - target.y)
    if (distance < (event.bestDistance ?? Infinity)) {
      event.bestDistance = distance
      event.blockedTime = 0
    } else {
      event.blockedTime = (event.blockedTime ?? 0) + delta
    }
    return event.blockedTime < BLOCKED_TIMEOUT
  })
}
