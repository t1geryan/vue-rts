const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const

export type UnitFacing = (typeof compass)[number]
export const facingAngle = (direction: UnitFacing) => compass.indexOf(direction) * 45

export type BuildingView = '0' | '90' | '180' | '270'

// SVG Y increases downwards, so the angles run clockwise on the screen.
export const facingFromStep = (dx: number, dy: number): UnitFacing | undefined => {
  if (Math.hypot(dx, dy) < 0.000001) {
    return
  }
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return compass[(octant + 8) % 8]
}
