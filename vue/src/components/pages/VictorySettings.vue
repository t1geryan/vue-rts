<template>
  <div class="victory-settings">
    <label class="victory-settings__label">
      Условие победы
      <select :class="{ 'hud-field': hud }" v-model="mode">
        <option v-for="(label, mode) in modeNames" :key="mode" :value="mode">{{ label }}</option>
      </select>
    </label>
    <label class="victory-settings__label" v-if="rule.mode === 'economy'">
      Цель в золоте
      <input
        :class="{ 'hud-field': hud }"
        class="victory-settings__input"
        v-model.number="goldTarget"
        type="number"
        min="1"
        step="1"
        required
      />
    </label>
    <p v-if="validRule(rule)">{{ objective(rule) }}</p>
    <p v-else>Укажите целую положительную цель в золоте.</p>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'

import { modeNames, validRule, objective, type VictoryRule } from '@/game/victory'

defineProps<{ hud?: boolean }>()
const rule = defineModel<VictoryRule>({ required: true })
const mode = computed({
  get: () => rule.value.mode,
  set: (mode: VictoryRule['mode']) => {
    rule.value = { ...rule.value, mode }
  },
})
const goldTarget = computed({
  get: () => rule.value.goldTarget,
  set: (goldTarget: number) => {
    rule.value = { ...rule.value, goldTarget }
  },
})
</script>
<style scoped lang="scss">
.victory-settings {
  margin: 0.5rem 0;

  &__label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.4rem;
  }

  &__input {
    width: 7rem;
  }
}
</style>
