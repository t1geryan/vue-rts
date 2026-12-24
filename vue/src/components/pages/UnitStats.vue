<template>
  <div class="unit-stats">
    <dl class="unit-stats__list">
      <dt>Сила</dt>
      <dd class="unit-stats__value">{{ unit.power }}</dd>
      <dt>Скорость</dt>
      <dd class="unit-stats__value">{{ unit.speed }}</dd>
      <dt>Скорость атаки</dt>
      <dd class="unit-stats__value">{{ unit.attackSpeed }}</dd>
      <template v-if="unit.role === 'worker'">
        <dt>Груз</dt>
        <dd class="unit-stats__value">
          {{ unit.cargo ? stockAmount(unit.cargo) : 0 }}/{{ WORKER_CAPACITY }}
        </dd>
      </template>
      <template v-else>
        <dt>Дальность</dt>
        <dd class="unit-stats__value">{{ unit.attackRange }}</dd>
      </template>
    </dl>
    <ResourceStrip v-if="unit.cargo" class="unit-stats__cargo" :stock="unit.cargo" />
  </div>
</template>

<script setup lang="ts">
import { stockAmount, WORKER_CAPACITY } from '@/game/resources'
import type { Unit } from '@/game/Unit'

import ResourceStrip from './ResourceStrip.vue'

defineProps<{ unit: Unit }>()
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.unit-stats {
  &__list {
    display: grid;
    grid-template-columns: auto auto;
    column-gap: 16px;
    font-size: 13px;
    color: ui.$color-muted;
    @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
      font-size: 12px;
    }
  }

  &__value {
    color: ui.$color-ivory;
    text-align: right;
  }
  &__cargo {
    font-size: 11px;
    @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
      font-size: 9px;
    }
  }
}
</style>
