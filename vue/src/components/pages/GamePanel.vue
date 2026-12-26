<template>
  <section class="hud-frame tray" aria-label="Панель управления"
    :class="{ 'tray--trading': activeBuilding === 'market', 'tray--recruiting': activeBuilding === 'building' }">
    <template v-if="buildSize">
      <div class="tray__identity">
        <HudModel class="tray__portrait" :model="buildKind === 'building' ? 'barracks' : buildKind" :color="color" />
        <div>
          <h2 class="hud-title tray__name">{{ buildingNames[buildKind] }} {{ buildSize }}×{{ buildSize }}</h2>
          <p>{{ describeCost(buildingCost(buildSize, buildKind)) }}</p>
          <small class="hud-note tray__detail">ЛКМ — построить · ПКМ — отменить</small>
        </div>
      </div>
      <button class="hud-button" @click="() => emit('cancel')">Отмена</button>
    </template>

    <template v-else-if="building">
      <div class="tray__identity">
        <HudModel class="tray__portrait" :model="building.kind === 'building' ? 'barracks' : building.kind" :color="color" />
        <div class="tray__info">
          <small class="hud-note tray__detail">{{ groupName(owner) }} · {{ building.size }}×{{ building.size }}</small>
          <h2 class="hud-title tray__name">{{ buildingNames[building.kind] }}</h2>
          <HealthBar class="tray__health" :health="building.health" :max="building.maxHealth" />
        </div>
      </div>
      <div v-if="activeBuilding === 'building'" class="tray__section">
        <h3 class="hud-title tray__heading">Найм</h3>
        <div class="tray__row">
          <button v-for="(label, role) in roleNames" :key="role" class="hud-button hud-button--model tray__recruit"
            :disabled="!canAfford(stock, unitCosts[role])" :title="describeCost(unitCosts[role])"
            @click="() => emit('spawn', role)">
            <HudModel class="hud-button__model" :model="models[role]" :color="color" />{{ label }}
            <small class="hud-note tray__cost">{{ describeCost(unitCosts[role]) }}</small>
          </button>
        </div>
      </div>
      <div v-else-if="building.kind === 'warehouse'" class="tray__section">
        <h3 class="hud-title tray__heading">На складе</h3>
        <ResourceStrip inventory :stock="building.stock" />
      </div>
      <MarketExchange v-else-if="activeBuilding === 'market'" :key="building.id" :stock="stock" @exchange="(trade) => exchange(trade)" />
    </template>

    <template v-else-if="units.length">
      <div v-if="single" class="tray__identity">
        <HudModel class="tray__portrait" :model="single.cargo ? 'worker-loaded' : models[unitKind(single)]" :color="color" />
        <div>
          <small class="hud-note tray__detail">{{ groupName(owner) }} · {{ single.terrain === 'water' ? 'Вода' : 'Суша' }}</small>
          <h2 class="hud-title tray__name">{{ labels[unitKind(single)] }} <small class="hud-note tray__detail">#{{ single.id }}</small></h2>
          <HealthBar :health="single.health" :max="single.maxHealth" />
        </div>
      </div>
      <div v-if="single" class="tray__section tray__section--stats">
        <dl class="tray__stats">
          <dt>Сила</dt><dd class="tray__value">{{ single.power }}</dd>
          <dt>Скорость</dt><dd class="tray__value">{{ single.speed }}</dd>
          <dt>Скорость атаки</dt><dd class="tray__value">{{ single.attackSpeed }}</dd>
          <template v-if="single.role === 'worker'">
            <dt>Груз</dt><dd class="tray__value">{{ single.cargo ? stockAmount(single.cargo) : 0 }}/{{ WORKER_CAPACITY }}</dd>
          </template>
          <template v-else><dt>Дальность</dt><dd class="tray__value">{{ single.attackRange }}</dd></template>
        </dl>
        <ResourceStrip v-if="single.cargo" class="tray__cargo" :stock="single.cargo" />
      </div>
      <div v-else class="tray__section">
        <h3 class="hud-title tray__heading">Выбрано юнитов · {{ units.length }}</h3>
        <div class="tray__row">
          <button v-for="item in troops" :key="item.kind" class="hud-button hud-button--model tray__card"
            :title="labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel class="hud-button__model" :model="models[item.kind]" :color="color" /><b class="tray__count">{{ item.ids.length }}</b>
          </button>
        </div>
      </div>
      <div v-if="!readOnly" class="tray__section tray__section--orders">
        <h3 class="hud-title tray__heading tray__heading--orders">{{ mode ? prompts[mode] : 'Приказы' }}</h3>
        <div class="tray__row">
          <button v-for="action in actions" :key="action" class="hud-button tray__order" :class="{ 'hud-button--active': mode === action }"
            :title="commands[action]" :aria-label="commands[action]" @click="() => emit('order', action)">
            <HudIcon :name="action === 'attack' ? 'swords' : action" />
          </button>
          <button class="hud-button tray__order" title="Остановить" aria-label="Остановить" @click="() => emit('stop')"><HudIcon name="stop" /></button>
          <button class="hud-button tray__order tray__order--danger" title="Самоуничтожение" aria-label="Самоуничтожение" @click="() => emit('destroy')">
            <HudIcon name="skull" />
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="tray__identity tray__identity--overview">
        <NationCrest class="tray__crest" :group="playerGroup" />
        <div>
          <small class="hud-note tray__detail">Ваша нация</small>
          <h2 class="hud-title tray__name tray__name--nation">{{ groupName(playerGroup) }}</h2>
          <span class="tray__strength"><HudIcon class="tray__strength-icon" name="swords" /> Сила {{ nationStrength(game, playerGroup) }}</span>
        </div>
      </div>
      <div class="tray__section">
        <h3 class="hud-title tray__heading">Войска <span class="tray__total">{{ ownUnits.length }}</span></h3>
        <div class="tray__row">
          <button v-for="item in troops" :key="item.kind" class="hud-button hud-button--model tray__card" :title="'Выбрать · ' + labels[item.kind]"
            :aria-label="'Выбрать · ' + labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel class="hud-button__model" :model="models[item.kind]" :color="color" /><b class="tray__count">{{ item.ids.length }}</b>
          </button>
          <small class="hud-note" v-if="!troops.length">Нет юнитов</small>
        </div>
      </div>
      <div class="tray__section">
        <h3 class="hud-title tray__heading">Здания <span class="tray__total">{{ ownBuildings.length }}</span></h3>
        <div class="tray__row">
          <button v-for="item in buildings" :key="item.kind" class="hud-button hud-button--model tray__card"
            :title="buildingNames[item.kind]" :aria-label="'Выбрать · ' + buildingNames[item.kind]"
            @click="() => emit('building', item.ids[0])">
            <HudModel class="hud-button__model" :model="item.kind === 'building' ? 'barracks' : item.kind" :color="color" />
            <b class="tray__count">{{ item.ids.length }}</b>
          </button>
          <small class="hud-note" v-if="!buildings.length">Нет зданий</small>
        </div>
      </div>
    </template>
    <div v-if="readOnly" class="tray__section tray__section--inspection">
      <NationCrest class="tray__owner-crest" :group="owner" />
      <div>
        <h3 class="hud-title tray__relation" :class="allied ? 'tray__relation--ally' : 'tray__relation--enemy'">{{ allied ? 'Союзник' : 'Враг' }}</h3>
        <small class="hud-note">Только просмотр</small>
      </div>
    </div>
    <button v-if="!buildSize && (units.length || building)" class="hud-button hud-button--plain tray__dismiss" aria-label="Снять выделение" @click="() => emit('select', [])">
      <HudIcon class="tray__dismiss-icon" name="close" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import { buildingCost, unitCosts, describeCost, canAfford, type Exchange } from '@/game/economy'
