import type {Unit} from './Unit'
import type {MapObject} from './occupancy'
import {groupName} from './groups'

// Союз — это пара наций. Все пары, которых нет в списке, враждуют.
export const pairKey = (a: number, b: number) => a < b ? `${a}:${b}` : `${b}:${a}`
export const isAllied = (alliances: string[], a: number, b: number) => alliances.includes(pairKey(a, b))
export const isEnemy = (alliances: string[], a: number, b: number) => a !== b && !isAllied(alliances, a, b)

type World = { units: Unit[]; objects: MapObject[]; alliances: string[] }

export const aliveGroups = ({units, objects}: Pick<World, 'units' | 'objects'>) =>
    [...new Set([
        ...units.map(unit => unit.group),
        ...objects.flatMap(object => object.kind === 'resource' ? [] : [object.group]),
    ])].sort((a, b) => a - b)

const STRENGTH_WINDOW_SECONDS = 10
const HEALTH_PER_STRENGTH_POINT = 10
const BUILDING_STRENGTH_PER_SIZE = 3

// Сила юнита учитывает его здоровье и урон за заданное время.
export const nationStrength = ({units, objects}: Pick<World, 'units' | 'objects'>, group: number) => Math.round(
    units.filter(unit => unit.group === group)
        .reduce((sum, unit) => {
            const damage = unit.power * unit.attackSpeed * STRENGTH_WINDOW_SECONDS
            return sum + (unit.health + damage) / HEALTH_PER_STRENGTH_POINT
        }, 0)
    + objects.reduce((sum, object) => {
        if (object.kind === 'resource' || object.group !== group) return sum
        return sum + object.size * BUILDING_STRENGTH_PER_SIZE
    }, 0),
)

// Блок — сама нация и все её живые союзники. Внутри блока все дружат друг с другом.
export const blocOf = (world: World, nation: number) =>
    [nation, ...aliveGroups(world).filter(group => isAllied(world.alliances, nation, group))]

// Объединение блоков: согласиться должны все участники обоих, кроме предложившего.
export const decideAlliance = (world: World, from: number, target: number) => {
    const nations = aliveGroups(world)
    const theirs = blocOf(world, target)
    const members = [...new Set([...blocOf(world, from), ...theirs])]

    // Союз всех выживших наций закончил бы игру — такой запрещён.
    if (nations.every(group => members.includes(group))) {
        return {
            accepted: false as const,
            voter: target,
            reason: 'в союзе оказались бы все нации, и игра закончилась бы'
        }
    }

    const otherSide = (voter: number) => theirs.includes(voter) ? from : target
    const dissentingVoter = members.find(voter => {
        if (voter === from) return false
        const own = nationStrength(world, voter)
        // Если есть более сильный враг вне блока, участник голосует за союз.
        const threat = nations.some(group => !members.includes(group)
            && isEnemy(world.alliances, voter, group) && nationStrength(world, group) > own)
        return !threat && own > nationStrength(world, otherSide(voter))
    })

    if (dissentingVoter !== undefined) {
        const other = otherSide(dissentingVoter)
        return {
            accepted: false as const,
            voter: dissentingVoter,
            reason: `мы сильнее, чем ${groupName(other)}, союз нам не нужен`
        }
    }
    return {accepted: true as const, members}
}
