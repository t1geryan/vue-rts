import {activeMap, cornerOffsets, gridSize, screenToWorld, tileHeight, tileWidth, world, worldToScreen} from './map'
import {COLLISION_TOLERANCE, distanceToObject, type MapObject, objectHalf, UNIT_RADIUS} from './occupancy'
import {getTerrain, type Terrain} from './terrain'

type Point = { x: number; y: number }

const TERRAIN_SAMPLE_STEP = 8
const CORNER_CLEARANCE = 2
const NO_INDEX = -1
const neighborOffsets = [[1, 0], [-1, 0], [0, 1], [0, -1]]

// Try a direct line first, then the corners around each building.
export const findPath = (start: Point, target: Point, objects: MapObject[], terrain: Terrain): Point[] | null => {
    const valid = (point: Point) => Math.abs(point.x) <= world.width / 2 && Math.abs(point.y) <= world.height / 2
        && getTerrain(point.x, point.y) === terrain
    // Для далёких объектов пропускаем точную проверку пересечения с ромбом.
    const obstacles = objects.map(object => {
        const {x, y} = worldToScreen(object.x, object.y)
        const dx = object.size * tileWidth / 2 + UNIT_RADIUS
        const dy = object.size * tileHeight / 2 + UNIT_RADIUS
        return {object, left: x - dx, right: x + dx, top: y - dy, bottom: y + dy}
    })
    const clear = (from: Point, to: Point) => {
        if (!valid(from) || !valid(to)) return false
        const a = worldToScreen(from.x, from.y)
        const b = worldToScreen(to.x, to.y)
        const dx = b.x - a.x
        const dy = b.y - a.y
        const length = Math.hypot(dx, dy)
        for (let offset = TERRAIN_SAMPLE_STEP; offset < length; offset += TERRAIN_SAMPLE_STEP) {
            const point = screenToWorld(a.x + dx * offset / length, a.y + dy * offset / length)
            if (getTerrain(point.x, point.y) !== terrain) return false
        }
        return obstacles.every(({object, left, right, top, bottom}) =>
            (a.x < left && b.x < left) || (a.x > right && b.x > right) ||
            (a.y < top && b.y < top) || (a.y > bottom && b.y > bottom) ||
            distanceToObject(a, b, object) >= UNIT_RADIUS - COLLISION_TOLERANCE)
    }
    const distance = (a: Point, b: Point) => {
        const from = worldToScreen(a.x, a.y)
        const to = worldToScreen(b.x, b.y)
        return Math.hypot(to.x - from.x, to.y - from.y)
    }

    if (clear(start, target)) return [target]

    if (activeMap.value) return findTilePath(activeMap.value.size, start, target, clear)

    const axisX = worldToScreen(1, 0)
    const axisY = worldToScreen(0, 1)
    const axisArea = Math.abs(axisX.x * axisY.y - axisX.y * axisY.x)
    const gap = (UNIT_RADIUS + CORNER_CLEARANCE) * Math.hypot(axisY.x, axisY.y) / axisArea
    const startIndex = 0
    const targetIndex = 1
    const points: Point[] = [start, target]
    objects.forEach(object => {
        const offset = objectHalf(object) + gap
        cornerOffsets.forEach(([sx, sy]) => {
            const point = {x: object.x + sx * offset, y: object.y + sy * offset}
            if (valid(point)) points.push(point)
        })
    })

    // Dijkstra on these few points chooses the shorter side of the obstacle.
    const distances = points.map((_, index) => index === startIndex ? 0 : Infinity)
    const previous = points.map(() => NO_INDEX)
    const visited = points.map(() => false)
    for (let count = 0; count < points.length; count++) {
        const current = distances.reduce((nearest, distance, index) => {
            if (visited[index]) return nearest
            return nearest === NO_INDEX || distance < distances[nearest] ? index : nearest
        }, NO_INDEX)
        if (current === NO_INDEX || distances[current] === Infinity || current === targetIndex) break
        visited[current] = true
        points.forEach((point, next) => {
            if (visited[next] || !clear(points[current], point)) return
            const total = distances[current] + distance(points[current], point)
            if (total < distances[next]) {
                distances[next] = total
                previous[next] = current
            }
        })
    }
    if (previous[targetIndex] === NO_INDEX) return null
    const path: Point[] = []
    for (let index = targetIndex; index !== startIndex; index = previous[index]) {
        path.unshift(points[index])
    }
    return path
}

// Search adjacent tile centres when a custom shoreline or building blocks the direct path.
const findTilePath = (
    size: number, start: Point, target: Point, clear: (a: Point, b: Point) => boolean,
): Point[] | null => {
    const tile = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v / gridSize + size / 2)))
    const index = (p: Point) => tile(p.y) * size + tile(p.x)
    const center = (i: number) => ({
        x: (i % size + 0.5 - size / 2) * gridSize,
        y: (Math.floor(i / size) + 0.5 - size / 2) * gridSize,
    })
    const first = index(start), last = index(target)
    const queue = [first]
    const parent = new Int32Array(size * size).fill(NO_INDEX)
    parent[first] = first
    // При обходе в очередь добавляются новые клетки.
    for (let head = 0; head < queue.length; head++) {
        const current = queue[head]
        const from = current === first ? start : center(current)
        if (Math.abs(current % size - last % size) <= 1 &&
            Math.abs(Math.floor(current / size) - Math.floor(last / size)) <= 1 && clear(from, target)) {
            const path = [target]
            for (let i = current; i !== first; i = parent[i]) {
                path.push(center(i))
            }
            return path.reverse()
        }
        neighborOffsets.forEach(([dx, dy]) => {
            const x = current % size + dx, y = Math.floor(current / size) + dy
            const next = y * size + x
            if (x < 0 || y < 0 || x >= size || y >= size) return
            if (parent[next] !== NO_INDEX || !clear(from, center(next))) return
            parent[next] = current
            queue.push(next)
        })
    }
    return null
}
