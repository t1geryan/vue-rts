<template>
  <aside class="hud-frame nations" :class="{ 'nations--collapsed': !expanded }" aria-label="Нации">
    <button class="hud-button hud-button--plain hud-frame__title nations__toggle" :aria-expanded="expanded" @click="() => expanded = !expanded">
      <HudIcon class="hud-frame__icon" name="flag" /> Нации <HudIcon class="hud-frame__icon nations__arrow" name="down" />
    </button>
    <template v-if="expanded">
      <ul class="nations__list">
        <li v-for="group in groups" :key="group" class="nations__nation" :class="{ 'nations__nation--own': group === game.playerGroup }">
          <NationCrest class="nations__crest" :group="group" />
          <span class="nations__name">{{ groupName(group) }}</span>
          <small class="hud-note" v-if="!living.includes(group)">Выбыла</small>
          <small v-else-if="group === game.playerGroup" class="hud-note nations__status nations__status--own">Вы</small>
          <small v-else-if="isAllied(game.alliances, game.playerGroup, group)" class="hud-note nations__status nations__status--ally">Союз</small>
          <small v-else class="hud-note nations__status nations__status--enemy">Враг</small>
          <b class="nations__strength" title="Сила нации">{{ nationStrength(game, group) }}</b>
        </li>
      </ul>
      <button class="hud-button nations__politics" @click="() => emit('open')"><HudIcon name="politics" />Дипломатия <HudIcon class="nations__next" name="arrow" /></button>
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
@use '@/assets/styles/variables' as ui;

.nations {
  position: absolute;
  top: var(--gutter);
  left: var(--gutter);
  display: flex;
  flex-direction: column;
  width: 222px;
  max-height: calc(100% - var(--dock) - 48px);
  padding: 10px 12px 12px;

  &__toggle {
    width: 100%;
    justify-content: flex-start;
    line-height: normal;
  }

  &__arrow {
    margin-left: auto;
    width: 16px;
    transform: rotate(180deg);
  }

  &--collapsed &__arrow {
    transform: none;
  }

  &__list {
    padding: 0;
    overflow: auto;
    margin-top: 6px;
    border-top: ui.$rule;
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
    font-weight: bold;
  }

  &__nation--own,
  &__status--own {
    color: ui.$gold;
  }

  &__status--ally {
    color: ui.$color-ally;
  }

  &__status--enemy {
    color: ui.$color-enemy;
  }

  &__politics {
    margin-top: 8px;
    color: ui.$gold;
    padding-block: 5px;
  }

  &__next {
    width: 14px;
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
  }

  @media #{ui.$compact-screen} {
    max-height: calc(100% - 25px);
    z-index: 1;

    &--collapsed {
      padding: 6px 9px;
    }
  }
}
</style>
