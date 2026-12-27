<template>
  <main class="rts" aria-label="Игровое поле">
    <GameMap
        :key="round" ref="gameMap"
        :entities="visibleEntities" :fog="fog" :start-center="startCenter"
        :cursor="fieldCursor"
        :grid="grid || !!buildSize"
        :axes="axes"
        :speed="speed"
        :locked="!!dialog || winners !== null"
        @pointer-leave="() => { pointer = null }"
        @tick="(delta) => nextFrame(delta)"
        @background-click="(x, y, additive) => onBackgroundClick(x, y, additive)"
        @pointer-move="(x, y) => onPointerMove(x, y)"
        @select-area="(left, top, right, bottom, additive) => selectArea(left, top, right, bottom, additive)"
        @command="(x, y, queue) => onCommand(x, y, queue)"
    >
      <g v-for="entity in visibleEntities" :key="`${entity.kind}-${entity.item.id}`"
         :data-cursor="entity.remembered ? undefined : targetCursor(entity.item)"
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
            @select="() => selectResource(entity.item.id)"
        />
        <GameUnit
            v-else-if="entity.kind === 'unit'"
            :unit="entity.item"
            :health="health"
            :move-event="entity.item.group === playerGroup ? events.find(event => event.unitId === entity.item.id) : undefined"
            :gather-elapsed="gathering.find(job => job.unitId === entity.item.id)?.elapsed"
            :queue="entity.item.group === playerGroup ? store.state.commandQueue.byUnit[entity.item.id] : undefined"
            @select="(additive) => selectUnit(entity.item.id, additive)"
            @target="(queue) => attack({ kind: 'unit', id: entity.item.id }, queue)"
        />
      </g>
      <polygon
          v-if="ghost"
          :points="ghostPoints"
          :fill="ghostValid ? 'rgba(141, 220, 120, 0.35)' : 'rgba(230, 90, 80, 0.35)'"
          :stroke="ghostValid ? '#8ddc78' : '#e65a50'"
          stroke-width="2"
          pointer-events="none"
      />
    </GameMap>
    <div class="rts__shade"/>

    <DiplomacyHud :groups="groups" @open="() => { dialog = 'diplomacy' }"/>
    <ResourceStrip class="rts__stock frame" :stock="stock" :aria-label="'Запасы · ' + groupName(playerGroup)"/>
    <div class="rts__controls">
      <button class="hud-control hud-control--shortcut frame" :disabled="winners !== null"
              :aria-label="paused ? 'Продолжить' : 'Пауза'"
              :title="paused ? 'Продолжить (P)' : 'Пауза (P)'" @click="() => setPaused(!paused)">
        <HudIcon class="hud-control__icon" :name="paused ? 'play' : 'pause'"/>
      </button>
      <button class="hud-control hud-control--shortcut frame" aria-label="Настройки"
              title="Настройки (Esc)" @click="() => { dialog = 'menu' }">
        <HudIcon class="hud-control__icon" name="settings"/>
      </button>
    </div>

    <GamePanel
        :build-size="buildSize"
        :build-kind="buildKind"
        :building="selectedObject"
        :units="selection"
        :player-group="playerGroup"
        :stock="stock"
        :mode="mode"
        @select="(ids) => selectIds(ids)"
        @building="(id) => selectObject(id)"
        @order="(order) => toggleOrder(order)"
        @stop="() => stopSelected()"
        @cancel="() => { buildSize = null }"
        @spawn="(role) => spawnUnit(role)"
        @destroy="() => { dialog = 'destroy' }"
    />
    <BuildPanel :size="buildSize" :kind="buildKind" :color="groupColor(playerGroup)" :stock="stock"
                @build="(size, kind) => startBuilding(size, kind)"/>

    <div v-if="paused && winners === null" class="rts__pause frame">Пауза</div>
    <GameMenu v-if="dialog === 'menu'" :scenario="store.state.game.scenario" :scenario-index="scenarioIndex"
              :camera="readCamera" :victory="store.state.game.victory"
              @loaded="(camera) => resumeSession(camera)"
              v-model:grid="grid" v-model:health="health" v-model:speed="speed" v-model:axes="axes"
              @scenario="(index, rule) => loadScenario(index, rule)" @close="() => { dialog = null }"/>
    <DiplomacyPanel v-else-if="dialog === 'diplomacy'" :groups="groups"
                    @player-group="(group) => changePlayer(group)" @close="() => { dialog = null }"/>
    <GameDialog v-else-if="dialog === 'destroy'" title="Самоуничтожение" @close="() => { dialog = null }">
      <p>Уничтожить выбранных юнитов ({{ selectedUnits.length }})?</p>
      <div class="rts__dialog-actions">
        <button class="hud-control" @click="() => { dialog = null }">Отмена</button>
        <button class="hud-control" @click="() => destroySelected()">Уничтожить</button>
      </div>
    </GameDialog>
    <GameDialog v-else-if="winners !== null" class="rts__finished" title="Игра окончена"
                @close="() => { dialog = 'menu' }">
      <p v-if="winners.length">
        {{
          winners.length > 1 ? (store.state.game.victory.mode === 'economy' ? 'Победители' : 'Победил союз') : 'Победила нация'
        }}
        {{ winners.map(groupName).join(', ') }}{{ winners.includes(playerGroup) ? ' — это вы!' : '' }}
      </p>
      <p v-else>Ничья.</p>
      <p>{{ objective(store.state.game.victory) }}</p>
      <div class="rts__stats-table">
        <GameStats/>
      </div>
      <div class="rts__dialog-actions">
        <button class="hud-control" @click="() => { dialog = 'menu' }">Меню</button>
        <button class="hud-control hud-control--gold" @click="() => loadScenario()">Сыграть ещё раз</button>
      </div>
    </GameDialog>
  </main>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, toRaw, watch} from 'vue'
