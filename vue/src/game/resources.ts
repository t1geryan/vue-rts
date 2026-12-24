export const resourceNames = {
  forest: 'Дерево',
  stone: 'Камень',
  ore: 'Руда',
  gold: 'Золото',
}

export type ResourceType = keyof typeof resourceNames
export type ResourceStock = Record<ResourceType, number>
export const resourceTypes = Object.keys(resourceNames) as ResourceType[]

export const emptyStock = (): ResourceStock => ({ forest: 0, stone: 0, ore: 0, gold: 0 })
export const stockValid = (stock: ResourceStock) =>
  resourceTypes.every((type) => Number.isSafeInteger(stock?.[type]) && stock[type] >= 0)

export const stockAmount = (stock: ResourceStock) =>
  Object.values(stock).reduce((sum, amount) => sum + amount, 0)
export const WORKER_CAPACITY = 10
export const GATHER_INTERVAL = 1

export type GatherEvent = {
  unitId: number
  sourceId: number | null
  warehouseId?: number
  destinationId?: number
  elapsed: number | null
  retry: number
}
