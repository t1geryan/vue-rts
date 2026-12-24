<template>
  <button
    class="hud-button model-button selection-card"
    :title="title"
    :aria-label="title"
    @click="() => emit('select')"
  >
    <HudModel class="model-button__model" :model="model" :color="color" />
    <b class="selection-card__count">{{ count }}</b>
  </button>
</template>

<script setup lang="ts">
import type { ModelId } from '@/assets/models'

import HudModel from './HudModel.vue'

defineProps<{ title: string; model: ModelId; color: string; count: number }>()
const emit = defineEmits<{ select: [] }>()
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;
.selection-card {
  width: clamp(46px, 4.5vw, 72px);
  aspect-ratio: 1;
  &__count {
    position: absolute;
    bottom: 1px;
    right: 1px;
    background: #111821d9;
    padding: 0 5px;
    border-radius: 2px;
  }
  @media (min-width: ui.$compact-width + 1px) and (max-width: ui.$panel-narrow) {
    width: 43px;
  }
  @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
    width: clamp(35px, 9.7vw, 52px);
  }
}
</style>
