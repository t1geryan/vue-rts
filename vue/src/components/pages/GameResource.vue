<template>
  <g
    class="resource"
    :role="remembered ? 'img' : 'button'"
    :aria-label="resourceNames[node.resource]"
    :tabindex="remembered ? undefined : 0"
    @click.stop="() => emit('select')"
    @contextmenu.stop.prevent="() => emit('gather')"
    @keydown.enter.stop.prevent="() => emit('gather')"
    @keydown.space.stop.prevent="() => emit('gather')"
  >
    <title v-if="!remembered">{{ resourceNames[node.resource] }}: {{ node.remaining }}</title>
    <polygon class="resource__hit-area" :points="points" />
    <ellipse class="resource__shadow" :cx="center.x" :cy="center.y + 2" rx="18" ry="7" />
    <GameModel :model="node.resource" :x="center.x" :y="center.y" />
    <rect
      class="resource__label-background"
      v-if="!remembered"
      :x="center.x - labelWidth / 2"
      :y="center.y - 46"
      :width="labelWidth"
      height="14"
      rx="3"
      pointer-events="none"
    />
    <text
      class="resource__label"
      v-if="!remembered"
      pointer-events="none"
      :x="center.x"
      :y="center.y - 35"
      text-anchor="middle"
    >
      {{ node.remaining }}
    </text>
  </g>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { worldToScreen } from '@/game/map'
import { objectCorners, type ResourceNode } from '@/game/occupancy'
import { resourceNames } from '@/game/resources'

import GameModel from './GameModel.vue'

const props = defineProps<{ node: ResourceNode; remembered?: boolean }>()
const emit = defineEmits<{ gather: []; select: [] }>()
const labelWidth = computed(() => 10 + String(props.node.remaining).length * 7)
const center = computed(() => worldToScreen(props.node.x, props.node.y))
const points = computed(() =>
  objectCorners(props.node)
    .map((point) => `${point.x},${point.y}`)
    .join(' '),
)
</script>

<style scoped lang="scss">
.resource {
  &:focus:not(:focus-visible) {
    outline: none;
  }

  &__hit-area {
    fill: transparent;
  }

  &__shadow {
    fill: #132c27;
    opacity: 0.25;
  }

  &__label-background {
    fill: #15241dba;
  }

  &__label {
    fill: #fff;
    font-size: 11px;
  }
}
</style>
