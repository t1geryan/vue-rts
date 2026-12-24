<template>
  <g
    class="building"
    :role="remembered ? 'img' : 'button'"
    :aria-label="buildingNames[object.kind]"
    :aria-pressed="selected"
    :tabindex="remembered ? undefined : 0"
    @click.stop="() => emit('select')"
    @contextmenu.stop.prevent="(event) => emit('target', event.shiftKey)"
    @keydown.enter.stop.prevent="() => emit('select')"
    @keydown.space.stop.prevent="() => emit('select')"
  >
    <polygon
      class="building__footprint"
      :class="{ 'building__footprint--selected': selected }"
      :points="points"
    />
    <GameModel
      :model="object.kind === 'building' ? 'barracks' : object.kind"
      :view="view"
      :x="center.x"
      :y="center.y"
      :scale="scale"
      :color="groupColor(object.group)"
    />
    <g
      v-if="!remembered && (health || selected)"
      class="map-health"
      pointer-events="none"
      :transform="`translate(${center.x - 30} ${labelY - 5})`"
    >
      <title v-if="!remembered">{{ object.health }}/{{ object.maxHealth }} HP</title>
      <rect class="map-health__track" width="60" height="7" rx="2" />
      <rect
        x="1"
        y="1"
        :width="(58 * object.health) / object.maxHealth"
        height="5"
        rx="1"
        :fill="groupColor(object.group)"
      />
      <rect class="map-health__gloss" x="1" y="1" width="58" height="5" rx="1" />
    </g>
    <g
      v-if="!remembered && object.kind === 'warehouse'"
      class="building__warehouse-stock"
      pointer-events="none"
      :transform="`translate(${center.x - stockWidth / 2} ${labelY + 4})`"
    >
      <rect class="building__stock-background" :width="stockWidth" height="19" rx="4" />
      <g v-for="(type, index) in resourceTypes" :key="type" :transform="`translate(${index * slotWidth} 0)`">
        <title>{{ resourceNames[type] }} · {{ object.stock[type] }}</title>
        <GameModel class="building__stock-icon" :model="type" :x="9" :y="14" :scale="0.4" />
        <text class="building__stock-label" x="19" y="13.5">{{ object.stock[type] }}</text>
      </g>
    </g>
  </g>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { BuildingView } from '@/game/facing'
import { groupColor } from '@/game/groups'
import { tileWidth, worldToScreen } from '@/game/map'
import { buildingNames, objectCorners, type Building } from '@/game/occupancy'
import { resourceNames, resourceTypes } from '@/game/resources'

import GameModel from './GameModel.vue'

const props = withDefaults(
  defineProps<{
    remembered?: boolean
    object: Building
    health: boolean
    selected?: boolean
    view?: BuildingView
  }>(),
  { view: '0' },
)
const emit = defineEmits<{ select: []; target: [queue: boolean] }>()
const corners = computed(() => objectCorners(props.object))
const points = computed(() => corners.value.map((point) => `${point.x},${point.y}`).join(' '))
const center = computed(() => worldToScreen(props.object.x, props.object.y))
const scale = computed(() => (props.object.size * tileWidth) / (props.object.kind === 'building' ? 84 : 82))
const roofHeight = { building: 55.05, warehouse: 41.1, market: 43.5 }
const labelY = computed(
  () =>
    center.value.y -
    roofHeight[props.object.kind] * scale.value -
    (props.object.kind === 'warehouse' ? 28 : 8),
)
const slotWidth = computed(() => {
  if (props.object.kind !== 'warehouse') {
    return 0
  }
  const maxAmount = Math.max(...Object.values(props.object.stock))
  return 19 + Math.max(2, String(maxAmount).length) * 6.5
})
const stockWidth = computed(() => slotWidth.value * resourceTypes.length)
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.building {
  &__stock-icon {
    filter: brightness(1.35);
  }

  &:focus:not(:focus-visible) {
    outline: none;
  }

  &__footprint {
    fill: #13282030;
    stroke-width: 3;
    stroke: none;

    &--selected {
      stroke: ui.$color-selection;
    }
  }

  &__stock-background {
    fill: #18271e;
    fill-opacity: 0.9;
  }

  &__stock-label {
    fill: ui.$color-selection;
    font-size: 11px;
  }
}
</style>
