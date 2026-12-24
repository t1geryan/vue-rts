import type { QueueState } from '@/store/commandQueue'
import type { GameState } from '@/store/game'

import { nationCount } from './groups'
import { gridSize, validTileMap, worldFor } from './map'
import { buildingNames, type MapObject } from './occupancy'
import { resourceNames, stockValid } from './resources'
import type { Scenario } from './scenarios'
import { Unit, roleNames, type AttackEvent, type MoveEvent } from './Unit'
import { validRule } from './victory'

export type Camera = { x: number; y: number; zoom: number }
type SavedSight = { tiles: number[]; sources: string; memory: [number, MapObject][] }
type SavedUnit = Omit<Unit, 'update' | 'attackCooldown'> & { attackCooldown?: number }
type SavedGame = Omit<GameState, 'vision' | 'attacks' | 'units'> & {
  units: SavedUnit[]
  vision: Record<number, SavedSight>
  attacks: (AttackEvent & { cooldown?: number })[]
}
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

const validList = <T>(items: T[], valid: (item: T) => boolean) => Array.isArray(items) && items.every(valid)
const positiveId = (id: number) => Number.isSafeInteger(id) && id > 0
const validGroup = (group: number) => positiveId(group) && group <= nationCount
const validPoint = (point: { x: number; y: number }) => Number.isFinite(point?.x) && Number.isFinite(point?.y)
const validMove = (move: MoveEvent) =>
  validPoint(move) &&
  positiveId(move.unitId) &&
  (move.waypoints === undefined || validList(move.waypoints, validPoint))

const validScenario = (scenario: Scenario) => {
  if (!scenario?.name || typeof scenario.name !== 'string' || (scenario.map && !validTileMap(scenario.map))) {
    return false
  }
  const hasGroup = (group: number) =>
    validGroup(group) && (!scenario.reserves || stockValid(scenario.reserves[group]))
  return (
    hasGroup(scenario.player ?? 1) &&
    validList(scenario.aggressiveGroups, hasGroup) &&
    validList(
      scenario.units,
      (unit) =>
        validPoint(unit) &&
        hasGroup(unit.group) &&
        (unit.role === undefined || Object.hasOwn(roleNames, unit.role)),
    ) &&
    validList(scenario.objects, (item) => {
      if (!validPoint(item) || !positiveId(item.size)) {
        return false
      }
      return item.kind === 'resource'
        ? Object.hasOwn(resourceNames, item.resource) && positiveId(item.remaining)
        : hasGroup(item.group) && (item.kind === undefined || Object.hasOwn(buildingNames, item.kind))
    })
  )
}

const validUnit = (unit: SavedUnit) =>
  validPoint(unit) &&
  positiveId(unit.id) &&
  validGroup(unit.group) &&
  Object.hasOwn(roleNames, unit.role) &&
  (unit.terrain === 'land' || unit.terrain === 'water') &&
  [unit.health, unit.maxHealth, unit.speed, unit.power, unit.attackRange, unit.attackSpeed].every(
    Number.isFinite,
  ) &&
  unit.maxHealth > 0 &&
  unit.attackSpeed > 0 &&
  (unit.attackCooldown === undefined || Number.isFinite(unit.attackCooldown)) &&
  (unit.cargo === null || stockValid(unit.cargo))

const validObject = (item: MapObject) => {
  if (!validPoint(item) || !positiveId(item.id) || !positiveId(item.size)) {
    return false
  }
  if (item.kind === 'resource') {
    return Object.hasOwn(resourceNames, item.resource) && positiveId(item.remaining)
  }
  return (
    Object.hasOwn(buildingNames, item.kind) &&
    validGroup(item.group) &&
    Number.isFinite(item.health) &&
    Number.isFinite(item.maxHealth) &&
    (item.kind !== 'warehouse' || stockValid(item.stock))
  )
}

