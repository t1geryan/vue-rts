import type { ActionContext } from 'vuex'

import type { Building } from '@/game/occupancy'

import type { RootState } from './useStore'

export type Order = 'move' | 'attack' | 'gather'
export type BuildPlan = { kind: Building['kind']; size: number }
export type GameUiState = { mode: Order | null; build: BuildPlan | null }
type Context = ActionContext<GameUiState, RootState>

export const initialUi = (): GameUiState => ({ mode: null, build: null })

export default {
  namespaced: true,
  state: initialUi,
  mutations: {
    RESET: (state: GameUiState) => {
      Object.assign(state, initialUi())
    },
    SET_ORDER: (state: GameUiState, order: Order) => {
      state.mode = order === state.mode ? null : order
      state.build = null
    },
    START_BUILD: (state: GameUiState, plan: BuildPlan) => {
      state.mode = null
      state.build = plan
    },
  },
  actions: {
    reset: ({ commit }: Context) => commit('RESET'),
    toggleOrder: ({ commit }: Context, order: Order) => commit('SET_ORDER', order),
    startBuild: ({ commit }: Context, plan: BuildPlan) => commit('START_BUILD', plan),
  },
}
