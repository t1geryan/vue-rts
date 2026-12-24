import { type World, gridSize, tileWidth, tileHeight, worldToScreen, screenToWorld } from './map'
import { UNIT_RADIUS, distanceToObject, objectHalf, type MapObject } from './occupancy'
import { getTerrain, type Terrain } from './terrain'

type Point = { x: number; y: number }

// Try a direct line first, then the corners around each building.
export const findPath = (
  world: World,
  start: Point,
  target: Point,
  objects: MapObject[],
  terrain: Terrain,
): Point[] | null => {
  const valid = (point: Point) =>
    Math.abs(point.x) <= world.width / 2 &&
    Math.abs(point.y) <= world.height / 2 &&
    getTerrain(world, point.x, point.y) === terrain
  // Для далёких объектов пропускаем точную проверку пересечения с ромбом.
  const obstacles = objects.map((object) => {
    const { x, y } = worldToScreen(object.x, object.y)
    const dx = (object.size * tileWidth) / 2 + UNIT_RADIUS
    const dy = (object.size * tileHeight) / 2 + UNIT_RADIUS
    return { object, left: x - dx, right: x + dx, top: y - dy, bottom: y + dy }
  })
  const clear = (from: Point, to: Point) => {
    if (!valid(from) || !valid(to)) {
      return false
    }
    const a = worldToScreen(from.x, from.y)
    const b = worldToScreen(to.x, to.y)
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    for (let i = 1; i < Math.ceil(length / 8); i++) {
      const sample = screenToWorld(a.x + (dx * i * 8) / length, a.y + (dy * i * 8) / length)
      if (getTerrain(world, sample.x, sample.y) !== terrain) {
        return false
      }
    }
    return obstacles.every(
      ({ object, left, right, top, bottom }) =>
        (a.x < left && b.x < left) ||
        (a.x > right && b.x > right) ||
        (a.y < top && b.y < top) ||
        (a.y > bottom && b.y > bottom) ||
        distanceToObject(a, b, object) >= UNIT_RADIUS - 0.01,
    )
  }
  const distance = (a: Point, b: Point) => {
    const from = worldToScreen(a.x, a.y)
    const to = worldToScreen(b.x, b.y)
    return Math.hypot(to.x - from.x, to.y - from.y)
  }

  if (clear(start, target)) {
    return [target]
  }

  if (world.map) {
    return findTilePath(world.map.size, start, target, clear)
  }

  const axisX = worldToScreen(1, 0)
  const axisY = worldToScreen(0, 1)
  const gap =
    ((UNIT_RADIUS + 2) * Math.hypot(axisY.x, axisY.y)) / Math.abs(axisX.x * axisY.y - axisX.y * axisY.x)
  const points: Point[] = [start, target]
  objects.forEach((object) => {
    const offset = objectHalf(object) + gap
    ;[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([sx, sy]) => {
      const point = { x: object.x + sx * offset, y: object.y + sy * offset }
      if (valid(point)) {
        points.push(point)
      }
    })
  })

  // Dijkstra on these few points chooses the shorter side of the obstacle.
  const distances = points.map((_, index) => (index === 0 ? 0 : Infinity))
  const previous = points.map(() => -1)
  const visited = points.map(() => false)
  for (let count = 0; count < points.length; count++) {
    let current = -1
    for (let i = 0; i < points.length; i++) {
      if (!visited[i] && (current === -1 || distances[i] < distances[current])) {
        current = i
      }
    }
    if (current === -1 || distances[current] === Infinity || current === 1) {
      break
    }
    visited[current] = true
    for (let next = 1; next < points.length; next++) {
      if (visited[next] || !clear(points[current], points[next])) {
        continue
      }
      const total = distances[current] + distance(points[current], points[next])
      if (total < distances[next]) {
        distances[next] = total
        previous[next] = current
      }
    }
  }
  if (previous[1] === -1) {
    return null
  }
  const path: Point[] = []
  for (let index = 1; index !== 0; index = previous[index]) {
    path.unshift(points[index])
  }
  return path
}

// Search adjacent tile centres when a custom shoreline or building blocks the direct path.
const findTilePath = (
  size: number,
  start: Point,
  target: Point,
  clear: (a: Point, b: Point) => boolean,
): Point[] | null => {
  const tile = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v / gridSize + size / 2)))
  const index = (p: Point) => tile(p.y) * size + tile(p.x)
  const center = (i: number) => ({
    x: ((i % size) + 0.5 - size / 2) * gridSize,
    y: (Math.floor(i / size) + 0.5 - size / 2) * gridSize,
  })
  const first = index(start),
    last = index(target)
  const queue = [first]
  const parent = new Int32Array(size * size).fill(-1)
  parent[first] = first
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    const from = current === first ? start : center(current)
    if (
      Math.abs((current % size) - (last % size)) <= 1 &&
      Math.abs(Math.floor(current / size) - Math.floor(last / size)) <= 1 &&
      clear(from, target)
    ) {
      const path = [target]
      for (let i = current; i !== first; i = parent[i]) {
        path.push(center(i))
      }
      return path.reverse()
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = (current % size) + dx,
        y = Math.floor(current / size) + dy
      const next = y * size + x
      if (x < 0 || y < 0 || x >= size || y >= size || parent[next] !== -1 || !clear(from, center(next))) {
        continue
      }
      parent[next] = current
      queue.push(next)
    }
  }
  return null
}
