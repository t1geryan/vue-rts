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
  const reserved: { x: number; y: number; radius: number }[] = []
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
    const path = findPath(world, { x: unit.x, y: unit.y }, point, state.objects, unit.terrain)
    if (!path) {
      return
    }
    accepted.push({ unitId: move.unitId, x: point.x, y: point.y, waypoints: path })
    reserved.push({ x: point.x, y: point.y, radius: UNIT_RADIUS })
  })

  state.events = state.events.filter((event) => !ids.includes(event.unitId))
  state.events.push(...accepted)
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
    event.blockedTime = status === 'blocked' ? (event.blockedTime ?? 0) + delta : 0
    if (event.blockedTime > BLOCKED_TIMEOUT) {
      return false
    }
    if (status === 'arrived' && event.waypoints) {
      event.waypoints.shift()
    }
    return status !== 'arrived' || !!event.waypoints?.length
  })
}
