import { createVision, updateSight, inSight, unknown, type NationSight } from '@/game/vision'
import { defaultRule, validRule, type VictoryRule } from '@/game/victory'
import { startingStock, groupStores, spend, unitCosts, buildingCost, exchangeQuote, type Exchange } from '@/game/economy'
import type { ResourceStock } from '@/game/resources'
import { Unit, type AttackEvent, type AttackTarget, type MoveEvent, type UnitRole } from '@/game/Unit'
import {
  UNIT_RADIUS,
  canOccupy,
  canPlaceObject,
  distanceToObject,
  findFreePosition,
  objectHalf,
  type Building,
  type MapObject,
} from '@/game/occupancy'
import { gridSize, world, activeMap, worldToScreen, screenToWorld } from '@/game/map'
import { getTerrain } from '@/game/terrain'
import { findPath } from '@/game/pathfinding'
import { scenarios, createScenario, type Scenario } from '@/game/scenarios'
import { updateGathering } from '@/game/gathering'
import { emptyStock, type GatherEvent } from '@/game/resources'
import { aliveGroups, decideAlliance, isAllied, isEnemy, pairKey } from '@/game/diplomacy'
import { groupName } from '@/game/groups'
import { newStats, statsOf, type Stats } from '@/game/stats'

import type { ActionContext } from 'vuex'
import type { QueueState } from './commandQueue'
import { formationMoves } from '@/game/formation'

export type GameState = {
  vision: NationSight
  reserves: Record<number, ResourceStock>
  units: Unit[]
  objects: MapObject[]
  events: MoveEvent[]
  attacks: AttackEvent[]
  gathering: GatherEvent[]
  playerGroup: number
  paused: boolean
  scenario: Scenario
  aggressiveGroups: number[]
  aggressionTimer: number
  startGroupCount: number
  victory: VictoryRule
  winners: number[] | null
  alliances: string[]
  diplomacyReply: string
  stats: Stats
  selectedObjectId: number | null
  nextObjectId: number
  nextUnitId: number
}

const planMoves = (state: GameState, moves: MoveEvent[]) => {
  const ids = moves.map(move => move.unitId)
  const reserved: { x: number; y: number; radius: number }[] = []
  const accepted: MoveEvent[] = []

  moves.forEach(move => {
    const unit = state.units.find(unit => unit.id === move.unitId)
    if (!unit) {
      return
    }
    const allowed = (x: number, y: number) => getTerrain(x, y) === unit.terrain
    const point = findFreePosition(move.x, move.y, state.units, state.objects, ids, reserved, allowed)
    if (!point) {
      return
    }
    const path = findPath({ x: unit.x, y: unit.y }, point, state.objects, unit.terrain)
    if (!path) {
      return
    }
    accepted.push({ unitId: move.unitId, x: point.x, y: point.y, waypoints: path })
    reserved.push({ x: point.x, y: point.y, radius: UNIT_RADIUS })
  })

  state.events = state.events.filter(event => !ids.includes(event.unitId))
  state.events.push(...accepted)
  return accepted
}

const findTarget = (state: GameState, target: AttackTarget) => target.kind === 'unit'
  ? state.units.find(unit => unit.id === target.id)
  : state.objects.find((object): object is Building => object.id === target.id && object.kind !== 'resource')

const nearestPoint = (x: number, y: number, target: AttackTarget, place: { x: number; y: number }) => {
  if (target.kind === 'unit') {
    return { x: place.x, y: place.y }
  }
  const half = objectHalf(place as Building)
  return {
    x: Math.max(place.x - half, Math.min(place.x + half, x)),
    y: Math.max(place.y - half, Math.min(place.y + half, y)),
  }
}

const gapTo = (unit: Unit, target: AttackTarget, place: Unit | MapObject) => {
  const point = worldToScreen(unit.x, unit.y)
  if (target.kind === 'object') {
    return distanceToObject(point, point, place as MapObject) - UNIT_RADIUS
  }
  const other = worldToScreen(place.x, place.y)
  return Math.hypot(point.x - other.x, point.y - other.y) - UNIT_RADIUS * 2
}

