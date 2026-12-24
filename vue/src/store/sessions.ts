import type { ActionContext } from 'vuex'

import { readSession, restoreSession, saveSession, type Camera } from '@/game/session'

import type { RootState } from './useStore'

export type SessionsState = { labels: (string | null)[]; camera: Camera | null }
type Context = ActionContext<SessionsState, RootState>

const slotLabel = (id: number) => {
  try {
    const save = readSession(id)
    return save ? save.game.scenario.name + ' · ' + new Date(save.savedAt).toLocaleString('ru-RU') : null
  } catch {
    return 'Недоступно'
  }
}

export default {
  namespaced: true,
  state: (): SessionsState => ({ labels: [], camera: null }),
  mutations: {
    SET_LABELS: (state: SessionsState, labels: SessionsState['labels']) => {
      state.labels = labels
    },
  },
  actions: {
    refresh: ({ commit }: Context) => commit('SET_LABELS', [1, 2, 3].map(slotLabel)),
    save: ({ rootState, dispatch }: Context, { slot, camera }: { slot: number; camera: Camera }) => {
      try {
        saveSession(slot, rootState.game, rootState.commandQueue, camera)
        return dispatch('refresh').then(() => true)
      } catch {
        return false
      }
    },
    load: ({ commit, dispatch }: Context, slot: number) => {
      try {
        const saved = readSession(slot)
        if (!saved) {
          return dispatch('refresh').then(() => 'empty')
        }
        commit('RESTORE_SESSION', { ...restoreSession(saved), camera: saved.camera }, { root: true })
        return 'loaded'
      } catch {
        return 'error'
      }
    },
  },
}
