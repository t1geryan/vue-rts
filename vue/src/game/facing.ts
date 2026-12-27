const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const

const DEGREES_PER_DIRECTION = 360 / compass.length
const RADIANS_PER_DIRECTION = 2 * Math.PI / compass.length
const MIN_STEP_LENGTH = 0.000001

export type UnitFacing = typeof compass[number]
export const facingAngle = (direction: UnitFacing) => compass.indexOf(direction) * DEGREES_PER_DIRECTION

export type BuildingView = '0' | '90' | '180' | '270'

// SVG Y increases downwards, so the angles run clockwise on the screen.
export const facingFromStep = (dx: number, dy: number): UnitFacing | undefined => {
    if (Math.hypot(dx, dy) < MIN_STEP_LENGTH) return
    const octant = Math.round(Math.atan2(dy, dx) / RADIANS_PER_DIRECTION)
    return compass[(octant + compass.length) % compass.length]
}
