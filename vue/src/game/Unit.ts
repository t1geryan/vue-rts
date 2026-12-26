import { worldToScreen } from './map'
import { facingFromStep, type UnitFacing } from './facing'
import type { Terrain } from './terrain'
import type { ResourceStock } from './resources'

export type UnitRole = 'fighter' | 'archer' | 'worker'

export const roleNames: Record<UnitRole, string> = { fighter: 'Мечник', archer: 'Лучник', worker: 'Рабочий' }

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

export class Unit {
    id: number
    x: number
    y: number
    speed: number
    terrain: Terrain
    group: number
    role: UnitRole
    cargo: ResourceStock | null = null
    selected = false
    facing: UnitFacing = 'sw'

    constructor(id: number, x: number, y: number, speed: number, terrain: Terrain = 'land', group = 1, role: UnitRole = 'fighter') {
        this.id = id
        this.x = x
        this.y = y
        this.speed = speed
        this.terrain = terrain
        this.group = group
        this.role = role
        if (role === 'worker') {
            this.maxHealth = this.health = 60
            this.attackRange = 0
            this.power = 0
        } else if (role === 'archer') {
            this.attackRange = 112
            this.power = 8
            this.maxHealth = this.health = 75
        }
    }

    private moveTo(x: number, y: number) {
        const step = worldToScreen(x - this.x, y - this.y)
        this.facing = facingFromStep(step.x, step.y) ?? this.facing
        this.x = x
        this.y = y
    }

    update(delta: number, targetX: number, targetY: number, canMove: (x: number, y: number) => boolean): MoveStatus {
        const dx = targetX - this.x
        const dy = targetY - this.y
        const distance = Math.hypot(dx, dy)
        const step = this.speed * delta

        if (distance <= step && canMove(targetX, targetY)) {
            this.moveTo(targetX, targetY)
            return 'arrived'
        }
        if (distance === 0) return 'arrived'

        const length = Math.min(step, distance)
        for (const angle of STEP_ANGLES) {
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            const nextX = this.x + (dx * cos - dy * sin) / distance * length
            const nextY = this.y + (dx * sin + dy * cos) / distance * length
            if (canMove(nextX, nextY)) {
                this.moveTo(nextX, nextY)
                return 'moving'
            }
        }
        return 'blocked'
    }

    maxHealth = 100
    health = 100
    power = 12
    attackRange = 24
    attackSpeed = 1
}
