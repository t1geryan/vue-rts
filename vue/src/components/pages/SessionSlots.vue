<template>
  <section class="session-slots" aria-label="Сохранения партии">
    <label class="session-slots__label">Сохранения партии
      <select class="hud-field hud-field--select session-slots__select" v-model.number="slot">
        <option v-for="(label, index) in labels" :key="index" :value="index + 1">
          Слот {{ index + 1 }} · {{ label ?? 'Пусто' }}
        </option>
      </select>
    </label>
    <button class="hud-button" type="button" @click="() => save()">Сохранить партию</button>
    <button class="hud-button" type="button" :disabled="!labels[slot - 1]" @click="() => load()">Загрузить партию</button>
    <span role="status">{{ message }}</span>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useStore } from 'vuex'
import type { Camera } from '@/game/session'

const props = defineProps<{ camera: () => Camera }>()
const emit = defineEmits<{ loaded: [camera: Camera] }>()
const store = useStore()
const slot = ref(1)
const labels = ref<(string | null)[]>([])
const message = ref('')

const refresh = () => Promise.resolve()
  .then(() => store.dispatch('sessionLabels'))
  .then((sessionLabels: (string | null)[]) => {
    labels.value = sessionLabels
  })

const save = () => {
  const id = slot.value
  return refresh()
    .then(() => {
      if (labels.value[id - 1] && !window.confirm('Перезаписать слот ' + id + '?')) {
        return
      }
      return Promise.resolve()
        .then(() => store.dispatch('saveSession', { slot: id, camera: props.camera() }))
        .then(() => refresh())
        .then(() => {
          message.value = 'Партия сохранена в слот ' + id + '.'
        })
    })
    .catch(() => {
      message.value = 'Не удалось сохранить партию. Проверьте доступ и свободное место в хранилище браузера.'
    })
}

const load = () => {
  const id = slot.value
  return Promise.resolve()
    .then(() => store.dispatch('readSession', id))
    .then(saved => {
      if (!saved) {
        return refresh().then(() => {
          message.value = 'Слот пуст.'
        })
      }
      const { camera, game, queue } = saved
      // The parent receives the restored camera before its queued vision watcher runs.
      const restored = store.dispatch('restoreSession', { game, queue })
      emit('loaded', camera)
      return restored.then(() => {
        message.value = 'Загружен слот ' + id + '.'
      })
    })
    .catch(() => {
      message.value = 'Не удалось загрузить сохранение.'
    })
}
refresh()
onMounted(() => window.addEventListener('storage', refresh))
onUnmounted(() => window.removeEventListener('storage', refresh))
</script>

<style scoped lang="scss">
.session-slots {
  margin: 1rem 0;

  &,
  &__label {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  &__label {
    gap: 0.5rem;
  }

  &__select {
    max-width: 100%;
  }
}
</style>
