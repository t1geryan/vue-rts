<template>
  <main class="rts" aria-label="Игровое поле"
    :class="{ 'rts--trading': activeBuilding === 'market', 'rts--recruiting': activeBuilding === 'building' }">
    <GameMap
      :key="round" ref="gameMap"
      :entities="visibleEntities" :fog="fog" :start-center="startCenter"
      :cursor="fieldCursor"
      :grid="grid || !!buildSize"
      :axes="axes"
      :speed="speed"
      :locked="!!dialog || winners !== null"
      @pointer-leave="() => pointer = null"
      @tick="(delta) => nextFrame(delta)"
      @background-click="(x, y, additive) => onBackgroundClick(x, y, additive)"
      @pointer-move="(x, y) => onPointerMove(x, y)"
      @select-area="(left, top, right, bottom, additive) => selectArea(left, top, right, bottom, additive)"
      @command="(x, y, queue) => onCommand(x, y, queue)"
    >
      <g v-for="entity in visibleEntities" :key="`${entity.kind}-${entity.item.id}`" :data-cursor="entity.remembered ? undefined : targetCursor(entity.item)"
        class="rts__entity" :class="{ 'rts__entity--remembered': entity.remembered }">
        <GameObject
          v-if="entity.kind === 'object' && entity.item.kind !== 'resource'"
          :object="entity.item" :remembered="entity.remembered"
          :health="health"
          :selected="entity.item.id === selectedObject?.id"
          @select="() => selectObject(entity.item.id)"
          @target="(queue) => attack({ kind: 'object', id: entity.item.id }, queue)"
        />
        <GameResource
          v-else-if="entity.kind === 'object' && entity.item.kind === 'resource'"
          :node="entity.item" :remembered="entity.remembered"
          @gather="() => gather(entity.item.id)"
          @select="() => mode === 'gather' && gather(entity.item.id)"
        />
        <GameUnit
          v-else-if="entity.kind === 'unit'"
          :unit="entity.item"
          :health="health"
          :move-event="moveFor(entity.item)"
          :gather-elapsed="gatherFor(entity.item)"
          :queue="queueFor(entity.item)"
          @select="(additive) => selectUnit(entity.item.id, additive)"
          @target="(queue) => attack({ kind: 'unit', id: entity.item.id }, queue)"
        />
      </g>
      <polygon
        v-if="ghost"
        :points="ghostPoints"
        class="rts__ghost"
        :class="{ 'rts__ghost--valid': ghostValid }"
        pointer-events="none"
      />
    </GameMap>
    <div class="rts__shade" />

    <DiplomacyHud :groups="groups" @open="() => dialog = 'diplomacy'" />
    <ResourceStrip class="hud-frame rts__stock" :stock="stock" :aria-label="'Запасы · ' + groupName(playerGroup)" />
    <div class="rts__controls">
      <button class="hud-frame hud-button hud-button--shortcut" :disabled="winners !== null" :aria-label="paused ? 'Продолжить' : 'Пауза'"
        :title="paused ? 'Продолжить (P)' : 'Пауза (P)'" @click="() => setPaused(!paused)">
        <HudIcon class="hud-button__shortcut-icon" :name="paused ? 'play' : 'pause'" />
      </button>
      <button class="hud-frame hud-button hud-button--shortcut" aria-label="Настройки" title="Настройки (Esc)" @click="() => dialog = 'menu'">
        <HudIcon class="hud-button__shortcut-icon" name="settings" />
      </button>
    </div>

    <GamePanel
      :build-size="buildSize"
      :build-kind="buildKind"
      :building="selectedObject"
      :active-building="activeBuilding"
      :units="selection"
      :player-group="playerGroup"
      :stock="stock"
      :mode="mode"
      @select="(ids) => selectIds(ids)"
      @building="(id) => selectObject(id)"
      @order="(value) => mode = mode === value ? null : value"
      @stop="() => stopSelected()"
      @cancel="() => buildSize = null"
      @spawn="(role) => spawnUnit(role)"
      @destroy="() => dialog = 'destroy'"
    />
    <BuildPanel :size="buildSize" :kind="buildKind" :color="groupColor(playerGroup)" :stock="stock"
      @build="(size, kind) => startBuilding(size, kind)" />

    <div v-if="paused && winners === null" class="hud-frame rts__pause">Пауза</div>
    <GameMenu v-if="dialog === 'menu'" :scenario="scenario" :scenario-index="scenarioIndex" :camera="readCamera" @loaded="(view) => resumeSession(view)" :victory="victory"
      v-model:grid="grid" v-model:health="health" v-model:speed="speed" v-model:axes="axes"
      @scenario="(index, rule) => loadScenario(index, rule)" @close="() => dialog = null" />
    <DiplomacyPanel v-else-if="dialog === 'diplomacy'" :groups="groups"
      @player-group="(group) => changePlayer(group)" @close="() => dialog = null" />
    <GameDialog v-else-if="dialog === 'destroy'" title="Самоуничтожение" @close="() => dialog = null">
      <p>Уничтожить выбранных юнитов ({{ selectedUnits.length }})?</p>
      <div class="rts__dialog-actions">
        <button class="hud-button" @click="() => dialog = null">Отмена</button>
        <button class="hud-button" @click="() => destroySelected()">Уничтожить</button>
      </div>
    </GameDialog>
    <GameDialog v-else-if="winners !== null" class="rts__finished" title="Игра окончена" @close="() => dialog = 'menu'">
      <p v-if="winners.length">
        {{ winners.length > 1 ? (victory.mode === 'economy' ? 'Победители' : 'Победил союз') : 'Победила нация' }}
        {{ winners.map(groupName).join(', ') }}{{ winners.includes(playerGroup) ? ' — это вы!' : '' }}
      </p>
      <p v-else>Ничья.</p>
      <p>{{ objective(victory) }}</p>
      <div class="rts__stats-table"><GameStats /></div>
      <div class="rts__dialog-actions">
        <button class="hud-button" @click="() => dialog = 'menu'">Меню</button>
        <button class="hud-button hud-button--primary" @click="() => loadScenario()">Сыграть ещё раз</button>
      </div>
    </GameDialog>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, toRaw, watch } from 'vue'
