import {computed, reactive, shallowRef} from 'vue'

export const gridSize = 40
export const tileWidth = 64
export const tileHeight = 32
export const cameraSpeed = {min: 200, max: 1200, step: 100, default: 600}
export const cornerOffsets = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

const DEFAULT_WORLD_WIDTH = 3200
const DEFAULT_WORLD_HEIGHT = 2400

export type TileMap = {
    size: number
    water: boolean[]
    bridges?: { x: number; y: number }[]
}
export const activeMap = shallowRef<TileMap>()
export const world = reactive({
    width: computed(() => activeMap.value ? activeMap.value.size * gridSize : DEFAULT_WORLD_WIDTH),
    height: computed(() => activeMap.value ? activeMap.value.size * gridSize : DEFAULT_WORLD_HEIGHT),
})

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
    const {width, height} = world
    const vertical = Array.from({length: width / gridSize - 1}, (_, index): GridLine => {
        const x = (index + 1) * gridSize - width / 2
        return {
            start: worldToScreen(x, -height / 2),
            end: worldToScreen(x, height / 2),
            isAxis: x === 0,
        }
    })
    const horizontal = Array.from({length: height / gridSize - 1}, (_, index): GridLine => {
        const y = (index + 1) * gridSize - height / 2
        return {
            start: worldToScreen(-width / 2, y),
            end: worldToScreen(width / 2, y),
            isAxis: y === 0,
        }
    })
    return [...vertical, ...horizontal]
})
