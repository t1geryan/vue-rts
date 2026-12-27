import type {Scenario} from './scenarios'
import {gridSize} from './map'
import {startingStock} from './economy'
import {buildingNames} from './occupancy'
import {resourceNames, type ResourceStock, resourceTypes} from './resources'
import {roleNames} from './Unit'

export const pieces = {...roleNames, boat: 'Лодка', ...buildingNames, ...resourceNames}
export const isBuildingKind = (kind: string): kind is keyof typeof buildingNames => kind in buildingNames
export type Piece = keyof typeof pieces
export type Placement = { cell: number; kind: Piece; group: number; size: number; amount: number }
export type Draft = {
    id: string; name: string; size: number; water: boolean[]; placements: Placement[]
    sides: { stock: ResourceStock; aggressive: boolean }[]; player: number
}
const DRAFT_ID_WORDS = 4
const HEX_DIGITS_PER_WORD = 8

export const newDraft = (size: number): Draft => ({
    id: Array.from(crypto.getRandomValues(new Uint32Array(DRAFT_ID_WORDS)),
        n => n.toString(16).padStart(HEX_DIGITS_PER_WORD, '0')).join(''),
    name: 'Новая карта',
    size,
    water: Array(size * size).fill(false),
    placements: [],
    sides: [false, true].map(aggressive => ({stock: startingStock(), aggressive})),
    player: 1,
})

export const rectangleCells = (mapSize: number, first: number, width: number, height: number) =>
    Array.from({length: width * height}, (_, index) => {
        const row = Math.floor(index / width)
        const column = index % width
        return first + row * mapSize + column
    })

// Начальная клетка уже закрашена. При быстром движении курсора заполняем пропуски вдоль линии.
export const strokeCells = (mapSize: number, from: number, to: number) => {
    const x = from % mapSize
    const y = Math.floor(from / mapSize)
    const dx = to % mapSize - x
    const dy = Math.floor(to / mapSize) - y
    const steps = Math.max(Math.abs(dx), Math.abs(dy))

    return Array.from({length: steps}, (_, index) => {
        const progress = (index + 1) / steps
        const column = Math.round(x + dx * progress)
        const row = Math.round(y + dy * progress)
        return row * mapSize + column
    })
}

export const footprint = (size: number, p: Placement) => {
    if (p.cell % size + p.size > size || Math.floor(p.cell / size) + p.size > size) return []
    return rectangleCells(size, p.cell, p.size, p.size)
}

export const toScenario = (d: Draft): Scenario => {
    const scenario: Scenario = {
        draftId: d.id, name: d.name, description: 'Пользовательская карта ' + d.size + ' × ' + d.size,
        map: {size: d.size, water: d.water.slice()}, player: d.player,
        reserves: Object.fromEntries(d.sides.map((side, i) => [i + 1, {...side.stock}])),
        units: [], objects: [], aggressiveGroups: d.sides.flatMap((side, i) => side.aggressive ? [i + 1] : []),
    }
    d.placements.forEach(p => {
        const x = (p.cell % d.size + (p.size - d.size) / 2) * gridSize
        const y = (Math.floor(p.cell / d.size) + (p.size - d.size) / 2) * gridSize
        if (isBuildingKind(p.kind)) {
            scenario.objects.push({x, y, kind: p.kind, group: p.group, size: p.size})
        } else if (p.kind === 'fighter' || p.kind === 'archer' || p.kind === 'worker' || p.kind === 'boat') {
            scenario.units.push({
                x, y, group: p.group, role: p.kind === 'boat' ? 'fighter' : p.kind,
                terrain: p.kind === 'boat' ? 'water' : 'land'
            })
        } else {
            scenario.objects.push({x, y, size: 1, kind: 'resource', resource: p.kind, remaining: p.amount})
        }
    })
    return scenario
}

export const stockValid = (s: ResourceStock) => resourceTypes.every(k => Number.isSafeInteger(s[k]) && s[k] >= 0)
const storageKey = 'vue-rts.editor.v2'

// В старых картах «Армяне» были девятой нацией. Ресурсы не принадлежат игрокам.
const migrateDraft = (draft: Draft): Draft => {
    const oldIds = [1, 2, 3, 4, 9].filter(id => id <= draft.sides.length)
    const newId = (id: number) => oldIds.indexOf(id) + 1
    const placements = draft.placements
        .filter(p => p.kind in resourceNames || oldIds.includes(p.group))
        .map(p => ({...p, group: newId(p.group) || 1}))
    return {
        ...draft,
        placements,
        sides: oldIds.map(id => draft.sides[id - 1]),
        player: newId(draft.player) || 1,
    }
}

export const readDrafts = (): Draft[] => {
    const saved = localStorage.getItem(storageKey)
    if (saved !== null) return JSON.parse(saved)
    const oldDrafts: Draft[] = JSON.parse(localStorage.getItem('vue-rts.editor.v1') ?? '[]')
    return oldDrafts.map(migrateDraft)
}

export const deleteDraft = (id: string) => {
    const remaining = readDrafts().filter(draft => draft.id !== id)
    localStorage.setItem(storageKey, JSON.stringify(remaining))
    return remaining
}
export const writeDraft = (draft: Draft) => {
    const drafts = readDrafts()
    const index = drafts.findIndex(d => d.id === draft.id)
    if (index < 0) drafts.push(draft)
    else drafts[index] = draft
    const serialized = JSON.stringify(drafts)
    localStorage.setItem(storageKey, serialized)
    return JSON.parse(serialized) as Draft[]
}
