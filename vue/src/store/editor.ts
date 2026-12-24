import type { ActionContext } from 'vuex'

import { startingStock } from '@/game/economy'
import {
  footprint,
  isBuildingKind,
  newDraft,
  stockValid,
  type Draft,
  type Piece,
  type Placement,
} from '@/game/editor'
import { nationCount } from '@/game/groups'
import { resourceNames, type ResourceType } from '@/game/resources'
import { defaultRule, type VictoryRule } from '@/game/victory'

import type { RootState } from './useStore'

export type EditorTools = {
  size: number
  owner: number
  span: number
  amount: number
  brush: Piece | 'land' | 'water' | 'erase'
  launchRule: VictoryRule
}
export type EditorState = {
  draft: Draft | null
  snapshot: string
  message: string
  tools: EditorTools
}
type Context = ActionContext<EditorState, RootState>
type Area = { x: number; y: number; width: number; height: number }
type SideEdit =
  { index: number; aggressive: boolean } | { index: number; resource: ResourceType; amount: number }
type DraftEdit = Partial<Pick<Draft, 'name' | 'player'>>

const initialState = (): EditorState => ({
  draft: null,
  snapshot: '',
  message: '',
  tools: { size: 16, owner: 1, span: 1, amount: 25, brush: 'land', launchRule: defaultRule() },
})

const occupants = (state: EditorState) => {
  const result: Record<number, Placement> = {}
  const current = state.draft
  if (current) {
    current.placements.forEach((placement) => {
      footprint(current.size, placement).forEach((cell) => {
        result[cell] = placement
      })
    })
  }
  return result
}
const placementAt = (state: EditorState, occupied: Record<number, Placement>, cell: number, kind: Piece) => {
  const current = state.draft!
  const size = isBuildingKind(kind) ? state.tools.span : 1
  const origin = (coordinate: number) =>
    Math.max(0, Math.min(current.size - size, coordinate - Math.floor(size / 2)))
  const x = origin(cell % current.size),
    y = origin(Math.floor(cell / current.size))
  const placement = {
    cell: y * current.size + x,
    kind,
    group: state.tools.owner,
    size,
    amount: state.tools.amount,
  }
  const cells = footprint(current.size, placement)
  const valid = cells.length > 0 && cells.every((i) => !occupied[i] && current.water[i] === (kind === 'boat'))
  return { placement, x, y, valid, visibleSize: Math.min(size, current.size) }
}

export type PlacementPreview = ReturnType<typeof placementAt>

const allowsTerrain = (existing: Placement | undefined, water: boolean) =>
  !existing || (existing.kind === 'boat') === water

const paint = ({ state, getters, commit }: Context, cell: number) => {
  const current = state.draft
  if (!current || !Number.isInteger(cell) || cell < 0 || cell >= current.water.length) {
    return
  }
  const { brush: kind, amount } = state.tools
  const existing = getters.occupants[cell]
  if (kind === 'erase') {
    commit('ERASE', existing)
    return
  }
  if (kind === 'land' || kind === 'water') {
    if (!allowsTerrain(existing, kind === 'water')) {
      commit('MESSAGE', 'Сначала уберите объект с клетки.')
      return
    }
    commit('TERRAIN', { cells: [cell], water: kind === 'water', skipped: 0 })
    return
  }
  if (kind in resourceNames && (!Number.isSafeInteger(amount) || amount < 1)) {
    commit('MESSAGE', 'Укажите положительное целое количество ресурса.')
    return
  }
  const result = placementAt(state, getters.occupants, cell, kind)
  if (!result.valid) {
    commit(
      'MESSAGE',
      kind === 'boat'
        ? 'Для лодки нужна свободная клетка воды.'
        : 'Нужны свободные клетки суши в пределах карты.',
    )
    return
  }
  commit('PLACE', result.placement)
}

const fill = ({ state, getters, commit }: Context, area: Area) => {
  const { draft, tools } = state
  if (!draft || (tools.brush !== 'land' && tools.brush !== 'water')) {
    return
  }
  const { x, y, width, height } = area
  if (
    ![x, y, width, height].every(Number.isInteger) ||
    x < 0 ||
    y < 0 ||
    width < 1 ||
    height < 1 ||
    x + width > draft.size ||
    y + height > draft.size
  ) {
    return
  }
  const water = tools.brush === 'water'
  const cells: number[] = []
  let skipped = 0
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) {
      const cell = row * draft.size + column
      if (allowsTerrain(getters.occupants[cell], water)) {
        cells.push(cell)
      } else {
        skipped++
      }
    }
  }
  commit('TERRAIN', { cells, water, skipped })
}