const approachPoint = (unit: Unit, target: AttackTarget, place: Unit | MapObject) => {
  const from = worldToScreen(unit.x, unit.y)
  const near = nearestPoint(unit.x, unit.y, target, place)
  const to = worldToScreen(near.x, near.y)
  const length = Math.hypot(from.x - to.x, from.y - to.y) || 1
  const reach = (target.kind === 'unit' ? UNIT_RADIUS * 2 : UNIT_RADIUS) + unit.attackRange * 0.8
  return screenToWorld(to.x + (from.x - to.x) / length * reach, to.y + (from.y - to.y) / length * reach)
}

const AGGRESSION_INTERVAL = 0.5
const BLOCKED_TIMEOUT = 2

const attackNearestEnemies = (state: GameState, delta: number) => {
  state.aggressionTimer += delta
  if (state.aggressionTimer < AGGRESSION_INTERVAL) {
    return
  }
  state.aggressionTimer = 0

  const busy = new Set([...state.events.filter(move => !move.scouting), ...state.attacks, ...state.gathering].map(event => event.unitId))
  state.units.forEach(unit => {
    if (unit.role === 'worker' || busy.has(unit.id) || !state.aggressiveGroups.includes(unit.group)) {
      return
    }
    const point = worldToScreen(unit.x, unit.y)
    const sight = state.vision[unit.group]
    const candidates = [
      ...state.units.map(other => ({ kind: 'unit' as const, place: other })),
      ...state.objects.filter((object): object is Building => object.kind !== 'resource')
        .map(object => ({ kind: 'object' as const, place: object })),
    ].filter(candidate => isEnemy(state.alliances, unit.group, candidate.place.group) && inSight(sight, candidate.place))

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
      state.events = state.events.filter(move => move.unitId !== unit.id)
      state.attacks.push({ unitId: unit.id, target: nearest, cooldown: 0 })
    } else if (!state.events.some(move => move.unitId === unit.id)) {
      // Aggressive armies scout the scenario's starting positions without tracking hidden units.
      const destinations = state.scenario.units.filter(start => isEnemy(state.alliances, unit.group, start.group))
      const destination = destinations.find(start => {
        const col = Math.floor((start.x + world.width / 2) / gridSize)
        const row = Math.floor((start.y + world.height / 2) / gridSize)
        return sight.tiles[row * world.width / gridSize + col] === unknown
      })
      if (destination) {
        const [move] = planMoves(state, [{ unitId: unit.id, x: destination.x, y: destination.y }])
        if (move) {
          move.scouting = true
        }
      }
    }
  })
}

const checkGameEnd = (state: GameState) => {
  if (state.winners !== null) {
    return
  }
  const { mode, goldTarget } = state.victory
  let groups: number[]
  if (mode === 'economy') {
    groups = Object.keys(state.reserves).map(Number).filter(group =>
      groupStores(state.reserves[group], state.objects, group).reduce((sum, stock) => sum + stock.gold, 0) >= goldTarget)
    if (!groups.length) {
      return
    }
  } else {
    if (state.startGroupCount < 2) {
      return
    }
    groups = mode === 'units' ? [...new Set(state.units.map(unit => unit.group))] : aliveGroups(state)
    if (groups.some(a => groups.some(b => isEnemy(state.alliances, a, b)))) {
      return
    }
  }
  state.winners = groups
  state.events = []
  state.attacks = []
  state.gathering = []
}

const scenarioState = (scenario: Scenario, victory = defaultRule()) => {
  activeMap.value = scenario.map
  const { units, objects } = createScenario(scenario)
  const nations = [...new Set([scenario.player ?? 1, ...aliveGroups({ units, objects }), ...Object.keys(scenario.reserves ?? {}).map(Number)])]
  return {
    vision: createVision(nations, units, objects),
    reserves: scenario.reserves ? Object.fromEntries(Object.entries(scenario.reserves).map(([group, stock]) => [group, { ...stock }]))
      : Object.fromEntries(aliveGroups({ units, objects }).map(group => [group, startingStock()])),
    units,
    objects,
    events: [],
    attacks: [],
    gathering: [],
    playerGroup: scenario.player ?? 1,
    paused: false,
    scenario,
    victory: { ...victory },
    aggressiveGroups: scenario.aggressiveGroups,
    aggressionTimer: 0,
    startGroupCount: aliveGroups({ units, objects }).length,
    stats: Object.fromEntries(nations.map(group => [group, newStats()])) as Stats,
    winners: null,
    alliances: [] as string[],
    diplomacyReply: '',
    selectedObjectId: null,
    nextObjectId: objects.length + 1,
    nextUnitId: units.length + 1,
  }
}

