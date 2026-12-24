import { createStore } from 'vuex'

import type { Camera } from '@/game/session'

import commandQueue from './commandQueue'
import editor from './editor'
import game from './game'
import gameUi, { initialUi } from './gameUi'
import scenarios from './scenarios'
import sessions from './sessions'
import settings from './settings'
import type { RootState } from './useStore'

type RestoredSession = { game: RootState['game']; queue: RootState['commandQueue']; camera: Camera }

export const createGameStore = (strict = false) => {
  const store = createStore<RootState>({
    strict,
    mutations: {
      RESTORE_SESSION: (state, saved: RestoredSession) => {
        state.game = saved.game
        state.commandQueue = saved.queue
        state.sessions.camera = saved.camera
        state.gameUi = initialUi()
      },
    },
    modules: { game, commandQueue, editor, gameUi, scenarios, sessions, settings },
  })
  store.dispatch('scenarios/refresh')
  return store
}
