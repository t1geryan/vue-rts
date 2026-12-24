import { emptyStock, type ResourceStock } from './resources'

export type NationStats = { gathered: ResourceStock; units: number; buildings: number }
export type Stats = Record<number, NationStats>

export const newStats = (): NationStats => ({ gathered: emptyStock(), units: 0, buildings: 0 })
export const statsOf = (stats: Stats, group: number) => (stats[group] ??= newStats())
