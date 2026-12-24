<template>
  <main
    class="rts"
    :class="{ 'rts--trading': activeBuilding === 'market', 'rts--recruiting': activeBuilding === 'building' }"
    aria-label="Игровое поле"
  >
    <GameMap
      :key="round"
      ref="gameMap"
      :entities="visibleEntities"
      :fog="fog"
      :start-center="startCenter"
      :cursor="fieldCursor"
      :grid="settings.grid || !!buildSize"
      :axes="settings.axes"
      :speed="settings.speed"
      :locked="!!dialog || winners !== null"
      @pointer-leave="() => (pointer = null)"
      @tick="(delta) => nextFrame(delta)"
      @background-click="
        (x, y, additive) => store.dispatch('game/backgroundClick', { x, y, queue: additive })
      "
      @pointer-move="(x, y) => onPointerMove(x, y)"
      @select-area="
        (left, top, right, bottom, additive) =>
          store.dispatch('game/selectArea', { left, top, right, bottom, additive })
      "
      @command="(x, y, queue) => store.dispatch('game/commandPoint', { x, y, queue })"
    >
      <g
        v-for="entity in visibleEntities"
        :key="`${entity.kind}-${entity.item.id}`"
        :data-cursor="entity.remembered ? undefined : targetCursor(entity.item)"
        class="rts__entity"
        :class="{ 'rts__entity--remembered': entity.remembered }"
      >
        <GameObject
          v-if="entity.kind === 'object' && entity.item.kind !== 'resource'"
          :object="entity.item"
          :remembered="entity.remembered"
          :health="settings.health"
          :selected="entity.item.id === selectedObject?.id"
          @select="
            () => store.dispatch('game/selectTarget', { target: { kind: 'object', id: entity.item.id } })
          "
          @target="
            (queue) =>
              store.dispatch('game/interactWithTarget', {
                target: { kind: 'object', id: entity.item.id },
                queue,
              })
          "
        />
        <GameResource
          v-else-if="entity.kind === 'object' && entity.item.kind === 'resource'"
          :node="entity.item"
          :remembered="entity.remembered"
          @gather="() => store.dispatch('game/gatherSelected', entity.item.id)"
          @select="() => mode === 'gather' && store.dispatch('game/gatherSelected', entity.item.id)"
        />
        <GameUnit
          v-else-if="entity.kind === 'unit'"
          :unit="entity.item"
          :health="settings.health"
          :move-event="moveFor(entity.item)"
          :gather-elapsed="gatherFor(entity.item)"
          :queue="queueFor(entity.item)"
          @select="
            (additive) =>
              store.dispatch('game/selectTarget', { target: { kind: 'unit', id: entity.item.id }, additive })
          "
          @target="
            (queue) =>
              store.dispatch('game/interactWithTarget', {
                target: { kind: 'unit', id: entity.item.id },
                queue,
              })
          "
        />
      </g>
      <polygon
        v-if="ghost"
        :points="ghostPoints"
        class="rts__ghost"
        :class="{ 'rts__ghost--valid': ghost.valid }"
        pointer-events="none"
      />
    </GameMap>
    <div class="rts__shade" />

    <DiplomacyHud @open="() => (dialog = 'diplomacy')" />
    <ResourceStrip
      class="frame rts__stock"
      :stock="stock"
      :aria-label="'Запасы · ' + groupName(playerGroup)"
    />
    <div class="rts__controls">
      <button
        class="hud-button frame shortcut"
        :disabled="winners !== null"
        :aria-label="paused ? 'Продолжить' : 'Пауза'"
        :title="paused ? 'Продолжить (P)' : 'Пауза (P)'"
        @click="() => setPaused(!paused)"
      >
        <HudIcon class="shortcut__icon" :name="paused ? 'play' : 'pause'" />
      </button>
      <button
        class="hud-button frame shortcut"
        aria-label="Настройки"
        title="Настройки (Esc)"
        @click="() => (dialog = 'menu')"
      >
        <HudIcon class="shortcut__icon" name="settings" />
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
      @select="(ids) => store.dispatch('game/selectUnits', ids)"
      @building="(id) => store.dispatch('game/selectTarget', { target: { kind: 'object', id } })"
      @order="(value) => store.dispatch('gameUi/toggleOrder', value)"
      @stop="() => store.dispatch('game/stopSelected')"
      @cancel="() => store.dispatch('gameUi/reset')"
      @spawn="(role) => store.dispatch('game/spawnUnit', role)"
      @destroy="() => (dialog = 'destroy')"
    />
    <BuildPanel
      :size="buildSize"
      :kind="buildKind"
      :color="groupColor(playerGroup)"
      :stock="stock"
      @build="(size, kind) => startBuilding(size, kind)"
    />

    <div v-if="paused && winners === null" class="frame rts__pause">Пауза</div>
    <GameMenu
      v-if="dialog === 'menu'"
      :camera="readCamera"
      @loaded="() => (dialog = null)"
      @scenario="(index, rule) => loadScenario(index, rule)"
      @close="() => (dialog = null)"
    />
    <DiplomacyPanel v-else-if="dialog === 'diplomacy'" @close="() => (dialog = null)" />
    <GameDialog v-else-if="dialog === 'destroy'" title="Самоуничтожение" @close="() => (dialog = null)">
      <p>Уничтожить выбранных юнитов ({{ selectedUnits.length }})?</p>
      <div class="rts__dialog-actions">
        <button class="hud-button" @click="() => (dialog = null)">Отмена</button>
        <button class="hud-button" @click="() => destroySelected()">Уничтожить</button>
      </div>
    </GameDialog>
    <GameDialog
      v-else-if="winners !== null"
      class="rts__finished"
      title="Игра окончена"
      @close="() => (dialog = 'menu')"
    >
      <p v-if="winners.length">
        {{
          winners.length > 1 ? (victory.mode === 'economy' ? 'Победители' : 'Победил союз') : 'Победила нация'
        }}
        {{ winners.map(groupName).join(', ') }}{{ winners.includes(playerGroup) ? ' — это вы!' : '' }}
      </p>
      <p v-else>Ничья.</p>
      <p>{{ objective(victory) }}</p>
      <div class="rts__stats-table"><GameStats /></div>
      <div class="rts__dialog-actions">
        <button class="hud-button" @click="() => (dialog = 'menu')">Меню</button>
        <button class="hud-button hud-button--primary" @click="() => loadScenario()">Сыграть ещё раз</button>
      </div>
    </GameDialog>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { isEnemy } from '@/game/diplomacy'
