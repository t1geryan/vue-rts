<template>
  <GameDialog class="diplomacy-panel" title="Дипломатия" @close="() => emit('close')">
    <label class="diplomacy-panel__label">
      Играть за
      <select
        class="hud-field diplomacy-panel__select"
        :value="player"
        @change="
          (event) => store.dispatch('game/setPlayerGroup', Number((event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="group in groups" :key="group" :value="group">{{ groupName(group) }}</option>
      </select>
    </label>
    <p class="diplomacy-panel__text" v-if="!others.length">Других наций на карте нет.</p>
    <ul class="diplomacy-panel__nations">
      <li class="diplomacy-panel__nation" v-for="group in others" :key="group">
        <NationCrest :group="group" />
        <div class="diplomacy-panel__info">
          {{ groupName(group) }}
          <small class="hud-note diplomacy-panel__strength">Сила {{ nationStrength(game, group) }}</small>
        </div>
        <button
          :disabled="allied(group)"
          class="hud-button diplomacy-panel__action"
          :class="{ 'hud-button--active': allied(group) }"
          @click="() => proposeAlliance(group)"
        >
          Союз
        </button>
        <button
          :disabled="!allied(group)"
          class="hud-button diplomacy-panel__action"
          :class="{ 'hud-button--active': !allied(group) }"
          @click="() => declareRivalry(group)"
        >
          Соперничество
        </button>
      </li>
    </ul>
    <p class="diplomacy-panel__text diplomacy-panel__text--status" role="status">{{ game.diplomacyReply }}</p>
    <h3 class="hud-title diplomacy-panel__heading">Альянсы</h3>
    <p class="diplomacy-panel__text" v-if="!alliances.length">
      Союзов нет. Все нации враждуют друг с другом.
    </p>
    <p class="diplomacy-panel__text" v-for="members in alliances" :key="members.join()">
      {{ members.map(groupName).join(' · ') }}
    </p>
    <p class="diplomacy-panel__text" v-if="alliances.length && loners.length">
      Без союзников — {{ loners.map(groupName).join(', ') }}
    </p>
  </GameDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { isAllied, nationStrength } from '@/game/diplomacy'
import { groupName } from '@/game/groups'
import { useStore, useGameGetter } from '@/store/useStore'

import GameDialog from './GameDialog.vue'
import NationCrest from './NationCrest.vue'

const emit = defineEmits<{ close: [] }>()
const store = useStore()
const groups = useGameGetter('groups')
const game = computed(() => store.state.game)
const player = computed(() => game.value.playerGroup)
const nations = useGameGetter('living')
const others = computed(() => nations.value.filter((group) => group !== player.value))
const allied = (group: number) => isAllied(game.value.alliances, player.value, group)
const blocs = useGameGetter('blocs')
const alliances = computed(() => blocs.value.filter((members) => members.length > 1))
const loners = computed(() => blocs.value.filter((members) => members.length === 1).flat())

const proposeAlliance = (group: number) => store.dispatch('game/proposeAlliance', group)
const declareRivalry = (group: number) => store.dispatch('game/declareRivalry', group)
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.diplomacy-panel {
  &__label,
  &__nation {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__select {
    flex: 1;
  }

  &__nations {
    padding: 0;
    margin-top: 16px;
  }

  &__nation {
    padding: 8px 0;
    border-top: ui.$rule;
    flex-wrap: wrap;
  }

  &__info {
    flex: 1;
  }
  &__strength {
    display: block;
  }
  &__action:disabled {
    opacity: 1;
    cursor: default;
  }

  &__heading {
    margin-top: 18px;
  }

  &__text {
    margin-top: 8px;
    color: ui.$color-muted;

    &--status {
      color: ui.$color-gold;
    }
  }
}
</style>
