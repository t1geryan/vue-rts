<template>
  <g v-if="unit.selected && queuePoints.length" class="game-unit__queue" pointer-events="none">
    <polyline :points="queueLine" fill="none" stroke="#ffe08a" stroke-width="1.5" stroke-dasharray="6 4"/>
    <g v-for="(point, index) in queuePoints" :key="index" :transform="`translate(${point.x} ${point.y})`">
      <ellipse rx="9" ry="5" fill="#243421" stroke="#ffe08a" stroke-width="1.5"/>
      <text y="3.5" text-anchor="middle" fill="#ffe08a" font-size="10">{{ index + 1 }}</text>
    </g>
  </g>
  <ellipse
      v-if="moveEvent"
      :cx="targetScreen.x"
      :cy="targetScreen.y"
      rx="7"
      ry="4"
      fill="none"
      stroke="#ffe08a"
      stroke-width="2"
      pointer-events="none"
  />
  <g
      class="game-unit"
      :transform="`translate(${unitScreen.x} ${unitScreen.y})`"
      role="button"
      :aria-label="unit.terrain === 'water' ? 'Лодка' : roleNames[unit.role]"
      :aria-pressed="unit.selected"
      tabindex="0"
      @click.stop="(e) => emit('select', e.shiftKey)"
      @contextmenu.stop.prevent="(e) => emit('target', e.shiftKey)"
      @keydown.enter.stop.prevent="(e) => emit('select', e.shiftKey)"
      @keydown.space.stop.prevent="(e) => emit('select', e.shiftKey)"
  >
    <ellipse v-if="unit.selected" rx="18" ry="9" fill="none" stroke="#ffe08a" stroke-width="2"/>
    <g v-if="unit.selected" pointer-events="none" :transform="`rotate(${facingAngle(unit.facing)})`">
      <path d="M 22 0 L 16 -3 L 16 3 Z" fill="#ffe08a"/>
    </g>
    <ellipse rx="12" ry="4" fill="#19261e" opacity="0.42" pointer-events="none"/>
    <circle :cy="UNIT_CENTER_OFFSET_Y" :r="UNIT_RADIUS" fill="transparent"/>
    <GameModel
        :model="model"
        :view="unit.facing"
        :scale="0.86"
        :color="groupColor(unit.group)"
    />
    <g v-if="showHealth" pointer-events="none">
      <rect x="-14" y="-42" width="28" height="6" rx="2" fill="#1e2426"/>
      <rect x="-13" y="-41" :width="26 * unit.health / unit.maxHealth" height="4" rx="1"
            :fill="groupColor(unit.group)"/>
      <rect x="-13" y="-41" width="26" height="4" rx="1" fill="url(#hp-gloss)"/>
    </g>
    <g v-if="gatherElapsed != null" class="game-unit__progress" pointer-events="none"
       role="progressbar" aria-label="Добыча одной единицы"
       :aria-valuenow="Math.round(gatherProgress * 100)">
      <rect x="-12" :y="gatherBarY" width="24" height="4" fill="#303b31"/>
      <rect x="-12" :y="gatherBarY" :width="24 * gatherProgress" height="4" fill="#ffe08a"/>
    </g>
  </g>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import GameModel from './GameModel.vue'
import {type MoveEvent, roleNames, type Unit, UNIT_CENTER_OFFSET_Y} from '@/game/Unit'
import {UNIT_RADIUS} from '@/game/occupancy'
import {worldToScreen} from '@/game/map'
import {groupColor} from '@/game/groups'
import {facingAngle} from '@/game/facing'
import {GATHER_INTERVAL} from '@/game/resources'

const props = defineProps<{
  unit: Unit;
  health: boolean;
  moveEvent?: MoveEvent;
  queue?: MoveEvent[];
  gatherElapsed?: number | null
}>()
const emit = defineEmits<{ select: [additive: boolean]; target: [queue: boolean] }>()

const unitScreen = computed(() => worldToScreen(props.unit.x, props.unit.y))
const gatherProgress = computed(() => Math.min(1, (props.gatherElapsed ?? 0) / GATHER_INTERVAL))
const showHealth = computed(() => props.unit.selected || (props.health && props.unit.health < props.unit.maxHealth))
const GATHER_BAR_Y = -41
const HEALTH_BAR_SPACE = 7
const gatherBarY = computed(() => showHealth.value ? GATHER_BAR_Y - HEALTH_BAR_SPACE : GATHER_BAR_Y)
const model = computed(() => {
  if (props.unit.terrain === 'water') return 'boat'
  if (props.unit.role === 'worker') return props.unit.cargo ? 'worker-loaded' : 'worker'
  return props.unit.role === 'archer' ? 'archer' : 'guard'
})

const targetScreen = computed(() => worldToScreen(
    props.moveEvent?.x ?? props.unit.x,
    props.moveEvent?.y ?? props.unit.y,
))
const queuePoints = computed(() => (props.queue ?? []).map(move => worldToScreen(move.x, move.y)))
const queueLine = computed(() => [targetScreen.value, ...queuePoints.value]
    .map(point => `${point.x},${point.y}`).join(' '))
</script>

<style scoped lang="scss">
.game-unit {
  &:focus:not(:focus-visible) {
    outline: none;
  }
}
</style>
