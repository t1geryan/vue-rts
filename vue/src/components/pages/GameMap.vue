<template>
  <div
      class="game-map"
      :data-cursor="cursor"
      ref="viewport"
      @mouseleave="() => emit('pointer-leave')"
      @mousemove="(e) => onPointerMove(e)"
      @mousedown="(e) => onMouseDown(e)"
      @click.capture="(e) => onClickCapture(e)"
      @click="(e) => onClick(e)"
      @contextmenu="(e) => e.preventDefault()"
      @wheel.prevent="(e) => onWheel(e)"
  >
    <svg
        ref="svgRef"
        class="game-map__world"
        :width="projectedWidth"
        :height="projectedHeight"
        :viewBox="`${cameraX - projectedWidth / (2 * zoom)} ${cameraY - projectedHeight / (2 * zoom)} ${projectedWidth / zoom} ${projectedHeight / zoom}`"
        role="group"
        aria-labelledby="field-title field-description"
        @contextmenu.prevent="(e) => onContextMenu(e)"
    >
      <title id="field-title">Координатная карта RTS</title>
      <desc id="field-description">
        Изометрическая карта с управлением камерой через WASD или стрелки. Начало координат в центре мира,
        X растёт вправо-вниз, Y — влево-вниз.
        Ромбовидная сетка отмечает шаг в {{ gridSize }} мировых единиц.
      </desc>

      <defs>
        <linearGradient id="hp-gloss" x2="0" y2="1">
          <stop stop-color="#fff" stop-opacity=".5"/>
          <stop offset=".48" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".52" stop-opacity=".12"/>
          <stop offset="1" stop-opacity=".32"/>
        </linearGradient>
        <linearGradient id="meadow" x2="0.5" y2="1">
          <stop stop-color="#476f4e"/>
          <stop offset=".46" stop-color="#799354"/>
          <stop offset="1" stop-color="#52794c"/>
        </linearGradient>
        <pattern id="grass" width="384" height="224" patternUnits="userSpaceOnUse">
          <path d="M0 64 96 16l64 32-32 48-64 8zM196 178l96-20 92 34-64 32H192z" fill="#c6cc62" opacity=".085"/>
          <path d="m140 118 96-36 80 38-105 34zM32 170l28-28 48 32-27 21zM245 5l28 12 77-8-30 53z" fill="#305f42"
                opacity=".11"/>
          <g v-for="([x, y, scale], i) in grass" :key="i" :transform="`translate(${x} ${y}) scale(${scale})`">
            <path d="M-7 0 0-3 9 0 0 2Z" fill="#3b623b" opacity=".34"/>
            <path d="M-4 0-8-6-2-2 0-9 2 0 7-5 4 0Z" fill="#486d36" opacity=".72"/>
            <path d="M-2 0 0-7 0 0 7-5 3 0Z" fill="#d0d66b" opacity=".63"/>
          </g>
          <path d="M44 76h3m86 110h4m-71-25h3m173-86h4m94 109h4M10 15h3m119 29h3m118 147h3" stroke="#e6df87"
                stroke-width="1.8" opacity=".48"/>
        </pattern>
        <pattern id="lake" width="128" height="64" patternUnits="userSpaceOnUse">
          <rect width="128" height="64" fill="#408b99"/>
          <path d="M0 0h64L0 32zm128 32L64 64h64z" fill="#43849a"/>
          <path d="M8 36q5-2 10 0t10 0m55-21q7-3 14 0t14 0M48 54h9m48-13h12M16 19h8" fill="none" stroke="#81ced0"
                stroke-width="1.5" opacity=".65"/>
        </pattern>
      </defs>
      <polygon :points="mapOutline" fill="url(#meadow)" stroke="#b9cba5" stroke-width="2"/>
      <polygon :points="mapOutline" fill="url(#grass)"/>
      <path :d="waterPath" fill="url(#lake)" stroke="#addaaf" :stroke-width="activeMap ? 0 : 4"/>
      <g v-if="grid || axes" pointer-events="none">
        <line v-for="(line, index) in gridLines" :key="index"
              :x1="line.start.x" :y1="line.start.y" :x2="line.end.x" :y2="line.end.y"
              :stroke="axes && line.isAxis ? '#fff3b7' : grid ? '#233d2942' : 'none'"
              :stroke-width="axes && line.isAxis ? 2 : 0.8"/>
      </g>
      <g v-for="bridge in bridges" :key="bridge.y" :transform="`translate(${bridge.x} ${bridge.y})`"
         class="game-map__bridge" pointer-events="none">
        <g transform="matrix(1 .5 -1 .5 0 0)">
          <rect x="-72" y="-32" width="144" height="64" fill="#65412c"/>
          <rect v-for="(x, index) in plankPositions" :key="x" :x="x" y="-31" width="8" height="60"
                :fill="(index + 1) % 3 ? '#c59053' : '#dbab69'"/>
          <path d="M-72 -28H72M-72 27H72" stroke="#794427" stroke-width="5"/>
          <path d="M-72 -30H72M-72 25H72" stroke="#efbd77" stroke-width="2"/>
        </g>
        <g v-for="[x, y] in [[-92, -18], [-36, -46], [36, 46], [92, 18]]" :key="x" :transform="`translate(${x} ${y})`">
          <rect x="-4" y="-10" width="8" height="12" fill="#643a23"/>
          <ellipse cy="-10" rx="4" ry="2" fill="#ffd28c"/>
        </g>
      </g>
      <g v-if="axes" fill="#fff3b7" font-size="13">
        <circle cx="0" cy="0" r="4"/>
        <text x="10" y="-12">(0, 0)</text>
        <text :x="xLabel.x" :y="xLabel.y" dx="8" dy="-8">+X</text>
        <text :x="yLabel.x" :y="yLabel.y" dx="-8" dy="-8" text-anchor="end">+Y</text>
      </g>

      <g class="game-map__fog" pointer-events="none">
        <path :d="fog[unknown]" fill="#1b2530" stroke="#1b2530" stroke-width=".6"/>
        <path :d="fog[explored]" fill="#141e27" opacity=".58"/>
      </g>
      <slot/>
    </svg>
    <div v-if="isSelecting" class="game-map__selection" :style="selectionStyle"/>
  </div>
  <MiniMap :entities="entities" :fog="fog" :x="cameraX" :y="cameraY" :width="width / zoom" :height="height / zoom"
           @pan="(x, y) => pan(x, y)" @reset="() => reset()"/>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue'
