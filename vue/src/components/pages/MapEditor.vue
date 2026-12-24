<template>
  <main class="editor">
    <header class="editor__header">
      <h1>Редактор карты</h1>
      <RouterLink class="editor__link" to="/">К игре</RouterLink>
    </header>
    <VictorySettings v-model="launchRule" />
    <template v-if="!draft">
      <form class="editor__bar" @submit.prevent="() => store.dispatch('editor/create')">
        <label>
          Секций на сторону
          <input class="editor__number" v-model.number="size" type="number" min="1" max="80" required />
        </label>
        <button class="editor__button">Создать карту {{ size }} × {{ size }}</button>
      </form>
      <section v-if="library.length">
        <h2>Сохранённые карты</h2>
        <div v-for="item in library" :key="item.id" class="editor__bar">
          <strong>{{ item.name }}</strong>
          <span>{{ item.size }} × {{ item.size }}</span>
          <button class="editor__button" @click="() => store.dispatch('editor/open', item.id)">
            Редактировать
          </button>
          <button class="editor__button" :disabled="!validRule(launchRule)" @click="() => launch(item)">
            Запустить
          </button>
          <button class="editor__button" @click="() => remove(item)">Удалить</button>
        </div>
      </section>
    </template>
    <template v-else>
      <div class="editor__bar">
        <label>
          Название
          <input v-model.trim="draftName" maxlength="80" />
        </label>
        <strong>{{ draft.size }} × {{ draft.size }}</strong>
        <button class="editor__button" @click="() => store.dispatch('editor/save')">Сохранить</button>
        <button class="editor__button" :disabled="!validRule(launchRule)" @click="() => saveAndPlay()">
          Сохранить и играть
        </button>
        <button class="editor__button" @click="() => close()">К списку карт</button>
      </div>
      <div class="editor__layout">
        <aside class="editor__sidebar">
          <fieldset class="editor__group">
            <legend>Размещение</legend>
            <label class="editor__field editor__field--vertical">
              Инструмент
              <select class="editor__select" v-model="brush">
                <option value="land">Суша</option>
                <option value="water">Вода</option>
                <option v-for="(label, kind) in pieces" :key="kind" :value="kind">{{ label }}</option>
                <option value="erase">Убрать объект или персонажа</option>
              </select>
            </label>
            <label
              class="editor__field editor__field--vertical"
              v-if="brush in roleNames || brush === 'boat' || buildingBrush"
            >
              Владелец
              <select class="editor__select" v-model.number="owner">
                <option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option>
              </select>
            </label>
            <label class="editor__field editor__field--vertical" v-if="buildingBrush">
              Сторона здания
              <select class="editor__select" v-model.number="span">
                <option v-for="n in 4" :key="n" :value="n">{{ n }}</option>
              </select>
            </label>
            <label class="editor__field" v-if="brush in resourceNames">
              Количество ресурса
              <input class="editor__number" v-model.number="amount" type="number" min="1" />
            </label>
            <p v-if="terrainBrush">
              Протяните от одного угла до другого и отпустите, чтобы залить область. Клик меняет одну клетку.
            </p>
            <p v-else-if="buildingBrush">
              Наведите на центр здания и нажмите, чтобы разместить. Красная рамка показывает, где
              строительство невозможно.
            </p>
            <p v-else>Нажмите клетку для размещения.</p>
          </fieldset>
          <fieldset class="editor__group">
            <legend>Нации и начальные запасы</legend>
            <label class="editor__field editor__field--vertical">
              Играть за
              <select class="editor__select" v-model.number="player">
                <option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option>
              </select>
            </label>
            <details class="editor__nation" v-for="(side, i) in draft.sides" :key="i" :open="i === 0">
              <summary class="editor__summary" :style="{ color: groupColor(i + 1) }">
                {{ groupName(i + 1) }} · {{ i + 1 === draft.player ? 'свои' : 'враги' }}
              </summary>
              <label class="editor__field">
                <input
                  :checked="side.aggressive"
                  @change="(event) => changeAggression(i, event)"
                  type="checkbox"
                />
                Автоатака
              </label>
              <label class="editor__field" v-for="(name, key) in resourceNames" :key="key">
                {{ name }}
                <input
                  class="editor__number"
                  :value="side.stock[key]"
                  @input="(event) => changeStock(i, key, event)"
                  type="number"
                  min="0"
                />
              </label>
            </details>
            <button
              class="editor__button"
              v-if="draft.sides.length < nationCount"
              @click="() => store.dispatch('editor/addSide')"
            >
              Добавить нацию
            </button>
          </fieldset>
        </aside>
        <div class="editor__scroll">
          <div
            class="editor__grid"
            :class="{ 'editor__grid--drawing': terrainBrush }"
            :style="{ '--columns': draft.size }"
            @pointerdown="(event) => startFill(event)"
            @pointermove="(event) => moveFill(event)"
            @pointerup="(event) => finishFill(event)"
            @pointerleave="() => (hoverCell = null)"
            @focusout="() => (hoverCell = null)"
            @lostpointercapture="(event) => cancelFill(event)"
            @pointercancel="(event) => cancelFill(event)"
            @keydown.esc="() => (selection = null)"
          >
            <button
              v-for="(wet, cell) in draft.water"
              :key="cell"
              class="editor__cell"
              :data-cell="cell"
              @pointerenter="() => buildingBrush && (hoverCell = cell)"
              @focus="() => buildingBrush && (hoverCell = cell)"
              :class="{ 'editor__cell--water': wet }"
              :style="{ color: occupantColor(cell) }"
              :title="cellLabel(cell)"
              :aria-label="cellLabel(cell)"
              @click="
                (event) => (!terrainBrush || event.detail === 0) && store.dispatch('editor/paint', cell)
              "
            >
              {{ occupants[cell] ? signs[occupants[cell].kind] : wet ? '≈' : '' }}
            </button>
            <div
              v-if="buildingPreview"
              class="editor__preview editor__preview--building"
              :class="{ 'editor__preview--blocked': !buildingPreview.valid }"
              :style="{
                '--x': buildingPreview.x,
                '--y': buildingPreview.y,
                '--width': buildingPreview.visibleSize,
                '--height': buildingPreview.visibleSize,
              }"
            >
              <span class="editor__preview-label">
                {{ buildingPreview.valid ? '✓' : '×' }} {{ pieces[buildingPreview.placement.kind] }}
                {{ span }}×{{ span }}
              </span>
            </div>
            <div
              v-if="area"
              class="editor__preview"
              :class="{ 'editor__preview--wet': brush === 'water' }"
              :style="{ '--x': area.x, '--y': area.y, '--width': area.width, '--height': area.height }"
            >
              <span class="editor__preview-label">{{ area.width }}×{{ area.height }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>
    <p role="status" aria-live="polite">{{ message }}</p>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import { useRouter, onBeforeRouteLeave } from 'vue-router'

import { useTerrainFill } from '@/composables/useTerrainFill'
import { pieces, isBuildingKind, type Draft, type Piece, type Placement } from '@/game/editor'
import { groupColor, groupName, nationCount } from '@/game/groups'
import { resourceNames, type ResourceType } from '@/game/resources'
import { roleNames } from '@/game/Unit'
import { validRule } from '@/game/victory'
import type { EditorTools, PlacementPreview } from '@/store/editor'
import { useStore } from '@/store/useStore'

import VictorySettings from './VictorySettings.vue'

const store = useStore()
const router = useRouter()
store.dispatch('editor/enter')
onUnmounted(() => store.dispatch('editor/close'))
const draft = computed(() => store.state.editor.draft)
const library = computed(() => store.state.scenarios.library)
const message = computed(() => store.state.editor.message)
const tool = <K extends keyof EditorTools>(key: K) =>
  computed({
    get: () => store.state.editor.tools[key],
    set: (value: EditorTools[K]) => {
      store.dispatch('editor/tools', { [key]: value })
    },
  })
const size = tool('size')
const owner = tool('owner')
const brush = tool('brush')
const span = tool('span')
const amount = tool('amount')
const launchRule = tool('launchRule')
const draftName = computed({
  get: () => draft.value?.name ?? '',
  set: (name: string) => {
    store.dispatch('editor/edit', { name })
  },
})
const player = computed({
  get: () => draft.value?.player,
  set: (player: number) => {
    store.dispatch('editor/edit', { player })
  },
})
const changeAggression = (index: number, event: Event) =>
  store.dispatch('editor/editSide', { index, aggressive: (event.target as HTMLInputElement).checked })
const changeStock = (index: number, resource: ResourceType, event: Event) =>
  store.dispatch('editor/editSide', {
    index,
    resource,
    amount: (event.target as HTMLInputElement).valueAsNumber,
  })
const terrainBrush = computed(() => brush.value === 'land' || brush.value === 'water')
const buildingBrush = computed(() => isBuildingKind(brush.value))
const hoverCell = ref<number | null>(null)
const buildingPreview = computed<PlacementPreview | null>(() =>
  store.getters['editor/preview'](hoverCell.value),
)
const occupants = computed<Record<number, Placement>>(() => store.getters['editor/occupants'])
const { selection, area, startFill, moveFill, cancelFill, finishFill } = useTerrainFill(
  draft,
  terrainBrush,
  (rect) => store.dispatch('editor/fill', rect),
)

const signs: Record<Piece, string> = {
  fighter: 'Мч',
  archer: 'Лч',
  worker: 'Рб',
  boat: 'Лд',
  building: 'Зд',
  warehouse: 'Ск',
  market: 'Рн',
  forest: 'Др',
  stone: 'Км',
  ore: 'Рд',
  gold: 'Зл',
}

const canLeave = () =>
  !store.getters['editor/dirty'] || window.confirm('Выйти без сохранения изменений карты?')
onBeforeRouteLeave(canLeave)

const close = () => {
  if (canLeave()) {
    hoverCell.value = null
    selection.value = null
    store.dispatch('editor/close')
  }
}
const remove = (item: Draft) => {
  if (window.confirm('Удалить сохранённую карту «' + item.name + '»?')) {
    store.dispatch('editor/remove', item.id)
  }
}
const goToGame = (launched: boolean) => {
  if (launched) {
    return router.push('/')
  }
}
const launch = (item: Draft) => store.dispatch('editor/launch', item.id).then(goToGame)
const saveAndPlay = () =>
  store.dispatch('editor/save').then((saved) => {
    if (saved && draft.value) {
      return launch(draft.value)
    }
  })

const occupantColor = (cell: number) => {
  const placement = occupants.value[cell]
  return placement && !(placement.kind in resourceNames) ? groupColor(placement.group) : '#fff'
}

const cellLabel = (cell: number) => {
  const current = draft.value!
  const placement = occupants.value[cell]
  const detail = placement
    ? pieces[placement.kind] +
      (placement.kind in resourceNames ? ' · ' + placement.amount : ' · ' + groupName(placement.group))
    : ''
  return (
    [(cell % current.size) + 1, Math.floor(cell / current.size) + 1].join(', ') +
    ' · ' +
    (current.water[cell] ? 'Вода' : 'Суша') +
    ' ' +
    detail
  )
}
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

$cell-size: 2.4rem;

.editor {
  max-width: 1280px;
  margin: 2rem auto;
  width: calc(100% - 4rem);
  color: #eef4ea;
  background: #243421;
  padding: 1.2rem;

  &__header,
  &__bar {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  &__header {
    justify-content: space-between;
  }
  &__link {
    color: #cde7bc;
    padding: 3px;
  }

  &__layout {
    display: grid;
    grid-template-columns: minmax(13rem, 17rem) minmax(0, 1fr);
    gap: 1rem;

    @media (max-width: 700px) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  &__sidebar,
  &__group,
  &__scroll {
    min-width: 0;
  }

  &__group {
    border: 1px solid #72896c;
    margin: 0 0 1rem;
    padding: 0.8rem;
  }

  &__field {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    justify-content: space-between;
    margin: 0.4rem 0;

    &--vertical {
      flex-direction: column;
      align-items: stretch;
    }
  }

  &__select {
    width: 100%;
    min-width: 0;
  }

  &__number {
    width: 5rem;
  }

  &__button,
  &__cell,
  &__select,
  &__summary {
    cursor: pointer;
  }

  &__nation {
    margin: 0.6rem 0;
  }

  &__scroll {
    overflow: auto;
    max-height: 72vh;
    align-self: start;
  }

  &__grid {
    --cell-share: calc(100% / var(--columns));
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--columns), $cell-size);
    width: max-content;
    user-select: none;

    &--drawing .editor__cell {
      cursor: crosshair;
      touch-action: pinch-zoom;
    }
  }

  &__cell {
    height: $cell-size;
    border: 1px solid #78916c;
    background: #395633;
    font-weight: bold;

    &--water {
      background: #325f79;
      border-color: #709bad;
    }

    &:hover,
    &:focus-visible {
      outline: 2px solid ui.$color-selection;
      outline-offset: -2px;
    }
  }

  &__preview {
    position: absolute;
    left: calc(var(--x) * var(--cell-share));
    top: calc(var(--y) * var(--cell-share));
    width: calc(var(--width) * var(--cell-share));
    height: calc(var(--height) * var(--cell-share));
    pointer-events: none;
    background: #98ce654d;
    border: 2px solid ui.$color-selection;

    &--wet {
      background: #48abf773;
    }

    &--building {
      border-color: #b6ef93;
      background: #79ba6159;
    }

    &--blocked {
      border-color: #ff998f;
      background: #d7443659;
    }
  }

  &__preview-label {
    display: inline-block;
    vertical-align: top;
    background: #203326;
    color: white;
    padding: 0 0.2rem;
    font-size: 0.75rem;
  }
}
</style>
