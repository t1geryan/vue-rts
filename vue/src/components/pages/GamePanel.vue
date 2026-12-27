<template>
  <section class="game-panel frame" aria-label="Панель управления"
           :class="{
             'game-panel--trading': activeBuilding === 'market',
             'game-panel--recruiting': activeBuilding === 'building'
           }">
    <template v-if="buildSize">
      <div class="game-panel__identity">
        <HudModel class="game-panel__portrait" :model="buildKind === 'building' ? 'barracks' : buildKind"
                  :color="color"/>
        <div class="game-panel__details">
          <h2 class="game-panel__title">{{ buildingNames[buildKind] }} {{ buildSize }}×{{ buildSize }}</h2>
          <p>{{ describeCost(buildingCost(buildSize, buildKind)) }}</p>
          <small class="game-panel__note">ЛКМ — построить · ПКМ — отменить</small>
        </div>
      </div>
      <button class="hud-control" @click="() => emit('cancel')">Отмена</button>
    </template>

    <template v-else-if="building">
      <div class="game-panel__identity">
        <HudModel class="game-panel__portrait" :model="building.kind === 'building' ? 'barracks' : building.kind"
                  :color="color"/>
        <div class="game-panel__details">
          <small class="game-panel__note">{{ groupName(owner) }} · {{ building.size }}×{{ building.size }}</small>
          <h2 class="game-panel__title">{{ buildingNames[building.kind] }}</h2>
          <HealthBar class="game-panel__health" :health="building.health" :max="building.maxHealth"/>
        </div>
      </div>
      <div v-if="activeBuilding === 'building'" class="game-panel__section">
        <h3 class="game-panel__heading">Найм</h3>
        <div class="game-panel__row">
          <button v-for="(label, role) in roleNames" :key="role"
                  class="game-panel__recruit hud-control hud-control--model"
                  :disabled="!canAfford(stock, unitCosts[role])" :title="describeCost(unitCosts[role])"
                  @click="() => emit('spawn', role)">
            <HudModel class="hud-control__model" :model="models[role]" :color="color"/>
            {{ label }}
            <small class="game-panel__cost">{{ describeCost(unitCosts[role]) }}</small>
          </button>
        </div>
      </div>
      <div v-else-if="building.kind === 'warehouse'" class="game-panel__section">
        <h3 class="game-panel__heading">На складе</h3>
        <ResourceStrip class="resource-strip--inventory" :stock="building.stock"/>
      </div>
      <MarketExchange v-else-if="activeBuilding === 'market'" :key="building.id" :stock="stock"
                      @exchange="(trade) => store.commit('game/exchange', trade)"/>
    </template>

    <template v-else-if="units.length">
      <div v-if="single" class="game-panel__identity">
        <HudModel class="game-panel__portrait" :model="single.cargo ? 'worker-loaded' : models[unitKind(single)]"
                  :color="color"/>
        <div class="game-panel__details">
          <small class="game-panel__note">
            {{ groupName(owner) }} · {{ single.terrain === 'water' ? 'Вода' : 'Суша' }}
          </small>
          <h2 class="game-panel__title">
            {{ labels[unitKind(single)] }} <small class="game-panel__note">#{{ single.id }}</small>
          </h2>
          <HealthBar :health="single.health" :max="single.maxHealth"/>
        </div>
      </div>
      <div v-if="single" class="game-panel__section game-panel__section--stats">
        <dl class="game-panel__stats">
          <dt>Сила</dt>
          <dd class="game-panel__value">{{ single.power }}</dd>
          <dt>Скорость</dt>
          <dd class="game-panel__value">{{ single.speed }}</dd>
          <dt>Скорость атаки</dt>
          <dd class="game-panel__value">{{ single.attackSpeed }}</dd>
          <template v-if="single.role === 'worker'">
            <dt>Груз</dt>
            <dd class="game-panel__value">{{ single.cargo ? stockAmount(single.cargo) : 0 }}/{{ WORKER_CAPACITY }}</dd>
          </template>
          <template v-else>
            <dt>Дальность</dt>
            <dd class="game-panel__value">{{ single.attackRange }}</dd>
          </template>
        </dl>
        <ResourceStrip v-if="single.cargo" class="game-panel__cargo" :stock="single.cargo"/>
      </div>
      <div v-else class="game-panel__section">
        <h3 class="game-panel__heading">Выбрано юнитов · {{ units.length }}</h3>
        <div class="game-panel__row">
          <button v-for="item in troops" :key="item.kind"
                  class="game-panel__card hud-control hud-control--model"
                  :title="labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel class="hud-control__model" :model="models[item.kind]" :color="color"/>
            <b class="game-panel__count">{{ item.ids.length }}</b>
          </button>
        </div>
      </div>
      <div v-if="!readOnly" class="game-panel__section game-panel__section--orders">
        <h3 class="game-panel__heading">{{ mode ? prompts[mode] : 'Приказы' }}</h3>
        <div class="game-panel__row">
          <button v-for="action in actions" :key="action" class="game-panel__order hud-control"
                  :class="{ 'hud-control--active': mode === action }"
                  :title="commands[action]" :aria-label="commands[action]" @click="() => emit('order', action)">
            <HudIcon :name="action === 'attack' ? 'swords' : action"/>
          </button>
          <button class="game-panel__order hud-control" title="Остановить"
                  aria-label="Остановить" @click="() => emit('stop')">
            <HudIcon name="stop"/>
          </button>
          <button class="game-panel__order game-panel__order--danger hud-control" title="Самоуничтожение"
                  aria-label="Самоуничтожение" @click="() => emit('destroy')">
            <HudIcon name="skull"/>
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="game-panel__identity game-panel__identity--overview">
        <NationCrest class="game-panel__crest" :group="playerGroup"/>
        <div class="game-panel__details">
          <small class="game-panel__note">Ваша нация</small>
          <h2 class="game-panel__title game-panel__title--overview">{{ groupName(playerGroup) }}</h2>
          <span class="game-panel__strength">
            <HudIcon class="game-panel__strength-icon" name="swords"/> Сила {{ nationStrength(game, playerGroup) }}
          </span>
        </div>
      </div>
      <div class="game-panel__section">
        <h3 class="game-panel__heading">Войска <span class="game-panel__total">{{ ownUnits.length }}</span></h3>
        <div class="game-panel__row">
          <button v-for="item in troops" :key="item.kind"
                  class="game-panel__card hud-control hud-control--model"
                  :title="'Выбрать · ' + labels[item.kind]"
                  :aria-label="'Выбрать · ' + labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel class="hud-control__model" :model="models[item.kind]" :color="color"/>
            <b class="game-panel__count">{{ item.ids.length }}</b>
          </button>
          <small v-if="!troops.length">Нет юнитов</small>
        </div>
      </div>
      <div class="game-panel__section">
        <h3 class="game-panel__heading">Здания <span class="game-panel__total">{{ ownBuildings.length }}</span></h3>
        <div class="game-panel__row">
          <button v-for="item in buildings" :key="item.kind"
                  class="game-panel__card hud-control hud-control--model"
                  :title="buildingNames[item.kind]" :aria-label="'Выбрать · ' + buildingNames[item.kind]"
                  @click="() => emit('building', item.ids[0])">
            <HudModel class="hud-control__model"
                      :model="item.kind === 'building' ? 'barracks' : item.kind" :color="color"/>
            <b class="game-panel__count">{{ item.ids.length }}</b>
          </button>
          <small v-if="!buildings.length">Нет зданий</small>
        </div>
      </div>
    </template>
    <div v-if="readOnly" class="game-panel__section game-panel__section--inspection">
      <NationCrest class="game-panel__owner-crest" :group="owner"/>
      <div>
        <h3 class="game-panel__heading" :class="allied ? 'game-panel__heading--ally' : 'game-panel__heading--enemy'">
          {{ allied ? 'Союзник' : 'Враг' }}
        </h3>
        <small>Только просмотр</small>
      </div>
    </div>
    <button v-if="!buildSize && (units.length || building)" class="game-panel__dismiss hud-control hud-control--plain"
            aria-label="Снять выделение" @click="() => emit('select', [])">
      <HudIcon class="game-panel__dismiss-icon" name="close"/>
    </button>
  </section>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useStore} from 'vuex'
