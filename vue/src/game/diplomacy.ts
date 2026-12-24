import { groupName } from './groups'
import type { MapObject } from './occupancy'
import type { Unit } from './Unit'

// Союз — это пара наций. Все пары, которых нет в списке, враждуют.
export const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)
export const isAllied = (alliances: string[], a: number, b: number) => alliances.includes(pairKey(a, b))
export const isEnemy = (alliances: string[], a: number, b: number) => a !== b && !isAllied(alliances, a, b)

type World = { units: Unit[]; objects: MapObject[]; alliances: string[] }

export const aliveGroups = ({ units, objects }: Pick<World, 'units' | 'objects'>) =>
  [
    ...new Set([
      ...units.map((unit) => unit.group),
      ...objects.flatMap((object) => (object.kind === 'resource' ? [] : [object.group])),
    ]),
  ].sort((a, b) => a - b)

// Военная сила: здоровье и урон персонажей плюс здания.
export const nationStrength = ({ units, objects }: Pick<World, 'units' | 'objects'>, group: number) =>
  Math.round(
    units
      .filter((unit) => unit.group === group)
      .reduce((sum, unit) => sum + (unit.health + unit.power * unit.attackSpeed * 10) / 10, 0) +
      objects.reduce(
        (sum, object) => sum + (object.kind !== 'resource' && object.group === group ? object.size * 3 : 0),
        0,
      ),
  )

// Блок — сама нация и все её живые союзники. Внутри блока все дружат друг с другом.
export const blocOf = (world: World, nation: number) => [
  nation,
  ...aliveGroups(world).filter((group) => isAllied(world.alliances, nation, group)),
]

// Объединение блоков: согласиться должны все участники обоих, кроме предложившего.
export const decideAlliance = (world: World, from: number, target: number) => {
  const theirs = blocOf(world, target)
  const members = [...new Set([...blocOf(world, from), ...theirs])]

  // Союз всех выживших наций закончил бы игру — такой запрещён.
  if (aliveGroups(world).every((group) => members.includes(group))) {
    return {
      accepted: false as const,
      voter: target,
      reason: 'в союзе оказались бы все нации, и игра закончилась бы',
    }
  }

  for (const voter of members) {
    if (voter === from) {
      continue
    }
    const own = nationStrength(world, voter)
    // 1. Вне будущего блока есть враг сильнее — нужна защита, голос «за».
    const threat = aliveGroups(world).some(
      (group) =>
        !members.includes(group) &&
        isEnemy(world.alliances, voter, group) &&
        nationStrength(world, group) > own,
    )
    if (threat) {
      continue
    }
    // 2. Участник сильнее другой стороны — голос «против».
    const other = theirs.includes(voter) ? from : target
    if (own > nationStrength(world, other)) {
      return {
        accepted: false as const,
        voter,
        reason: `мы сильнее, чем ${groupName(other)}, союз нам не нужен`,
      }
    }
  }
  return { accepted: true as const, members }
}
