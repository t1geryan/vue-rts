<template>
  <div class="unit-orders">
    <h3 class="hud-title unit-orders__title">{{ mode ? prompts[mode] : 'Приказы' }}</h3>
    <div class="unit-orders__row">
      <button
        v-for="action in actions"
        :key="action"
        class="hud-button unit-orders__button"
        :class="{ 'hud-button--active': mode === action }"
        :title="commands[action]"
        :aria-label="commands[action]"
        @click="() => emit('order', action)"
      >
        <HudIcon :name="action === 'attack' ? 'swords' : action" />
      </button>
      <button
        class="hud-button unit-orders__button"
        title="Остановить"
        aria-label="Остановить"
        @click="() => emit('stop')"
      >
        <HudIcon name="stop" />
      </button>
      <button
        class="hud-button unit-orders__button unit-orders__button--danger"
        title="Самоуничтожение"
        aria-label="Самоуничтожение"
        @click="() => emit('destroy')"
      >
        <HudIcon name="skull" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { Unit } from '@/game/Unit'
import type { Order } from '@/store/gameUi'

import HudIcon from './HudIcon.vue'

const commands = { move: 'Идти', attack: 'Атаковать', gather: 'Добывать' }
const prompts = { move: 'Укажите точку', attack: 'Выберите врага', gather: 'Выберите ресурс' }
const props = defineProps<{ units: Unit[]; mode: Order | null }>()
const emit = defineEmits<{ order: [mode: Order]; stop: []; destroy: [] }>()

const actions = computed(() => {
  const list: Order[] = ['move']
  if (props.units.some((unit) => unit.role !== 'worker')) {
    list.push('attack')
  }
  if (props.units.some((unit) => unit.role === 'worker')) {
    list.push('gather')
  }
  return list
})
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;
.unit-orders {
  &__title {
    font-size: 16px;
    @media (max-width: 370px), (max-height: 680px) and (max-width: ui.$compact-width) {
      font-size: 13px;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 6px;
    @media (max-width: ui.$panel-wide) {
      gap: 4px;
    }
  }

  &__button {
    padding: 10px;
    color: ui.$color-gold;
    @media (max-width: ui.$panel-wide) {
      padding: 7px;
    }

    &--danger {
      color: #e3927c;
      border-color: #8d5b50;
    }
  }
}
</style>
