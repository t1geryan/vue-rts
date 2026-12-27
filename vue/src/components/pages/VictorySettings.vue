<template>
  <div class="victory-settings">
    <label class="victory-settings__field">Условие победы
      <select v-model="rule.mode" class="hud-field">
        <option v-for="(label, mode) in modeNames" :key="mode" :value="mode">{{ label }}</option>
      </select>
    </label>
    <label v-if="rule.mode === 'economy'" class="victory-settings__field">Цель в золоте
      <input v-model.number="rule.goldTarget" class="victory-settings__target hud-field"
             type="number" min="1" step="1" required>
    </label>
    <p v-if="validRule(rule)">{{ objective(rule) }}</p>
    <p v-else>Укажите целую положительную цель в золоте.</p>
  </div>
</template>

<script setup lang="ts">
import {modeNames, objective, validRule, type VictoryRule} from '@/game/victory'

const rule = defineModel<VictoryRule>({required: true})
</script>

<style scoped lang="scss">
.victory-settings {
  margin: .5rem 0;

  &__field {
    display: flex;
    align-items: center;
    gap: .5rem;
    margin-bottom: .4rem;
  }

  &__target {
    width: 7rem;
  }
}
</style>
