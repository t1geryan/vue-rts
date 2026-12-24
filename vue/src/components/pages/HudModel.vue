<template>
  <svg :viewBox="viewBox" aria-hidden="true" class="hud-model">
    <GameModel :model="model" :color="color" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { modelBounds, type ModelId } from '@/assets/models'
import catalog from '@/assets/models/catalog.json'

import GameModel from './GameModel.vue'

const props = defineProps<{ model: ModelId; color?: string }>()
const viewBox = computed(() => {
  const category = catalog[props.model].category
  if (category === 'units') {
    return '-24 -41 48 51'
  }
  if (category === 'buildings') {
    return '-46 -60 92 86'
  }
  return modelBounds(props.model).join(' ')
})
</script>

<style scoped lang="scss">
:where(.hud-model) {
  display: block;
  filter: drop-shadow(0 3px 2px #0c0f13a8);
}
</style>
