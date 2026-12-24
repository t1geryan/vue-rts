<template>
  <section
    class="frame tray"
    aria-label="Панель управления"
    :class="{
      'tray--trading': activeBuilding === 'market',
      'tray--recruiting': activeBuilding === 'building',
    }"
  >
    <template v-if="buildSize">
      <div class="tray__identity">
        <HudModel
          class="tray__portrait"
          :model="buildKind === 'building' ? 'barracks' : buildKind"
          :color="color"
        />
        <div class="tray__details">
          <h2 class="hud-title tray__title">
            {{ buildingNames[buildKind] }} {{ buildSize }}×{{ buildSize }}
          </h2>
          <p>{{ describeCost(buildingCost(buildSize, buildKind)) }}</p>
          <small class="hud-note tray__detail">ЛКМ — построить · ПКМ — отменить</small>
        </div>
      </div>
      <button class="hud-button" @click="() => emit('cancel')">Отмена</button>
    </template>

    <template v-else-if="building">
      <div class="tray__identity">
        <HudModel
          class="tray__portrait"
          :model="building.kind === 'building' ? 'barracks' : building.kind"
          :color="color"
        />
        <div class="tray__details">
          <small class="hud-note tray__detail">
            {{ groupName(owner) }} · {{ building.size }}×{{ building.size }}
          </small>
          <h2 class="hud-title tray__title">{{ buildingNames[building.kind] }}</h2>
          <HealthBar class="tray__health" :health="building.health" :max="building.maxHealth" />
        </div>
      </div>
      <div v-if="activeBuilding === 'building'" class="tray__section">
        <h3 class="hud-title tray__heading">Найм</h3>
        <div class="tray__row">
          <button
            v-for="(label, role) in roleNames"
            :key="role"
            class="hud-button model-button tray__recruit"
            :disabled="!canAfford(stock, unitCosts[role])"
            :title="describeCost(unitCosts[role])"
            @click="() => emit('spawn', role)"
          >
            <HudModel class="model-button__model" :model="models[role]" :color="color" />
            {{ label }}
            <small class="hud-note tray__cost">{{ describeCost(unitCosts[role]) }}</small>
          </button>
        </div>
      </div>
      <div v-else-if="building.kind === 'warehouse'" class="tray__section">
        <h3 class="hud-title tray__heading">На складе</h3>
        <ResourceStrip class="resource-strip--inventory" :stock="building.stock" />
      </div>
      <MarketExchange v-else-if="activeBuilding === 'market'" :key="building.id" />
    </template>

    <template v-else-if="units.length">
      <div v-if="single" class="tray__identity">
        <HudModel
          class="tray__portrait"
          :model="single.cargo ? 'worker-loaded' : models[unitKind(single)]"
          :color="color"
        />
        <div class="tray__details">
          <small class="hud-note tray__detail">
            {{ groupName(owner) }} · {{ single.terrain === 'water' ? 'Вода' : 'Суша' }}
          </small>
          <h2 class="hud-title tray__title">
            {{ labels[unitKind(single)] }}
            <small class="hud-note tray__detail">#{{ single.id }}</small>
          </h2>
          <HealthBar class="tray__health" :health="single.health" :max="single.maxHealth" />
        </div>
      </div>
      <UnitStats v-if="single" class="tray__section tray__section--stats" :unit="single" />
      <div v-else class="tray__section">
        <h3 class="hud-title tray__heading">Выбрано юнитов · {{ units.length }}</h3>
        <div class="tray__row">
          <SelectionCard
            v-for="item in troops"
            :key="item.kind"
            :model="models[item.kind]"
            :title="labels[item.kind]"
            :color="color"
            :count="item.ids.length"
            @select="() => emit('select', item.ids)"
          />
        </div>
      </div>
      <UnitOrders
        v-if="!readOnly"
        class="tray__section tray__section--orders"
        :units="units"
        :mode="mode"
        @order="(order) => emit('order', order)"
        @stop="() => emit('stop')"
        @destroy="() => emit('destroy')"
      />
    </template>

    <template v-else>
      <div class="tray__identity tray__identity--overview">
        <NationCrest class="tray__crest" :group="playerGroup" />
        <div class="tray__details">
          <small class="hud-note tray__detail">Ваша нация</small>
          <h2 class="hud-title tray__title">{{ groupName(playerGroup) }}</h2>
          <span class="tray__strength">
            <HudIcon class="tray__strength-icon" name="swords" />
            Сила {{ nationStrength(game, playerGroup) }}
          </span>
        </div>
      </div>
      <div class="tray__section">
        <h3 class="hud-title tray__heading">
          Войска
          <span class="tray__total">{{ ownUnits.length }}</span>
        </h3>
        <div class="tray__row">
          <SelectionCard
            v-for="item in troops"
            :key="item.kind"
            :model="models[item.kind]"
            :title="'Выбрать · ' + labels[item.kind]"
            :color="color"
            :count="item.ids.length"
            @select="() => emit('select', item.ids)"
          />
          <small class="hud-note" v-if="!troops.length">Нет юнитов</small>
        </div>
      </div>
      <div class="tray__section">
        <h3 class="hud-title tray__heading">
          Здания
          <span class="tray__total">{{ ownBuildings.length }}</span>
        </h3>
        <div class="tray__row">
          <SelectionCard
            v-for="item in buildings"
            :key="item.kind"
            :model="item.kind === 'building' ? 'barracks' : item.kind"
            :title="'Выбрать · ' + buildingNames[item.kind]"
            :color="color"
            :count="item.ids.length"
            @select="() => emit('building', item.ids[0])"
          />
          <small class="hud-note" v-if="!buildings.length">Нет зданий</small>
        </div>
      </div>
    </template>
    <div v-if="readOnly" class="tray__section tray__section--inspection">
      <NationCrest class="tray__inspection-crest" :group="owner" />
      <div>
        <h3
          class="hud-title tray__heading tray__relation"
          :class="allied ? 'tray__relation--ally' : 'tray__relation--enemy'"
        >
          {{ allied ? 'Союзник' : 'Враг' }}
        </h3>
        <small class="hud-note tray__detail">Только просмотр</small>
      </div>
    </div>
    <button
      v-if="!buildSize && (units.length || building)"
      class="hud-button hud-button--plain tray__dismiss"
      aria-label="Снять выделение"
      @click="() => emit('select', [])"
    >
      <HudIcon class="tray__close-icon" name="close" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { isAllied, nationStrength } from '@/game/diplomacy'
