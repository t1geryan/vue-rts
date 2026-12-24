<template>
  <section class="session-slots" aria-label="Сохранения партии">
    <label class="session-slots__label">
      Сохранения партии
      <select class="hud-field session-slots__select" v-model.number="slot">
        <option v-for="(label, index) in labels" :key="index" :value="index + 1">
          Слот {{ index + 1 }} · {{ label ?? 'Пусто' }}
        </option>
      </select>
    </label>
    <button class="hud-button" type="button" @click="() => save()">Сохранить партию</button>
    <button class="hud-button" type="button" :disabled="!labels[slot - 1]" @click="() => load()">
      Загрузить партию
    </button>
    <span role="status">{{ message }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import type { Camera } from '@/game/session'
import { useStore } from '@/store/useStore'

const props = defineProps<{ camera: () => Camera }>()
const emit = defineEmits<{ loaded: [] }>()
const store = useStore()
const slot = ref(1)
const labels = computed(() => store.state.sessions.labels)
const message = ref('')
const refresh = () => store.dispatch('sessions/refresh')

const save = () => {
  const id = slot.value
  return refresh().then(() => {
    if (labels.value[id - 1] && !window.confirm('Перезаписать слот ' + id + '?')) {
      return
    }
    return store.dispatch('sessions/save', { slot: id, camera: props.camera() }).then((ok) => {
      message.value = ok
        ? 'Партия сохранена в слот ' + id + '.'
        : 'Не удалось сохранить партию. Проверьте доступ и свободное место в хранилище браузера.'
    })
  })
}
const load = () =>
  store.dispatch('sessions/load', slot.value).then((status) => {
    if (status === 'loaded') {
      emit('loaded')
      return
    }
    message.value = status === 'empty' ? 'Слот пуст.' : 'Не удалось загрузить сохранение.'
  })
refresh()
onMounted(() => window.addEventListener('storage', refresh))
onUnmounted(() => window.removeEventListener('storage', refresh))
</script>

<style scoped lang="scss">
.session-slots {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin: 1rem 0;

  &__label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  &__select {
    max-width: 100%;
  }
}
</style>
