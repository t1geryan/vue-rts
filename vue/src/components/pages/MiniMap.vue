<template>
  <button class="mini-map__toggle frame hud-control hud-control--shortcut" aria-label="Мини-карта"
          :aria-expanded="expanded" @click="() => { expanded = !expanded }">
    <HudIcon class="hud-control__icon" name="map"/>
  </button>
  <aside class="mini-map frame" :class="{ 'mini-map--expanded': expanded }">
    <header class="mini-map__header">
      <HudIcon class="mini-map__icon" name="map"/>
      <h2 class="mini-map__title">{{ store.state.game.scenario.name }}</h2>
      <button class="hud-control hud-control--plain" @click="() => emit('reset')"
              title="Вернуть камеру в центр" aria-label="Вернуть камеру в центр">
        <HudIcon class="mini-map__icon" name="target"/>
      </button>
    </header>
    <svg class="mini-map__overview"
         :viewBox="[-world.width / 2, -world.height / 2, world.width, world.height].join(' ')"
         preserveAspectRatio="none" @pointerdown="(e) => pan(e)" @pointermove="(e) => drag(e)"
         role="img" aria-label="Мини-карта местности">
      <g :transform="inverse">
        <path :d="waterPath" fill="#579daf"/>
      </g>
      <rect v-for="bridge in activeMap?.bridges" :key="bridge.y"
            :x="bridge.x - BRIDGE_WIDTH / 2" :y="bridge.y - BRIDGE_HEIGHT / 2"
            :width="BRIDGE_WIDTH" :height="BRIDGE_HEIGHT" fill="#cfaa71"/>
      <g :transform="inverse" pointer-events="none">
        <path :d="fog[unknown]" fill="#1b2530"/>
        <path :d="fog[explored]" fill="#141e27" opacity=".58"/>
      </g>
      <g v-for="{ item: object, remembered } in objects" :key="object.id" :opacity="remembered ? .5 : 1">
        <circle v-if="object.kind === 'resource'" :cx="object.x" :cy="object.y" :r="dot * 0.6" fill="#ece1c7"/>
        <rect v-else :x="object.x - dot" :y="object.y - dot" :width="dot * 2" :height="dot * 2"
              stroke="#1b2a25" :stroke-width="dot / 4" :fill="groupColor(object.group)"/>
      </g>
      <circle v-for="{ item: unit } in units" :key="unit.id" :cx="unit.x" :cy="unit.y" :r="dot * .7"
              :fill="groupColor(unit.group)" :stroke="unit.selected ? '#fff' : '#18222d'" :stroke-width="dot / 5"/>
      <polygon :points="visible" fill="#fff5c01a" stroke="#fff9dc" stroke-width="1.5"
               vector-effect="non-scaling-stroke"/>
    </svg>
  </aside>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {useStore} from 'vuex'
import {explored, type MapEntity, unknown} from '@/game/vision'
import {activeMap, cornerOffsets, screenToWorld, world, worldToScreen} from '@/game/map'
import {BRIDGE_HEIGHT, BRIDGE_WIDTH, waterPath} from '@/game/terrain'
import {groupColor} from '@/game/groups'
import HudIcon from './HudIcon.vue'

const store = useStore()
const props = defineProps<{
  entities: MapEntity[];
  fog: string[];
  x: number;
  y: number;
  width: number;
  height: number
}>()
const emit = defineEmits<{ pan: [x: number, y: number]; reset: [] }>()
const objects = computed(() => props.entities.filter((e): e is Extract<MapEntity, {
  kind: 'object'
}> => e.kind === 'object'))
const units = computed(() => props.entities.filter((e): e is Extract<MapEntity, { kind: 'unit' }> => e.kind === 'unit'))
const expanded = ref(false)
const DOT_WIDTH_FRACTION = 1 / 60
const dot = computed(() => world.width * DOT_WIDTH_FRACTION)
const a = screenToWorld(1, 0)
const b = screenToWorld(0, 1)
const inverse = `matrix(${a.x} ${a.y} ${b.x} ${b.y} 0 0)`
const visible = computed(() => cornerOffsets.map(([dx, dy]) => {
  const corner = screenToWorld(props.x + dx * props.width / 2, props.y + dy * props.height / 2)
  return corner.x + ',' + corner.y
}).join(' '))

const pan = (event: PointerEvent) => {
  const svg = event.currentTarget as SVGSVGElement
  if (event.button !== 0 && !svg.hasPointerCapture(event.pointerId)) return
  if (event.type === 'pointerdown') svg.setPointerCapture(event.pointerId)
  const rect = svg.getBoundingClientRect()
  const fraction = (n: number) => Math.min(1, Math.max(0, n)) - 0.5
  const p = worldToScreen(fraction((event.clientX - rect.left) / rect.width) * world.width,
      fraction((event.clientY - rect.top) / rect.height) * world.height)
  emit('pan', p.x, p.y)
}
const drag = (event: PointerEvent) => {
  if ((event.currentTarget as SVGSVGElement).hasPointerCapture(event.pointerId)) pan(event)
}
</script>

<style scoped lang="scss">
.mini-map {
  width: var(--dock);
  height: var(--dock);
  padding: 8px 11px 11px;
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 6px;

  &,
  &__toggle {
    position: absolute;
    bottom: var(--gutter);
    left: var(--gutter);
  }

  &__toggle {
    display: none;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--gold);
  }

  &__title {
    font-size: 16px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    flex: 1;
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
    background-image: linear-gradient(90deg, #d6dea015 1px, transparent 1px),
      linear-gradient(#d6dea015 1px, transparent 1px);
    background-size: 12.5% 12.5%;
    box-shadow: inset 0 0 18px #131c19b8;
  }

  @media (max-width: 1050px), (max-height: 550px) {
    display: none;
    bottom: calc(var(--tray-top) + 45px);
    max-height: calc(100% - var(--tray-top) - 48px);

    &--expanded {
      display: grid;
    }

    &__toggle {
      display: flex;
      bottom: var(--tray-top);
    }
  }
}
</style>