import { groupColor, groupName } from '@/game/groups'
import { worldToScreen } from '@/game/map'
import { objectCorners, type Building, type MapObject } from '@/game/occupancy'
import type { Unit } from '@/game/Unit'
import { objective, type VictoryRule } from '@/game/victory'
import { useStore, useGameGetter } from '@/store/useStore'

import BuildPanel from './BuildPanel.vue'
import DiplomacyHud from './DiplomacyHud.vue'
import DiplomacyPanel from './DiplomacyPanel.vue'
import GameDialog from './GameDialog.vue'
import GameMap from './GameMap.vue'
import GameMenu from './GameMenu.vue'
import GameObject from './GameObject.vue'
import GamePanel from './GamePanel.vue'
import GameResource from './GameResource.vue'
import GameStats from './GameStats.vue'
import GameUnit from './GameUnit.vue'
import HudIcon from './HudIcon.vue'
import ResourceStrip from './ResourceStrip.vue'

const store = useStore()
const dialog = ref<'menu' | 'diplomacy' | 'destroy' | null>(null)
const round = ref(0)

const settings = computed(() => store.state.settings)
const mode = computed(() => store.state.gameUi.mode)
const build = computed(() => store.state.gameUi.build)
const buildKind = computed(() => build.value?.kind ?? 'building')
const buildSize = computed(() => build.value?.size ?? null)
const pointer = ref<{ x: number; y: number } | null>(null)
const playerGroup = computed(() => store.state.game.playerGroup)
const fog = useGameGetter('fog')
const visibleEntities = useGameGetter('visibleEntities')
const events = computed(() => store.state.game.events)
const gathering = computed(() => store.state.game.gathering)
const victory = computed(() => store.state.game.victory)
const queueByUnit = computed(() => store.state.commandQueue.byUnit)