import {explored, type MapEntity, unknown} from '@/game/vision'
import MiniMap from './MiniMap.vue'
import {
  activeMap,
  gridLines,
  gridSize,
  mapOutline,
  projectedHeight,
  projectedWidth,
  screenToWorld,
  world,
  worldToScreen,
} from '@/game/map'
import {waterPath} from '@/game/terrain'

const props = defineProps<{
  entities: MapEntity[];
  fog: string[];
  startCenter: { x: number; y: number; zoom?: number };
  cursor: string;
  grid: boolean;
  axes: boolean;
  speed: number;
  locked: boolean
}>()
const PLANK_COUNT = 16
const PLANK_SPACING = 9
const plankPositions = Array.from({length: PLANK_COUNT}, (_, index) => (index - PLANK_COUNT / 2) * PLANK_SPACING)
const bridges = computed(() => activeMap.value?.bridges?.map(p => worldToScreen(p.x, p.y)))
const grass = [
  [15, 47, .9], [28, 54, .52], [82, 176, 1.1], [136, 166, .55], [116, 22, .58],
  [194, 80, .9], [259, 203, .8], [275, 198, .46], [310, 48, 1], [346, 144, .72],
  [48, 118, .55], [171, 130, .67], [228, 15, .55], [172, 206, .45], [290, 115, .45],
]

const emit = defineEmits<{
  tick: [delta: number]
  command: [x: number, y: number, queue: boolean]
  'background-click': [x: number, y: number, additive: boolean]
  'pointer-leave': []
  'pointer-move': [x: number, y: number]
  'select-area': [left: number, top: number, right: number, bottom: number, additive: boolean]
}>()

const AXIS_LABEL_DISTANCE = 4 * gridSize
const xLabel = worldToScreen(AXIS_LABEL_DISTANCE, 0)
const yLabel = worldToScreen(0, AXIS_LABEL_DISTANCE)

// The inverse SVG matrix accounts for the page position and the camera in viewBox.
const toWorld = (clientX: number, clientY: number) => {
  const matrix = svgRef.value?.getScreenCTM()
  if (!matrix) return null
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
  return screenToWorld(point.x, point.y)
}

const onClick = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (target) emit('background-click', target.x, target.y, event.shiftKey)
}

const onContextMenu = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (!target) return
  emit(
      'command',
      Math.max(-world.width / 2, Math.min(world.width / 2, target.x)),
      Math.max(-world.height / 2, Math.min(world.height / 2, target.y)),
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
const zoomLimits = {min: 0.5, max: 2, step: 1.1}
const initialView = {width: 1360, height: 450, hudHeight: 290, minZoom: 0.7, maxZoom: 1.35}

const initialZoom = () => {
  const scaleX = window.innerWidth / initialView.width
  const scaleY = (window.innerHeight - initialView.hudHeight) / initialView.height
  return Math.max(initialView.minZoom, Math.min(initialView.maxZoom, scaleX, scaleY))
}
const zoom = ref(props.startCenter.zoom ?? initialZoom())
defineExpose({camera: () => ({x: cameraX.value, y: cameraY.value, zoom: zoom.value})})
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
  if (event.deltaY === 0) return
  const factor = event.deltaY < 0 ? zoomLimits.step : 1 / zoomLimits.step
  zoom.value = Math.max(zoomLimits.min, Math.min(zoomLimits.max, zoom.value * factor))
}