import {buildingCost, canAfford, describeCost, unitCosts} from '@/game/economy'
import {type Building, buildingNames, type MapObject} from '@/game/occupancy'
import {roleNames, type Unit, type UnitRole} from '@/game/Unit'
import {groupColor, groupName} from '@/game/groups'
import {isAllied, nationStrength} from '@/game/diplomacy'
import {type ResourceStock, stockAmount, WORKER_CAPACITY} from '@/game/resources'
import HudIcon from './HudIcon.vue'
import HealthBar from './HealthBar.vue'
import HudModel from './HudModel.vue'
import NationCrest from './NationCrest.vue'
import ResourceStrip from './ResourceStrip.vue'
import MarketExchange from './MarketExchange.vue'

const commands = {move: 'Идти', attack: 'Атаковать', gather: 'Добывать'}
const prompts = {move: 'Укажите точку', attack: 'Выберите врага', gather: 'Выберите ресурс'}
export type Order = keyof typeof commands
const props = defineProps<{
  buildSize: number | null
  buildKind: Building['kind']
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
const single = computed(() => props.units.length === 1 ? props.units[0] : null)
const owner = computed(() => props.buildSize ? props.playerGroup
    : props.building?.group ?? single.value?.group ?? props.playerGroup)
const readOnly = computed(() => owner.value !== props.playerGroup)
const activeBuilding = computed(() => !readOnly.value && !props.buildSize ? props.building?.kind : null)
const allied = computed(() => isAllied(game.value.alliances, props.playerGroup, owner.value))
const color = computed(() => groupColor(owner.value))
const labels = {...roleNames, boat: 'Лодка'}
const models = {fighter: 'guard', archer: 'archer', worker: 'worker', boat: 'boat'} as const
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
  if (props.units.some(unit => unit.role !== 'worker')) list.push('attack')
  if (props.units.some(unit => unit.role === 'worker')) list.push('gather')
  return list
})
</script>

