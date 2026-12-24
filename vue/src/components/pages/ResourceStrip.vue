<template>
  <ul class="resource-strip">
    <li
      class="resource-strip__item"
      v-for="type in resourceTypes"
      :key="type"
      :title="resourceNames[type]"
      :aria-label="resourceNames[type] + ' ' + stock[type]"
    >
      <svg
        v-if="type === 'forest'"
        class="resource-strip__icon resource-strip__icon--wood"
        viewBox="0 0 36 36"
        aria-hidden="true"
      >
        <g v-for="(offset, i) in ['1 12', '13 14', '6 4']" :key="i" :transform="'translate(' + offset + ')'">
          <path d="M1 11 14 2l6 2 2 7-13 9Z" fill="#89492c" />
          <path d="M1 11 14 2l6 2-13 9Z" fill="#da9450" />
          <path d="m8 15 13-9" stroke="#633221" stroke-width="1.5" />
          <path d="m1 11 6 1 3 7-5 2-4-4Z" fill="#ffda91" stroke="#633221" />
          <path d="m4 14 2 1 1 3-2-1Z" fill="#b7713a" />
        </g>
      </svg>
      <HudModel class="resource-strip__icon" v-else :model="type" />
      {{ stock[type] }}
    </li>
  </ul>
</template>

<script setup lang="ts">
import { resourceNames, resourceTypes, type ResourceStock } from '@/game/resources'

import HudModel from './HudModel.vue'

defineProps<{ stock: ResourceStock }>()
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.resource-strip {
  display: flex;
  align-items: center;
  padding: 0;
  list-style: none;
  font-variant-numeric: tabular-nums;

  &__item {
    display: flex;
    align-items: center;
    gap: 0.28em;
    padding: 0 0.58em;
    font-weight: 700;
    line-height: 1;

    & + & {
      border-left: ui.$rule;
    }
  }

  @container (max-width: 720px) {
    &--inventory {
      display: grid;
      grid-template-columns: 1fr 1fr;
      font-size: 12px;
    }

    &--inventory &__item:nth-child(odd) {
      border-left: none;
    }
  }

  &__icon {
    width: 2em;
    height: 2em;

    &--wood {
      display: block;
      filter: drop-shadow(0 3px 2px #0c0f13a8);
    }
  }
}
</style>
