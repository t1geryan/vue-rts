<template>
  <main class="example">
    Example STORE {{ count }}
    <RouterLink to="/">To Index</RouterLink>
    <input v-model="value" type="number" />
    <input v-model="timeout" type="number" />
    <button @click="() => inc()">+</button>
    <button @click="() => setValue()">SET</button>

    <div>
      <div v-for="i in list" :key="i">{{ i }}</div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { exampleStore as store } from '@/store/example'

const count = computed(() => store.state.count)
const list = computed(() => store.state.list)

const value = ref(1)
const timeout = ref(0)

const inc = () => store.dispatch('runIncrement', value.value)
const setValue = () =>
  store.dispatch('setCount', {
    value: value.value,
    timeout: timeout.value,
  })
</script>

<style scoped lang="scss">
.example {
  max-width: 1280px;
  margin: 0 auto;
  padding: 2rem;
}
</style>
