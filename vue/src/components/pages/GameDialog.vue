<template>
  <dialog ref="dialog" class="frame" :aria-label="title" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <article>
      <header>
        <h2>{{ title }}</h2>
        <button class="plain" aria-label="Закрыть" @click="emit('close')">
          <HudIcon name="close"/>
        </button>
      </header>
      <slot/>
    </article>
  </dialog>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import HudIcon from './HudIcon.vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<style scoped lang="scss">
dialog {
  margin: auto;
  width: min(570px, 94vw);
  max-height: 90dvh;
  overflow: auto;
  padding: 0;

  &::backdrop {
    background: #10191db0;
    backdrop-filter: blur(3px);
  }
}

article {
  padding: clamp(16px, 3vw, 28px);
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--rule);
  padding-bottom: 14px;

  h2 {
    font-size: 25px;
  }
}
</style>
