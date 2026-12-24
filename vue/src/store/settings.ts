import type { ActionContext } from 'vuex'
import type { RootState } from './useStore'

export type SettingsState = { grid: boolean; axes: boolean; health: boolean; speed: number }
export default {
  namespaced: true,
  state: (): SettingsState => ({ grid: true, axes: false, health: true, speed: 600 }),
  mutations: {
    UPDATE: (state: SettingsState, changes: Partial<SettingsState>) => {
      Object.assign(state, changes)
    },
  },
  actions: {
    update: ({ commit }: ActionContext<SettingsState, RootState>, changes: Partial<SettingsState>) =>
      commit('UPDATE', changes),
  },
}