const DRAG_THRESHOLD_PX = 6
const selectionStart = ref<{ x: number; y: number; clientX: number; clientY: number } | null>(null)
const selectionEnd = ref<{ x: number; y: number } | null>(null)
const isSelecting = ref(false)
let suppressClick = false

const selectionStyle = computed(() => {
  const start = selectionStart.value
  const end = selectionEnd.value
  if (!start || !end) return {}
  return {
    left: `${Math.min(start.x, end.x)}px`,
    top: `${Math.min(start.y, end.y)}px`,
    width: `${Math.abs(end.x - start.x)}px`,
    height: `${Math.abs(end.y - start.y)}px`,
  }
})

const onMouseDown = (event: MouseEvent) => {
  if (event.button !== 0) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  selectionStart.value = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    clientX: event.clientX,
    clientY: event.clientY,
  }
  selectionEnd.value = {x: selectionStart.value.x, y: selectionStart.value.y}
}

const onPointerMove = (event: MouseEvent) => {
  const target = toWorld(event.clientX, event.clientY)
  if (target) emit('pointer-move', target.x, target.y)
}

const onMouseMove = (event: MouseEvent) => {
  const start = selectionStart.value
  if (!start) return
  const rect = (svgRef.value?.parentElement as HTMLElement).getBoundingClientRect()
  selectionEnd.value = {x: event.clientX - rect.left, y: event.clientY - rect.top}
  if (Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > DRAG_THRESHOLD_PX) {
    isSelecting.value = true
  }
}

const onMouseUp = (event: MouseEvent) => {
  const start = selectionStart.value
  if (!start) return
  if (isSelecting.value) {
    const matrix = svgRef.value?.getScreenCTM()
    if (matrix) {
      const inverse = matrix.inverse()
      const first = new DOMPoint(start.clientX, start.clientY).matrixTransform(inverse)
      const last = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse)
      emit('select-area', Math.min(first.x, last.x), Math.min(first.y, last.y),
          Math.max(first.x, last.x), Math.max(first.y, last.y), event.shiftKey)
    }
    suppressClick = true
    window.setTimeout(() => suppressClick = false, 0)
  }
  selectionStart.value = null
  isSelecting.value = false
}

const onClickCapture = (event: MouseEvent) => {
  if (!suppressClick) return
  event.preventDefault()
  event.stopPropagation()
  suppressClick = false
}

const pressedKeys = new Set<string>()
const cameraKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
let animationFrame = 0
let previousTime = 0

const onKeyDown = (event: KeyboardEvent) => {
  if (props.locked || !cameraKeys.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return

  event.preventDefault()
  pressedKeys.add(event.code)
}

const onKeyUp = (event: KeyboardEvent) => {
  pressedKeys.delete(event.code)
}

const clearKeys = () => {
  pressedKeys.clear()
}

const MAX_FRAME_SECONDS = 0.05
const MS_PER_SECOND = 1000

const updateFrame = (time: number) => {
  // Clamp the delta to avoid a jump after an inactive tab.
  const delta = Math.max(0, Math.min((time - previousTime) / MS_PER_SECOND, MAX_FRAME_SECONDS))
  previousTime = time
  if (props.locked) {
    clearKeys()
    animationFrame = requestAnimationFrame(updateFrame)
    return
  }
  const dx = Number(pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight'))
      - Number(pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft'))
  const dy = Number(pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown'))
      - Number(pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp'))
  const distance = props.speed * delta / (Math.hypot(dx, dy) || 1)

  cameraX.value = Math.max(-projectedWidth.value / 2, Math.min(projectedWidth.value / 2, cameraX.value + dx * distance))
  cameraY.value = Math.max(-projectedHeight.value / 2, Math.min(projectedHeight.value / 2, cameraY.value + dy * distance))
  emit('tick', delta)
  animationFrame = requestAnimationFrame(updateFrame)
}

onMounted(() => {
  if (viewport.value) observer.observe(viewport.value)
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

  &__selection {
    position: absolute;
    border: 1px solid #ffe08a;
    background: rgba(255, 224, 138, 0.12);
    pointer-events: none;
  }
}
</style>