import { fogPaths, knownEntities, inSight, type Sight } from '@/game/vision'
import { objective, type VictoryRule } from '@/game/victory'
import { scenarios } from '@/game/scenarios'
import { useStore } from 'vuex'
import GameMap from '@/components/pages/GameMap.vue'
import GameObject from '@/components/pages/GameObject.vue'
import GameUnit from '@/components/pages/GameUnit.vue'
import GamePanel, { type Order } from './GamePanel.vue'
import BuildPanel from './BuildPanel.vue'
import HudIcon from './HudIcon.vue'
import ResourceStrip from './ResourceStrip.vue'
import type { Camera } from '@/game/session'
import GameMenu from './GameMenu.vue'
import GameDialog from './GameDialog.vue'
import GameResource from '@/components/pages/GameResource.vue'
import type { Unit, UnitRole, MoveEvent, AttackTarget } from '@/game/Unit'
import { canPlaceObject, objectCorners, snapObject, type Building, type MapObject } from '@/game/occupancy'
import { worldToScreen } from '@/game/map'
import { groupColor, groupName } from '@/game/groups'
import { isEnemy } from '@/game/diplomacy'
import DiplomacyHud from '@/components/pages/DiplomacyHud.vue'
import GameStats from '@/components/pages/GameStats.vue'
import DiplomacyPanel from '@/components/pages/DiplomacyPanel.vue'
import { groupStores, totalStock, canAfford, buildingCost } from '@/game/economy'
import { type GatherEvent } from '@/game/resources'

const store = useStore()
const dialog = ref<'menu' | 'diplomacy' | 'destroy' | null>(null)
const round = ref(0)
const grid = ref(true)
const axes = ref(false)
const health = ref(true)
const speed = ref(600)
const mode = ref<Order | null>(null)
const pointer = ref<{ x: number; y: number } | null>(null)
const buildKind = ref<Building['kind']>('building')
const buildSize = ref<number | null>(null)

