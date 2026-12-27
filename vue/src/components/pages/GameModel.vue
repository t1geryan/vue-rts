<template>
  <use
      :href="href"
      :x="x + bounds.x * scale"
      :y="y + bounds.y * scale"
      :width="bounds.width * scale"
      :height="bounds.height * scale"
      :style="{ color }"
      aria-hidden="true"
  />
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {modelBounds, modelHref, type ModelId} from '@/assets/models'

const props = withDefaults(defineProps<{
  model: ModelId
  view?: string
  x?: number
  y?: number
  scale?: number
  color?: string
}>(), {x: 0, y: 0, scale: 1})

const bounds = computed(() => {
  const [x, y, width, height] = modelBounds(props.model)
  return {x, y, width, height}
})
const href = computed(() => modelHref(props.model, props.view))
</script>
