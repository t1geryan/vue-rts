<template>
  <GameDialog title="Дипломатия" @close="emit('close')">
    <label>Играть за
      <select :value="player" @change="emit('player-group', Number(($event.target as HTMLSelectElement).value))">
        <option v-for="group in groups" :key="group" :value="group">{{ groupName(group) }}</option>
      </select>
    </label>
    <p v-if="!others.length">Других наций на карте нет.</p>
    <ul>
      <li v-for="group in others" :key="group">
        <NationCrest :group="group"/>
        <div>{{ groupName(group) }} <small>Сила {{ nationStrength(game, group) }}</small></div>
        <button :disabled="allied(group)" :class="{ active: allied(group) }"
                @click="store.commit('game/proposeAlliance', group)">Союз
        </button>
        <button :disabled="!allied(group)" :class="{ active: !allied(group) }"
                @click="store.commit('game/declareRivalry', group)">Соперничество
        </button>
      </li>
    </ul>
    <p role="status">{{ game.diplomacyReply }}</p>
    <h3>Альянсы</h3>
    <p v-if="!alliances.length">Союзов нет. Все нации враждуют друг с другом.</p>
    <p v-for="members in alliances" :key="members.join()">{{ members.map(groupName).join(' · ') }}</p>
    <p v-if="alliances.length && loners.length">Без союзников — {{ loners.map(groupName).join(', ') }}</p>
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
label, li {
  display: flex;
  align-items: center;
  gap: 10px;
}

select {
  flex: 1;
}

ul {
  padding: 0;
  margin-top: 16px;
}

li {
  padding: 8px 0;
  border-top: 1px solid var(--rule);
  flex-wrap: wrap;

  div {
    flex: 1;
  }

  small {
    display: block;
  }

  button.active:disabled {
    opacity: 1;
    cursor: default;
  }
}

h3 {
  margin-top: 18px;
}

p {
  margin-top: 8px;
  color: var(--muted);
}

[role="status"] {
  color: var(--gold);
}
</style>