import {fogPaths, inSight, knownEntities, type Sight} from '@/game/vision'
import {objective, type VictoryRule} from '@/game/victory'
import {scenarios} from '@/game/scenarios'
import {useStore} from 'vuex'
import GameMap from '@/components/pages/GameMap.vue'
import GameObject from '@/components/pages/GameObject.vue'
import GameUnit from '@/components/pages/GameUnit.vue'
import GamePanel, {type Order} from './GamePanel.vue'
import BuildPanel from './BuildPanel.vue'
import HudIcon from './HudIcon.vue'
import ResourceStrip from './ResourceStrip.vue'
import type {Camera} from '@/game/session'
import GameMenu from './GameMenu.vue'
import GameDialog from './GameDialog.vue'
import GameResource from '@/components/pages/GameResource.vue'
import type {AttackEvent, AttackTarget, MoveEvent, Unit, UnitRole} from '@/game/Unit'
import {UNIT_CENTER_OFFSET_Y} from '@/game/Unit'
import {type Building, canPlaceObject, type MapObject, objectCorners, snapObject, UNIT_RADIUS} from '@/game/occupancy'
import {cameraSpeed, screenToWorld, world, worldToScreen} from '@/game/map'
import {groupColor, groupName} from '@/game/groups'
import {isEnemy} from '@/game/diplomacy'
import DiplomacyHud from '@/components/pages/DiplomacyHud.vue'
import GameStats from '@/components/pages/GameStats.vue'
import DiplomacyPanel from '@/components/pages/DiplomacyPanel.vue'
import {buildingCost, canAfford, groupStores, totalStock} from '@/game/economy'
import {type GatherEvent} from '@/game/resources'

