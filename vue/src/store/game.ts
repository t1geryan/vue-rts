import type { ActionContext } from 'vuex'

import { attackNearestEnemies, updateAttacks, removeDead } from '@/game/combat'
import { aliveGroups, decideAlliance, isAllied, isEnemy, pairKey } from '@/game/diplomacy'
import { startingStock, groupStores, spend, unitCosts, buildingCost, type Exchange } from '@/game/economy'
import { formationMoves } from '@/game/formation'
import { updateGathering } from '@/game/gathering'
import { groupName } from '@/game/groups'
import { worldFor, worldToScreen } from '@/game/map'
import { planMoves, updateMovement } from '@/game/movement'
import { UNIT_RADIUS, findFreePosition, type Building, type MapObject } from '@/game/occupancy'
import { emptyStock, type GatherEvent, type ResourceStock } from '@/game/resources'
import { presets, createScenario, type Scenario } from '@/game/scenarios'
import { newStats, type Stats } from '@/game/stats'
import { getTerrain } from '@/game/terrain'
import { Unit, type AttackEvent, type AttackTarget, type MoveEvent, type UnitRole } from '@/game/Unit'
import { defaultRule, validRule, type VictoryRule } from '@/game/victory'
import { createVision, updateSight, inSight, type NationSight } from '@/game/vision'

import { commands, resetMode } from './commands'
import { gameGetters, selectedPlayerUnits, validBuilding } from './gameGetters'
import type { RootState } from './useStore'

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

const checkGameEnd = (state: GameState) => {
  if (state.winners !== null) {
    return
  }
  const { mode, goldTarget } = state.victory
  let groups: number[]
  if (mode === 'economy') {
    groups = Object.keys(state.reserves)
      .map(Number)
      .filter(
        (group) =>
          groupStores(state.reserves[group], state.objects, group).reduce(
            (sum, stock) => sum + stock.gold,
            0,
          ) >= goldTarget,
      )
    if (!groups.length) {
      return
    }
  } else {
    if (state.startGroupCount < 2) {
      return
    }
    groups = mode === 'units' ? [...new Set(state.units.map((unit) => unit.group))] : aliveGroups(state)
    if (groups.some((a) => groups.some((b) => isEnemy(state.alliances, a, b)))) {
      return
    }
  }
  state.winners = groups
  state.events = []
  state.attacks = []
  state.gathering = []
}

const scenarioState = (scenario: Scenario, victory = defaultRule()): GameState => {
  const { units, objects } = createScenario(scenario)
  const groups = aliveGroups({ units, objects })
  const nations = [
    ...new Set([scenario.player ?? 1, ...groups, ...Object.keys(scenario.reserves ?? {}).map(Number)]),
  ]
  return {
    vision: createVision(scenario, nations, units, objects),
    reserves: scenario.reserves
      ? Object.fromEntries(Object.entries(scenario.reserves).map(([group, stock]) => [group, { ...stock }]))
      : Object.fromEntries(groups.map((group) => [group, startingStock()])),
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
    startGroupCount: groups.length,
    stats: Object.fromEntries(nations.map((group) => [group, newStats()])),
    winners: null,
    alliances: [],
    diplomacyReply: '',
    selectedObjectId: null,
    nextObjectId: objects.length + 1,
    nextUnitId: units.length + 1,
  }
}

const stopUnits = (state: GameState, ids: number[]) => {
  state.events = state.events.filter((event) => !ids.includes(event.unitId))
  state.attacks = state.attacks.filter((attack) => !ids.includes(attack.unitId))
  state.gathering = state.gathering.filter((job) => !ids.includes(job.unitId))
}

type GameContext = ActionContext<GameState, RootState>

const busyIds = (state: GameState) =>
  new Set([...state.events, ...state.attacks, ...state.gathering].map((event) => event.unitId))

