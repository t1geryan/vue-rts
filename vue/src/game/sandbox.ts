import type {Scenario} from './scenarios'
import type {ResourceType} from './resources'
import {gridSize} from './map'

const size = 80
// Размеры и положение водоёмов заданы в клетках относительно центра карты.
const river = {centerX: 14, halfWidth: 2, bend: 2.5, bendScale: 4, rippleScale: 2}
const lake = {x: -7, y: 7, radiusX: 6, radiusY: 5}
const bay = {x: -3, y: 9, radiusSquared: 10}

const riverX = (y: number) => river.centerX + Math.round(
    river.bend * Math.sin(y / river.bendScale) + Math.cos(y / river.rippleScale)
)
const bridges = [-25, -5, 25].map(y => ({x: riverX(y) * gridSize, y: y * gridSize}))
const water = Array.from({length: size * size}, (_, index) => {
    // Координаты центра клетки относительно центра карты, в секциях.
    const x = index % size + 0.5 - size / 2
    const y = Math.floor(index / size) + 0.5 - size / 2
    const inLake = ((x - lake.x) / lake.radiusX) ** 2 + ((y - lake.y) / lake.radiusY) ** 2 < 1
    const inBay = (x - bay.x) ** 2 + (y - bay.y) ** 2 < bay.radiusSquared
    return inLake || inBay || Math.abs(x - riverX(y)) < river.halfWidth
})

const deposit = (resource: ResourceType, x: number, y: number, remaining: number) =>
    ({kind: 'resource' as const, size: 1, resource, x, y, remaining})

export const sandbox: Scenario = {
    name: 'Песочница',
    description: 'Пять наций, озеро и река с тремя переправами. Войска ждут ваших приказов.',
    map: {size, water, bridges},
    aggressiveGroups: [],
    units: [
        {x: 60, y: 140, group: 1, speed: 150},
        {x: -240, y: -120, group: 1, speed: 110, role: 'archer'},
        {x: -200, y: 280, group: 1, speed: 130, terrain: 'water'},
        {x: 0, y: -120, group: 1, role: 'worker'},
    ],
    objects: [
        {x: 160, y: 80, size: 2, group: 1},
        {x: 240, y: -80, size: 2, group: 1, kind: 'warehouse'},
        {x: -240, y: 0, size: 2, group: 1, kind: 'market'},
        deposit('forest', -180, -260, 35),
        deposit('forest', -300, -180, 40),
        deposit('forest', -220, -260, 30),
        deposit('forest', -340, -180, 50),
        deposit('forest', 180, 380, 40),
        deposit('forest', 140, 500, 35),
        deposit('forest', 260, 420, 45),
        deposit('stone', -20, -300, 45),
        deposit('stone', -580, 60, 60),
        deposit('ore', 100, -260, 35),
        deposit('ore', -540, -60, 40),
        deposit('gold', 260, -220, 30),
        deposit('gold', -180, 620, 50),
    ],
}

// Четыре базы вокруг игрока. В углах карты остаются нейтральные ресурсы.
const BASE_DISTANCE = 1120
const sites = [
    {group: 2, x: -BASE_DISTANCE, y: 0},
    {group: 3, x: 0, y: -BASE_DISTANCE},
    {group: 4, x: 0, y: BASE_DISTANCE},
    {group: 5, x: BASE_DISTANCE, y: 0},
    {x: -BASE_DISTANCE, y: -BASE_DISTANCE},
    {x: BASE_DISTANCE, y: -BASE_DISTANCE},
    {x: -BASE_DISTANCE, y: BASE_DISTANCE},
    {x: BASE_DISTANCE, y: BASE_DISTANCE},
]

sites.forEach(({group, x, y}) => {
    const dx = x > 0 ? -1 : 1
    const dy = y > 0 ? -1 : 1
    sandbox.objects.push(
        deposit('forest', x + dx * 60, y - dy * 260, 45),
        deposit('forest', x - dx * 60, y - dy * 300, 40),
        deposit('stone', x - dx * 260, y - dy * 140, 50),
        deposit('ore', x - dx * 220, y + dy * 100, 40),
        deposit('gold', x + dx * 260, y + dy * 260, 35),
    )

    if (!group) return
    sandbox.units.push(
        {group, x: x + dx * 100, y: y + dy * 100},
        {group, x: x - dx * 60, y: y + dy * 140, role: 'archer'},
        {group, x: x + dx * 160, y: y - dy * 180, role: 'worker'},
    )
    sandbox.objects.push(
        {group, x, y, size: 2},
        {group, x: x + dx * 200, y: y - dy * 40, size: 2, kind: 'warehouse'},
    )
})