import { buildingCost, unitCosts, describeCost, canAfford } from '@/game/economy'
import { groupColor, groupName } from '@/game/groups'
import { buildingNames, type Building } from '@/game/occupancy'
import { type ResourceStock } from '@/game/resources'
import { roleNames, type Unit, type UnitRole } from '@/game/Unit'
import type { Order } from '@/store/gameUi'
import { useStore, useGameGetter } from '@/store/useStore'

import HealthBar from './HealthBar.vue'
import HudIcon from './HudIcon.vue'
import HudModel from './HudModel.vue'
import MarketExchange from './MarketExchange.vue'
import NationCrest from './NationCrest.vue'
import ResourceStrip from './ResourceStrip.vue'
import SelectionCard from './SelectionCard.vue'
import UnitOrders from './UnitOrders.vue'
import UnitStats from './UnitStats.vue'

const props = defineProps<{
  buildSize: number | null
  buildKind: Building['kind']
  activeBuilding?: Building['kind']
  building?: Building
  units: Unit[]
  playerGroup: number
  stock: ResourceStock
  mode: Order | null
}>()
const emit = defineEmits<{
  cancel: []
  spawn: [role: UnitRole]
  destroy: []
  stop: []
  order: [mode: Order]
  select: [ids: number[]]
  building: [id: number]
}>()
const store = useStore()
const game = computed(() => store.state.game)
const single = computed(() => (props.units.length === 1 ? props.units[0] : null))
const owner = computed(() =>
  props.buildSize ? props.playerGroup : (props.building?.group ?? single.value?.group ?? props.playerGroup),
)
const readOnly = computed(() => owner.value !== props.playerGroup)
const allied = computed(() => isAllied(game.value.alliances, props.playerGroup, owner.value))
const color = computed(() => groupColor(owner.value))
const labels = { ...roleNames, boat: 'Лодка' }
const models = { fighter: 'guard', archer: 'archer', worker: 'worker', boat: 'boat' } as const
const unitKind = (unit: Unit) => (unit.terrain === 'water' ? 'boat' : unit.role)
const ownUnits = useGameGetter('ownUnits')
const ownBuildings = useGameGetter('ownBuildings')