export default {
  namespaced: true,
  state: initialState,
  getters: {
    dirty: (state: EditorState) => !!state.draft && JSON.stringify(state.draft) !== state.snapshot,
    occupants,
    preview:
      (state: EditorState, getters: { occupants: ReturnType<typeof occupants> }) => (cell: number | null) => {
        const kind = state.tools.brush
        return state.draft && cell !== null && isBuildingKind(kind)
          ? placementAt(state, getters.occupants, cell, kind)
          : null
      },
  },
  mutations: {
    RESET: (state: EditorState) => {
      Object.assign(state, initialState())
    },
    MESSAGE: (state: EditorState, message: string) => {
      state.message = message
    },
    TOOLS: (state: EditorState, changes: Partial<EditorTools>) => {
      Object.assign(state.tools, changes)
    },
    OPEN: (state: EditorState, item: Draft) => {
      state.snapshot = JSON.stringify(item)
      state.draft = JSON.parse(state.snapshot)
      state.tools.owner = item.player
      state.tools.brush = 'land'
      state.message = ''
    },
    CLOSE: (state: EditorState) => {
      state.draft = null
      state.snapshot = ''
      state.message = ''
    },
    EDIT: (state: EditorState, changes: DraftEdit) => {
      if (state.draft) {
        Object.assign(state.draft, changes)
      }
    },
    ADD_SIDE: (state: EditorState) => {
      if (state.draft && state.draft.sides.length < nationCount) {
        state.draft.sides.push({ stock: startingStock(), aggressive: true })
      }
    },
    EDIT_SIDE: (state: EditorState, edit: SideEdit) => {
      const side = state.draft?.sides[edit.index]
      if (!side) {
        return
      }
      if ('aggressive' in edit) {
        side.aggressive = edit.aggressive
      } else {
        side.stock[edit.resource] = edit.amount
      }
    },
    ERASE: (state: EditorState, existing?: Placement) => {
      if (state.draft && existing) {
        state.draft.placements = state.draft.placements.filter((item) => item !== existing)
      }
      state.message = ''
    },
    PLACE: (state: EditorState, placement: Placement) => {
      state.draft?.placements.push(placement)
      state.message = ''
    },
    TERRAIN: (
      state: EditorState,
      { cells, water, skipped }: { cells: number[]; water: boolean; skipped: number },
    ) => {
      if (!state.draft) {
        return
      }
      for (const cell of cells) {
        state.draft.water[cell] = water
      }
      state.message = skipped ? 'Пропущено занятых клеток: ' + skipped : ''
    },
    SAVED: (state: EditorState, snapshot: string) => {
      state.snapshot = snapshot
      state.message = 'Карта сохранена в этом браузере.'
    },
  },
  actions: {
    enter: ({ commit, dispatch }: Context) => {
      commit('RESET')
      return dispatch('scenarios/refresh', null, { root: true }).then((ok) => {
        if (!ok) {
          commit('MESSAGE', 'Не удалось прочитать сохранённые карты.')
        }
      })
    },
    tools: ({ commit }: Context, changes: Partial<EditorTools>) => commit('TOOLS', changes),
    create: ({ state, commit }: Context) => {
      const { size } = state.tools
      if (Number.isInteger(size) && size >= 1 && size <= 80) {
        commit('OPEN', newDraft(size))
      }
    },
    open: ({ rootState, commit }: Context, id: string) => {
      const item = rootState.scenarios.library.find((draft) => draft.id === id)
      if (item) {
        commit('OPEN', item)
      }
    },
    close: ({ commit }: Context) => commit('CLOSE'),
    edit: ({ commit }: Context, changes: DraftEdit) => commit('EDIT', changes),
    addSide: ({ commit }: Context) => commit('ADD_SIDE'),
    editSide: ({ commit }: Context, edit: SideEdit) => commit('EDIT_SIDE', edit),
    paint,
    fill,
    save: ({ state, commit, dispatch }: Context, play: boolean) => {
      const current = state.draft
      if (!current?.name || current.sides.some((side) => !stockValid(side.stock))) {
        commit('MESSAGE', 'Укажите название и целые неотрицательные запасы для каждой группы.')
        return false
      }
      const snapshot = JSON.stringify(current)
      return dispatch('scenarios/save', current, { root: true }).then((ok) => {
        if (!ok) {
          commit('MESSAGE', 'Не удалось сохранить карту в хранилище браузера.')
          return false
        }
        commit('SAVED', snapshot)
        return play && dispatch('launch', current.id)
      })
    },
    remove: ({ rootState, commit, dispatch }: Context, id: string) => {
      const item = rootState.scenarios.library.find((d) => d.id === id)
      if (!item) {
        return
      }
      return dispatch('scenarios/remove', id, { root: true }).then((ok) => {
        commit(
          'MESSAGE',
          ok ? 'Карта «' + item.name + '» удалена.' : 'Не удалось удалить карту из хранилища браузера.',
        )
      })
    },
    launch: ({ state, dispatch }: Context, id: string) =>
      dispatch('scenarios/launchDraft', { id, rule: state.tools.launchRule }, { root: true }),
  },
}
