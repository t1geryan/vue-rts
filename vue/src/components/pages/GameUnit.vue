<template>
  <g v-if="unit.selected && queuePoints.length" class="queue" pointer-events="none">
    <polyline class="queue__line" :points="queueLine" />
    <g v-for="(point, index) in queuePoints" :key="index" :transform="`translate(${point.x} ${point.y})`">
      <ellipse class="queue__marker" rx="9" ry="5" />
      <text class="queue__number" y="3.5" text-anchor="middle">{{ index + 1 }}</text>
    </g>
  </g>
  <ellipse class="unit__destination"
    v-if="moveEvent"
    :cx="targetScreen.x"
    :cy="targetScreen.y"
    rx="7"
    ry="4"
    pointer-events="none"
  />
  <g
    class="unit"
    :transform="`translate(${unitScreen.x} ${unitScreen.y})`"
    role="button"
    :aria-label="unit.terrain === 'water' ? 'Лодка' : roleNames[unit.role]"
    :aria-pressed="unit.selected"
    tabindex="0"
    @click.stop="(event) => emit('select', event.shiftKey)"
    @contextmenu.stop.prevent="(event) => emit('target', event.shiftKey)"
    @keydown.enter.stop.prevent="(event) => emit('select', event.shiftKey)"
    @keydown.space.stop.prevent="(event) => emit('select', event.shiftKey)"
  >
    <ellipse class="unit__selection" v-if="unit.selected" rx="18" ry="9" />
    <g v-if="unit.selected" pointer-events="none" :transform="`rotate(${facingAngle(unit.facing)})`">
      <path class="unit__direction" d="M 22 0 L 16 -3 L 16 3 Z" />
    </g>
    <ellipse class="unit__shadow" rx="12" ry="4" pointer-events="none" />
    <circle class="unit__hit-area" cy="-10" :r="UNIT_RADIUS" />
    <GameModel
      :model="model"
      :view="unit.facing"
      :scale="0.86"
      :color="groupColor(unit.group)"
    />
    <g v-if="showHealth" pointer-events="none">
      <rect class="unit__health-track" x="-14" y="-42" width="28" height="6" rx="2" />
      <rect x="-13" y="-41" :width="26 * unit.health / unit.maxHealth" height="4" rx="1" :fill="groupColor(unit.group)" />
      <rect class="unit__health-gloss" x="-13" y="-41" width="26" height="4" rx="1" />
    </g>
    <g v-if="gatherElapsed != null" class="unit__gather-progress" pointer-events="none"
      role="progressbar" aria-label="Добыча одной единицы"
      :aria-valuenow="Math.round(gatherProgress * 100)">
      <rect class="unit__gather-track" x="-12" :y="gatherBarY" width="24" height="4" />
      <rect class="unit__gather-value" x="-12" :y="gatherBarY" :width="24 * gatherProgress" height="4" />
    </g>
  </g>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GameModel from './GameModel.vue'
import { roleNames, type Unit, type MoveEvent } from '@/game/Unit'
import { UNIT_RADIUS } from '@/game/occupancy'
import { worldToScreen } from '@/game/map'
import { groupColor } from '@/game/groups'
import { facingAngle } from '@/game/facing'
import { GATHER_INTERVAL } from '@/game/resources'

const props = defineProps<{ unit: Unit; health: boolean; moveEvent?: MoveEvent; queue?: MoveEvent[]; gatherElapsed?: number | null }>()
const emit = defineEmits<{ select: [additive: boolean]; target: [queue: boolean] }>()

const unitScreen = computed(() => worldToScreen(props.unit.x, props.unit.y))
const gatherProgress = computed(() => Math.min(1, (props.gatherElapsed ?? 0) / GATHER_INTERVAL))
const showHealth = computed(() => props.unit.selected || (props.health && props.unit.health < props.unit.maxHealth))
const gatherBarY = computed(() => showHealth.value ? -48 : -41)
const model = computed(() => {
  if (props.unit.terrain === 'water') {
    return 'boat'
  }
  if (props.unit.role === 'worker') {
    return props.unit.cargo ? 'worker-loaded' : 'worker'
  }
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
@use '../../assets/styles/variables' as palette;

.unit {
  &:focus:not(:focus-visible) {
    outline: none;
  }
}

.queue {
  &__line {
    fill: none;
    stroke: palette.$color-selection;
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }

  &__marker {
    fill: #243421;
    stroke: palette.$color-selection;
    stroke-width: 1.5;
  }

  &__number {
    fill: palette.$color-selection;
    font-size: 10px;
  }
}

.unit {
  &__destination {
    fill: none;
    stroke: palette.$color-selection;
    stroke-width: 2;
  }

  &__selection {
    fill: none;
    stroke: palette.$color-selection;
    stroke-width: 2;
  }

  &__direction {
    fill: palette.$color-selection;
  }

  &__shadow {
    fill: #19261e;
    opacity: 0.42;
  }

  &__hit-area {
    fill: transparent;
  }

  &__health-track {
    fill: palette.$color-health-track;
  }

  &__health-gloss {
    fill: url(#hp-gloss);
  }

  &__gather-track {
    fill: #303b31;
  }

  &__gather-value {
    fill: palette.$color-selection;
  }
}
</style>
