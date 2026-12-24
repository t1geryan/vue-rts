import { startingStock } from './economy'
import { nationCount } from './groups'
import { gridSize, validTileMap } from './map'
import { buildingNames } from './occupancy'
import { resourceNames, stockValid, type ResourceStock } from './resources'
import type { Scenario } from './scenarios'
import { roleNames } from './Unit'

export const pieces = { ...roleNames, boat: 'Лодка', ...buildingNames, ...resourceNames }
export const isBuildingKind = (kind: string): kind is keyof typeof buildingNames => kind in buildingNames
export type Piece = keyof typeof pieces
export type Placement = { cell: number; kind: Piece; group: number; size: number; amount: number }
export type Draft = {
  id: string
  name: string
  size: number
  water: boolean[]
  placements: Placement[]
  sides: { stock: ResourceStock; aggressive: boolean }[]
  player: number
}

export const newDraft = (size: number): Draft => ({
  id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, '0')).join(''),
  name: 'Новая карта',
  size,
  water: Array(size * size).fill(false),
  placements: [],
  sides: [false, true].map((aggressive) => ({ stock: startingStock(), aggressive })),
  player: 1,
})

export const footprint = (size: number, placement: Placement) => {
  const cells: number[] = []
  if (
    (placement.cell % size) + placement.size > size ||
    Math.floor(placement.cell / size) + placement.size > size
  ) {
    return cells
  }
  if (placement.size <= 0) {
    return cells
  }
  const span = Math.ceil(placement.size)
  return Array.from(
    { length: span * span },
    (_, index) => placement.cell + Math.floor(index / span) * size + (index % span),
  )
}

export const toScenario = (draft: Draft): Scenario => {
  const scenario: Scenario = {
    draftId: draft.id,
    name: draft.name,
    description: 'Пользовательская карта ' + draft.size + ' × ' + draft.size,
    map: { size: draft.size, water: draft.water.slice() },
    player: draft.player,
    reserves: Object.fromEntries(draft.sides.map((side, i) => [i + 1, { ...side.stock }])),
    units: [],
    objects: [],
    aggressiveGroups: draft.sides.flatMap((side, i) => (side.aggressive ? [i + 1] : [])),
  }
  for (const placement of draft.placements) {
    const x = ((placement.cell % draft.size) + (placement.size - draft.size) / 2) * gridSize
    const y = (Math.floor(placement.cell / draft.size) + (placement.size - draft.size) / 2) * gridSize
    if (isBuildingKind(placement.kind)) {
      scenario.objects.push({ x, y, kind: placement.kind, group: placement.group, size: placement.size })
    } else if (
      placement.kind === 'fighter' ||
      placement.kind === 'archer' ||
      placement.kind === 'worker' ||
      placement.kind === 'boat'
    ) {
      scenario.units.push({
        x,
        y,
        group: placement.group,
        role: placement.kind === 'boat' ? 'fighter' : placement.kind,
        terrain: placement.kind === 'boat' ? 'water' : 'land',
      })
    } else {
      scenario.objects.push({
        x,
        y,
        size: 1,
        kind: 'resource',
        resource: placement.kind,
        remaining: placement.amount,
      })
    }
  }
  return scenario
}

const validDraft = (draft: Draft) => {
  if (!draft?.id || !draft.name || !validTileMap(draft) || !Array.isArray(draft.sides)) {
    return false
  }
  const validOwner = (group: number) => Number.isInteger(group) && group >= 1 && group <= draft.sides.length
  return (
    draft.sides.length <= nationCount &&
    validOwner(draft.player) &&
    draft.sides.every((side) => typeof side?.aggressive === 'boolean' && stockValid(side.stock)) &&
    Array.isArray(draft.placements) &&
    draft.placements.every(
      (item) =>
        Object.hasOwn(pieces, item?.kind) &&
        Number.isInteger(item.cell) &&
        item.cell >= 0 &&
        Number.isInteger(item.size) &&
        item.size > 0 &&
        footprint(draft.size, item).length > 0 &&
        (item.kind in resourceNames
          ? Number.isSafeInteger(item.amount) && item.amount > 0
          : validOwner(item.group)),
    )
  )
}

const storageKey = 'vue-rts.editor.v2'

// В старых картах «Армяне» были девятой нацией. Ресурсы не принадлежат игрокам.
const migrateDraft = (draft: Draft): Draft => {
  const oldIds = [1, 2, 3, 4, 9].filter((id) => id <= draft.sides.length)
  const newId = (id: number) => oldIds.indexOf(id) + 1
  const placements = draft.placements
    .filter((p) => p.kind in resourceNames || oldIds.includes(p.group))
    .map((p) => ({ ...p, group: newId(p.group) || 1 }))
  return {
    ...draft,
    placements,
    sides: oldIds.map((id) => draft.sides[id - 1]),
    player: newId(draft.player) || 1,
  }
}

export const readDrafts = (): Draft[] => {
  const saved = localStorage.getItem(storageKey)
  const drafts: Draft[] =
    saved === null
      ? JSON.parse(localStorage.getItem('vue-rts.editor.v1') ?? '[]').map(migrateDraft)
      : JSON.parse(saved)
  if (!Array.isArray(drafts) || !drafts.every(validDraft)) {
    throw new Error('Некорректная библиотека карт')
  }
  return drafts
}

export const deleteDraft = (id: string) => {
  const remaining = readDrafts().filter((draft) => draft.id !== id)
  localStorage.setItem(storageKey, JSON.stringify(remaining))
  return remaining
}

export const writeDraft = (draft: Draft) => {
  const drafts = readDrafts()
  const index = drafts.findIndex((item) => item.id === draft.id)
  if (index < 0) {
    drafts.push(draft)
  } else {
    drafts[index] = draft
  }
  const serialized = JSON.stringify(drafts)
  localStorage.setItem(storageKey, serialized)
  return JSON.parse(serialized) as Draft[]
}