const removeDead = (state: GameState) => {
  const deadUnits = state.units.filter(unit => unit.health <= 0).map(unit => unit.id)
  if (deadUnits.length) {
    state.units = state.units.filter(unit => !deadUnits.includes(unit.id))
    state.events = state.events.filter(event => !deadUnits.includes(event.unitId))
    state.attacks = state.attacks.filter(attack => !deadUnits.includes(attack.unitId))
    state.gathering = state.gathering.filter(job => !deadUnits.includes(job.unitId))
  }
  if (state.objects.some(object => object.kind !== 'resource' && object.health <= 0)) {
    state.objects = state.objects.filter(object => object.kind === 'resource' || object.health > 0)
    if (!state.objects.some(object => object.id === state.selectedObjectId)) {
      state.selectedObjectId = null
    }
  }
}

const updateAttacks = (state: GameState, delta: number) => {
  state.attacks = state.attacks.filter(attack => {
    const unit = state.units.find(unit => unit.id === attack.unitId)
    const place = findTarget(state, attack.target)
    const move = state.events.find(event => event.unitId === attack.unitId)
    if (!unit || !place || place.health <= 0 || !inSight(state.vision[unit.group], place) || !isEnemy(state.alliances, unit.group, place.group)) {
      if (move) {
        state.events = state.events.filter(event => event !== move)
      }
      return false
    }

    if (gapTo(unit, attack.target, place) <= unit.attackRange) {
      if (move) {
        state.events = state.events.filter(event => event !== move)
      }
      attack.cooldown -= delta
      if (attack.cooldown <= 0) {
        place.health = Math.max(0, place.health - unit.power)
        // only last hit counts
        if (place.health === 0) {
          statsOf(state.stats, unit.group)[attack.target.kind === 'unit' ? 'units' : 'buildings']++
        }
        attack.cooldown += 1 / unit.attackSpeed
      }
      return true
    }

    attack.cooldown = 0
    const near = nearestPoint(move?.x ?? unit.x, move?.y ?? unit.y, attack.target, place)
    const end = worldToScreen(move?.x ?? 0, move?.y ?? 0)
    const nearScreen = worldToScreen(near.x, near.y)
    const reach = (attack.target.kind === 'unit' ? UNIT_RADIUS * 2 : UNIT_RADIUS) + unit.attackRange
    if (move && Math.hypot(end.x - nearScreen.x, end.y - nearScreen.y) <= reach) {
      return true
    }

    const point = approachPoint(unit, attack.target, place)
    const [planned] = planMoves(state, [{ unitId: unit.id, ...point }])
    if (!planned) {
      return false
    }
    const start = worldToScreen(unit.x, unit.y)
    const finish = worldToScreen(planned.x, planned.y)
    return Math.hypot(start.x - finish.x, start.y - finish.y) > 1
  })
}

const stopUnits = (state: GameState, ids: number[]) => {
  state.events = state.events.filter(event => !ids.includes(event.unitId))
  state.attacks = state.attacks.filter(attack => !ids.includes(attack.unitId))
  state.gathering = state.gathering.filter(job => !ids.includes(job.unitId))
}

type GameContext = ActionContext<GameState, { game: GameState; commandQueue: QueueState }>

const busyIds = (state: GameState) => new Set([...state.events, ...state.attacks, ...state.gathering].map(event => event.unitId))

const selectedPlayerUnits = (state: GameState) => state.units.filter(unit =>
  unit.selected && unit.group === state.playerGroup && inSight(state.vision[state.playerGroup], unit))

