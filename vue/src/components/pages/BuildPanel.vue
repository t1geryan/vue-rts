<template>
  <button class="frame shortcut construction-toggle" aria-label="Строительство" :aria-expanded="expanded" @click="() => expanded = !expanded">
    <HudIcon name="build" />
  </button>
  <section class="frame construction" :class="{ 'construction--expanded': expanded }" aria-label="Строительство">
    <h2 class="frame-title"><HudIcon name="build" />Строительство</h2>
    <div class="construction__plans">
      <button v-for="plan in plans" :key="plan.label" class="model-btn"
        :class="{ 'model-btn--active': size === plan.size && kind === plan.kind }"
        :aria-label="plan.title" :title="plan.title" :disabled="!canAfford(stock, plan.cost)"
        @mouseenter="() => hover = plan" @mouseleave="() => hover = null" @focus="() => hover = plan" @blur="() => hover = null"
        @click="() => choose(plan)">
        <HudModel :model="plan.kind === 'building' ? 'barracks' : plan.kind" :color="color"
          :style="{ scale: plan.kind === 'building' ? 0.62 + plan.size * 0.1 : 1 }" />
        {{ plan.label }}
      </button>
    </div>
    <div v-if="hover" class="construction__cost frame">
      <b>{{ buildingNames[hover.kind] }} {{ hover.size }}×{{ hover.size }}</b>
      <span v-for="(n, resource) in hover.cost" :key="resource" class="construction__cost-item" :class="{ 'construction__cost-item--short': stock[resource] < n }">
        <HudModel :model="resource" />{{ n }}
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

  @include ui.compact {
    display: flex;
    bottom: var(--tray-top);
  }
}

.construction {
  @include ui.square(var(--build-size));
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 8px;
  padding: 12px;

  .frame-title {
    font-size: 16px;
  }

  &__plans {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }

  &__cost {
    @include ui.row(10px);
    justify-content: center;
    position: absolute;
    bottom: calc(100% + 10px);
    right: 0;
    padding: 9px 13px;
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;

    b {
      color: ui.$gold;
    }

    svg {
      @include ui.square(22px);
    }
  }

  &__cost-item {
    @include ui.row(6px);
    justify-content: center;
    color: ui.$muted;

    &--short {
      color: #ffa08a;
    }
  }

  @include ui.compact {
    display: none;
    bottom: calc(var(--tray-top) + 45px);
    max-height: calc(100% - var(--tray-top) - 50px);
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