const store = useStore()
const dialog = ref<'menu' | 'diplomacy' | 'destroy' | null>(null)
const round = ref(0)
const grid = ref(true)
const axes = ref(false)
const health = ref(true)
const speed = ref(cameraSpeed.default)
const mode = ref<Order | null>(null)
const units = computed(() => store.state.game.units as Unit[])
const objects = computed(() => store.state.game.objects as MapObject[])
const sight = computed(() => store.state.game.vision[playerGroup.value] as Sight)
const fog = computed(() => fogPaths(sight.value.tiles))
const visibleEntities = computed(() => knownEntities(sight.value, units.value, objects.value))
const events = computed(() => store.state.game.events as MoveEvent[])
const attacks = computed(() => store.state.game.attacks as AttackEvent[])
const gathering = computed(() => store.state.game.gathering as GatherEvent[])
const busyIds = () => new Set([...events.value, ...attacks.value, ...gathering.value].map(event => event.unitId))
const paused = computed(() => store.state.game.paused as boolean)
const winners = computed(() => store.state.game.winners as number[] | null)
const playerGroup = computed(() => store.state.game.playerGroup as number)
const nationCenter = () => {
  const first = units.value.find(item => item.group === playerGroup.value) ??
      objects.value.find(item => item.kind !== 'resource' && item.group === playerGroup.value)
  return first ? worldToScreen(first.x, first.y) : {x: 0, y: 0}
}
const gameMap = ref<InstanceType<typeof GameMap> | null>(null)
const startCenter = ref<{ x: number; y: number; zoom?: number }>(nationCenter())
let restoredView: Camera | null = null
const readCamera = () => gameMap.value?.camera() ?? {...startCenter.value, zoom: 1}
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

const nextFrame = (delta: number) => {
  if (dialog.value || winners.value !== null || paused.value) return
  const activeBefore = busyIds()
  store.commit('game/nextFrame', delta)
  if (winners.value !== null) return
  const activeAfter = busyIds()
  activeBefore.forEach(id => {
    if (activeAfter.has(id)) return
    if (!units.value.some(unit => unit.id === id)) {
      store.commit('commandQueue/clear', [id])
      return
    }
    const next = (store.state.commandQueue.byUnit[id] as MoveEvent[] | undefined)?.[0]
    if (!next) return
    store.commit('commandQueue/shift', id)
    store.commit('game/setMoveEvents', [next])
  })
}

const setPaused = (value: boolean) => {
  store.commit('game/setPaused', value)
}

const scenarioIndex = computed(() => {
  const active = toRaw(store.state.game.scenario)
  return Math.max(0, scenarios.findIndex(item => active.draftId ? item.draftId === active.draftId : !item.draftId && item.name === active.name))
})
const changePlayer = (group: number) => {
  mode.value = null
  buildSize.value = null
  store.commit('game/setPlayerGroup', group)
}

const loadScenario = (index?: number, rule?: VictoryRule) => {
  dialog.value = null
  mode.value = null
  buildSize.value = null
  store.commit('commandQueue/reset')
  store.commit('game/loadScenario', rule && index !== undefined ? {index, rule} : index)
}

const onKeyDown = (event: KeyboardEvent) => {
  if (dialog.value || winners.value !== null) return
  if (event.code === 'Escape' && !event.repeat) {
    if (mode.value || buildSize.value) {
      mode.value = null
      buildSize.value = null
    } else if (selection.value.length || selectedObject.value) selectIds([])
    else dialog.value = 'menu'
    return
  }
  if (event.code !== 'KeyP' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
  setPaused(!paused.value)
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})

const buildSize = ref<number | null>(null)
const buildKind = ref<Building['kind']>('building')
const toggleOrder = (order: Order) => {
  mode.value = mode.value === order ? null : order
}

const attackCursor = computed(() => {
  if (selectedUnits.value.some(unit => unit.role === 'fighter')) return 'sword'
  if (selectedUnits.value.some(unit => unit.role === 'archer')) return 'bow'
  return 'pointer'
})
const canGather = computed(() => selectedUnits.value.some(unit => unit.role === 'worker'))
const fieldCursor = computed(() => {
  if (buildSize.value) return 'build'
  if (mode.value === 'attack') return attackCursor.value
  if (mode.value === 'gather') return 'pickaxe'
  return selectedUnits.value.length ? 'boot' : 'pointer'
})
const targetCursor = (item: Unit | MapObject) => {
  if (mode.value || buildSize.value) return
  if (!('group' in item)) return canGather.value ? 'pickaxe' : 'pointer'
  return isEnemy(store.state.game.alliances, playerGroup.value, item.group) ? attackCursor.value : 'pointer'
}

