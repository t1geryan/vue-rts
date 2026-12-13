<template>
  <aside class="frame nations" aria-label="Нации">
    <button class="plain frame-title" :aria-expanded="expanded" @click="() => expanded = !expanded">
      <HudIcon name="flag" /> Нации <HudIcon name="down" />
    </button>
    <template v-if="expanded">
      <ul>
        <li v-for="group in groups" :key="group" class="nations__nation" :class="{ 'nations__nation--own': group === game.playerGroup }">
          <NationCrest :group="group" />
          <span>{{ groupName(group) }}</span>
          <small v-if="!living.includes(group)">Выбыла</small>
          <small v-else-if="group === game.playerGroup" class="nations__you">Вы</small>
          <small v-else-if="isAllied(game.alliances, game.playerGroup, group)" class="nations__ally">Союз</small>
          <small v-else class="nations__enemy">Враг</small>
          <b title="Сила нации">{{ nationStrength(game, group) }}</b>
        </li>
      </ul>
      <button class="nations__politics" @click="() => emit('open')"><HudIcon name="politics" />Дипломатия <HudIcon name="arrow" /></button>
    </template>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore } from 'vuex'
import { aliveGroups, isAllied, nationStrength } from '@/game/diplomacy'
import { groupName } from '@/game/groups'
import NationCrest from './NationCrest.vue'
import HudIcon from './HudIcon.vue'

defineProps<{ groups: number[] }>()
const emit = defineEmits<{ open: [] }>()
const store = useStore()
const game = computed(() => store.state.game)
const living = computed(() => aliveGroups(game.value))
const expanded = ref(!window.matchMedia('(max-width: 760px), (max-height: 550px)').matches)
</script>

<style scoped lang="scss">
@use '../../assets/styles/variables' as palette;

.nations {
  position: absolute;
  top: var(--gutter);
  left: var(--gutter);
  width: 222px;
  max-height: calc(100% - var(--dock) - 48px);
  display: flex;
  flex-direction: column;
  padding: 10px 12px 12px;

  .frame-title {
    width: 100%;
    font: bold 17px var(--title);
    justify-content: flex-start;

    svg:last-child {
      margin-left: auto;
      width: 16px;
    }

    &[aria-expanded="true"] svg:last-child {
      transform: rotate(180deg);
    }
  }

  &:has([aria-expanded="false"]) {
    width: 135px;
    padding-block: 8px;
  }

  .nations__politics {
    margin-top: 8px;
    color: var(--gold);
    padding-block: 5px;

    svg:last-child {
      width: 14px;
    }
  }
}

ul {
  padding: 0;
  overflow: auto;
  margin-top: 6px;
  border-top: 1px solid var(--rule);
}

li {
  display: grid;
  grid-template-columns: 21px minmax(0, 1fr) 44px auto;
  align-items: center;
  gap: 7px;
  padding: 5px 2px;
  font-size: 13px;

  & + li {
    border-top: 1px solid #ffffff0f;
  }

  .crest {
    width: 19px;
    height: 23px;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  b {
    text-align: right;
    min-width: 21px;
  }

  &.nations__nation--own, .nations__you {
    color: var(--gold);
  }

  .nations__ally {
    color: palette.$color-ally;
  }

  .nations__enemy {
    color: palette.$color-enemy;
  }
}

@media (max-width: 860px) {
  .nations {
    width: 194px;
    padding: 9px;
  }

  li {
    gap: 5px;
  }
}

@media (max-width: 760px), (max-height: 550px) {
  .nations {
    max-height: calc(100% - 25px);
    z-index: 1;
  }

  .nations:has([aria-expanded="false"]) {
    padding: 6px 9px;
    width: 135px;
  }
}
</style>