export default {
  namespaced: true,
  state: (): GameState => scenarioState(presets[0]),
  getters: gameGetters,
  mutations: {
    LOAD_SCENARIO: (state: GameState, { scenario, rule }: { scenario: Scenario; rule: VictoryRule }) => {
      Object.assign(state, scenarioState(scenario, rule))
      checkGameEnd(state)
    },
    SELECT_UNITS: (state: GameState, ids: number[]) => {
      const world = worldFor(state.scenario)
      const sight = state.vision[state.playerGroup]
      state.units.forEach((unit) => {
        unit.selected = ids.includes(unit.id) && inSight(world, sight, unit)
      })
      state.selectedObjectId = null
    },
    SET_PAUSED: (state: GameState, paused: boolean) => {
      state.paused = paused
    },
    SET_PLAYER_GROUP: (state: GameState, group: number) => {
      state.playerGroup = group
      state.diplomacyReply = ''
      state.units.forEach((unit) => (unit.selected = false))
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
      members.forEach((a) =>
        members.forEach((b) => {
          if (a < b && !isAllied(state.alliances, a, b)) {
            state.alliances.push(pairKey(a, b))
          }
        }),
      )
      state.diplomacyReply = `Союз заключён: ${members.map(groupName).join(', ')}.`
    },
    DECLARE_RIVALRY: (state: GameState, group: number) => {
      if (state.winners !== null || !isAllied(state.alliances, state.playerGroup, group)) {
        return
      }
      // Новый враг исключается из всего блока, чтобы союзники не дружили с воюющими сторонами.
      state.alliances = state.alliances.filter((key) => !key.split(':').includes(String(group)))
      state.diplomacyReply = `${groupName(group)} теперь враг вам и всему вашему союзу.`
    },
    SELECT_OBJECT: (state: GameState, id: number) => {
      state.units.forEach((unit) => (unit.selected = false))
      const object = state.objects.find((item) => item.id === id)
      state.selectedObjectId =
        object && inSight(worldFor(state.scenario), state.vision[state.playerGroup], object) ? id : null
    },
    SPAWN_UNIT: (state: GameState, { objectId, role }: { objectId: number; role: UnitRole }) => {
      const object = state.objects.find((object) => object.id === objectId)
      if (state.winners !== null || object?.kind !== 'building' || object.group !== state.playerGroup) {
        return
      }
      const reserved = state.events.map((event) => ({ x: event.x, y: event.y, radius: UNIT_RADIUS }))
      const world = worldFor(state.scenario)
      const point = findFreePosition(
        world,
        object.x,
        object.y,
        state.units,
        state.objects,
        [],
        reserved,
        (x, y) => getTerrain(world, x, y) === 'land',
      )
      if (
        !point ||
        !spend(groupStores(state.reserves[object.group], state.objects, object.group), unitCosts[role])
      ) {
        return
      }
      state.units.push(
        new Unit(
          state.nextUnitId++,
          point.x,
          point.y,
          role === 'worker' ? 120 : 140,
          'land',
          object.group,
          role,
        ),
      )
      updateSight(state)
    },
    STOP_UNITS: stopUnits,
    DESTROY_UNITS: (state: GameState, ids: number[]) => {
      if (state.winners !== null) {
        return
      }
      state.units = state.units.filter((unit) => !ids.includes(unit.id))
      stopUnits(state, ids)
      updateSight(state)
      checkGameEnd(state)
    },
    ATTACK: (state: GameState, { unitIds, target }: { unitIds: number[]; target: AttackTarget }) => {
      stopUnits(state, unitIds)
      state.attacks.push(...unitIds.map((unitId) => ({ unitId, target, cooldown: 0 })))
    },
    STOP_ATTACKS: (state: GameState, ids: number[]) => {
      state.attacks = state.attacks.filter((attack) => !ids.includes(attack.unitId))
    },
    SET_MOVE_EVENTS: (state: GameState, moves: MoveEvent[]) => {
      const ids = moves.map((move) => move.unitId)
      state.gathering = state.gathering.filter((job) => !ids.includes(job.unitId))
      planMoves(state, moves)
    },
    GATHER: (
      state: GameState,
      {
        unitIds,
        sourceId,
        warehouseId,
      }: { unitIds: number[] } & Pick<GatherEvent, 'sourceId' | 'warehouseId'>,
    ) => {
      stopUnits(state, unitIds)
      state.gathering.push(
        ...unitIds.map((unitId) => ({ unitId, sourceId, warehouseId, elapsed: null, retry: 0 })),
      )
    },
    EXCHANGE: (state: GameState, { from, to, amount, received }: Exchange & { received: number }) => {
      const group = state.playerGroup
      const reserve = state.reserves[group]
      if (spend(groupStores(reserve, state.objects, group), { [from]: amount })) {
        reserve[to] += received
        checkGameEnd(state)
      }
    },
    PLACE_BUILDING: (
      state: GameState,
      building: { x: number; y: number; size: number; kind: Building['kind'] },
    ) => {
      if (!validBuilding(state, building)) {
        return
      }
      if (
        !spend(
          groupStores(state.reserves[state.playerGroup], state.objects, state.playerGroup),
          buildingCost(building.size, building.kind),
        )
      ) {
        return
      }
      const health = 150 * building.size
      const object = {
        ...building,
        id: state.nextObjectId++,
        group: state.playerGroup,
        maxHealth: health,
        health,
      }
      state.objects.push(
        building.kind === 'warehouse'
          ? { ...object, kind: 'warehouse', stock: emptyStock() }
          : { ...object, kind: building.kind ?? 'building' },
      )
      updateSight(state, true)
      planMoves(
        state,
        state.events.map(({ unitId, x, y }) => ({ unitId, x, y })),
      )
    },
    NEXT_FRAME: (state: GameState, delta: number) => {
      if (state.paused || state.winners !== null) {
        return
      }
      updateMovement(state, delta)
      updateSight(state)
      attackNearestEnemies(state, delta)
      updateAttacks(state, delta)
      const entityCount = state.units.length + state.objects.length
      removeDead(state)
      updateGathering(state, delta)
      if (entityCount !== state.units.length + state.objects.length) {
        updateSight(state, true)
      }
      const world = worldFor(state.scenario)
      const sight = state.vision[state.playerGroup]
      state.units.forEach((unit) => {
        if (unit.selected && !inSight(world, sight, unit)) {
          unit.selected = false
        }
      })
      if (state.selectedObjectId !== null) {
        const selected = state.objects.find((item) => item.id === state.selectedObjectId)
        if (!selected || !inSight(world, sight, selected)) {
          state.selectedObjectId = null
        }
      }
      checkGameEnd(state)
    },
  },

  actions: {
    ...commands,
    selectUnits: (ctx: GameContext, ids: number[]) => {
      resetMode(ctx)
      ctx.commit('SELECT_UNITS', ids)
    },
    setPaused: ({ commit }: GameContext, payload: boolean) => commit('SET_PAUSED', payload),
    setPlayerGroup: (ctx: GameContext, group: number) => {
      resetMode(ctx)
      ctx.commit('SET_PLAYER_GROUP', group)
    },
    proposeAlliance: ({ commit }: GameContext, payload: number) => commit('PROPOSE_ALLIANCE', payload),
    declareRivalry: ({ commit }: GameContext, payload: number) => commit('DECLARE_RIVALRY', payload),
    exchange: ({ state, commit }: GameContext, trade: Exchange) => {
      const { quote, error } = gameGetters.exchangePreview(state)(trade)
      if (!quote || error) {
        return null
      }
      commit('EXCHANGE', { ...trade, received: quote.received })
      return quote
    },
    loadScenario: (ctx: GameContext, launch?: number | { index: number; rule: VictoryRule }) => {
      const index = typeof launch === 'number' ? launch : launch?.index
      const rule =
        launch === undefined ? ctx.state.victory : typeof launch === 'number' ? defaultRule() : launch.rule
      const scenario = index === undefined ? ctx.state.scenario : ctx.rootGetters['scenarios/list'][index]
      if (!scenario || !validRule(rule)) {
        return false
      }
      resetMode(ctx)
      ctx.commit('commandQueue/RESET', undefined, { root: true })
      ctx.commit('LOAD_SCENARIO', { scenario, rule })
      return true
    },
    nextFrame: ({ state, rootState, commit }: GameContext, delta: number) => {
      if (state.paused || state.winners !== null) {
        return
      }
      const before = busyIds(state)
      commit('NEXT_FRAME', delta)
      if (rootState.gameUi.mode && !selectedPlayerUnits(state).length) {
        commit('gameUi/RESET', null, { root: true })
      }
      if (state.winners !== null) {
        return
      }
      const after = busyIds(state)

      before.forEach((id) => {
        if (after.has(id)) {
          return
        }
        if (!state.units.some((unit) => unit.id === id)) {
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
    selectArea: (
      { state, commit }: GameContext,
      area: { left: number; top: number; right: number; bottom: number; additive: boolean },
    ) => {
      commit('gameUi/RESET', null, { root: true })
      const { left, top, right, bottom, additive } = area
      const ids = state.units
        .filter((unit) => {
          if (unit.group !== state.playerGroup) {
            return false
          }
          const point = worldToScreen(unit.x, unit.y)
          return point.x >= left && point.x <= right && point.y - 10 >= top && point.y - 10 <= bottom
        })
        .map((unit) => unit.id)
      const previous = additive ? selectedPlayerUnits(state).map((unit) => unit.id) : []
      commit('SELECT_UNITS', [...new Set([...previous, ...ids])])
    },
    toggleSelection: (
      { state, commit }: GameContext,
      { id, additive }: { id: number; additive: boolean },
    ) => {
      const unit = state.units.find((unit) => unit.id === id)
      if (!unit) {
        return
      }
      if (!additive || unit.group !== state.playerGroup) {
        commit('SELECT_UNITS', [id])
        return
      }
      const ids = selectedPlayerUnits(state).map((unit) => unit.id)
      commit('SELECT_UNITS', ids.includes(id) ? ids.filter((selectedId) => selectedId !== id) : [...ids, id])
    },
    moveSelected: (
      { state, commit }: GameContext,
      { x, y, queue }: { x: number; y: number; queue: boolean },
    ) => {
      const moves = formationMoves(worldFor(state.scenario), selectedPlayerUnits(state), x, y)
      if (!moves.length) {
        return
      }
      if (queue) {
        const busy = busyIds(state)
        moves.forEach((move) => {
          if (busy.has(move.unitId)) {
            commit('commandQueue/ADD', move, { root: true })
          } else {
            commit('SET_MOVE_EVENTS', [move])
          }
        })
      } else {
        const ids = moves.map((move) => move.unitId)
        commit('commandQueue/CLEAR', ids, { root: true })
        commit('STOP_ATTACKS', ids)
        commit('SET_MOVE_EVENTS', moves)
      }
    },
  },
}
