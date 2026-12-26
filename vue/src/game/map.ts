import {computed, shallowRef} from 'vue'

export const gridSize = 40
export const tileWidth = 64
export const tileHeight = 32

export type TileMap = {
    size: number
    water: boolean[]
    bridges?: { x: number; y: number }[]
}
export const activeMap = shallowRef<TileMap>()
export const world = {
    get width() {
        return activeMap.value ? activeMap.value.size * gridSize : 3200
    },
    get height() {
        return activeMap.value ? activeMap.value.size * gridSize : 2400
    },
}

export const worldToScreen = (x: number, y: number) => {
    return {
        x: ((x - y) / gridSize) * tileWidth / 2,
        y: ((x + y) / gridSize) * tileHeight / 2,
    }
}

export const screenToWorld = (x: number, y: number) => {
    return {
        x: (x / tileWidth + y / tileHeight) * gridSize,
        y: (y / tileHeight - x / tileWidth) * gridSize,
    }
}

export const projectedWidth = computed(() => ((world.width + world.height) / gridSize) * tileWidth / 2)
export const projectedHeight = computed(() => ((world.width + world.height) / gridSize) * tileHeight / 2)
export const mapOutline = computed(() => [
    worldToScreen(-world.width / 2, -world.height / 2),
    worldToScreen(world.width / 2, -world.height / 2),
    worldToScreen(world.width / 2, world.height / 2),
    worldToScreen(-world.width / 2, world.height / 2),
].map(point => `${point.x},${point.y}`).join(' '))

type Point = {
    x: number
    y: number
}

type GridLine = {
    start: Point
    end: Point
    isAxis: boolean
}

export const gridLines = computed(() => {
    const lines: GridLine[] = []

    for (let x = -world.width / 2 + gridSize; x < world.width / 2; x += gridSize) {
        lines.push({
            start: worldToScreen(x, -world.height / 2),
            end: worldToScreen(x, world.height / 2),
            isAxis: x === 0,
        })
    }
    for (let y = -world.height / 2 + gridSize; y < world.height / 2; y += gridSize) {
        lines.push({
            start: worldToScreen(-world.width / 2, y),
            end: worldToScreen(world.width / 2, y),
            isAxis: y === 0,
        })
    }
    return lines
})
