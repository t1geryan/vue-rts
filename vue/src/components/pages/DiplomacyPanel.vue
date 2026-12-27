<template>
  <GameDialog class="diplomacy-panel" title="Дипломатия" @close="() => emit('close')">
    <label class="diplomacy-panel__player">Играть за
      <select class="diplomacy-panel__select hud-field" :value="player"
              @change="(e) => onPlayerChange(e)">
        <option v-for="group in groups" :key="group" :value="group">{{ groupName(group) }}</option>
      </select>
    </label>
    <p v-if="!others.length" class="diplomacy-panel__text">Других наций на карте нет.</p>
    <ul class="diplomacy-panel__list">
      <li v-for="group in others" :key="group" class="diplomacy-panel__nation">
        <NationCrest :group="group"/>
        <div class="diplomacy-panel__name">
          {{ groupName(group) }}
          <small class="diplomacy-panel__strength">Сила {{ nationStrength(game, group) }}</small>
        </div>
        <button class="diplomacy-panel__action hud-control" :disabled="allied(group)"
                :class="{ 'hud-control--active': allied(group) }"
                @click="() => store.commit('game/proposeAlliance', group)">Союз
        </button>
        <button class="diplomacy-panel__action hud-control" :disabled="!allied(group)"
                :class="{ 'hud-control--active': !allied(group) }"
                @click="() => store.commit('game/declareRivalry', group)">Соперничество
        </button>
      </li>
    </ul>
    <p class="diplomacy-panel__text diplomacy-panel__text--status" role="status">{{ game.diplomacyReply }}</p>
    <h3 class="diplomacy-panel__title">Альянсы</h3>
    <p v-if="!alliances.length" class="diplomacy-panel__text">Союзов нет. Все нации враждуют друг с другом.</p>
    <p v-for="members in alliances" :key="members.join()" class="diplomacy-panel__text">
      {{ members.map(groupName).join(' · ') }}
    </p>
    <p v-if="alliances.length && loners.length" class="diplomacy-panel__text">
      Без союзников — {{ loners.map(groupName).join(', ') }}
    </p>
  </GameDialog>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useStore} from 'vuex'
import {aliveGroups, blocOf, isAllied, nationStrength} from '@/game/diplomacy'
import {groupName} from '@/game/groups'
import NationCrest from './NationCrest.vue'
import GameDialog from './GameDialog.vue'

defineProps<{ groups: number[] }>()
const emit = defineEmits<{ close: []; 'player-group': [group: number] }>()
const store = useStore()
const game = computed(() => store.state.game)
const player = computed(() => game.value.playerGroup as number)
const onPlayerChange = (event: Event) => {
  const select = event.currentTarget as HTMLSelectElement
  emit('player-group', Number(select.value))
}

const nations = computed(() => aliveGroups(game.value))
const others = computed(() => nations.value.filter(group => group !== player.value))
const allied = (group: number) => isAllied(game.value.alliances, player.value, group)
const blocs = computed(() => nations.value
    .map(nation => blocOf(game.value, nation).sort((a, b) => a - b))
    .filter((members, index) => members[0] === nations.value[index]))
const alliances = computed(() => blocs.value.filter(members => members.length > 1))
const loners = computed(() => blocs.value.filter(members => members.length === 1).flat())
</script>

<style scoped lang="scss">
.diplomacy-panel {
  &__player,
  &__nation {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__select {
    flex: 1;
  }

  &__list {
    padding: 0;
    margin-top: 16px;
  }

  &__nation {
    padding: 8px 0;
    border-top: 1px solid var(--rule);
    flex-wrap: wrap;
  }

  &__name {
    flex: 1;
  }

  &__strength {
    display: block;
  }

  &__action:disabled {
    opacity: 1;
    cursor: default;
  }

  &__title {
    margin-top: 18px;
  }

  &__text {
    margin-top: 8px;
    color: var(--muted);

    &--status {
      color: var(--gold);
    }
  }
}
</style>
