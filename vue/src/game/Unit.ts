import {worldToScreen} from './map'
import {facingFromStep, type UnitFacing} from './facing'
import type {Terrain} from './terrain'
import type {ResourceStock} from './resources'

export type UnitRole = 'fighter' | 'archer' | 'worker'

export const roleNames: Record<UnitRole, string> = {fighter: 'Мечник', archer: 'Лучник', worker: 'Рабочий'}

export type MoveEvent = {
    scouting?: boolean
    unitId: number
    x: number
    y: number
    waypoints?: { x: number; y: number }[]
    blockedTime?: number
}

export type MoveStatus = 'arrived' | 'moving' | 'blocked'

const STEP_ANGLES = [0, 1, -1, 2, -2, 3, -3].map(index => index * Math.PI / 6)

export type AttackTarget = {
    kind: 'unit' | 'object'
    id: number
}

export type AttackEvent = {
    unitId: number
    target: AttackTarget
    cooldown: number
}

export type Unit = {
    id: number
    x: number
    y: number
    speed: number
    terrain: Terrain
    group: number
    role: UnitRole
    cargo: ResourceStock | null
    selected: boolean
    facing: UnitFacing
    maxHealth: number
    health: number
    power: number
    attackRange: number
    attackSpeed: number
}

const roleStats = {
    fighter: {maxHealth: 100, power: 12, attackRange: 24},
    archer: {maxHealth: 75, power: 8, attackRange: 112},
    worker: {maxHealth: 60, power: 0, attackRange: 0},
}

export const createUnit = (
    id: number, x: number, y: number, speed: number,
    terrain: Terrain = 'land', group = 1, role: UnitRole = 'fighter'
): Unit => {
    const stats = roleStats[role]
    return {
        id, x, y, speed, terrain, group, role,
        cargo: null, selected: false, facing: 'sw',
        ...stats, health: stats.maxHealth, attackSpeed: 1,
    }
}

const moveTo = (unit: Unit, x: number, y: number) => {
    const step = worldToScreen(x - unit.x, y - unit.y)
    unit.facing = facingFromStep(step.x, step.y) ?? unit.facing
    unit.x = x
    unit.y = y
}

export const updateUnit = (
    unit: Unit, delta: number, targetX: number, targetY: number,
    canMove: (x: number, y: number) => boolean
): MoveStatus => {
    const dx = targetX - unit.x
    const dy = targetY - unit.y
    const distance = Math.hypot(dx, dy)
    const step = unit.speed * delta

    if (distance <= step && canMove(targetX, targetY)) {
        moveTo(unit, targetX, targetY)
        return 'arrived'
    }
    if (distance === 0) return 'arrived'

    const length = Math.min(step, distance)
    for (const angle of STEP_ANGLES) {
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const nextX = unit.x + (dx * cos - dy * sin) / distance * length
        const nextY = unit.y + (dx * sin + dy * cos) / distance * length
        if (canMove(nextX, nextY)) {
            moveTo(unit, nextX, nextY)
            return 'moving'
        }
    }
    return 'blocked'
}
