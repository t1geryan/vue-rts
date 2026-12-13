import { readDrafts, writeDraft, deleteDraft } from '@/game/editor'
import { refreshScenarios, scenarios } from '@/game/scenarios'
import { readSession, restoreSession, saveSession } from '@/game/session'
import { activeMap } from '@/game/map'
import { createStore } from 'vuex'
import list from './list'
import game from './game'
import commandQueue from './commandQueue'

const MUTATIONS = {
  INCREMENT: 'INCREMENT',
  SET_COUNT: 'SET_COUNT',
}

export default createStore({
  state() {
    return {
      count: 0
    }
  },
  getters: {
    getCount: (state) => state.count,
    getCount2: (state) => state.count * 2,
    // getList: (state) => [4, 3]
  },
  mutations: {
    RESTORE_SESSION: (state, { game, queue }) => {
      activeMap.value = game.scenario.map
      state.game = game
      state.commandQueue = queue
    },
    [MUTATIONS.INCREMENT]: (state, value) => {
      state.count += value
    },
    [MUTATIONS.SET_COUNT]: (state, value) => {
      state.count = value
    },
  },
  actions: {
    readDrafts: () => readDrafts(),
    writeDraft: (_, draft) => {
      const drafts = writeDraft(draft)
      refreshScenarios(drafts)
      return drafts
    },
    deleteDraft: (_, id) => {
      const drafts = deleteDraft(id)
      refreshScenarios(drafts)
      return drafts
    },
    launchDraft: ({ dispatch }, { id, drafts, rule }) => {
      refreshScenarios(drafts)
      const index = scenarios.findIndex(scenario => scenario.draftId === id)
      if (index < 0) {
        return false
      }
      return dispatch('game/loadScenario', { index, rule })
        .then(() => true)
    },
    sessionLabels: () => [1, 2, 3].map(id => {
      try {
        const save = readSession(id)
        return save ? save.game.scenario.name + ' · ' + new Date(save.savedAt).toLocaleString('ru-RU') : null
      } catch {
        return 'Недоступно'
      }
    }),
    saveSession: ({ state }, { slot, camera }) => saveSession(slot, state.game, state.commandQueue, camera),
    readSession: (_, slot) => {
      const saved = readSession(slot)
      return saved ? { ...restoreSession(saved), camera: saved.camera } : null
    },
    restoreSession: ({ commit }, session) => commit('RESTORE_SESSION', session),
    runIncrement: (store, value) => {
      store.commit(MUTATIONS.INCREMENT, value)
    },
    setCount: (store, payload) => {
      const { value, timeout = 0 } = payload
      setTimeout(() => {
        store.commit(MUTATIONS.SET_COUNT, value)
      }, timeout)
    },
  },
  modules: {
    list,
    game,
    commandQueue,
  }
})
