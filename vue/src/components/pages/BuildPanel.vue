<template>
  <button class="build-panel__toggle frame hud-control hud-control--shortcut" aria-label="Строительство"
          :aria-expanded="expanded" @click="() => { expanded = !expanded }">
    <HudIcon class="hud-control__icon" name="build"/>
  </button>
  <section class="build-panel frame" :class="{ 'build-panel--expanded': expanded }" aria-label="Строительство">
    <h2 class="build-panel__title frame__title">
      <HudIcon class="frame__icon" name="build"/>
      Строительство
    </h2>
    <div class="build-panel__plans">
      <button v-for="plan in plans" :key="plan.label" class="hud-control hud-control--model"
              :class="{ 'hud-control--active': size === plan.size && kind === plan.kind }"
              :aria-label="plan.title" :title="plan.title" :disabled="!canAfford(stock, plan.cost)"
              @mouseenter="() => { hover = plan }" @mouseleave="() => { hover = null }"
              @focus="() => { hover = plan }" @blur="() => { hover = null }"
              @click="() => choose(plan)">
        <HudModel class="hud-control__model" :model="plan.kind === 'building' ? 'barracks' : plan.kind" :color="color"
                  :style="{ scale: plan.scale }"/>
        {{ plan.label }}
      </button>
    </div>
    <div v-if="hover" class="build-panel__cost frame">
      <b class="build-panel__name">{{ buildingNames[hover.kind] }} {{ hover.size }}×{{ hover.size }}</b>
      <span v-for="(n, resource) in hover.cost" :key="resource" class="build-panel__resource"
            :class="{ 'build-panel__resource--short': stock[resource] < n }">
        <HudModel class="build-panel__icon" :model="resource"/>{{ n }}
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {buildingCost, canAfford, describeCost} from '@/game/economy'
import {type Building, buildingNames, buildingSizes} from '@/game/occupancy'
import type {ResourceStock} from '@/game/resources'
import HudIcon from './HudIcon.vue'
import HudModel from './HudModel.vue'

defineProps<{ size: number | null; kind: Building['kind']; stock: ResourceStock; color: string }>()
const emit = defineEmits<{ build: [size: number, kind: Building['kind']] }>()
const BASE_ICON_SCALE = 0.62
const ICON_SCALE_PER_SIZE = 0.1

const makePlan = (size: number, kind: Building['kind']) => {
  const cost = buildingCost(size, kind)
  const label = kind === 'building' ? size + '×' + size : buildingNames[kind]
  const title = buildingNames[kind] + ' ' + size + '×' + size + ' · ' + describeCost(cost)
  const scale = kind === 'building' ? BASE_ICON_SCALE + size * ICON_SCALE_PER_SIZE : 1
  return {kind, size, label, title, cost, scale}
}
const plans = [
  ...buildingSizes.map(size => makePlan(size, 'building')),
  makePlan(2, 'warehouse'),
  makePlan(2, 'market'),
]
const hover = ref<ReturnType<typeof makePlan> | null>(null)
const expanded = ref(false)
const choose = (plan: ReturnType<typeof makePlan>) => {
  emit('build', plan.size, plan.kind)
  expanded.value = false
  hover.value = null
}
</script>

<style scoped lang="scss">
.build-panel {
  width: var(--build-size);
  height: var(--build-size);
  padding: 12px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 8px;

  &,
  &__toggle {
    position: absolute;
    bottom: var(--gutter);
    right: var(--gutter);
  }

  &__toggle {
    display: none;
  }

  &__title {
    font-size: 16px;
  }

  &__plans {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }

  &__cost,
  &__resource {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 12px;
  }

  &__cost {
    position: absolute;
    bottom: calc(100% + 10px);
    right: 0;
    white-space: nowrap;
    pointer-events: none;
    padding: 9px 13px;
    gap: 10px;
  }

  &__name {
    color: var(--gold);
  }

  &__icon {
    width: 22px;
    height: 22px;
  }

  &__resource {
    color: var(--muted);

    &--short {
      color: #ffa08a;
    }
  }

  @media (max-width: 760px), (max-height: 550px) {
    display: none;
    bottom: calc(var(--tray-top) + 45px);
    max-height: calc(100% - var(--tray-top) - 50px);
    overflow: auto;

    &--expanded {
      display: grid;
      grid-template-rows: auto minmax(125px, 1fr);
    }

    &__toggle {
      display: flex;
      bottom: var(--tray-top);
    }

    &__cost {
      display: none;
    }
  }
}
</style>