const troops = computed(() => {
  const list = props.units.length ? props.units : ownUnits.value
  return (Object.keys(labels) as (keyof typeof labels)[])
    .map((kind) => ({
      kind,
      ids: list.filter((unit) => unitKind(unit) === kind).map((unit) => unit.id),
    }))
    .filter((item) => item.ids.length)
})
const buildings = computed(() =>
  (Object.keys(buildingNames) as Building['kind'][])
    .map((kind) => ({
      kind,
      ids: ownBuildings.value.filter((object) => object.kind === kind).map((object) => object.id),
    }))
    .filter((item) => item.ids.length),
)
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.tray {
  display: flex;
  align-items: center;
  gap: 14px;
  container-type: inline-size;
  position: absolute;
  bottom: var(--gutter);
  left: var(--edge);
  right: calc(var(--build-size) + 2 * var(--gutter));
  height: var(--tray);
  padding: 14px 21px;
  justify-content: space-evenly;

  &__dismiss {
    position: absolute;
    top: 6px;
    right: 6px;
  }

  &__close-icon {
    width: 16px;
    height: 16px;
  }

  &__identity {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__title {
    font-size: clamp(18px, 1.55vw, 25px);
  }

  &__identity--overview &__title {
    margin: 2px 0 5px;
    font-size: 26px;
  }

  &__strength {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    font-size: 13px;
  }

  &__strength-icon {
    width: 17px;
    color: ui.$color-gold;
  }

  &__crest {
    width: 72px;
    height: 84px;
  }

  &__detail {
    white-space: nowrap;
    font-weight: normal;
  }

  &__portrait {
    width: 92px;
    height: 92px;
  }

  &__section {
    display: flex;
    flex-direction: column;
    gap: 8px;

    &:not(:first-child) {
      border-left: ui.$rule;
      padding-left: clamp(12px, 2vw, 40px);
    }
    &--inspection {
      flex-direction: row;
      align-items: center;
      white-space: nowrap;
    }
  }

  &__heading {
    font-size: 16px;
  }

  &__total {
    font: bold 13px ui.$font;
    color: ui.$color-muted;
    margin-left: 4px;
  }

  &__inspection-crest {
    width: 39px;
    height: 46px;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__relation {
    &--ally {
      color: ui.$color-ally;
    }

    &--enemy {
      color: ui.$color-enemy;
    }
  }

  &__recruit {
    width: clamp(100px, 9.5vw, 140px);
    height: 92px;
  }
  &__cost {
    font-size: 11px;
  }

  @container (max-width: 720px) {
    &--trading &__portrait {
      display: none;
    }
  }

  @media (max-width: ui.$panel-wide) {
    padding: 9px 16px;
    gap: 10px;
    &__identity {
      gap: 6px;
    }
    &__portrait,
    &__crest {
      width: 54px;
      height: 65px;
    }
    &__section:not(:first-child) {
      padding-left: 12px;
    }
    &__row {
      gap: 4px;
    }
  }

  @media (max-width: ui.$minimap-collapse-width), (max-height: ui.$compact-height) {
    left: var(--gutter);
    &__crest {
      display: none;
    }
  }

  @media (min-width: ui.$compact-width + 1px) and (max-width: ui.$panel-narrow) {
    &__portrait {
      display: none;
    }
    &__title {
      font-size: 15px;
    }
  }

  @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
    right: var(--gutter);
    padding: 12px;
    gap: 10px;
    flex-wrap: wrap;
    align-content: safe center;
    overflow: auto;

    &--trading,
    &--recruiting {
      height: auto;
      max-height: calc(100dvh - 106px);
      align-content: flex-start;
    }

    &--trading &__identity,
    &--recruiting &__identity {
      gap: 6px;
      justify-content: center;
    }

    &--trading &__details,
    &--recruiting &__details {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: center;
    }
    &--trading &__title,
    &--recruiting &__title {
      order: -1;
    }
    &--trading &__portrait,
    &--recruiting &__portrait,
    &--trading &__detail,
    &--recruiting &__detail,
    &--trading &__heading,
    &--recruiting &__heading,
    &__identity--overview {
      display: none;
    }
    &--trading &__health,
    &--recruiting &__health {
      margin: 0;
      width: 96px;
    }
    &__title {
      font-size: 16px;
    }
    &__portrait {
      width: 48px;
      height: 50px;
      flex: none;
    }
    &__section {
      gap: 4px;
      &:not(:first-child) {
        padding-left: 0;
        border: 0;
      }
      &--orders {
        align-items: center;
        flex-direction: row;
      }
      &--stats {
        gap: 3px;
      }
    }
    &__recruit {
      width: min(28vw, 108px);
      height: 76px;
    }
  }
  @media (max-width: 370px), (max-height: 680px) and (max-width: ui.$compact-width) {
    &__portrait {
      display: none;
    }
  }
}
</style>
