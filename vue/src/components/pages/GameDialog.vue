<template>
  <dialog
    ref="dialog"
    class="frame game-dialog"
    :aria-label="title"
    @cancel.prevent="() => emit('close')"
    @click.self="() => emit('close')"
  >
    <article class="game-dialog__content">
      <header class="game-dialog__header">
        <h2 class="hud-title game-dialog__title">{{ title }}</h2>
        <button class="hud-button hud-button--plain" aria-label="Закрыть" @click="() => emit('close')">
          <HudIcon name="close" />
        </button>
      </header>
      <slot />
    </article>
  </dialog>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

import HudIcon from './HudIcon.vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.game-dialog {
  margin: auto;
  width: min(570px, 94vw);
  max-height: 90dvh;
  overflow: auto;
  padding: 0;

  &::backdrop {
    background: #10191db0;
    backdrop-filter: blur(3px);
  }

  &__content {
    padding: clamp(16px, 3vw, 28px);
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    border-bottom: ui.$rule;
    padding-bottom: 14px;
  }

  &__title {
    font-size: 25px;
  }
}
</style>
