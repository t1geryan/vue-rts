import { type World, gridSize, tileWidth, tileHeight, worldToScreen, screenToWorld } from './map'
import { UNIT_RADIUS, distanceToObject, objectHalf, type MapObject } from './occupancy'
import { getTerrain, lake, type Terrain } from './terrain'

type Point = { x: number; y: number }

type SegmentCheck = (from: Point, to: Point) => boolean

// Все варианты подхода к одной цели проверяем за один обход карты.
export const findPath = (
  world: World,
  start: Point,
  targets: Point[],
  objects: MapObject[],
  terrain: Terrain,
): Point[] | null => {
  if (!targets.length) {
    return null
  }
  const clear = createSegmentCheck(world, objects, terrain)
  const direct = targets.find((point) => clear(start, point))
  if (direct) {
    return [direct]
  }
  return world.map
    ? findTilePath(world.map.size, start, targets, clear)
    : findCornerPath(start, targets, objects, terrain, clear)
}

const createSegmentCheck = (world: World, objects: MapObject[], terrain: Terrain): SegmentCheck => {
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
  return (from: Point, to: Point) => {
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
}

const findCornerPath = (
  start: Point,
  targets: Point[],
  objects: MapObject[],
  terrain: Terrain,
  clear: SegmentCheck,
): Point[] | null => {
  const distance = (a: Point, b: Point) => {
    const from = worldToScreen(a.x, a.y)
    const to = worldToScreen(b.x, b.y)
    return Math.hypot(to.x - from.x, to.y - from.y)
  }

  const axisX = worldToScreen(1, 0)
  const axisY = worldToScreen(0, 1)
  const gap =
    ((UNIT_RADIUS + 2) * Math.hypot(axisY.x, axisY.y)) / Math.abs(axisX.x * axisY.y - axisX.y * axisY.x)
  const points: Point[] = [start, ...targets]
  // У встроенных карт есть прямоугольное озеро, даже когда нет зданий.
  if (terrain === 'land') {
    for (const x of [lake.left - gap, lake.right + gap]) {
      for (const y of [lake.top - gap, lake.bottom + gap]) {
        points.push({ x, y })
      }
    }
  }
  objects.forEach((object) => {
    const offset = objectHalf(object) + gap
    ;[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([sx, sy]) => {
      const point = { x: object.x + sx * offset, y: object.y + sy * offset }
      points.push(point)
    })
  })

  // Алгоритм Дейкстры выбирает ближайшую достижимую цель среди вершин графа.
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
    if (current === -1 || distances[current] === Infinity) {
      break
    }
    if (current > 0 && current <= targets.length) {
      const path: Point[] = []
      for (let index = current; index !== 0; index = previous[index]) {
        path.push(points[index])
      }
      return path.reverse()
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
  return null
}

const findTilePath = (size: number, start: Point, targets: Point[], clear: SegmentCheck): Point[] | null => {
  const tile = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v / gridSize + size / 2)))
  const index = (p: Point) => tile(p.y) * size + tile(p.x)
  const center = (i: number) => ({
    x: ((i % size) + 0.5 - size / 2) * gridSize,
    y: (Math.floor(i / size) + 0.5 - size / 2) * gridSize,
  })
  const first = index(start)
  const goals = targets.map((point) => ({ point, tile: index(point) }))
  const queue = [first]
  const parent = new Int32Array(size * size).fill(-1)
  parent[first] = first
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    const from = current === first ? start : center(current)
    const goal = goals.find(
      ({ point, tile }) =>
        Math.abs((current % size) - (tile % size)) <= 1 &&
        Math.abs(Math.floor(current / size) - Math.floor(tile / size)) <= 1 &&
        clear(from, point),
    )
    if (goal) {
      const path = [goal.point]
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