<style scoped lang="scss">
.game-panel {
  container-type: inline-size;
  position: absolute;
  bottom: var(--gutter);
  left: var(--edge);
  right: calc(var(--build-size) + 2 * var(--gutter));
  height: var(--tray);
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  padding: 14px 21px;
  gap: 14px;

  &__dismiss {
    position: absolute;
    top: 6px;
    right: 6px;
  }

  &__dismiss-icon {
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

    &--overview {
      margin: 2px 0 5px;
      font-size: 26px;
    }
  }

  &__strength {
    white-space: nowrap;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }

  &__strength-icon {
    color: var(--gold);
    width: 17px;
  }

  &__crest {
    height: 84px;
    width: 72px;
  }

  &__portrait {
    height: 92px;
    width: 92px;
  }

  &__note {
    white-space: nowrap;
  }

  &__section {
    display: flex;
    flex-direction: column;
    gap: 8px;

    &:not(:first-child) {
      border-left: 1px solid var(--rule);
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

    &--ally {
      color: var(--ally);
    }

    &--enemy {
      color: var(--enemy);
    }
  }

  &__total {
    font: bold 13px 'Trebuchet MS', sans-serif;
    color: var(--muted);
    margin-left: 4px;
  }

  &__row {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  &__card {
    width: clamp(46px, 4.5vw, 72px);
    aspect-ratio: 1;
  }

  &__count {
    position: absolute;
    bottom: 1px;
    right: 1px;
    background: #111821d9;
    padding: 0 5px;
    border-radius: 2px;
  }

  &__recruit {
    width: clamp(100px, 9.5vw, 140px);
    height: 92px;
  }

  &__cost {
    font-size: 11px;
  }

  &__stats {
    display: grid;
    grid-template-columns: auto auto;
    column-gap: 16px;
    font-size: 13px;
    color: var(--muted);
  }

  &__value {
    color: var(--ivory);
    text-align: right;
  }

  &__cargo {
    font-size: 11px;
  }

  &__owner-crest {
    width: 39px;
    height: 46px;
  }

  &__order {
    padding: 10px;
    color: var(--gold);

    &--danger,
    &--danger:hover {
      color: #e3927c;
      border-color: #8d5b50;
    }
  }

  @container (max-width: 720px) {
    &--trading .game-panel__portrait {
      display: none;
    }
  }

  @media (max-width: 1200px) {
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

  @media (max-width: 1050px), (max-height: 550px) {
    left: var(--gutter);

    &__crest {
      display: none;
    }
  }

  @media (min-width: 761px) and (max-width: 835px) {
    &__portrait {
      display: none;
    }

    &__card {
      width: 43px;
    }

    &__title {
      font-size: 15px;
    }
  }

  @media (max-width: 760px), (max-height: 550px) {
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

      .game-panel__identity {
        gap: 6px;
        justify-content: center;
      }

      .game-panel__details {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }

      .game-panel__title {
        order: -1;
      }

      .game-panel__portrait,
      .game-panel__note,
      .game-panel__heading {
        display: none;
      }

      .game-panel__health {
        margin: 0;
        width: 96px;
      }
    }

    &__identity--overview {
      display: none;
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

    &__card {
      width: clamp(35px, 9.7vw, 52px);
    }

    &__recruit {
      width: min(28vw, 108px);
      height: 76px;
    }

    &__cargo {
      font-size: 9px;
    }

    &__stats {
      font-size: 12px;
    }

    &__portrait {
      width: 48px;
      height: 50px;
      flex: none;
    }

    &__title {
      font-size: 16px;
    }
  }

  @media (max-width: 370px), (max-height: 680px) and (max-width: 760px) {
    &__portrait {
      display: none;
    }

    &__section--orders .game-panel__heading {
      font-size: 13px;
    }
  }
}
</style>