export default {
  namespaced: true,
  state: (): GameState => scenarioState(scenarios[0]),
  mutations: {
    LOAD_SCENARIO: (state: GameState, launch?: number | { index: number; rule: VictoryRule }) => {
      const index = typeof launch === 'number' ? launch : launch?.index
      const rule = launch === undefined ? state.victory : typeof launch === 'number' ? defaultRule() : launch.rule
      if (!validRule(rule)) {
        return
      }
      Object.assign(state, scenarioState(index === undefined ? state.scenario : scenarios[index], rule))
      checkGameEnd(state)
    },
    SELECT_UNITS: (state: GameState, ids: number[]) => {
      state.units.forEach(unit => unit.selected = ids.includes(unit.id) && inSight(state.vision[state.playerGroup], unit))
      state.selectedObjectId = null
    },
    SET_PAUSED: (state: GameState, paused: boolean) => {
      state.paused = paused
    },
    SET_PLAYER_GROUP: (state: GameState, group: number) => {
      state.playerGroup = group
      state.diplomacyReply = ''
      state.units.forEach(unit => unit.selected = false)
      state.selectedObjectId = null
    },
    PROPOSE_ALLIANCE: (state: GameState, group: number) => {
      const from = state.playerGroup
      if (state.winners !== null || !isEnemy(state.alliances, from, group)) {
        return
      }
      const decision = decideAlliance(state, from, group)
      if (!decision.accepted) {
        state.diplomacyReply = `${groupName(decision.voter)}: отказ — ${decision.reason}.`
        return
      }
      const { members } = decision
      members.forEach(a => members.forEach(b => {
        if (a < b && !isAllied(state.alliances, a, b)) {
          state.alliances.push(pairKey(a, b))
        }
      }))
      state.diplomacyReply = `Союз заключён: ${members.map(groupName).join(', ')}.`
    },
    DECLARE_RIVALRY: (state: GameState, group: number) => {
      if (state.winners !== null || !isAllied(state.alliances, state.playerGroup, group)) {
        return
      }
      // Новый враг исключается из всего блока, чтобы союзники не дружили с воюющими сторонами.
      state.alliances = state.alliances.filter(key => !key.split(':').includes(String(group)))
      state.diplomacyReply = `${groupName(group)} теперь враг вам и всему вашему союзу.`
    },
    SELECT_OBJECT: (state: GameState, id: number) => {
      state.units.forEach(unit => unit.selected = false)
      const object = state.objects.find(item => item.id === id)
      state.selectedObjectId = object && inSight(state.vision[state.playerGroup], object) ? id : null
    },
    SPAWN_UNIT: (state: GameState, { objectId, role }: { objectId: number; role: UnitRole }) => {
      const object = state.objects.find(object => object.id === objectId)
      if (state.winners !== null || object?.kind !== 'building' || object.group !== state.playerGroup) {
        return
      }
      const reserved = state.events.map(event => ({ x: event.x, y: event.y, radius: UNIT_RADIUS }))
      const point = findFreePosition(object.x, object.y, state.units, state.objects, [], reserved,
        (x, y) => getTerrain(x, y) === 'land')
      if (!point || !spend(groupStores(state.reserves[object.group], state.objects, object.group), unitCosts[role])) {
        return
      }
      state.units.push(new Unit(state.nextUnitId++, point.x, point.y, role === 'worker' ? 120 : 140, 'land', object.group, role))
      updateSight(state)
    },
    STOP_UNITS: stopUnits,
    DESTROY_UNITS: (state: GameState, ids: number[]) => {
      if (state.winners !== null) {
        return
      }
      state.units = state.units.filter(unit => !ids.includes(unit.id))
      stopUnits(state, ids)
      updateSight(state)
      checkGameEnd(state)
    },
    ATTACK: (state: GameState, { unitIds, target }: { unitIds: number[]; target: AttackTarget }) => {
      const place = findTarget(state, target)
      if (!place) {
        return
      }
      const attackers = state.units
        .filter(unit => unit.role !== 'worker' && unitIds.includes(unit.id) && inSight(state.vision[unit.group], place) && isEnemy(state.alliances, unit.group, place.group))
        .map(unit => unit.id)
      state.attacks = state.attacks.filter(attack => !attackers.includes(attack.unitId))
      state.events = state.events.filter(event => !attackers.includes(event.unitId))
      state.attacks.push(...attackers.map(unitId => ({ unitId, target, cooldown: 0 })))
    },
    STOP_ATTACKS: (state: GameState, ids: number[]) => {
      state.attacks = state.attacks.filter(attack => !ids.includes(attack.unitId))
    },
    SET_MOVE_EVENTS: (state: GameState, moves: MoveEvent[]) => {
      const ids = moves.map(move => move.unitId)
      state.gathering = state.gathering.filter(job => !ids.includes(job.unitId))
      planMoves(state, moves)
    },
    GATHER: (state: GameState, { unitIds, targetId }: { unitIds: number[]; targetId: number }) => {
      if (state.winners !== null) {
        return
      }
      const target = state.objects.find(object => object.id === targetId)
      if (!target || !inSight(state.vision[state.playerGroup], target) || (target.kind !== 'resource' && target.kind !== 'warehouse')) {
        return
      }
      const workers = state.units.filter(unit => unitIds.includes(unit.id)
        && unit.role === 'worker' && unit.group === state.playerGroup
        && (target.kind === 'resource' || (target.group === unit.group && unit.cargo)))
      const ids = workers.map(unit => unit.id)
      state.events = state.events.filter(event => !ids.includes(event.unitId))
      state.gathering = state.gathering.filter(job => !ids.includes(job.unitId))
      state.gathering.push(...workers.map(unit => ({
        unitId: unit.id,
        sourceId: target.kind === 'resource' ? target.id : null,
        warehouseId: target.kind === 'warehouse' ? target.id : undefined,
        elapsed: null,
        retry: 0,
      })))
    },
    EXCHANGE: (state: GameState, trade: Exchange) => {
      const market = state.objects.find(object => object.id === state.selectedObjectId)
      const group = state.playerGroup
      if (state.winners !== null || market?.kind !== 'market' || market.group !== group || market.health <= 0) {
        return
      }
      const quote = exchangeQuote(trade)
      const reserve = state.reserves[group]
      if (!quote || !Number.isSafeInteger(reserve[trade.to] + quote.received)) {
        return
      }
      if (!spend(groupStores(reserve, state.objects, group), { [trade.from]: trade.amount })) {
        return
      }
      reserve[trade.to] += quote.received
      checkGameEnd(state)
    },
    PLACE_BUILDING: (state: GameState, building: { x: number; y: number; size: number; kind?: Building['kind'] }) => {
      if (state.winners !== null || !inSight(state.vision[state.playerGroup], building, true) || !canPlaceObject(building, state.units, state.objects)) {
        return
      }
      if (!Number.isInteger(building.size) || building.size < 1 || building.size > 4) {
        return
      }
      if (!spend(groupStores(state.reserves[state.playerGroup], state.objects, state.playerGroup), buildingCost(building.size, building.kind))) {
        return
      }
      const health = 150 * building.size
      const object = { ...building, id: state.nextObjectId++, group: state.playerGroup, maxHealth: health, health }
      state.objects.push(building.kind === 'warehouse'
        ? { ...object, kind: 'warehouse', stock: emptyStock() }
        : { ...object, kind: building.kind ?? 'building' })
      updateSight(state, true)
      planMoves(state, state.events.map(({ unitId, x, y }) => ({ unitId, x, y })))
    },
    NEXT_FRAME: (state: GameState, delta: number) => {
      if (state.paused || state.winners !== null) {
        return
      }
      state.events = state.events.filter(event => {
        const unit = state.units.find(unit => unit.id === event.unitId)
        if (!unit) {
          return false
        }
        const target = event.waypoints?.[0] ?? event
        const status = unit.update(delta, target.x, target.y, (x, y) =>
          getTerrain(x, y) === unit.terrain
          && canOccupy(x, y, UNIT_RADIUS, state.units, state.objects, [unit.id]))
        event.blockedTime = status === 'blocked' ? (event.blockedTime ?? 0) + delta : 0
        if (event.blockedTime > BLOCKED_TIMEOUT) {
          return false
        }
        if (status === 'arrived' && event.waypoints) {
          event.waypoints.shift()
        }
        return status !== 'arrived' || !!event.waypoints?.length
      })
      updateSight(state)
      attackNearestEnemies(state, delta)
      updateAttacks(state, delta)
      const entityCount = state.units.length + state.objects.length
      removeDead(state)
      updateGathering(state, delta)
      if (entityCount !== state.units.length + state.objects.length) {
        updateSight(state, true)
      }
      const sight = state.vision[state.playerGroup]
      state.units.forEach(unit => {
        if (unit.selected && !inSight(sight, unit)) {
          unit.selected = false
        }
      })
      if (state.selectedObjectId !== null) {
        const selected = state.objects.find(item => item.id === state.selectedObjectId)
        if (!selected || !inSight(sight, selected)) {
          state.selectedObjectId = null
        }
      }
      checkGameEnd(state)
    },
  },

  actions: {
    selectUnits: ({ commit }: GameContext, payload: number[]) => commit('SELECT_UNITS', payload),
    setPaused: ({ commit }: GameContext, payload: boolean) => commit('SET_PAUSED', payload),
    setPlayerGroup: ({ commit }: GameContext, payload: number) => commit('SET_PLAYER_GROUP', payload),
    proposeAlliance: ({ commit }: GameContext, payload: number) => commit('PROPOSE_ALLIANCE', payload),
    declareRivalry: ({ commit }: GameContext, payload: number) => commit('DECLARE_RIVALRY', payload),
    selectObject: ({ commit }: GameContext, payload: number) => commit('SELECT_OBJECT', payload),
    spawnUnit: ({ commit }: GameContext, payload: { objectId: number; role: UnitRole }) => commit('SPAWN_UNIT', payload),
    exchange: ({ commit }: GameContext, payload: Exchange) => commit('EXCHANGE', payload),
    placeBuilding: ({ commit }: GameContext, payload: { x: number; y: number; size: number; kind?: Building['kind'] }) => commit('PLACE_BUILDING', payload),
    loadScenario: ({ commit }: GameContext, launch?: number | { index: number; rule: VictoryRule }) => {
      commit('commandQueue/RESET', undefined, { root: true })
      commit('LOAD_SCENARIO', launch)
    },
    nextFrame: ({ state, rootState, commit }: GameContext, delta: number) => {
      if (state.paused || state.winners !== null) {
        return
      }
      const before = busyIds(state)
      commit('NEXT_FRAME', delta)
      if (state.winners !== null) {
        return
      }
      const after = busyIds(state)

      before.forEach(id => {
        if (after.has(id)) {
          return
        }
        if (!state.units.some(unit => unit.id === id)) {
          commit('commandQueue/CLEAR', [id], { root: true })
          return
        }
        const next = rootState.commandQueue.byUnit[id]?.[0]
        if (!next) {
          return
        }
        commit('commandQueue/SHIFT', id, { root: true })
        commit('SET_MOVE_EVENTS', [next])
      })
    },
    selectArea: ({ state, commit }: GameContext, area: { left: number; top: number; right: number; bottom: number; additive: boolean }) => {
      const { left, top, right, bottom, additive } = area
      const ids = state.units.filter(unit => {
        if (unit.group !== state.playerGroup) {
          return false
        }
        const point = worldToScreen(unit.x, unit.y)
        return point.x >= left && point.x <= right && point.y - 10 >= top && point.y - 10 <= bottom
      }).map(unit => unit.id)
      const previous = additive ? selectedPlayerUnits(state).map(unit => unit.id) : []
      commit('SELECT_UNITS', [...new Set([...previous, ...ids])])
    },
    toggleSelection: ({ state, commit }: GameContext, { id, additive }: { id: number; additive: boolean }) => {
      const unit = state.units.find(unit => unit.id === id)
      if (!unit) {
        return
      }
      if (!additive || unit.group !== state.playerGroup) {
        commit('SELECT_UNITS', [id])
        return
      }
      const ids = selectedPlayerUnits(state).map(unit => unit.id)
      commit('SELECT_UNITS', ids.includes(id) ? ids.filter(selectedId => selectedId !== id) : [...ids, id])
    },
    moveSelected: ({ state, commit }: GameContext, { x, y, queue }: { x: number; y: number; queue: boolean }) => {
      const moves = formationMoves(selectedPlayerUnits(state), x, y)
      if (!moves.length) {
        return
      }
      if (queue) {
        moves.forEach(move => {
          if (busyIds(state).has(move.unitId)) {
            commit('commandQueue/ADD', move, { root: true })
          } else {
            commit('SET_MOVE_EVENTS', [move])
          }
        })
      } else {
        const ids = moves.map(move => move.unitId)
        commit('commandQueue/CLEAR', ids, { root: true })
        commit('STOP_ATTACKS', ids)
        commit('SET_MOVE_EVENTS', moves)
      }
    },
    stopSelected: ({ commit }: GameContext, ids: number[]) => {
      commit('commandQueue/CLEAR', ids, { root: true })
      commit('STOP_UNITS', ids)
    },
    destroySelected: ({ commit }: GameContext, ids: number[]) => {
      commit('commandQueue/CLEAR', ids, { root: true })
      commit('DESTROY_UNITS', ids)
    },
    attackSelected: ({ commit }: GameContext, payload: { unitIds: number[]; target: AttackTarget }) => {
      commit('commandQueue/CLEAR', payload.unitIds, { root: true })
      commit('ATTACK', payload)
    },
    gatherSelected: ({ commit }: GameContext, payload: { unitIds: number[]; targetId: number }) => {
      commit('commandQueue/CLEAR', payload.unitIds, { root: true })
      commit('GATHER', payload)
    },
  },
}
