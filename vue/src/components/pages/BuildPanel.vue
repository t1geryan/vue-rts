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
.construction, .construction-toggle {
  position: absolute;
  bottom: var(--gutter);
  right: var(--gutter);
}

.construction-toggle {
  display: none;
}

.construction {
  width: var(--build-size);
  height: var(--build-size);
  padding: 12px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 8px;

  .frame-title {
    font-size: 16px;
  }

  &__plans {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }
}

.construction__cost, .construction__cost span {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.construction {
  &__cost {
    position: absolute;
    bottom: calc(100% + 10px);
    right: 0;
    white-space: nowrap;
    pointer-events: none;
    padding: 9px 13px;
    gap: 10px;

    b {
      color: var(--gold);
    }

    svg {
      width: 22px;
      height: 22px;
    }

    .construction__cost-item--short {
      color: #ffa08a;
    }
  }
}

@media (max-width: 760px), (max-height: 550px) {
  .construction-toggle {
    display: flex;
    bottom: var(--tray-top);
  }

  .construction {
    display: none;
    bottom: calc(var(--tray-top) + 45px);
    max-height: calc(100% - var(--tray-top) - 50px);
    overflow: auto;
  }

  .construction--expanded {
    display: grid;
    grid-template-rows: auto minmax(125px, 1fr);
  }

  .construction__cost {
    display: none;
  }
}
</style>
