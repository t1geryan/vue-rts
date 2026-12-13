<template>
  <section class="frame tray" aria-label="Панель управления"
    :class="{ 'tray--trading': activeBuilding === 'market', 'tray--recruiting': activeBuilding === 'building' }">
    <template v-if="buildSize">
      <div class="tray__identity">
        <HudModel class="tray__portrait" :model="buildKind === 'building' ? 'barracks' : buildKind" :color="color" />
        <div>
          <h2>{{ buildingNames[buildKind] }} {{ buildSize }}×{{ buildSize }}</h2>
          <p>{{ describeCost(buildingCost(buildSize, buildKind)) }}</p>
          <small>ЛКМ — построить · ПКМ — отменить</small>
        </div>
      </div>
      <button @click="() => emit('cancel')">Отмена</button>
    </template>

    <template v-else-if="building">
      <div class="tray__identity">
        <HudModel class="tray__portrait" :model="building.kind === 'building' ? 'barracks' : building.kind" :color="color" />
        <div>
          <small>{{ groupName(owner) }} · {{ building.size }}×{{ building.size }}</small>
          <h2>{{ buildingNames[building.kind] }}</h2>
          <HealthBar :health="building.health" :max="building.maxHealth" />
        </div>
      </div>
      <div v-if="activeBuilding === 'building'" class="tray__section">
        <h3>Найм</h3>
        <div class="tray__row">
          <button v-for="(label, role) in roleNames" :key="role" class="model-btn tray__recruit"
            :disabled="!canAfford(stock, unitCosts[role])" :title="describeCost(unitCosts[role])"
            @click="() => emit('spawn', role)">
            <HudModel :model="models[role]" :color="color" />{{ label }}
            <small>{{ describeCost(unitCosts[role]) }}</small>
          </button>
        </div>
      </div>
      <div v-else-if="building.kind === 'warehouse'" class="tray__section">
        <h3>На складе</h3>
        <ResourceStrip class="tray__inventory" :stock="building.stock" />
      </div>
      <MarketExchange v-else-if="activeBuilding === 'market'" :key="building.id" :stock="stock" @exchange="(trade) => exchange(trade)" />
    </template>

    <template v-else-if="units.length">
      <div v-if="single" class="tray__identity">
        <HudModel class="tray__portrait" :model="single.cargo ? 'worker-loaded' : models[unitKind(single)]" :color="color" />
        <div>
          <small>{{ groupName(owner) }} · {{ single.terrain === 'water' ? 'Вода' : 'Суша' }}</small>
          <h2>{{ labels[unitKind(single)] }} <small>#{{ single.id }}</small></h2>
          <HealthBar :health="single.health" :max="single.maxHealth" />
        </div>
      </div>
      <div v-if="single" class="tray__section tray__section--stats">
        <dl>
          <dt>Сила</dt><dd>{{ single.power }}</dd>
          <dt>Скорость</dt><dd>{{ single.speed }}</dd>
          <dt>Скорость атаки</dt><dd>{{ single.attackSpeed }}</dd>
          <template v-if="single.role === 'worker'">
            <dt>Груз</dt><dd>{{ single.cargo ? stockAmount(single.cargo) : 0 }}/{{ WORKER_CAPACITY }}</dd>
          </template>
          <template v-else><dt>Дальность</dt><dd>{{ single.attackRange }}</dd></template>
        </dl>
        <ResourceStrip v-if="single.cargo" class="tray__cargo" :stock="single.cargo" />
      </div>
      <div v-else class="tray__section">
        <h3>Выбрано юнитов · {{ units.length }}</h3>
        <div class="tray__row">
          <button v-for="item in troops" :key="item.kind" class="model-btn tray__card"
            :title="labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel :model="models[item.kind]" :color="color" /><b>{{ item.ids.length }}</b>
          </button>
        </div>
      </div>
      <div v-if="!readOnly" class="tray__section tray__section--orders">
        <h3>{{ mode ? prompts[mode] : 'Приказы' }}</h3>
        <div class="tray__row">
          <button v-for="action in actions" :key="action" class="hud-button" :class="{ 'hud-button--active': mode === action }"
            :title="commands[action]" :aria-label="commands[action]" @click="() => emit('order', action)">
            <HudIcon :name="action === 'attack' ? 'swords' : action" />
          </button>
          <button title="Остановить" aria-label="Остановить" @click="() => emit('stop')"><HudIcon name="stop" /></button>
          <button class="tray__order tray__order--danger" title="Самоуничтожение" aria-label="Самоуничтожение" @click="() => emit('destroy')">
            <HudIcon name="skull" />
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="tray__identity tray__identity--overview">
        <NationCrest :group="playerGroup" />
        <div>
          <small>Ваша нация</small>
          <h2>{{ groupName(playerGroup) }}</h2>
          <span><HudIcon name="swords" /> Сила {{ nationStrength(game, playerGroup) }}</span>
        </div>
      </div>
      <div class="tray__section">
        <h3>Войска <span>{{ ownUnits.length }}</span></h3>
        <div class="tray__row">
          <button v-for="item in troops" :key="item.kind" class="model-btn tray__card" :title="'Выбрать · ' + labels[item.kind]"
            :aria-label="'Выбрать · ' + labels[item.kind]" @click="() => emit('select', item.ids)">
            <HudModel :model="models[item.kind]" :color="color" /><b>{{ item.ids.length }}</b>
          </button>
          <small v-if="!troops.length">Нет юнитов</small>
        </div>
      </div>
      <div class="tray__section">
        <h3>Здания <span>{{ ownBuildings.length }}</span></h3>
        <div class="tray__row">
          <button v-for="item in buildings" :key="item.kind" class="model-btn tray__card"
            :title="buildingNames[item.kind]" :aria-label="'Выбрать · ' + buildingNames[item.kind]"
            @click="() => emit('building', item.ids[0])">
            <HudModel :model="item.kind === 'building' ? 'barracks' : item.kind" :color="color" />
            <b>{{ item.ids.length }}</b>
          </button>
          <small v-if="!buildings.length">Нет зданий</small>
        </div>
      </div>
    </template>
    <div v-if="readOnly" class="tray__section tray__section--inspection">
      <NationCrest :group="owner" />
      <div>
        <h3 class="tray__relation" :class="allied ? 'tray__relation--ally' : 'tray__relation--enemy'">{{ allied ? 'Союзник' : 'Враг' }}</h3>
        <small>Только просмотр</small>
      </div>
    </div>
    <button v-if="!buildSize && (units.length || building)" class="plain tray__dismiss" aria-label="Снять выделение" @click="() => emit('select', [])">
      <HudIcon name="close" />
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
@use '../../assets/styles/variables' as palette;

