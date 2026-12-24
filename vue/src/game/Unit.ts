import { facingFromStep, type UnitFacing } from './facing'
import { worldToScreen } from './map'
import type { ResourceStock } from './resources'
import type { Terrain } from './terrain'

export type UnitRole = 'fighter' | 'archer' | 'worker'

export const roleNames: Record<UnitRole, string> = { fighter: 'Мечник', archer: 'Лучник', worker: 'Рабочий' }

export type UnitSetup = {
  x: number
  y: number
  group: number
  speed?: number
  terrain?: Terrain
  health?: number
  power?: number
  attackSpeed?: number
  role?: UnitRole
}

const unitStats = {
  fighter: { health: 100, speed: 140, power: 12, attackRange: 24 },
  archer: { health: 75, speed: 140, power: 8, attackRange: 112 },
  worker: { health: 60, speed: 120, power: 0, attackRange: 0 },
}

export type MoveEvent = {
  scouting?: boolean
  unitId: number
  x: number
  y: number
  waypoints?: { x: number; y: number }[]
  blockedTime?: number
  bestDistance?: number
}

type MoveStatus = 'arrived' | 'moving' | 'blocked'

const STEP_ANGLES = [0, 1, -1, 2, -2, 3, -3].map((index) => (index * Math.PI) / 6)

export type AttackTarget = {
  kind: 'unit' | 'object'
  id: number
}

export type AttackEvent = {
  unitId: number
  target: AttackTarget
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

  maxHealth: number
  health: number
  power: number
  attackRange: number
  attackSpeed: number
  attackCooldown = 0

  constructor(id: number, setup: UnitSetup) {
    this.id = id
    this.x = setup.x
    this.y = setup.y
    this.group = setup.group
    this.terrain = setup.terrain ?? 'land'
    this.role = setup.role ?? 'fighter'
    const stats = unitStats[this.role]
    this.speed = setup.speed ?? stats.speed
    this.maxHealth = setup.health ?? stats.health
    this.health = this.maxHealth
    this.power = setup.power ?? stats.power
    this.attackRange = stats.attackRange
    this.attackSpeed = setup.attackSpeed ?? 1
  }

  private moveTo(x: number, y: number) {
    const step = worldToScreen(x - this.x, y - this.y)
    this.facing = facingFromStep(step.x, step.y) ?? this.facing
    this.x = x
    this.y = y
  }

  update(
    delta: number,
    targetX: number,
    targetY: number,
    canMove: (x: number, y: number) => boolean,
  ): MoveStatus {
    const dx = targetX - this.x
    const dy = targetY - this.y
    const distance = Math.hypot(dx, dy)
    const step = this.speed * delta

    if (distance <= step && canMove(targetX, targetY)) {
      this.moveTo(targetX, targetY)
      return 'arrived'
    }
    if (distance === 0) {
      return 'arrived'
    }

    const length = Math.min(step, distance)
    const moved = STEP_ANGLES.some((angle) => {
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const nextX = this.x + ((dx * cos - dy * sin) / distance) * length
      const nextY = this.y + ((dx * sin + dy * cos) / distance) * length
      if (canMove(nextX, nextY)) {
        this.moveTo(nextX, nextY)
        return true
      }
      return false
    })
    return moved ? 'moving' : 'blocked'
  }
}