import { buildingNames, type Building, type MapObject } from '@/game/occupancy'
import { roleNames, type Unit, type UnitRole } from '@/game/Unit'
import { groupColor, groupName } from '@/game/groups'
import { isAllied, nationStrength } from '@/game/diplomacy'
import { stockAmount, WORKER_CAPACITY, type ResourceStock } from '@/game/resources'
import HudIcon from './HudIcon.vue'
import HealthBar from './HealthBar.vue'
import HudModel from './HudModel.vue'
import NationCrest from './NationCrest.vue'
import ResourceStrip from './ResourceStrip.vue'
import MarketExchange from './MarketExchange.vue'

const commands = { move: 'Идти', attack: 'Атаковать', gather: 'Добывать' }
const prompts = { move: 'Укажите точку', attack: 'Выберите врага', gather: 'Выберите ресурс' }
export type Order = keyof typeof commands
const props = defineProps<{
  buildSize: number | null
  buildKind: Building['kind']
  building?: Building
  activeBuilding?: Building['kind']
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
const single = computed(() => props.units.length === 1 ? props.units[0] : null)
const owner = computed(() => props.buildSize ? props.playerGroup
  : props.building?.group ?? single.value?.group ?? props.playerGroup)
const readOnly = computed(() => owner.value !== props.playerGroup)
const allied = computed(() => isAllied(game.value.alliances, props.playerGroup, owner.value))
const color = computed(() => groupColor(owner.value))
const labels = { ...roleNames, boat: 'Лодка' }
const models = { fighter: 'guard', archer: 'archer', worker: 'worker', boat: 'boat' } as const
const unitKind = (unit: Unit) => unit.terrain === 'water' ? 'boat' : unit.role
const ownUnits = computed(() => (game.value.units as Unit[]).filter(unit => unit.group === props.playerGroup))
const ownBuildings = computed(() => (game.value.objects as MapObject[]).filter((o): o is Building =>
  o.kind !== 'resource' && o.group === props.playerGroup))

const troops = computed(() => {
  const list = props.units.length ? props.units : ownUnits.value
  return (Object.keys(labels) as (keyof typeof labels)[]).map(kind => ({
    kind, ids: list.filter(unit => unitKind(unit) === kind).map(unit => unit.id),
  })).filter(item => item.ids.length)
})
const buildings = computed(() => (Object.keys(buildingNames) as Building['kind'][]).map(kind => ({
  kind, ids: ownBuildings.value.filter(object => object.kind === kind).map(object => object.id),
})).filter(item => item.ids.length))
const actions = computed(() => {
  const list: Order[] = ['move']
  if (props.units.some(unit => unit.role !== 'worker')) {
    list.push('attack')
  }
  if (props.units.some(unit => unit.role === 'worker')) {
    list.push('gather')
  }
  return list
})

const exchange = (trade: Exchange) => store.dispatch('game/exchange', trade)
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.tray {
  container-type: inline-size;
  position: absolute;
  bottom: var(--gutter);
  left: var(--edge);
  right: calc(var(--build-size) + 2 * var(--gutter));
  height: var(--tray);
  padding: 14px 21px;
  justify-content: space-evenly;

  &,
  &__identity {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__dismiss {
    position: absolute;
    top: 6px;
    right: 6px;
  }

  &__dismiss-icon {
    width: 16px;
    height: 16px;
  }

  &__name {
    font-size: clamp(18px, 1.55vw, 25px);

    @media #{ui.$compact-screen} {
      font-size: 16px;
    }

    &--nation {
      margin: 2px 0 5px;
      font-size: 26px;
    }
  }

  &__row,
  &__strength {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__strength {
    font-size: 13px;
    white-space: nowrap;
  }

  &__strength-icon {
    width: 17px;
    color: ui.$gold;
  }

  &__crest {
    width: 72px;
    height: 84px;
  }

  &__detail {
    white-space: nowrap;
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
    color: ui.$muted;
    margin-left: 4px;
  }

  &__stats {
    display: grid;
    grid-template-columns: auto auto;
    column-gap: 16px;
    font-size: 13px;
    color: ui.$muted;
  }

  &__value {
    color: ui.$ivory;
    text-align: right;
  }

  &__owner-crest {
    width: 39px;
    height: 46px;
  }

  &__cargo,
  &__cost {
    font-size: 11px;
  }

  &__relation--ally {
    color: ui.$color-ally;
  }

  &__relation--enemy {
    color: ui.$color-enemy;
  }

  &__order {
    padding: 10px;
    color: ui.$gold;

    &--danger {
      color: #e3927c;
      border-color: #8d5b50;
    }
  }

  &__card {
    width: clamp(46px, 4.5vw, 72px);
    aspect-ratio: 1;
  }

  &__count {
    position: absolute;
    bottom: 1px;
    right: 1px;
    padding: 0 5px;
    background: #111821d9;
    border-radius: 2px;
    font-weight: bold;
  }

  &__recruit {
    width: clamp(100px, 9.5vw, 140px);
    height: 92px;
  }

  @container (max-width: #{ui.$tray-narrow}) {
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

    &__order {
      padding: 7px;
    }
  }

  @media #{ui.$collapsed-minimap} {
    left: var(--gutter);

    &__crest {
      display: none;
    }
  }

  @media (min-width: ui.$compact-width + 1px) and (max-width: ui.$panel-narrow) {
    &__portrait {
      display: none;
    }

    &__card {
      width: 43px;
    }

    &__name {
      font-size: 15px;
    }
  }

  @media #{ui.$compact-screen} {
    right: var(--gutter);
    padding: 12px;
    flex-wrap: wrap;
    align-content: safe center;
    overflow: auto;
    gap: 10px;

    &--trading,
    &--recruiting {
      height: auto;
      max-height: calc(100dvh - 106px);
      align-content: flex-start;

      .tray__identity,
      .tray__info {
        gap: 6px;
        justify-content: center;
      }

      .tray__info {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
      }

      .tray__name {
        order: -1;
      }

      .tray__portrait,
      .tray__detail,
      .tray__heading {
        display: none;
      }

      .tray__health {
        margin: 0;
        width: 96px;
      }
    }

    &__identity--overview {
      display: none;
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

    &__stats {
      font-size: 12px;
    }

    &__cargo {
      font-size: 9px;
    }

    &__card {
      width: clamp(35px, 9.7vw, 52px);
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

    &__heading--orders {
      font-size: 13px;
    }
  }
}
</style>