.tray {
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

  .tray__dismiss {
    position: absolute;
    top: 6px;
    right: 6px;
  }

  .tray__dismiss svg {
    width: 16px;
    height: 16px;
  }

  &__identity {
    display: flex;
    align-items: center;
    gap: 14px;

    h2 {
      font-size: clamp(18px, 1.55vw, 25px);
    }

    span {
      white-space: nowrap;
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
    }

    span svg {
      color: var(--gold);
      width: 17px;
    }

    .crest {
      height: 84px;
      width: 72px;
    }

    .tray__portrait {
      height: 92px;
      width: 92px;
    }

    small {
      white-space: nowrap;
    }
  }
}

.tray__identity--overview h2 {
  margin: 2px 0 5px;
  font-size: 26px;
}

.tray {
  &__section {
    display: flex;
    flex-direction: column;
    gap: 8px;

    h3 {
      font-size: 16px;
    }

    h3 span {
      font: bold 13px 'Trebuchet MS', sans-serif;
      color: var(--muted);
      margin-left: 4px;
    }

    .tray__row {
      display: flex;
      gap: 6px;
      align-items: center;
    }
  }
}

.tray__section:not(:first-child) {
  border-left: 1px solid var(--rule);
  padding-left: clamp(12px, 2vw, 40px);
}

.tray .tray__card {
  width: clamp(46px, 4.5vw, 72px);
  aspect-ratio: 1;

  b {
    position: absolute;
    bottom: 1px;
    right: 1px;
    background: #111821d9;
    padding: 0 5px;
    border-radius: 2px;
  }
}

