<template>
  <div
    class="game-map"
    :data-cursor="cursor"
    ref="viewport"
    @mouseleave="() => emit('pointer-leave')"
    @mousemove="(event) => onPointerMove(event)"
    @mousedown="(event) => onMouseDown(event)"
    @click.capture="(event) => onClickCapture(event)"
    @click="(event) => onClick(event)"
    @contextmenu.prevent
    @wheel.prevent="(event) => onWheel(event)"
  >
    <svg
      ref="svgRef"
      class="game-map__world"
      :width="projectedWidth"
      :height="projectedHeight"
      :viewBox="viewBox"
      role="group"
      aria-labelledby="field-title field-description"
      @contextmenu.prevent="(event) => onContextMenu(event)"
    >
      <title id="field-title">Координатная карта RTS</title>
      <desc id="field-description">
        Изометрическая карта с управлением камерой через WASD или стрелки. Начало координат в центре мира, X
        растёт вправо-вниз, Y — влево-вниз. Ромбовидная сетка отмечает шаг в {{ gridSize }} мировых единиц.
      </desc>

      <MapPatterns />
      <polygon class="game-map__ground" :points="mapOutline" />
      <polygon class="game-map__grass" :points="mapOutline" />
      <path class="game-map__water" :d="waterPath" :stroke-width="world.map ? 0 : 4" />
      <g v-if="grid || axes" pointer-events="none">
        <line
          class="game-map__grid-line"
          :class="{
            'game-map__grid-line--axis': axes && line.isAxis,
            'game-map__grid-line--hidden': !grid && !(axes && line.isAxis),
          }"
          v-for="(line, index) in gridLines"
          :key="index"
          :x1="line.start.x"
          :y1="line.start.y"
          :x2="line.end.x"
          :y2="line.end.y"
        />
      </g>
      <g
        v-for="bridge in bridges"
        :key="bridge.y"
        :transform="`translate(${bridge.x} ${bridge.y})`"
        class="game-map__bridge"
        pointer-events="none"
      >
        <g transform="matrix(1 .5 -1 .5 0 0)">
          <rect class="game-map__bridge-base" x="-72" y="-32" width="144" height="64" />
          <rect
            class="game-map__bridge-plank"
            :class="{ 'game-map__bridge-plank--light': i % 3 === 0 }"
            v-for="i in 16"
            :key="i"
            :x="(i - 9) * 9"
            y="-31"
            width="8"
            height="60"
          />
          <path class="game-map__bridge-edge" d="M-72 -28H72M-72 27H72" />
          <path class="game-map__bridge-highlight" d="M-72 -30H72M-72 25H72" />
        </g>
        <g
          v-for="[x, y] in [
            [-92, -18],
            [-36, -46],
            [36, 46],
            [92, 18],
          ]"
          :key="x"
          :transform="`translate(${x} ${y})`"
        >
          <rect class="game-map__bridge-post" x="-4" y="-10" width="8" height="12" />
          <ellipse class="game-map__bridge-cap" cy="-10" rx="4" ry="2" />
        </g>
      </g>
      <g class="game-map__axes" v-if="axes">
        <circle cx="0" cy="0" r="4" />
        <text x="10" y="-12">(0, 0)</text>
        <text :x="xLabel.x" :y="xLabel.y" dx="8" dy="-8">+X</text>
        <text :x="yLabel.x" :y="yLabel.y" dx="-8" dy="-8" text-anchor="end">+Y</text>
      </g>

      <g class="game-map__fog" pointer-events="none">
        <path class="game-map__fog-unknown" :d="fog[0]" />
        <path class="game-map__fog-explored" :d="fog[1]" />
      </g>
      <slot />
    </svg>
    <div v-if="isSelecting" class="game-map__selection-box" :style="selectionStyle" />
  </div>
  <MiniMap
    :entities="entities"
    :fog="fog"
    :x="cameraX"
    :y="cameraY"
    :width="width / zoom"
    :height="height / zoom"
    @pan="(x, y) => pan(x, y)"
    @reset="() => reset()"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import {
  gridSize,
  screenToWorld,
  worldToScreen,
  tileWidth,
  tileHeight,
  gridLines as getGridLines,
  mapOutline as getMapOutline,
} from '@/game/map'
import { useGameGetter } from '@/store/useStore'
import type { MapEntity } from '@/game/vision'

import MapPatterns from './MapPatterns.vue'
import MiniMap from './MiniMap.vue'

