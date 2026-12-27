import type {Building, MapObject} from './occupancy'
import type {UnitRole} from './Unit'
import {emptyStock, resourceNames, type ResourceStock, type ResourceType, resourceTypes} from './resources'

type Cost = Partial<ResourceStock>
export const unitCosts: Record<UnitRole, Cost> = {
    archer: {forest: 3, gold: 2},
    fighter: {ore: 3, gold: 2},
    worker: {forest: 2, gold: 1},
}
const warehouseCost = {forest: 4, stone: 2}
const costPerSize = {forest: 3, stone: 2}

export const buildingCost = (size: number, kind?: Building['kind']): Cost =>
    kind === 'warehouse' ? {...warehouseCost} : {forest: costPerSize.forest * size, stone: costPerSize.stone * size}

export const describeCost = (cost: Cost) => resourceTypes.filter(type => cost[type])
    .map(type => resourceNames[type] + ' ' + cost[type]).join(', ')

export const startingStock = (): ResourceStock => ({forest: 16, stone: 12, ore: 8, gold: 8})

export type Exchange = { from: ResourceType; to: ResourceType; amount: number }
export const MARKET_FEE_PERCENT = 10
export const MIN_EXCHANGE_AMOUNT = 2

export const exchangeQuote = ({from, to, amount}: Exchange) => {
    if (!resourceTypes.includes(from) || !resourceTypes.includes(to) || from === to) return null
    if (!Number.isSafeInteger(amount) || amount < MIN_EXCHANGE_AMOUNT) return null
    const fee = Math.ceil(amount * MARKET_FEE_PERCENT / 100)
    return {fee, received: amount - fee}
}

export const groupStores = (reserve: ResourceStock, objects: MapObject[], group: number) =>
    [reserve, ...objects.flatMap(object => object.kind === 'warehouse' && object.group === group ? [object.stock] : [])]

export const totalStock = (stores: ResourceStock[]) => {
    const total = emptyStock()
    resourceTypes.forEach(type => {
        total[type] = stores.reduce((sum, store) => sum + store[type], 0)
    })
    return total
}

export const canAfford = (stock: ResourceStock, cost: Cost) =>
    resourceTypes.every(type => stock[type] >= (cost[type] ?? 0))

export const spend = (stores: ResourceStock[], cost: Cost) => {
    if (!canAfford(totalStock(stores), cost)) return false
    resourceTypes.forEach(type => {
        let remaining = cost[type] ?? 0
        stores.forEach(store => {
            if (!remaining) return
            const amount = Math.min(remaining, store[type])
            store[type] -= amount
            remaining -= amount
        })
    })
    return true
}
