<template>
  <aside class="diplomacy-hud frame" :class="{ 'diplomacy-hud--collapsed': !expanded }" aria-label="Нации">
    <button class="diplomacy-hud__toggle hud-control hud-control--plain frame__title"
            :aria-expanded="expanded" @click="() => { expanded = !expanded }">
      <HudIcon class="frame__icon" name="flag"/>
      Нации
      <HudIcon class="diplomacy-hud__chevron frame__icon" name="down"/>
    </button>
    <template v-if="expanded">
      <ul class="diplomacy-hud__list">
        <li v-for="group in groups" :key="group" class="diplomacy-hud__nation"
            :class="{ 'diplomacy-hud__nation--own': group === game.playerGroup }">
          <NationCrest class="diplomacy-hud__crest" :group="group"/>
          <span class="diplomacy-hud__name">{{ groupName(group) }}</span>
          <small v-if="!living.includes(group)" class="diplomacy-hud__status">Выбыла</small>
          <small v-else-if="group === game.playerGroup"
                 class="diplomacy-hud__status diplomacy-hud__status--own">Вы</small>
          <small v-else-if="isAllied(game.alliances, game.playerGroup, group)"
                 class="diplomacy-hud__status diplomacy-hud__status--ally">Союз</small>
          <small v-else class="diplomacy-hud__status diplomacy-hud__status--enemy">Враг</small>
          <b class="diplomacy-hud__strength" title="Сила нации">{{ nationStrength(game, group) }}</b>
        </li>
      </ul>
      <button class="diplomacy-hud__open hud-control" @click="() => emit('open')">
        <HudIcon name="politics"/>
        Дипломатия
        <HudIcon class="diplomacy-hud__arrow" name="arrow"/>
      </button>
    </template>
  </aside>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {useStore} from 'vuex'
import {aliveGroups, isAllied, nationStrength} from '@/game/diplomacy'
import {groupName} from '@/game/groups'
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
.diplomacy-hud {
  position: absolute;
  top: var(--gutter);
  left: var(--gutter);
  width: 222px;
  max-height: calc(100% - var(--dock) - 48px);
  display: flex;
  flex-direction: column;
  padding: 10px 12px 12px;

  &__toggle {
    width: 100%;
    font: bold 17px var(--title);
    justify-content: flex-start;
  }

  &__chevron {
    margin-left: auto;
    width: 16px;
    transform: rotate(180deg);
  }

  &__open {
    margin-top: 8px;
    color: var(--gold);
    padding-block: 5px;
  }

  &__arrow {
    width: 14px;
  }

  &__list {
    padding: 0;
    overflow: auto;
    margin-top: 6px;
    border-top: 1px solid var(--rule);
  }

  &__nation {
    display: grid;
    grid-template-columns: 21px minmax(0, 1fr) 44px auto;
    align-items: center;
    gap: 7px;
    padding: 5px 2px;
    font-size: 13px;

    & + & {
      border-top: 1px solid #ffffff0f;
    }
  }

  &__crest {
    width: 19px;
    height: 23px;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__strength {
    text-align: right;
    min-width: 21px;
  }

  &__nation--own,
  &__status--own {
    color: var(--gold);
  }

  &__status--ally {
    color: var(--ally);
  }

  &__status--enemy {
    color: var(--enemy);
  }

  @media (max-width: 860px) {
    width: 194px;
    padding: 9px;

    &__nation {
      gap: 5px;
    }
  }

  &--collapsed {
    width: 135px;
    padding-block: 8px;

    .diplomacy-hud__chevron {
      transform: none;
    }
  }

  @media (max-width: 760px), (max-height: 550px) {
    max-height: calc(100% - 25px);
    z-index: 1;

    &--collapsed {
      padding: 6px 9px;
    }
  }
}
</style>
