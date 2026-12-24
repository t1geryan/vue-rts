import { createStore } from 'vuex'

export const exampleStore = createStore({
  state: () => ({ count: 0, list: [1, 2, 3] }),
  mutations: {
    INCREMENT: (state, value: number) => {
      state.count += value
    },
    SET_COUNT: (state, value: number) => {
      state.count = value
    },
  },
  actions: {
    runIncrement: ({ commit }, value: number) => commit('INCREMENT', value),
    setCount: ({ commit }, { value, timeout = 0 }: { value: number; timeout?: number }) => {
      setTimeout(() => commit('SET_COUNT', value), timeout)
    },
  },
})
