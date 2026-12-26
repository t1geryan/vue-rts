<template>
  <button class="hud-frame hud-button hud-button--shortcut construction-toggle" aria-label="Строительство" :aria-expanded="expanded" @click="() => expanded = !expanded">
    <HudIcon class="hud-button__shortcut-icon" name="build" />
  </button>
  <section class="hud-frame construction" :class="{ 'construction--expanded': expanded }" aria-label="Строительство">
    <h2 class="hud-frame__title construction__title"><HudIcon class="hud-frame__icon" name="build" />Строительство</h2>
    <div class="construction__plans">
      <button v-for="plan in plans" :key="plan.label" class="hud-button hud-button--model"
        :class="{ 'hud-button--active': size === plan.size && kind === plan.kind }"
        :aria-label="plan.title" :title="plan.title" :disabled="!canAfford(stock, plan.cost)"
        @mouseenter="() => hover = plan" @mouseleave="() => hover = null" @focus="() => hover = plan" @blur="() => hover = null"
        @click="() => choose(plan)">
        <HudModel class="hud-button__model" :model="plan.kind === 'building' ? 'barracks' : plan.kind" :color="color"
          :style="{ scale: plan.kind === 'building' ? 0.62 + plan.size * 0.1 : 1 }" />
        {{ plan.label }}
      </button>
    </div>
    <div v-if="hover" class="hud-frame construction__cost">
      <b class="construction__name">{{ buildingNames[hover.kind] }} {{ hover.size }}×{{ hover.size }}</b>
      <span v-for="(n, resource) in hover.cost" :key="resource" class="construction__cost-item" :class="{ 'construction__cost-item--short': stock[resource] < n }">
        <HudModel class="construction__resource" :model="resource" />{{ n }}
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { buildingCost, canAfford, describeCost } from '@/game/economy'
import { buildingNames, type Building } from '@/game/occupancy'
import type { ResourceStock } from '@/game/resources'
import HudIcon from './HudIcon.vue'
import HudModel from './HudModel.vue'

defineProps<{ size: number | null; kind: Building['kind']; stock: ResourceStock; color: string }>()
const emit = defineEmits<{ build: [size: number, kind: Building['kind']] }>()
const makePlan = (size: number, kind: Building['kind']) => {
  const cost = buildingCost(size, kind)
  const label = kind === 'building' ? size + '×' + size : buildingNames[kind]
  const title = buildingNames[kind] + ' ' + size + '×' + size + ' · ' + describeCost(cost)
  return { kind, size, label, title, cost }
}

const plans = [...[1, 2, 3, 4].map(n => makePlan(n, 'building')), makePlan(2, 'warehouse'), makePlan(2, 'market')]
const hover = ref<ReturnType<typeof makePlan> | null>(null)
const expanded = ref(false)
const choose = (plan: ReturnType<typeof makePlan>) => {
  emit('build', plan.size, plan.kind)
  expanded.value = false
  hover.value = null
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.construction,
.construction-toggle {
  position: absolute;
  bottom: var(--gutter);
  right: var(--gutter);
}

.construction-toggle {
  display: none;

  @media #{ui.$compact-screen} {
    display: flex;
    bottom: var(--tray-top);
  }
}

.construction {
  width: var(--build-size);
  height: var(--build-size);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 8px;
  padding: 12px;

  &__title {
    font-size: 16px;
  }

  &__plans {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }

  &__cost {
    display: flex;
    align-items: center;
    gap: 10px;
    justify-content: center;
    position: absolute;
    bottom: calc(100% + 10px);
    right: 0;
    padding: 9px 13px;
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
  }

  &__name {
    color: ui.$gold;
    font-weight: bold;
  }

  &__resource {
    width: 22px;
    height: 22px;
  }

  &__cost-item {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-content: center;
    color: ui.$muted;

    &--short {
      color: #ffa08a;
    }
  }

  @media #{ui.$compact-screen} {
    display: none;
    bottom: var(--popup-bottom);
    max-height: calc(100% - var(--popup-bottom) - 5px);
    overflow: auto;

    &--expanded {
      display: grid;
      grid-template-rows: auto minmax(125px, 1fr);
    }

    &__cost {
      display: none;
    }
  }
}
</style>