const startBuilding = (size: number, kind: Building['kind']) => {
  mode.value = null
  pointer.value = null
  buildSize.value = size
  buildKind.value = kind
}
const pointer = ref<{ x: number; y: number } | null>(null)
const ghost = computed(() => buildSize.value && pointer.value
    ? {...snapObject(pointer.value.x, pointer.value.y, buildSize.value), size: buildSize.value}
    : null)
const ghostPoints = computed(() => ghost.value
    ? objectCorners(ghost.value).map(point => `${point.x},${point.y}`).join(' ')
    : '')
const ghostValid = computed(() => !!ghost.value && inSight(sight.value, ghost.value, true) && canAfford(stock.value, buildingCost(ghost.value.size, buildKind.value)) && canPlaceObject(ghost.value, units.value, objects.value))

const onPointerMove = (x: number, y: number) => {
  if (buildSize.value) pointer.value = {x, y}
}

const onBackgroundClick = (x: number, y: number, additive: boolean) => {
  if (buildSize.value) {
    store.commit('game/placeBuilding', {
      ...snapObject(x, y, buildSize.value),
      size: buildSize.value,
      kind: buildKind.value
    })
    return
  }
  if (mode.value === 'move') {
    onCommand(x, y, additive)
    return
  }
  if (!additive && !mode.value) selectIds([])
}

const selectIds = (ids: number[]) => {
  mode.value = null
  buildSize.value = null
  store.commit('game/selectUnits', ids)
}

watch(selectedUnits, list => {
  if (!list.length) mode.value = null
})

const selectUnit = (id: number, additive: boolean) => {
  if (mode.value === 'attack') return attack({kind: 'unit', id}, additive)
  const unit = units.value.find(unit => unit.id === id)
  if (!unit) return
  if (!additive || unit.group !== playerGroup.value) return selectIds([id])
  const ids = selectedUnits.value.map(unit => unit.id)
  if (ids.includes(id)) {
    selectIds(ids.filter(selectedId => selectedId !== id))
  } else {
    selectIds([...ids, id])
  }
}

const selectObject = (id: number) => {
  if (mode.value === 'attack') return attack({kind: 'object', id}, false)
  const object = objects.value.find(object => object.id === id)
  if (!object || object.kind === 'resource') return
  buildSize.value = null
  mode.value = null
  store.commit('game/selectObject', id)
}

const spawnUnit = (role: UnitRole) => {
  if (selectedObject.value?.group === playerGroup.value) store.commit('game/spawnUnit', {
    objectId: selectedObject.value.id,
    role
  })
}

const stopSelected = () => {
  mode.value = null
  const ids = selectedUnits.value.map(unit => unit.id)
  store.commit('commandQueue/clear', ids)
  store.commit('game/stopUnits', ids)
}

const destroySelected = () => {
  dialog.value = null
  const ids = selectedUnits.value.map(unit => unit.id)
  store.commit('commandQueue/clear', ids)
  store.commit('game/destroyUnits', ids)
}