.tray .tray__recruit {
  width: clamp(100px, 9.5vw, 140px);
  height: 92px;

  small {
    font-size: 11px;
  }
}

.tray {
  &__section--stats {
    dl {
      display: grid;
      grid-template-columns: auto auto;
      column-gap: 16px;
      font-size: 13px;
      color: var(--muted);
    }

    dd {
      color: var(--ivory);
      text-align: right;
    }

    .tray__cargo {
      font-size: 11px;
    }
  }
}

.tray .tray__section--inspection {
  flex-direction: row;
  align-items: center;
  white-space: nowrap;

  .crest {
    width: 39px;
    height: 46px;
  }

  .tray__relation--ally {
    color: palette.$color-ally;
  }

  .tray__relation--enemy {
    color: palette.$color-enemy;
  }
}

.tray .tray__section--orders {
  button {
    padding: 10px;
    color: var(--gold);
  }

  .tray__order--danger {
    color: #e3927c;
    border-color: #8d5b50;
  }
}

@container (max-width: 720px) {
  .tray--trading .tray__identity .tray__portrait {
    display: none;
  }

  .tray .tray__inventory {
    display: grid;
    grid-template-columns: 1fr 1fr;
    font-size: 12px;

    :deep(li:nth-child(odd)) {
      border-left: none;
    }
  }
}

@media (max-width: 1200px) {
  .tray {
    padding: 9px 16px;
    gap: 10px;
  }

  .tray__identity {
    gap: 6px;
  }

  .tray__identity .tray__portrait, .tray__identity .crest {
    width: 54px;
    height: 65px;
  }

  .tray__section:not(:first-child) {
    padding-left: 12px;
  }

  .tray__section .tray__row {
    gap: 4px;
  }

  .tray .tray__section--orders button {
    padding: 7px;
  }
}

@media (max-width: 1050px), (max-height: 550px) {
  .tray {
    left: var(--gutter);
  }

  .tray__identity.tray__identity--overview .crest {
    display: none;
  }
}

@media (min-width: 761px) and (max-width: 835px) {
  .tray .tray__identity .tray__portrait {
    display: none;
  }

  .tray .tray__card {
    width: 43px;
  }

  .tray .tray__identity h2 {
    font-size: 15px;
  }
}

@media (max-width: 760px), (max-height: 550px) {
  .tray {
    right: var(--gutter);
    padding: 12px;
    flex-wrap: wrap;
    align-content: safe center;
    overflow: auto;
    gap: 10px;
  }

  .tray--trading, .tray--recruiting {
    height: auto;
    max-height: calc(100dvh - 106px);
    align-content: flex-start;

    .tray__identity {
      gap: 6px;
      justify-content: center;
    }

    .tray__identity > div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .tray__identity h2 {
      order: -1;
    }

    .tray__portrait, .tray__identity small, h3 {
      display: none;
    }

    .health {
      margin: 0;
      width: 96px;
    }
  }

  .tray__identity--overview {
    display: none;
  }

  .tray__section {
    gap: 4px;
  }

  .tray__section:not(:first-child) {
    padding-left: 0;
    border: 0;
  }

  .tray .tray__card {
    width: clamp(35px, 9.7vw, 52px);
  }

  .tray .tray__recruit {
    width: min(28vw, 108px);
    height: 76px;
  }

  .tray .tray__section--orders {
    align-items: center;
    flex-direction: row;
  }

  .tray__section--stats {
    gap: 3px;
  }

  .tray__section--stats .tray__cargo {
    font-size: 9px;
  }

  .tray__section--stats dl {
    font-size: 12px;
  }

  .tray__identity .tray__portrait {
    width: 48px;
    height: 50px;
    flex: none;
  }

  .tray__identity h2 {
    font-size: 16px;
  }
}

@media (max-width: 370px), (max-height: 680px) and (max-width: 760px) {
  .tray__identity .tray__portrait {
    display: none;
  }

  .tray .tray__section--orders h3 {
    font-size: 13px;
  }
}
</style>
