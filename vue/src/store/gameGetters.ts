import { aliveGroups, blocOf } from '@/game/diplomacy'
import {
  canAfford,
  groupStores,
  totalStock,
  buildingCost,
  exchangeQuote,
  type Exchange,
} from '@/game/economy'
import { worldFor } from '@/game/map'
import { canPlaceObject, snapObject, type Building } from '@/game/occupancy'
import { waterPath } from '@/game/terrain'
import { fogPaths, knownEntities, inSight } from '@/game/vision'

import type { GameState } from './game'
import type { BuildPlan } from './gameUi'

const world = (state: GameState) => worldFor(state.scenario)
const sight = (state: GameState) => state.vision[state.playerGroup]
const selection = (state: GameState) => {
  const map = world(state)
  return state.units.filter((unit) => unit.selected && inSight(map, sight(state), unit))
}
// Чужие юниты можно осмотреть, но приказы получают только свои.
export const selectedPlayerUnits = (state: GameState) =>
  selection(state).filter((unit) => unit.group === state.playerGroup)
export const selectedObject = (state: GameState) =>
  state.objects.find(
    (obj): obj is Building =>
      obj.kind !== 'resource' &&
      obj.id === state.selectedObjectId &&
      inSight(world(state), sight(state), obj),
  )
const stock = (state: GameState) =>
  totalStock(groupStores(state.reserves[state.playerGroup], state.objects, state.playerGroup))

const exchangePreview = (state: GameState) => (trade: Exchange) => {
  const market = selectedObject(state)
  const quote = exchangeQuote(trade)
  if (
    state.winners !== null ||
    market?.kind !== 'market' ||
    market.group !== state.playerGroup ||
    market.health <= 0
  ) {
    return { quote, error: 'Выберите свой рынок.' }
  }
  if (!quote) {
    return { quote, error: 'Введите целое число от 2' }
  }
  const available = stock(state)
  if (trade.amount > available[trade.from]) {
    return { quote, error: 'Недостаточно ресурсов' }
  }
  if (!Number.isSafeInteger(available[trade.to] + quote.received)) {
    return { quote, error: 'Превышен лимит запасов' }
  }
  return { quote, error: '' }
}

export const buildingAt = (state: GameState, plan: BuildPlan, x: number, y: number) => ({
  ...snapObject(world(state), x, y, plan.size),
  ...plan,
})
export const validBuilding = (state: GameState, building: BuildPlan & { x: number; y: number }) => {
  const map = world(state)
  return (
    state.winners === null &&
    Number.isInteger(building.size) &&
    building.size >= 1 &&
    building.size <= 4 &&
    inSight(map, sight(state), building, true) &&
    canPlaceObject(map, building, state.units, state.objects) &&
    canAfford(stock(state), buildingCost(building.size, building.kind))
  )
}

export const gameGetters = {
  world,
  waterPath: (state: GameState) => waterPath(world(state)),
  fog: (state: GameState) => fogPaths(world(state), sight(state).tiles),
  visibleEntities: (state: GameState) =>
    knownEntities(world(state), sight(state), state.units, state.objects),
  selection,
  selectedUnits: selectedPlayerUnits,
  selectedObject,
  stock,
  exchangePreview,
  ownUnits: (state: GameState) => state.units.filter((unit) => unit.group === state.playerGroup),
  ownBuildings: (state: GameState) =>
    state.objects.filter(
      (item): item is Building => item.kind !== 'resource' && item.group === state.playerGroup,
    ),
  groups: (state: GameState) =>
    [...new Set([...Object.keys(state.reserves).map(Number), ...aliveGroups(state)])].sort((a, b) => a - b),
  living: (state: GameState) => aliveGroups(state),
  blocs: (state: GameState) => {
    const nations = aliveGroups(state)
    return nations
      .map((nation) => blocOf(state, nation).sort((a, b) => a - b))
      .filter((members, index) => members[0] === nations[index])
  },
  buildPreview: (state: GameState) => (plan: BuildPlan, x: number, y: number) => {
    const building = buildingAt(state, plan, x, y)
    return { ...building, valid: validBuilding(state, building) }
  },
}