const moveFor = (unit: Unit) =>
  unit.group === playerGroup.value ? events.value.find((event) => event.unitId === unit.id) : undefined
const gatherFor = (unit: Unit) => gathering.value.find((job) => job.unitId === unit.id)?.elapsed
const queueFor = (unit: Unit) => (unit.group === playerGroup.value ? queueByUnit.value[unit.id] : undefined)

const paused = computed(() => store.state.game.paused)
const winners = computed(() => store.state.game.winners)

const ownUnits = useGameGetter('ownUnits')
const ownBuildings = useGameGetter('ownBuildings')
const nationCenter = () => {
  const first = ownUnits.value[0] ?? ownBuildings.value[0]
  return first ? worldToScreen(first.x, first.y) : { x: 0, y: 0 }
}
const gameMap = ref<InstanceType<typeof GameMap> | null>(null)
const startCenter = ref<{ x: number; y: number; zoom?: number }>(nationCenter())

const readCamera = () => gameMap.value?.camera() ?? { ...startCenter.value, zoom: 1 }
watch(
  [playerGroup, () => store.state.game.vision, () => store.state.sessions.camera],
  ([, , camera], [, , previous]) => {
    startCenter.value = camera && camera !== previous ? camera : nationCenter()
    pointer.value = null
    round.value++
  },
)
const stock = useGameGetter('stock')
const selection = useGameGetter('selection')
const selectedUnits = useGameGetter('selectedUnits')
const selectedObject = useGameGetter('selectedObject')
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

const loadScenario = (index?: number, rule?: VictoryRule) => {
  dialog.value = null
  store.dispatch('game/loadScenario', rule && index !== undefined ? { index, rule } : index)
}
const onKeyDown = (event: KeyboardEvent) => {
  if (dialog.value || winners.value !== null) {
    return
  }
  if (event.code === 'Escape' && !event.repeat) {
    if (mode.value || buildSize.value) {
      store.dispatch('gameUi/reset')
    } else if (selection.value.length || selectedObject.value) {
      store.dispatch('game/selectUnits', [])
    } else {
      dialog.value = 'menu'
    }
    return
  }
  if (event.code !== 'KeyP' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest('input, textarea, select, [contenteditable]')
  ) {
    return
  }
  setPaused(!paused.value)
}

const attackCursor = computed(() => {
  if (selectedUnits.value.some((unit) => unit.role === 'fighter')) {
    return 'sword'
  }
  if (selectedUnits.value.some((unit) => unit.role === 'archer')) {
    return 'bow'
  }
  return 'pointer'
})
const canGather = computed(() => selectedUnits.value.some((unit) => unit.role === 'worker'))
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
  pointer.value = null
  store.dispatch('gameUi/startBuild', { size, kind })
}
const preview = useGameGetter('buildPreview')
const ghost = computed(() =>
  build.value && pointer.value ? preview.value(build.value, pointer.value.x, pointer.value.y) : null,
)
const ghostPoints = computed(() =>
  ghost.value
    ? objectCorners(ghost.value)
        .map((point) => `${point.x},${point.y}`)
        .join(' ')
    : '',
)

const onPointerMove = (x: number, y: number) => {
  if (buildSize.value) {
    pointer.value = { x, y }
  }
}

const destroySelected = () => {
  dialog.value = null
  store.dispatch('game/destroySelected')
}
onMounted(() => window.addEventListener('keydown', onKeyDown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  store.dispatch('gameUi/reset')
})
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.rts {
  --tray: clamp(143px, 17dvh, 174px);
  --tray-top: calc(var(--tray) + var(--gutter) + 10px);

  &__entity--remembered {
    opacity: 0.6;
    filter: grayscale(0.85);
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

    @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
      left: 52%;
      font-size: 13px;
    }

    @media (max-width: ui.$mobile-width) {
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
    color: ui.$color-gold;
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

  @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
    --tray: clamp(130px, 22dvh, 165px);

    &--trading {
      --tray: 226px;
    }

    &--recruiting {
      --tray: 148px;
    }
  }
}
</style>
