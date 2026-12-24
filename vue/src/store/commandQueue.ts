import type { MoveEvent } from '@/game/Unit'

export type QueueState = { byUnit: Record<number, MoveEvent[]> }

export default {
  namespaced: true,
  state: (): QueueState => ({ byUnit: {} }),
  mutations: {
    ADD: (state: QueueState, move: MoveEvent) => {
      ;(state.byUnit[move.unitId] ??= []).push(move)
    },
    SHIFT: (state: QueueState, id: number) => {
      const queue = state.byUnit[id]
      if (queue?.length > 1) {
        queue.shift()
      } else {
        delete state.byUnit[id]
      }
    },
    RESET: (state: QueueState) => {
      state.byUnit = {}
    },
    CLEAR: (state: QueueState, ids: number[]) => {
      ids.forEach((id) => delete state.byUnit[id])
    },
  },
}
