import { computed } from 'vue'
import { useStore as useVuexStore } from 'vuex'

import type { QueueState } from './commandQueue'
import type { EditorState } from './editor'
import type { GameState } from './game'
import type { gameGetters } from './gameGetters'
import type { GameUiState } from './gameUi'
import type { ScenariosState } from './scenarios'
import type { SessionsState } from './sessions'
import type { SettingsState } from './settings'

export type RootState = {
  game: GameState
  commandQueue: QueueState
  editor: EditorState
  gameUi: GameUiState
  scenarios: ScenariosState
  sessions: SessionsState
  settings: SettingsState
}

export const useStore = () => useVuexStore<RootState>()
export const useGameGetter = <K extends keyof typeof gameGetters>(key: K) => {
  const store = useStore()
  return computed<ReturnType<(typeof gameGetters)[K]>>(() => store.getters['game/' + key])
}
