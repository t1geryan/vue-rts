<template>
  <div class="victory-settings">
    <label class="victory-settings__label">Условие победы
      <select v-model="rule.mode">
        <option v-for="(label, mode) in modeNames" :key="mode" :value="mode">{{ label }}</option>
      </select>
    </label>
    <label class="victory-settings__label" v-if="rule.mode === 'economy'">Цель в золоте
      <input class="victory-settings__input" v-model.number="rule.goldTarget" type="number" min="1" step="1" required>
    </label>
    <p v-if="validRule(rule)">{{ objective(rule) }}</p>
    <p v-else>Укажите целую положительную цель в золоте.</p>
  </div>
</template>
<script setup lang="ts">
import { modeNames, validRule, objective, type VictoryRule } from '@/game/victory'

const rule = defineModel<VictoryRule>({ required: true })
</script>
<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.victory-settings {
  margin: 0.5rem 0;

  &__label {
    @include ui.row(0.5rem);
    margin-bottom: 0.4rem;
  }

  &__input {
    width: 7rem;
  }
}
</style>
