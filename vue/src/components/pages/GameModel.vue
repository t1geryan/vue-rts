<template>
  <use
    :href="href"
    :x="x + bounds[0] * scale"
    :y="y + bounds[1] * scale"
    :width="bounds[2] * scale"
    :height="bounds[3] * scale"
    :style="{ color }"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { modelBounds, modelHref, type ModelId } from '@/assets/models'

const props = withDefaults(
  defineProps<{
    model: ModelId
    view?: string
    x?: number
    y?: number
    scale?: number
    color?: string
  }>(),
  { x: 0, y: 0, scale: 1 },
)

const bounds = computed(() => modelBounds(props.model))
const href = computed(() => modelHref(props.model, props.view))
</script>
