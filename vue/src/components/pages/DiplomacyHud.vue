<template>
  <aside class="frame nations" :class="{ 'nations--collapsed': !expanded }" aria-label="Нации">
    <button
      class="hud-button hud-button--plain hud-heading nations__toggle"
      :aria-expanded="expanded"
      @click="() => (expanded = !expanded)"
    >
      <HudIcon class="hud-heading__icon" name="flag" />
      Нации
      <HudIcon class="hud-heading__icon nations__chevron" name="down" />
    </button>
    <div v-if="expanded" class="frame frame--mobile-only nations__body">
      <ul class="nations__list">
        <li
          v-for="group in groups"
          :key="group"
          class="nations__nation"
          :class="{ 'nations__nation--own': group === game.playerGroup }"
        >
          <NationCrest class="nations__crest" :group="group" />
          <span class="nations__name">{{ groupName(group) }}</span>
          <small class="hud-note" v-if="!living.includes(group)">Выбыла</small>
          <small v-else-if="group === game.playerGroup" class="hud-note nations__you">Вы</small>
          <small v-else-if="isAllied(game.alliances, game.playerGroup, group)" class="hud-note nations__ally">
            Союз
          </small>
          <small v-else class="hud-note nations__enemy">Враг</small>
          <b class="nations__strength" title="Сила нации">{{ nationStrength(game, group) }}</b>
        </li>
      </ul>
      <button class="hud-button nations__politics" @click="() => emit('open')">
        <HudIcon name="politics" />
        Дипломатия
        <HudIcon class="nations__arrow" name="arrow" />
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'

import { isAllied, nationStrength } from '@/game/diplomacy'
import { groupName } from '@/game/groups'
import { useStore, useGameGetter } from '@/store/useStore'

import HudIcon from './HudIcon.vue'
import NationCrest from './NationCrest.vue'

const emit = defineEmits<{ open: [] }>()
const store = useStore()
const groups = useGameGetter('groups')
const game = computed(() => store.state.game)
const living = useGameGetter('living')
const compact = window.matchMedia('(max-width: 760px), (max-height: 550px)')
const expanded = ref(!compact.matches)
const syncLayout = () => {
  expanded.value = !compact.matches
}

compact.addEventListener('change', syncLayout)
onUnmounted(() => compact.removeEventListener('change', syncLayout))
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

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
    font: bold 17px ui.$title-font;
    justify-content: flex-start;
  }

  &__chevron {
    margin-left: auto;
    width: 16px;
    transform: rotate(180deg);
  }

  &--collapsed &__chevron {
    transform: none;
  }

  &__body {
    display: flex;
    flex-direction: column;
    min-height: 0;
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
  }

  &__nation--own,
  &__you {
    color: ui.$color-gold;
  }

  &__ally {
    color: ui.$color-ally;
  }

  &__enemy {
    color: ui.$color-enemy;
  }

  &__politics {
    margin-top: 8px;
    color: ui.$color-gold;
    padding-block: 5px;
  }

  &__arrow {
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

  @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
    max-height: calc(100% - 25px);
    z-index: 1;

    &--collapsed {
      padding: 6px 9px;
    }
  }

  @media (max-width: ui.$mobile-width) {
    width: 135px;
    padding: 6px 9px;

    &__body {
      position: absolute;
      top: 96px;
      left: 0;
      width: 194px;
      padding: 9px;
      max-height: calc(100dvh - 125px);
    }

    &__list {
      border-top: 0;
      margin-top: 0;
    }
  }
}
</style>
