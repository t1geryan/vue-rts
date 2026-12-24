import type { ActionContext } from 'vuex'

import { readDrafts, toScenario, writeDraft, deleteDraft, type Draft } from '@/game/editor'
import { presets, type Scenario } from '@/game/scenarios'
import type { VictoryRule } from '@/game/victory'

import type { RootState } from './useStore'

export type ScenariosState = { library: Draft[] }
type Context = ActionContext<ScenariosState, RootState>

export default {
  namespaced: true,
  state: (): ScenariosState => ({ library: [] }),
  getters: {
    list: (state: ScenariosState) => [...presets, ...state.library.map(toScenario)],
    activeIndex: (_state: ScenariosState, getters: { list: Scenario[] }, root: RootState) => {
      const active = root.game.scenario
      return Math.max(
        0,
        getters.list.findIndex((item) =>
          active.draftId ? item.draftId === active.draftId : !item.draftId && item.name === active.name,
        ),
      )
    },
  },
  mutations: {
    SET_LIBRARY: (state: ScenariosState, library: Draft[]) => {
      state.library = library
    },
  },
  actions: {
    refresh: ({ commit }: Context) => {
      try {
        const library = readDrafts()
        if (!Array.isArray(library)) {
          return false
        }
        // Проверяем преобразование до замены библиотеки. Встроенные сценарии доступны и при ошибке чтения.
        library.forEach(toScenario)
        commit('SET_LIBRARY', library)
        return true
      } catch {
        return false
      }
    },
    save: ({ commit }: Context, draft: Draft) => {
      try {
        commit('SET_LIBRARY', writeDraft(draft))
        return true
      } catch {
        return false
      }
    },
    remove: ({ commit }: Context, id: string) => {
      try {
        commit('SET_LIBRARY', deleteDraft(id))
        return true
      } catch {
        return false
      }
    },
    launchDraft: ({ getters, dispatch }: Context, { id, rule }: { id: string; rule: VictoryRule }) => {
      const index = getters.list.findIndex((item: Scenario) => item.draftId === id)
      if (index < 0) {
        return false
      }
      return dispatch('game/loadScenario', { index, rule }, { root: true })
    },
  },
}
