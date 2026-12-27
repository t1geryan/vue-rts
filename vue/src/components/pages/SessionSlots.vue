<template>
  <section class="session-slots" aria-label="Сохранения партии">
    <label class="session-slots__field">Сохранения партии
      <select v-model.number="slot" class="session-slots__select hud-field">
        <option v-for="(label, index) in labels" :key="index" :value="index + 1">
          Слот {{ index + 1 }} · {{ label ?? 'Пусто' }}
        </option>
      </select>
    </label>
    <button type="button" class="hud-control" @click="() => save()">Сохранить партию</button>
    <button type="button" class="hud-control" :disabled="!labels[slot - 1]" @click="() => load()">
      Загрузить партию
    </button>
    <span role="status">{{ message }}</span>
  </section>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, ref} from 'vue'
import {useStore} from 'vuex'
import {type Camera, readSession, restoreSession, saveSession} from '@/game/session'

const props = defineProps<{ camera: () => Camera }>()
const emit = defineEmits<{ loaded: [camera: Camera] }>()
const store = useStore()
const slotIds = [1, 2, 3]
const slot = ref(slotIds[0])
const labels = ref<(string | null)[]>([])
const message = ref('')

const refresh = () => {
  labels.value = slotIds.map(id => {
    try {
      const save = readSession(id)
      return save ? save.game.scenario.name + ' · ' + new Date(save.savedAt).toLocaleString('ru-RU') : null
    } catch {
      return 'Недоступно'
    }
  })
}

const save = () => {
  refresh()
  if (labels.value[slot.value - 1] && !window.confirm('Перезаписать слот ' + slot.value + '?')) return
  try {
    saveSession(slot.value, store.state.game, store.state.commandQueue, props.camera())
    refresh()
    message.value = 'Партия сохранена в слот ' + slot.value + '.'
  } catch {
    message.value = 'Не удалось сохранить партию. Проверьте доступ и свободное место в хранилище браузера.'
  }
}

const load = () => {
  try {
    const saved = readSession(slot.value)
    if (!saved) {
      refresh()
      message.value = 'Слот пуст.'
      return
    }
    const session = restoreSession(saved)
    store.commit('restoreSession', session)
    emit('loaded', saved.camera)
    message.value = 'Загружен слот ' + slot.value + '.'
  } catch {
    message.value = 'Не удалось загрузить сохранение.'
  }
}

refresh()

onMounted(() => {
  window.addEventListener('storage', refresh)
})

onUnmounted(() => {
  window.removeEventListener('storage', refresh)
})
</script>

<style scoped lang="scss">
.session-slots {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .6rem;
  margin: 1rem 0;

  &__field {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    align-items: center;
  }

  &__select {
    max-width: 100%;
  }
}
</style>