const props = defineProps<{
  entities: MapEntity[]
  fog: string[]
  startCenter: { x: number; y: number; zoom?: number }
  cursor: string
  grid: boolean
  axes: boolean
  speed: number
  locked: boolean
}>()
const world = useGameGetter('world')
const waterPath = useGameGetter('waterPath')
const projectedWidth = computed(() => (((world.value.width + world.value.height) / gridSize) * tileWidth) / 2)
const projectedHeight = computed(
  () => (((world.value.width + world.value.height) / gridSize) * tileHeight) / 2,
)
const gridLines = computed(() => getGridLines(world.value))
const mapOutline = computed(() => getMapOutline(world.value))
const bridges = computed(() => world.value.map?.bridges?.map((p) => worldToScreen(p.x, p.y)))
const emit = defineEmits<{
  tick: [delta: number]
  command: [x: number, y: number, queue: boolean]
  'background-click': [x: number, y: number, additive: boolean]
  'pointer-leave': []
  'pointer-move': [x: number, y: number]
  'select-area': [left: number, top: number, right: number, bottom: number, additive: boolean]
}>()

const xLabel = worldToScreen(160, 0)
const yLabel = worldToScreen(0, 160)

// The inverse SVG matrix accounts for the page position and the camera in viewBox.
const toWorld = (clientX: number, clientY: number) => {
  const matrix = svgRef.value?.getScreenCTM()
  if (!matrix) {
    return null
  }
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
  return screenToWorld(point.x, point.y)
}

const onClick = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (target) {
    emit('background-click', target.x, target.y, event.shiftKey)
  }
}

const onContextMenu = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (!target) {
    return
  }
  emit(
    'command',
    Math.max(-world.value.width / 2, Math.min(world.value.width / 2, target.x)),
    Math.max(-world.value.height / 2, Math.min(world.value.height / 2, target.y)),
    event.shiftKey,
  )
}

const cameraX = ref(props.startCenter.x)
const cameraY = ref(props.startCenter.y)
const viewport = ref<HTMLElement>()
const width = ref(0)
const height = ref(0)
const observer = new ResizeObserver(([entry]) => {
  width.value = entry.contentRect.width
  height.value = entry.contentRect.height
})
// Leave room for the bottom panel and the resource bar on small screens.
const initialZoom = () =>
  Math.max(0.7, Math.min(1.35, window.innerWidth / 1360, (window.innerHeight - 290) / 450))
const zoom = ref(props.startCenter.zoom ?? initialZoom())
const viewBox = computed(() => {
  const width = projectedWidth.value / zoom.value
  const height = projectedHeight.value / zoom.value
  return `${cameraX.value - width / 2} ${cameraY.value - height / 2} ${width} ${height}`
})

defineExpose({ camera: () => ({ x: cameraX.value, y: cameraY.value, zoom: zoom.value }) })
const pan = (x: number, y: number) => {
  cameraX.value = x
  cameraY.value = y
}

const reset = () => {
  pan(0, 0)
  zoom.value = initialZoom()
}

const svgRef = ref<SVGSVGElement | null>(null)

const onWheel = (event: WheelEvent) => {
  if (event.deltaY === 0) {
    return
  }
  zoom.value = Math.max(0.5, Math.min(2, zoom.value * (event.deltaY < 0 ? 1.1 : 1 / 1.1)))
}

const selectionStart = ref<{ x: number; y: number; clientX: number; clientY: number } | null>(null)
const selectionEnd = ref<{ x: number; y: number } | null>(null)
const isSelecting = ref(false)
let suppressClick = false

const selectionStyle = computed(() => {
  const start = selectionStart.value
  const end = selectionEnd.value
  if (!start || !end) {
    return {}
  }
  return {
    left: `${Math.min(start.x, end.x)}px`,
    top: `${Math.min(start.y, end.y)}px`,
    width: `${Math.abs(end.x - start.x)}px`,
    height: `${Math.abs(end.y - start.y)}px`,
  }
})

const onMouseDown = (event: MouseEvent) => {
  if (event.button !== 0) {
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  selectionStart.value = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    clientX: event.clientX,
    clientY: event.clientY,
  }
  selectionEnd.value = { x: selectionStart.value.x, y: selectionStart.value.y }
}

const onPointerMove = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (target) {
    emit('pointer-move', target.x, target.y)
  }
}

const onMouseMove = (event: MouseEvent) => {
  const start = selectionStart.value
  if (!start) {
    return
  }
  const rect = (svgRef.value?.parentElement as HTMLElement).getBoundingClientRect()
  selectionEnd.value = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  if (Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 6) {
    isSelecting.value = true
  }
}

