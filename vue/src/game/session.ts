import type { QueueState } from '@/store/commandQueue'
import type { GameState } from '@/store/game'

import type { MapObject } from './occupancy'
import { Unit } from './Unit'

export type Camera = { x: number; y: number; zoom: number }
type SavedSight = { tiles: number[]; sources: string; memory: [number, MapObject][] }
type SavedGame = Omit<GameState, 'vision'> & { vision: Record<number, SavedSight> }
type Save = { version: 2; savedAt: string; camera: Camera; game: SavedGame; queue: QueueState }
const key = (slot: number) => 'vue-rts.session.v2.' + slot

export const saveSession = (slot: number, game: GameState, queue: QueueState, camera: Camera) => {
  const vision = Object.fromEntries(
    Object.entries(game.vision).map(([group, sight]) => [
      group,
      { sources: sight.sources, tiles: Array.from(sight.tiles), memory: Array.from(sight.memory.entries()) },
    ]),
  )
  const save: Save = {
    version: 2,
    savedAt: new Date().toISOString(),
    game: { ...game, vision },
    queue,
    camera,
  }
  localStorage.setItem(key(slot), JSON.stringify(save))
}

export const readSession = (slot: number): Save | null => {
  const json = localStorage.getItem(key(slot))
  if (json === null) {
    return null
  }
  const save = JSON.parse(json) as Save
  if (
    save.version !== 2 ||
    !save.game?.scenario?.name ||
    !save.queue?.byUnit ||
    !save.game.stats ||
    !save.game.vision?.[save.game.playerGroup] ||
    !Number.isFinite(save.camera?.zoom)
  ) {
    throw new Error('Некорректное сохранение')
  }
  return save
}

export const restoreSession = (save: Save) => {
  const vision = Object.fromEntries(
    Object.entries(save.game.vision).map(([group, sight]) => [
      group,
      { sources: sight.sources, tiles: Uint8Array.from(sight.tiles), memory: new Map(sight.memory) },
    ]),
  )
  const units = save.game.units.map((u) =>
    Object.assign(new Unit(u.id, u.x, u.y, u.speed, u.terrain, u.group, u.role), u),
  )
  return { game: { ...save.game, units, vision }, queue: save.queue }
}
