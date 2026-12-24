<template>
  <button
    class="hud-button frame shortcut mini-map-toggle"
    aria-label="Мини-карта"
    :aria-expanded="expanded"
    @click="() => (expanded = !expanded)"
  >
    <HudIcon class="shortcut__icon" name="map" />
  </button>
  <aside class="frame mini-map" :class="{ 'mini-map--expanded': expanded }">
    <header class="mini-map__header">
      <HudIcon class="mini-map__icon" name="map" />
      <h2 class="hud-title mini-map__title">{{ scenarioName }}</h2>
      <button
        class="hud-button hud-button--plain"
        @click="() => emit('reset')"
        title="Вернуть камеру в центр"
        aria-label="Вернуть камеру в центр"
      >
        <HudIcon class="mini-map__icon" name="target" />
      </button>
    </header>
    <svg
      class="mini-map__overview"
      :viewBox="viewBox"
      preserveAspectRatio="none"
      @pointerdown="(event) => pan(event)"
      @pointermove="(event) => drag(event)"
      role="img"
      aria-label="Мини-карта местности"
    >
      <g :transform="inverse">
        <path class="mini-map__water" :d="waterPath" />
      </g>
      <rect
        class="mini-map__bridge"
        v-for="bridge in world.map?.bridges"
        :key="bridge.y"
        :x="bridge.x - 2 * gridSize"
        :y="bridge.y - gridSize"
        :width="4 * gridSize"
        :height="2 * gridSize"
      />
      <g :transform="inverse" pointer-events="none">
        <path class="mini-map__fog-unknown" :d="fog[0]" />
        <path class="mini-map__fog-explored" :d="fog[1]" />
      </g>
      <g v-for="{ item: object, remembered } in objects" :key="object.id" :opacity="remembered ? 0.5 : 1">
        <circle
          class="mini-map__resource"
          v-if="object.kind === 'resource'"
          :cx="object.x"
          :cy="object.y"
          :r="dot * 0.6"
        />
        <rect
          class="mini-map__building"
          v-else
          :x="object.x - dot"
          :y="object.y - dot"
          :width="dot * 2"
          :height="dot * 2"
          :stroke-width="dot / 4"
          :fill="groupColor(object.group)"
        />
      </g>
      <circle
        class="mini-map__unit"
        :class="{ 'mini-map__unit--selected': unit.selected }"
        v-for="{ item: unit } in units"
        :key="unit.id"
        :cx="unit.x"
        :cy="unit.y"
        :r="dot * 0.7"
        :fill="groupColor(unit.group)"
        :stroke-width="dot / 5"
      />
      <polygon class="mini-map__camera" :points="visible" />
    </svg>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { groupColor } from '@/game/groups'
import { gridSize, screenToWorld, worldToScreen } from '@/game/map'
import type { MapEntity } from '@/game/vision'
import { useStore, useGameGetter } from '@/store/useStore'

import HudIcon from './HudIcon.vue'

const world = useGameGetter('world')
const waterPath = useGameGetter('waterPath')
const store = useStore()
const scenarioName = computed(() => store.state.game.scenario.name)
const props = defineProps<{
  entities: MapEntity[]
  fog: string[]
  x: number
  y: number
  width: number
  height: number
}>()
const emit = defineEmits<{ pan: [x: number, y: number]; reset: [] }>()
const objects = computed(() =>
  props.entities.filter((e): e is Extract<MapEntity, { kind: 'object' }> => e.kind === 'object'),
)
const units = computed(() =>
  props.entities.filter((e): e is Extract<MapEntity, { kind: 'unit' }> => e.kind === 'unit'),
)
const expanded = ref(false)
const viewBox = computed(() =>
  [-world.value.width / 2, -world.value.height / 2, world.value.width, world.value.height].join(' '),
)
const dot = computed(() => world.value.width / 60)
const a = screenToWorld(1, 0)
const b = screenToWorld(0, 1)
const inverse = `matrix(${a.x} ${a.y} ${b.x} ${b.y} 0 0)`
const visible = computed(() =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([dx, dy]) => {
      const corner = screenToWorld(props.x + (dx * props.width) / 2, props.y + (dy * props.height) / 2)
      return corner.x + ',' + corner.y
    })
    .join(' '),
)

const pan = (event: PointerEvent) => {
  const svg = event.currentTarget as SVGSVGElement
  if (event.button !== 0 && !svg.hasPointerCapture(event.pointerId)) {
    return
  }
  if (event.type === 'pointerdown') {
    svg.setPointerCapture(event.pointerId)
  }
  const rect = svg.getBoundingClientRect()
  const fraction = (n: number) => Math.min(1, Math.max(0, n)) - 0.5
  const p = worldToScreen(
    fraction((event.clientX - rect.left) / rect.width) * world.value.width,
    fraction((event.clientY - rect.top) / rect.height) * world.value.height,
  )
  emit('pan', p.x, p.y)
}

const drag = (event: PointerEvent) => {
  if ((event.currentTarget as SVGSVGElement).hasPointerCapture(event.pointerId)) {
    pan(event)
  }
}
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.mini-map,
.mini-map-toggle {
  position: absolute;
  bottom: var(--gutter);
  left: var(--gutter);
}

.mini-map-toggle {
  display: none;

  @media (max-width: ui.$minimap-collapse-width), (max-height: ui.$compact-height) {
    display: flex;
    bottom: var(--tray-top);
  }
}

.mini-map {
  width: var(--dock);
  height: var(--dock);
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 6px;
  padding: 8px 11px 11px;

  &__header {
    display: flex;
    align-items: center;
    gap: 7px;
    color: ui.$color-gold;
  }

  &__title {
    flex: 1;
    font-size: 16px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__icon {
    width: 18px;
  }

  &__overview {
    width: 100%;
    height: 100%;
    min-height: 0;
    touch-action: none;
    cursor: crosshair;
    border: 1px solid #857655;
    background-color: #52724e;
    background-image:
      linear-gradient(90deg, #d6dea015 1px, transparent 1px), linear-gradient(#d6dea015 1px, transparent 1px);
    background-size: 12.5% 12.5%;
    box-shadow: inset 0 0 18px #131c19b8;
  }

  &__water {
    fill: #579daf;
  }

  &__bridge {
    fill: #cfaa71;
  }

  &__fog-unknown {
    fill: ui.$color-fog-unknown;
  }

  &__fog-explored {
    fill: ui.$color-fog-explored;
    opacity: ui.$fog-opacity;
  }

  &__resource {
    fill: #ece1c7;
  }

  &__building {
    stroke: #1b2a25;
  }

  &__unit {
    stroke: #18222d;

    &--selected {
      stroke: #fff;
    }
  }

  &__camera {
    fill: #fff5c01a;
    stroke: #fff9dc;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }

  @media (max-width: ui.$minimap-collapse-width), (max-height: ui.$compact-height) {
    display: none;
    bottom: calc(var(--tray-top) + 45px);
    max-height: calc(100% - var(--tray-top) - 48px);

    &--expanded {
      display: grid;
    }
  }
}
</style>
