<template>
  <g
      class="game-object"
      :role="remembered ? 'img' : 'button'"
      :aria-label="buildingNames[object.kind]"
      :aria-pressed="selected"
      :tabindex="remembered ? undefined : 0"
      @click.stop="() => emit('select')"
      @contextmenu.stop.prevent="(e) => emit('target', e.shiftKey)"
      @keydown.enter.stop.prevent="() => emit('select')"
      @keydown.space.stop.prevent="() => emit('select')"
  >
    <polygon
        :points="points"
        fill="#13282030"
        :stroke="selected ? '#ffe08a' : 'none'"
        stroke-width="3"
    />
    <GameModel
        :model="object.kind === 'building' ? 'barracks' : object.kind"
        :view="view"
        :x="center.x"
        :y="center.y"
        :scale="scale"
        :color="groupColor(object.group)"
    />
    <g v-if="!remembered && (health || selected)" pointer-events="none"
       :transform="`translate(${center.x - 30} ${labelY - 5})`">
      <title v-if="!remembered">{{ object.health }}/{{ object.maxHealth }} HP</title>
      <rect width="60" height="7" rx="2" fill="#1e2426"/>
      <rect x="1" y="1" :width="58 * object.health / object.maxHealth" height="5" rx="1"
            :fill="groupColor(object.group)"/>
      <rect x="1" y="1" width="58" height="5" rx="1" fill="url(#hp-gloss)"/>
    </g>
    <g v-if="!remembered && object.kind === 'warehouse'" class="game-object__stock" pointer-events="none"
       :transform="`translate(${center.x - stockWidth / 2} ${labelY + 4})`">
      <rect :width="stockWidth" height="19" rx="4" fill="#18271e" fill-opacity="0.9"/>
      <g v-for="(type, index) in resourceTypes" :key="type" :transform="`translate(${index * slotWidth} 0)`">
        <title>{{ resourceNames[type] }} · {{ object.stock[type] }}</title>
        <GameModel class="game-object__resource" :model="type" :x="9" :y="14" :scale="0.4"/>
        <text :x="STOCK_TEXT_X" y="13.5" font-size="11" fill="#ffe08a">{{ object.stock[type] }}</text>
      </g>
    </g>
  </g>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import GameModel from './GameModel.vue'
import {type Building, buildingNames, objectCorners} from '@/game/occupancy'
import {resourceNames, resourceTypes} from '@/game/resources'
import {groupColor} from '@/game/groups'
import {tileWidth, worldToScreen} from '@/game/map'
import type {BuildingView} from '@/game/facing'

const props = withDefaults(defineProps<{
  remembered?: boolean
  object: Building
  health: boolean
  selected?: boolean
  view?: BuildingView
}>(), {view: '0'})
const emit = defineEmits<{ select: []; target: [queue: boolean] }>()
const corners = computed(() => objectCorners(props.object))
const points = computed(() => corners.value.map(point => `${point.x},${point.y}`).join(' '))
const center = computed(() => worldToScreen(props.object.x, props.object.y))
const modelSizes = {
  building: {width: 84, roofHeight: 55.05, labelGap: 8},
  warehouse: {width: 82, roofHeight: 41.1, labelGap: 28},
  market: {width: 82, roofHeight: 43.5, labelGap: 8},
}
const model = computed(() => modelSizes[props.object.kind])
const scale = computed(() => props.object.size * tileWidth / model.value.width)
const labelY = computed(() => center.value.y - model.value.roofHeight * scale.value - model.value.labelGap)

const STOCK_TEXT_X = 19
const MIN_STOCK_DIGITS = 2
const DIGIT_WIDTH = 6.5
const slotWidth = computed(() => {
  if (props.object.kind !== 'warehouse') return 0
  const maxAmount = Math.max(...Object.values(props.object.stock))
  return STOCK_TEXT_X + Math.max(MIN_STOCK_DIGITS, String(maxAmount).length) * DIGIT_WIDTH
})
const stockWidth = computed(() => slotWidth.value * resourceTypes.length)
</script>

<style scoped lang="scss">
.game-object {
  &__resource {
    filter: brightness(1.35);
  }

  &:focus:not(:focus-visible) {
    outline: none;
  }
}
</style>
