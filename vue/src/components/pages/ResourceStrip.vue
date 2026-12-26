<template>
  <ul class="resource-strip">
    <li v-for="type in resourceTypes" :key="type" class="resource-strip__item" :title="resourceNames[type]"
        :aria-label="resourceNames[type] + ' ' + stock[type]">
      <svg v-if="type === 'forest'" class="hud-model resource-strip__icon" viewBox="0 0 36 36" aria-hidden="true">
        <g v-for="(offset, i) in ['1 12', '13 14', '6 4']" :key="i" :transform="'translate(' + offset + ')'">
          <path d="M1 11 14 2l6 2 2 7-13 9Z" fill="#89492c"/>
          <path d="M1 11 14 2l6 2-13 9Z" fill="#da9450"/>
          <path d="m8 15 13-9" stroke="#633221" stroke-width="1.5"/>
          <path d="m1 11 6 1 3 7-5 2-4-4Z" fill="#ffda91" stroke="#633221"/>
          <path d="m4 14 2 1 1 3-2-1Z" fill="#b7713a"/>
        </g>
      </svg>
      <HudModel v-else class="resource-strip__icon" :model="type"/>
      {{ stock[type] }}
    </li>
  </ul>
</template>

<script setup lang="ts">
import {resourceNames, type ResourceStock, resourceTypes} from '@/game/resources'
import HudModel from './HudModel.vue'

defineProps<{ stock: ResourceStock }>()
</script>

<style scoped lang="scss">
.resource-strip {
  display: flex;
  padding: 0;
  list-style: none;
  align-items: center;
  font-variant-numeric: tabular-nums;

  &__item {
    display: flex;
    align-items: center;
    gap: .28em;
    padding: 0 .58em;
    font-weight: 700;
    line-height: 1;
  }

  &__item + &__item {
    border-left: 1px solid var(--rule);
  }

  &__icon {
    width: 2em;
    height: 2em;
  }

  @container (max-width: 720px) {
    &--inventory {
      display: grid;
      grid-template-columns: 1fr 1fr;
      font-size: 12px;

      .resource-strip__item:nth-child(odd) {
        border-left: none;
      }
    }
  }
}
</style>