const onMouseUp = (event: MouseEvent) => {
  const start = selectionStart.value
  if (!start) {
    return
  }
  if (isSelecting.value) {
    const matrix = svgRef.value?.getScreenCTM()
    if (matrix) {
      const inverse = matrix.inverse()
      const first = new DOMPoint(start.clientX, start.clientY).matrixTransform(inverse)
      const last = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse)
      emit(
        'select-area',
        Math.min(first.x, last.x),
        Math.min(first.y, last.y),
        Math.max(first.x, last.x),
        Math.max(first.y, last.y),
        event.shiftKey,
      )
    }
    suppressClick = true
    window.setTimeout(() => (suppressClick = false), 0)
  }
  selectionStart.value = null
  isSelecting.value = false
}

const onClickCapture = (event: MouseEvent) => {
  if (!suppressClick) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  suppressClick = false
}

const pressedKeys = new Set<string>()
const cameraKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
let animationFrame = 0
let previousTime = 0

const onKeyDown = (event: KeyboardEvent) => {
  if (props.locked || !cameraKeys.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest('input, textarea, select, [contenteditable]')
  ) {
    return
  }

  event.preventDefault()
  pressedKeys.add(event.code)
}

const onKeyUp = (event: KeyboardEvent) => {
  pressedKeys.delete(event.code)
}

const clearKeys = () => {
  pressedKeys.clear()
}

const updateFrame = (time: number) => {
  // Clamp the delta to avoid a jump after an inactive tab.
  const delta = Math.max(0, Math.min((time - previousTime) / 1000, 0.05))
  previousTime = time
  if (props.locked) {
    clearKeys()
    animationFrame = requestAnimationFrame(updateFrame)
    return
  }
  const dx =
    Number(pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) -
    Number(pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft'))
  const dy =
    Number(pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) -
    Number(pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp'))
  const distance = (props.speed * delta) / (Math.hypot(dx, dy) || 1)

  cameraX.value = Math.max(
    -projectedWidth.value / 2,
    Math.min(projectedWidth.value / 2, cameraX.value + dx * distance),
  )
  cameraY.value = Math.max(
    -projectedHeight.value / 2,
    Math.min(projectedHeight.value / 2, cameraY.value + dy * distance),
  )
  emit('tick', delta)
  animationFrame = requestAnimationFrame(updateFrame)
}

onMounted(() => {
  if (viewport.value) {
    observer.observe(viewport.value)
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', clearKeys)
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
  previousTime = performance.now()
  animationFrame = requestAnimationFrame(updateFrame)
})

onUnmounted(() => {
  observer.disconnect()
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', clearKeys)
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
  cancelAnimationFrame(animationFrame)
  clearKeys()
  selectionStart.value = null
})
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.game-map {
  position: absolute;
  inset: 0 0 var(--lift);

  &__world {
    position: absolute;
    overflow: visible;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }

  &__selection-box {
    position: absolute;
    border: 1px solid ui.$color-selection;
    background: rgba(ui.$color-selection, 0.12);
    pointer-events: none;
  }

  &__ground {
    fill: url(#meadow);
    stroke: #b9cba5;
    stroke-width: 2;
  }

  &__grass {
    fill: url(#grass);
  }

  &__water {
    fill: url(#lake);
    stroke: #addaaf;
  }

  &__grid-line {
    stroke: #233d2942;
    stroke-width: 0.8;

    &--axis {
      stroke: ui.$color-axis;
      stroke-width: 2;
    }

    &--hidden {
      stroke: none;
    }
  }

  &__bridge-base {
    fill: #65412c;
  }

  &__bridge-plank {
    fill: #c59053;

    &--light {
      fill: #dbab69;
    }
  }

  &__bridge-edge {
    stroke: #794427;
    stroke-width: 5;
  }

  &__bridge-highlight {
    stroke: #efbd77;
    stroke-width: 2;
  }

  &__bridge-post {
    fill: #643a23;
  }

  &__bridge-cap {
    fill: #ffd28c;
  }

  &__axes {
    fill: ui.$color-axis;
    font-size: 13px;
  }

  &__fog-unknown {
    fill: ui.$color-fog-unknown;
    stroke: ui.$color-fog-unknown;
    stroke-width: 0.6;
  }

  &__fog-explored {
    fill: ui.$color-fog-explored;
    opacity: ui.$fog-opacity;
  }
}
</style>