const playerGroup = computed(() => store.state.game.playerGroup as number)
const units = computed(() => store.state.game.units as Unit[])
const objects = computed(() => store.state.game.objects as MapObject[])
const sight = computed(() => store.state.game.vision[playerGroup.value] as Sight)
const fog = computed(() => fogPaths(sight.value.tiles))
const visibleEntities = computed(() => knownEntities(sight.value, units.value, objects.value))
const events = computed(() => store.state.game.events as MoveEvent[])
const gathering = computed(() => store.state.game.gathering as GatherEvent[])
const scenario = computed(() => store.state.game.scenario)
const victory = computed(() => store.state.game.victory as VictoryRule)
const queueByUnit = computed(() => store.state.commandQueue.byUnit as Record<number, MoveEvent[]>)

const moveFor = (unit: Unit) => unit.group === playerGroup.value
  ? events.value.find(event => event.unitId === unit.id)
  : undefined
const gatherFor = (unit: Unit) => gathering.value.find(job => job.unitId === unit.id)?.elapsed
const queueFor = (unit: Unit) => unit.group === playerGroup.value ? queueByUnit.value[unit.id] : undefined

const paused = computed(() => store.state.game.paused as boolean)
const winners = computed(() => store.state.game.winners as number[] | null)

const nationCenter = () => {
  const first = units.value.find(item => item.group === playerGroup.value) ??
    objects.value.find(item => item.kind !== 'resource' && item.group === playerGroup.value)
  return first ? worldToScreen(first.x, first.y) : { x: 0, y: 0 }
}

const gameMap = ref<InstanceType<typeof GameMap> | null>(null)
const startCenter = ref<{ x: number; y: number; zoom?: number }>(nationCenter())
let restoredView: Camera | null = null
const readCamera = () => gameMap.value?.camera() ?? { ...startCenter.value, zoom: 1 }
const resumeSession = (camera: Camera) => {
  restoredView = camera
  mode.value = null
  buildSize.value = null
  pointer.value = null
  dialog.value = null
}
watch([playerGroup, () => store.state.game.vision], () => {
  startCenter.value = restoredView ?? nationCenter()
  restoredView = null
  round.value++
})

const stock = computed(() => totalStock(groupStores(store.state.game.reserves[playerGroup.value], objects.value, playerGroup.value)))
const groups = computed(() => [...new Set([
  ...Object.keys(store.state.game.reserves).map(Number),
  ...units.value.map(unit => unit.group),
  ...objects.value.flatMap(object => object.kind === 'resource' ? [] : [object.group]),
])].sort((a, b) => a - b))
const selection = computed(() => units.value.filter(unit => unit.selected && inSight(sight.value, unit)))
// Чужой юнит виден в HUD, но не попадает в приказы и очереди игрока.
const selectedUnits = computed(() => selection.value.filter(unit => unit.group === playerGroup.value))
const selectedObject = computed(() => objects.value.find((object): object is Building =>
  object.kind !== 'resource' && object.id === store.state.game.selectedObjectId && inSight(sight.value, object)))

const activeBuilding = computed(() => {
  const building = selectedObject.value
  return !buildSize.value && building?.group === playerGroup.value ? building.kind : undefined
})

const nextFrame = (delta: number) => {
  if (dialog.value || winners.value !== null || paused.value) {
    return
  }
  store.dispatch('game/nextFrame', delta)
}

const setPaused = (value: boolean) => {
  store.dispatch('game/setPaused', value)
}

const scenarioIndex = computed(() => {
  const active = toRaw(scenario.value)
  return Math.max(0, scenarios.findIndex(item => active.draftId ? item.draftId === active.draftId : !item.draftId && item.name === active.name))
})

const changePlayer = (group: number) => {
  mode.value = null
  buildSize.value = null
  store.dispatch('game/setPlayerGroup', group)
}

const loadScenario = (index?: number, rule?: VictoryRule) => {
  dialog.value = null
  mode.value = null
  buildSize.value = null
  store.dispatch('game/loadScenario', rule && index !== undefined ? { index, rule } : index)
}

const onKeyDown = (event: KeyboardEvent) => {
  if (dialog.value || winners.value !== null) {
    return
  }
  if (event.code === 'Escape' && !event.repeat) {
    if (mode.value || buildSize.value) {
      mode.value = null
      buildSize.value = null
    } else if (selection.value.length || selectedObject.value) selectIds([])
    else dialog.value = 'menu'
    return
  }
  if (event.code !== 'KeyP' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) {
    return
  }
  setPaused(!paused.value)
}

