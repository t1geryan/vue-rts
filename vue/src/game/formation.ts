import { type World, worldToScreen, screenToWorld } from './map'
import { UNIT_RADIUS } from './occupancy'
import type { Unit, MoveEvent } from './Unit'

export const formationMoves = (world: World, units: Unit[], x: number, y: number): MoveEvent[] => {
  const selected = [...units]
  if (!selected.length) {
    return []
  }

  const destination = worldToScreen(x, y)
  const spacing = UNIT_RADIUS * 2
  const columns = Math.ceil(Math.sqrt(selected.length))
  const rows = Math.ceil(selected.length / columns)

  const slots = selected
    .map((_, index) => {
      const row = Math.floor(index / columns)
      const countInRow = Math.min(columns, selected.length - row * columns)
      const column = index % columns
      return {
        x: destination.x + (column - (countInRow - 1) / 2) * spacing,
        y: destination.y + (row - (rows - 1) / 2) * spacing,
      }
    })
    .sort((a, b) => a.x - b.x)
  selected.sort((a, b) => worldToScreen(a.x, a.y).x - worldToScreen(b.x, b.y).x)

  return selected.map((unit, index) => {
    const target = screenToWorld(slots[index].x, slots[index].y)
    return {
      unitId: unit.id,
      x: Math.max(-world.width / 2, Math.min(world.width / 2, target.x)),
      y: Math.max(-world.height / 2, Math.min(world.height / 2, target.y)),
    }
  })
}