const validSight = (sight: SavedSight, tileCount: number) =>
  typeof sight?.sources === 'string' &&
  sight.tiles?.length === tileCount &&
  validList(sight.tiles, (tile) => tile === 0 || tile === 1 || tile === 2) &&
  validList(sight.memory, ([id, item]) => id === item?.id && validObject(item))

const validNations = (game: SavedGame) => {
  if (!game.reserves?.[game.playerGroup] || !game.stats || !game.vision) {
    return false
  }
  const { width, height } = worldFor(game.scenario)
  const tileCount = (width / gridSize) * (height / gridSize)
  return Object.keys(game.reserves).every((key) => {
    const group = Number(key)
    const stats = game.stats[group]
    return (
      validGroup(group) &&
      stockValid(game.reserves[group]) &&
      stockValid(stats?.gathered) &&
      Number.isInteger(stats.units) &&
      Number.isInteger(stats.buildings) &&
      validSight(game.vision[group], tileCount)
    )
  })
}

const validOrders = (game: SavedGame) =>
  validList(game.events, validMove) &&
  validList(
    game.attacks,
    ({ unitId, target, cooldown }) =>
      positiveId(unitId) &&
      positiveId(target?.id) &&
      (target.kind === 'unit' || target.kind === 'object') &&
      (cooldown === undefined || Number.isFinite(cooldown)),
  ) &&
  validList(
    game.gathering,
    (job) =>
      positiveId(job?.unitId) &&
      Number.isFinite(job.retry) &&
      (job.elapsed === null || Number.isFinite(job.elapsed)),
  )

const validGame = (game: SavedGame) =>
  validScenario(game?.scenario) &&
  validGroup(game.playerGroup) &&
  validNations(game) &&
  validOrders(game) &&
  validRule(game.victory) &&
  typeof game.paused === 'boolean' &&
  positiveId(game.nextObjectId) &&
  positiveId(game.nextUnitId) &&
  Number.isInteger(game.startGroupCount) &&
  Number.isFinite(game.aggressionTimer) &&
  (game.winners === null || validList(game.winners, validGroup)) &&
  validList(game.alliances, (pair) => typeof pair === 'string') &&
  validList(game.aggressiveGroups, validGroup) &&
  validList(
    game.objects,
    (item) => validObject(item) && (item.kind === 'resource' || !!game.reserves[item.group]),
  ) &&
  validList(game.units, (unit) => validUnit(unit) && !!game.reserves[unit.group])

const validQueue = (queue: QueueState) => {
  const orders = queue?.byUnit
  return (
    !!orders &&
    typeof orders === 'object' &&
    !Array.isArray(orders) &&
    Object.entries(orders).every(
      ([id, moves]) =>
        positiveId(Number(id)) && validList(moves, (move) => validMove(move) && move.unitId === Number(id)),
    )
  )
}

export const readSession = (slot: number): Save | null => {
  const json = localStorage.getItem(key(slot))
  if (json === null) {
    return null
  }
  const save: Save = JSON.parse(json)
  if (
    save?.version !== 2 ||
    !validPoint(save.camera) ||
    !Number.isFinite(save.camera.zoom) ||
    save.camera.zoom <= 0 ||
    !validQueue(save.queue) ||
    !validGame(save.game)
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
  // В старых сохранениях v2 перезарядка была частью приказа.
  const cooldowns = new Map(save.game.attacks.map(({ unitId, cooldown }) => [unitId, cooldown]))
  const attacks = save.game.attacks.map(({ unitId, target }) => ({ unitId, target }))
  const units = save.game.units.map((saved) => {
    const unit = new Unit(saved.id, saved)
    unit.maxHealth = saved.maxHealth
    unit.attackRange = saved.attackRange
    unit.attackCooldown = saved.attackCooldown ?? cooldowns.get(saved.id) ?? 0
    unit.facing = saved.facing
    unit.selected = saved.selected
    unit.cargo = saved.cargo
    return unit
  })
  return { game: { ...save.game, units, vision, attacks }, queue: save.queue }
}