const attackCursor = computed(() => {
  if (selectedUnits.value.some(unit => unit.role === 'fighter')) {
    return 'sword'
  }
  if (selectedUnits.value.some(unit => unit.role === 'archer')) {
    return 'bow'
  }
  return 'pointer'
})
const canGather = computed(() => selectedUnits.value.some(unit => unit.role === 'worker'))
const fieldCursor = computed(() => {
  if (buildSize.value) {
    return 'build'
  }
  if (mode.value === 'attack') {
    return attackCursor.value
  }
  if (mode.value === 'gather') {
    return 'pickaxe'
  }
  return selectedUnits.value.length ? 'boot' : 'pointer'
})
const targetCursor = (item: Unit | MapObject) => {
  if (mode.value || buildSize.value) {
    return
  }
  if (!('group' in item)) {
    return canGather.value ? 'pickaxe' : 'pointer'
  }
  return isEnemy(store.state.game.alliances, playerGroup.value, item.group) ? attackCursor.value : 'pointer'
}

const startBuilding = (size: number, kind: Building['kind']) => {
  mode.value = null
  pointer.value = null
  buildSize.value = size
  buildKind.value = kind
}

const ghost = computed(() => buildSize.value && pointer.value
  ? { ...snapObject(pointer.value.x, pointer.value.y, buildSize.value), size: buildSize.value }
  : null)
const ghostPoints = computed(() => ghost.value
  ? objectCorners(ghost.value).map(point => `${point.x},${point.y}`).join(' ')
  : '')
const ghostValid = computed(() => !!ghost.value && inSight(sight.value, ghost.value, true) && canAfford(stock.value, buildingCost(ghost.value.size, buildKind.value)) && canPlaceObject(ghost.value, units.value, objects.value))

const onPointerMove = (x: number, y: number) => {
  if (buildSize.value) {
    pointer.value = { x, y }
  }
}

const onBackgroundClick = (x: number, y: number, additive: boolean) => {
  if (buildSize.value) {
    store.dispatch('game/placeBuilding', { ...snapObject(x, y, buildSize.value), size: buildSize.value, kind: buildKind.value })
    return
  }
  if (mode.value === 'move') {
    onCommand(x, y, additive)
    return
  }
  if (!additive && !mode.value) {
    selectIds([])
  }
}

const selectIds = (ids: number[]) => {
  mode.value = null
  buildSize.value = null
  store.dispatch('game/selectUnits', ids)
}

watch(selectedUnits, list => {
  if (!list.length) {
    mode.value = null
  }
})

const selectUnit = (id: number, additive: boolean) => {
  if (mode.value === 'attack') {
    return attack({ kind: 'unit', id }, additive)
  }
  const unit = units.value.find(unit => unit.id === id)
  if (!unit) {
    return
  }
  mode.value = null
  buildSize.value = null
  store.dispatch('game/toggleSelection', { id, additive })
}

const selectObject = (id: number) => {
  if (mode.value === 'attack') {
    return attack({ kind: 'object', id }, false)
  }
  const object = objects.value.find(object => object.id === id)
  if (!object || object.kind === 'resource') {
    return
  }
  buildSize.value = null
  mode.value = null
  store.dispatch('game/selectObject', id)
}

const spawnUnit = (role: UnitRole) => {
  if (selectedObject.value?.group === playerGroup.value) {
    store.dispatch('game/spawnUnit', { objectId: selectedObject.value.id, role })
  }
}

const stopSelected = () => {
  mode.value = null
  const ids = selectedUnits.value.map(unit => unit.id)
  store.dispatch('game/stopSelected', ids)
}

const destroySelected = () => {
  dialog.value = null
  const ids = selectedUnits.value.map(unit => unit.id)
  store.dispatch('game/destroySelected', ids)
}

const attack = (target: AttackTarget, queue: boolean) => {
  if (buildSize.value) {
    buildSize.value = null
    return
  }
  const place = target.kind === 'unit'
    ? units.value.find(unit => unit.id === target.id)
    : objects.value.find(object => object.id === target.id)
  if (!place || ('kind' in place && place.kind === 'resource')) {
    return
  }
  if (!isEnemy(store.state.game.alliances, playerGroup.value, place.group)) {
    if (mode.value === 'attack') {
      return
    }
    if ('kind' in place && place.kind === 'warehouse' && !queue && place.group === playerGroup.value
      && selectedUnits.value.some(unit => unit.role === 'worker' && unit.cargo)) {
      gather(place.id)
    } else {
      onCommand(place.x, place.y, queue)
    }
    return
  }
  const ids = selectedUnits.value.filter(unit => unit.role !== 'worker').map(unit => unit.id)
  if (!ids.length) {
    return
  }
  mode.value = null
  store.dispatch('game/attackSelected', { unitIds: ids, target })
}

