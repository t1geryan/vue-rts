import type { ActionContext } from 'vuex'

import { findTarget } from '@/game/combat'
import { isEnemy } from '@/game/diplomacy'
import { formationMoves } from '@/game/formation'
import { worldFor } from '@/game/map'
import type { AttackTarget, UnitRole } from '@/game/Unit'
import { inSight } from '@/game/vision'

import type { GameState } from './game'
import { selectedPlayerUnits, selectedObject, buildingAt } from './gameGetters'
import type { RootState } from './useStore'

type Context = ActionContext<GameState, RootState>
type PointCommand = { x: number; y: number; queue: boolean }

export const resetMode = ({ commit }: Context) => commit('gameUi/RESET', null, { root: true })

const gatherSelected = (ctx: Context, targetId: number) => {
  const { state, commit, rootState } = ctx
  if (rootState.gameUi.build) {
    resetMode(ctx)
    return
  }
  const target = state.objects.find((item) => item.id === targetId)
  if (
    !target ||
    state.winners !== null ||
    !inSight(worldFor(state.scenario), state.vision[state.playerGroup], target)
  ) {
    return
  }
  if (target.kind !== 'resource' && (target.kind !== 'warehouse' || target.group !== state.playerGroup)) {
    return
  }
  const unitIds = selectedPlayerUnits(state)
    .filter((unit) => unit.role === 'worker' && (target.kind === 'resource' || unit.cargo))
    .map((unit) => unit.id)
  if (!unitIds.length) {
    return
  }
  resetMode(ctx)
  commit('commandQueue/CLEAR', unitIds, { root: true })
  commit('GATHER', {
    unitIds,
    sourceId: target.kind === 'resource' ? target.id : null,
    warehouseId: target.kind === 'warehouse' ? target.id : undefined,
  })
}

const interactWithTarget = (ctx: Context, { target, queue }: { target: AttackTarget; queue: boolean }) => {
  const { state, rootState, commit, dispatch } = ctx
  if (rootState.gameUi.build) {
    resetMode(ctx)
    return
  }
  const place = findTarget(state, target)
  if (
    !place ||
    state.winners !== null ||
    !inSight(worldFor(state.scenario), state.vision[state.playerGroup], place)
  ) {
    return
  }
  const units = selectedPlayerUnits(state)
  if (!isEnemy(state.alliances, state.playerGroup, place.group)) {
    if (rootState.gameUi.mode === 'attack') {
      return
    }
    if (
      'kind' in place &&
      place.kind === 'warehouse' &&
      !queue &&
      place.group === state.playerGroup &&
      units.some((unit) => unit.role === 'worker' && unit.cargo)
    ) {
      return gatherSelected(ctx, place.id)
    }
    return dispatch('commandPoint', { x: place.x, y: place.y, queue })
  }
  const unitIds = units.filter((unit) => unit.role !== 'worker').map((unit) => unit.id)
  if (!unitIds.length) {
    return
  }
  resetMode(ctx)
  commit('commandQueue/CLEAR', unitIds, { root: true })
  commit('ATTACK', { unitIds, target })
}

const busyIds = (state: GameState) =>
  new Set([...state.events, ...state.attacks, ...state.gathering].map((event) => event.unitId))

export const advanceQueue = ({ state, rootState, commit }: Context) => {
  const queued = Object.keys(rootState.commandQueue.byUnit).map(Number)
  if (!queued.length) {
    return
  }
  const busy = busyIds(state)
  for (const id of queued) {
    if (busy.has(id)) {
      continue
    }
    const next = rootState.commandQueue.byUnit[id][0]
    if (!next || !state.units.some((unit) => unit.id === id)) {
      commit('commandQueue/CLEAR', [id], { root: true })
      continue
    }
    // Если точка недоступна, на следующем кадре попробуем следующую.
    commit('commandQueue/SHIFT', id, { root: true })
    commit('SET_MOVE_EVENTS', [next])
  }
}

export const commands = {
  moveSelected: ({ state, rootState, commit }: Context, { x, y, queue }: PointCommand) => {
    const moves = formationMoves(worldFor(state.scenario), selectedPlayerUnits(state), x, y)
    if (!moves.length) {
      return
    }
    if (queue) {
      const busy = busyIds(state)
      moves.forEach((move) => {
        if (busy.has(move.unitId) || rootState.commandQueue.byUnit[move.unitId]?.length) {
          commit('commandQueue/ADD', move, { root: true })
        } else {
          commit('SET_MOVE_EVENTS', [move])
        }
      })
    } else {
      const ids = moves.map((move) => move.unitId)
      commit('commandQueue/CLEAR', ids, { root: true })
      commit('SET_MOVE_EVENTS', moves)
    }
  },
  interactWithTarget,
  gatherSelected,
  selectTarget: (
    ctx: Context,
    { target, additive = false }: { target: AttackTarget; additive?: boolean },
  ) => {
    if (ctx.rootState.gameUi.mode === 'attack') {
      return interactWithTarget(ctx, { target, queue: additive })
    }
    resetMode(ctx)
    if (target.kind === 'unit') {
      return ctx.dispatch('toggleSelection', { id: target.id, additive })
    }
    ctx.commit('SELECT_OBJECT', target.id)
  },
  backgroundClick: (ctx: Context, { x, y, queue }: PointCommand) => {
    const { build, mode } = ctx.rootState.gameUi
    if (build) {
      ctx.commit('PLACE_BUILDING', buildingAt(ctx.state, build, x, y))
      return
    }
    if (mode === 'move') {
      return ctx.dispatch('commandPoint', { x, y, queue })
    }
    if (!queue && !mode) {
      ctx.commit('SELECT_UNITS', [])
    }
  },
  commandPoint: (ctx: Context, command: PointCommand) => {
    const building = ctx.rootState.gameUi.build
    resetMode(ctx)
    if (!building) {
      return ctx.dispatch('moveSelected', command)
    }
  },
  spawnUnit: ({ state, commit }: Context, role: UnitRole) => {
    const object = selectedObject(state)
    if (object) {
      commit('SPAWN_UNIT', { objectId: object.id, role })
    }
  },
  stopSelected: (ctx: Context) => {
    const ids = selectedPlayerUnits(ctx.state).map((unit) => unit.id)
    resetMode(ctx)
    ctx.commit('commandQueue/CLEAR', ids, { root: true })
    ctx.commit('STOP_UNITS', ids)
  },
  destroySelected: (ctx: Context) => {
    const ids = selectedPlayerUnits(ctx.state).map((unit) => unit.id)
    resetMode(ctx)
    ctx.commit('commandQueue/CLEAR', ids, { root: true })
    ctx.commit('DESTROY_UNITS', ids)
  },
}
