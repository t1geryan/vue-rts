import type { Building, MapObject } from './occupancy'
import { emptyStock, resourceNames, resourceTypes, type ResourceStock, type ResourceType } from './resources'
import type { UnitRole } from './Unit'

type Cost = Partial<ResourceStock>
export const unitCosts: Record<UnitRole, Cost> = {
  archer: { forest: 3, gold: 2 },
  fighter: { ore: 3, gold: 2 },
  worker: { forest: 2, gold: 1 },
}

export const buildingCost = (size: number, kind?: Building['kind']): Cost =>
  kind === 'warehouse' ? { forest: 4, stone: 2 } : { forest: 3 * size, stone: 2 * size }

export const describeCost = (cost: Cost) =>
  resourceTypes
    .filter((type) => cost[type])
    .map((type) => resourceNames[type] + ' ' + cost[type])
    .join(', ')

export const startingStock = (): ResourceStock => ({ forest: 16, stone: 12, ore: 8, gold: 8 })

export type Exchange = { from: ResourceType; to: ResourceType; amount: number }
export const MARKET_FEE_PERCENT = 10

export const exchangeQuote = ({ from, to, amount }: Exchange) => {
  if (!resourceTypes.includes(from) || !resourceTypes.includes(to) || from === to) {
    return null
  }
  if (!Number.isSafeInteger(amount) || amount < 2) {
    return null
  }
  const fee = Math.ceil((amount * MARKET_FEE_PERCENT) / 100)
  return { fee, received: amount - fee }
}

export const groupStores = (reserve: ResourceStock, objects: MapObject[], group: number) => [
  reserve,
  ...objects.flatMap((object) =>
    object.kind === 'warehouse' && object.group === group ? [object.stock] : [],
  ),
]

export const totalStock = (stores: ResourceStock[]) => {
  const total = emptyStock()
  stores.forEach((store) => {
    resourceTypes.forEach((type) => {
      total[type] += store[type]
    })
  })
  return total
}

export const canAfford = (stock: ResourceStock, cost: Cost) =>
  resourceTypes.every((type) => stock[type] >= (cost[type] ?? 0))

export const spend = (stores: ResourceStock[], cost: Cost) => {
  if (!canAfford(totalStock(stores), cost)) {
    return false
  }
  for (const type of resourceTypes) {
    let remaining = cost[type] ?? 0
    for (const store of stores) {
      const amount = Math.min(remaining, store[type])
      store[type] -= amount
      remaining -= amount
      if (!remaining) {
        break
      }
    }
  }
  return true
}