const attack = (target: AttackTarget, queue: boolean) => {
  if (buildSize.value) {
    buildSize.value = null
    return
  }
  const place = target.kind === 'unit'
      ? units.value.find(unit => unit.id === target.id)
      : objects.value.find(object => object.id === target.id)
  if (!place || ('kind' in place && place.kind === 'resource')) return
  if (!isEnemy(store.state.game.alliances, playerGroup.value, place.group)) {
    if (mode.value === 'attack') return
    if ('kind' in place && place.kind === 'warehouse' && !queue && place.group === playerGroup.value
        && selectedUnits.value.some(unit => unit.role === 'worker' && unit.cargo)) {
      gather(place.id)
    } else {
      onCommand(place.x, place.y, queue)
    }
    return
  }
  const ids = selectedUnits.value.filter(unit => unit.role !== 'worker').map(unit => unit.id)
  if (!ids.length) return
  store.commit('commandQueue/clear', ids)
  mode.value = null
  store.commit('game/attack', {unitIds: ids, target})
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
  if (!unitIds.length) return
  store.commit('commandQueue/clear', unitIds)
  mode.value = null
  store.commit('game/gather', {unitIds, targetId})
}

const selectResource = (id: number) => {
  if (mode.value === 'gather') gather(id)
}

const selectArea = (left: number, top: number, right: number, bottom: number, additive: boolean) => {
  const ids = units.value.filter(unit => {
    if (unit.group !== playerGroup.value) return false
    const point = worldToScreen(unit.x, unit.y)
    const centerY = point.y + UNIT_CENTER_OFFSET_Y
    return point.x >= left && point.x <= right && centerY >= top && centerY <= bottom
  }).map(unit => unit.id)
  const previous = additive ? selectedUnits.value.map(unit => unit.id) : []
  selectIds([...new Set([...previous, ...ids])])
}

const onCommand = (x: number, y: number, queue: boolean) => {
  if (buildSize.value) {
    buildSize.value = null
    return
  }
  mode.value = null
  const selected = [...selectedUnits.value]
  if (!selected.length) return

  const destination = worldToScreen(x, y)
  const spacing = UNIT_RADIUS * 2
  const columns = Math.ceil(Math.sqrt(selected.length))
  const rows = Math.ceil(selected.length / columns)

  const slots = selected.map((_, index) => {
    const row = Math.floor(index / columns)
    const countInRow = Math.min(columns, selected.length - row * columns)
    const column = index % columns
    return {
      x: destination.x + (column - (countInRow - 1) / 2) * spacing,
      y: destination.y + (row - (rows - 1) / 2) * spacing,
    }
  }).sort((a, b) => a.x - b.x)
  selected.sort((a, b) => worldToScreen(a.x, a.y).x - worldToScreen(b.x, b.y).x)

  const moves = selected.map((unit, index) => {
    const target = screenToWorld(slots[index].x, slots[index].y)
    return {
      unitId: unit.id,
      x: Math.max(-world.width / 2, Math.min(world.width / 2, target.x)),
      y: Math.max(-world.height / 2, Math.min(world.height / 2, target.y)),
    }
  })
  if (queue) {
    moves.forEach(move => {
      if (busyIds().has(move.unitId)) {
        store.commit('commandQueue/add', move)
      } else {
        store.commit('game/setMoveEvents', [move])
      }
    })
  } else {
    store.commit('commandQueue/clear', moves.map(move => move.unitId))
    store.commit('game/stopAttacks', moves.map(move => move.unitId))
    store.commit('game/setMoveEvents', moves)
  }
}
</script>

<style scoped lang="scss">
.rts {
  --tray: clamp(143px, 17dvh, 174px);
  --tray-top: calc(var(--tray) + var(--gutter) + 10px);

  &__entity--remembered {
    opacity: .6;
    filter: grayscale(.85);
    pointer-events: none;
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
    font: bold 20px var(--title);
    color: var(--gold);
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

  @media (max-width: 950px) {
    &__stock {
      left: 57%;
      padding: 5px 6px;
      font-size: 14px;
    }
  }

  @media (max-width: 760px), (max-height: 550px) {
    --tray: clamp(130px, 22dvh, 165px);

    &:has(.game-panel--trading) {
      --tray: 226px;
    }

    &:has(.game-panel--recruiting) {
      --tray: 148px;
    }

    &__stock {
      left: 52%;
      font-size: 13px;
    }
  }

  @media (max-width: 560px) {
    &__stock {
      top: 56px;
      left: 50%;
    }
  }
}
</style>