const gather = (targetId: number) => {
  if (buildSize.value) {
    buildSize.value = null
    return
  }
  const target = objects.value.find(object => object.id === targetId)
  const unitIds = selectedUnits.value
    .filter(unit => unit.role === 'worker' && (target?.kind === 'resource' || unit.cargo))
    .map(unit => unit.id)
  if (!unitIds.length) {
    return
  }
  mode.value = null
  store.dispatch('game/gatherSelected', { unitIds, targetId })
}

const selectArea = (left: number, top: number, right: number, bottom: number, additive: boolean) => {
  mode.value = null
  buildSize.value = null
  store.dispatch('game/selectArea', { left, top, right, bottom, additive })
}

const onCommand = (x: number, y: number, queue: boolean) => {
  if (buildSize.value) {
    buildSize.value = null
    return
  }
  mode.value = null
  store.dispatch('game/moveSelected', { x, y, queue })
}
onMounted(() => window.addEventListener('keydown', onKeyDown))
onUnmounted(() => window.removeEventListener('keydown', onKeyDown))
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.rts {
  --gutter: clamp(10px, 1.25vw, 22px);
  --dock: clamp(196px, min(27dvh, 18vw), 248px);
  --build-size: calc(var(--dock) + clamp(14px, 1.6vw, 26px));
  --edge: calc(var(--dock) + var(--gutter) * 2);
  --lift: calc(var(--dock) * .64);
  --tray: clamp(143px, 17dvh, 174px);
  --tray-top: calc(var(--tray) + var(--gutter) + 10px);
  --popup-bottom: calc(var(--tray-top) + 45px);

  position: fixed;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  font: 14px/1.35 ui.$font;
  color: ui.$ivory;
  font-variant-numeric: tabular-nums;
  background: #202b2a;
  user-select: none;

  &__entity--remembered {
    opacity: .6;
    filter: grayscale(.85);
    pointer-events: none;
  }

  &__ghost {
    fill: ui.$color-ghost-invalid-fill;
    stroke: ui.$color-ghost-invalid;
    stroke-width: 2;

    &--valid {
      fill: ui.$color-ghost-valid-fill;
      stroke: ui.$color-ghost-valid;
    }
  }

  &__shade {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(ellipse at 50% 45%, transparent 42%, #142e2329 75%, #11212077);
  }

  &__stock {
    position: absolute;
    top: var(--gutter);
    left: 50%;
    transform: translateX(-50%);
    padding: 6px 10px;
    font-size: 16px;

    @media (max-width: 950px) {
      left: 57%;
      padding: 5px 6px;
      font-size: 14px;
    }

    @media #{ui.$compact-screen} {
      left: 52%;
      font-size: 13px;
    }

    @media (max-width: 560px) {
      top: 56px;
      left: 50%;
    }
  }

  &__controls {
    position: absolute;
    top: var(--gutter);
    right: var(--gutter);
    display: flex;
    gap: 10px;
  }

  &__pause {
    position: absolute;
    top: 21%;
    left: 50%;
    transform: translateX(-50%);
    padding: 10px 24px;
    font: bold 20px ui.$title-font;
    color: ui.$gold;
    pointer-events: none;
  }

  &__finished {
    width: min(840px, 94vw);
  }

  &__stats-table {
    margin-top: 16px;
    overflow-x: auto;
  }

  &__dialog-actions {
    margin-top: 22px;
    display: flex;
    justify-content: center;
    gap: 12px;
  }

  @media #{ui.$compact-screen} {
    --lift: 80px;
    --dock: 205px;
    --gutter: 9px;
    --tray: clamp(130px, 22dvh, 165px);
    font-size: 13px;

    &--trading {
      --tray: 226px;
    }

    &--recruiting {
      --tray: 148px;
    }
  }
}
</style>
