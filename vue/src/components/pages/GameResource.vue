<template>
  <g
      class="game-resource"
      :role="remembered ? 'img' : 'button'"
      :aria-label="resourceNames[node.resource]"
      :tabindex="remembered ? undefined : 0"
      @click.stop="() => emit('select')"
      @contextmenu.stop.prevent="() => emit('gather')"
      @keydown.enter.stop.prevent="() => emit('gather')"
      @keydown.space.stop.prevent="() => emit('gather')"
  >
    <title v-if="!remembered">{{ resourceNames[node.resource] }}: {{ node.remaining }}</title>
    <polygon :points="points" fill="transparent"/>
    <ellipse :cx="center.x" :cy="center.y + 2" rx="18" ry="7" fill="#132c27" opacity="0.25"/>
    <GameModel :model="node.resource" :x="center.x" :y="center.y"/>
    <rect v-if="!remembered" :x="center.x - labelWidth / 2" :y="center.y - 46" :width="labelWidth" height="14" rx="3"
          fill="#15241dba" pointer-events="none"/>
    <text v-if="!remembered" pointer-events="none" :x="center.x" :y="center.y - 35" text-anchor="middle" fill="#fff"
          font-size="11">
      {{ node.remaining }}
    </text>
  </g>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import GameModel from './GameModel.vue'
import {objectCorners, type ResourceNode} from '@/game/occupancy'
import {worldToScreen} from '@/game/map'
import {resourceNames} from '@/game/resources'

const props = defineProps<{ node: ResourceNode; remembered?: boolean }>()
const emit = defineEmits<{ gather: []; select: [] }>()
const LABEL_PADDING = 5
const DIGIT_WIDTH = 7
const labelWidth = computed(() => 2 * LABEL_PADDING + String(props.node.remaining).length * DIGIT_WIDTH)
const center = computed(() => worldToScreen(props.node.x, props.node.y))
const points = computed(() => objectCorners(props.node).map(point => `${point.x},${point.y}`).join(' '))
</script>

<style scoped lang="scss">
.game-resource {
  &:focus:not(:focus-visible) {
    outline: none;
  }
}
</style>
