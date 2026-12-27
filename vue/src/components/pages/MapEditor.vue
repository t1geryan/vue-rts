<template>
  <main class="map-editor">
    <header class="map-editor__header">
      <h1>Редактор карты</h1>
      <RouterLink class="app-link map-editor__link" to="/">К игре</RouterLink>
    </header>
    <VictorySettings v-model="launchRule"/>
    <template v-if="!draft">
      <form class="map-editor__bar" @submit.prevent="() => create()">
        <label>Секций на сторону
          <input v-model.number="size" class="map-editor__number" type="number" min="1" :max="MAX_MAP_SIZE" required>
        </label>
        <button class="map-editor__button">Создать карту {{ size }} × {{ size }}</button>
      </form>
      <section v-if="library.length">
        <h2>Сохранённые карты</h2>
        <div v-for="item in library" :key="item.id" class="map-editor__bar">
          <strong>{{ item.name }}</strong><span>{{ item.size }} × {{ item.size }}</span>
          <button class="map-editor__button" @click="() => openDraft(item)">Редактировать</button>
          <button class="map-editor__button" :disabled="!validRule(launchRule)" @click="() => launch(item)">
            Запустить
          </button>
          <button class="map-editor__button" @click="() => remove(item)">Удалить</button>
        </div>
      </section>
    </template>
    <template v-else>
      <div class="map-editor__bar">
        <label>Название <input v-model.trim="draft.name" maxlength="80"></label>
        <strong>{{ draft.size }} × {{ draft.size }}</strong>
        <button class="map-editor__button" @click="() => save(false)">Сохранить</button>
        <button class="map-editor__button" :disabled="!validRule(launchRule)" @click="() => save(true)">
          Сохранить и играть
        </button>
        <button class="map-editor__button" @click="() => close()">К списку карт</button>
      </div>
      <div class="map-editor__layout">
        <aside class="map-editor__sidebar">
          <fieldset class="map-editor__group">
            <legend>Размещение</legend>
            <label class="map-editor__field map-editor__field--stacked">Инструмент
              <select v-model="brush" class="map-editor__select">
                <option value="land">Суша</option>
                <option value="water">Вода</option>
                <option v-for="(label, kind) in pieces" :key="kind" :value="kind">{{ label }}</option>
                <option value="erase">Убрать объект или персонажа</option>
              </select>
            </label>
            <label v-if="brush in roleNames || brush === 'boat' || buildingBrush"
                   class="map-editor__field map-editor__field--stacked">Владелец
              <select v-model.number="owner" class="map-editor__select">
                <option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option>
              </select>
            </label>
            <label v-if="buildingBrush" class="map-editor__field map-editor__field--stacked">Сторона здания
              <select v-model.number="span" class="map-editor__select">
                <option v-for="n in buildingSizes" :key="n" :value="n">{{ n }}</option>
              </select>
            </label>
            <label v-if="brush in resourceNames" class="map-editor__field">Количество ресурса
              <input v-model.number="amount" class="map-editor__number" type="number" min="1">
            </label>
            <p v-if="terrainBrush">Зажмите ЛКМ, чтобы рисовать по клеткам. Для заливки прямоугольника зажмите ПКМ,
              протяните от угла до угла и отпустите. На сенсорном экране протяните пальцем для заливки.</p>
            <p v-else-if="brush === 'erase'">Нажмите на объект или проведите по карте с зажатой левой кнопкой мыши,
              чтобы убрать несколько объектов.</p>
            <p v-else>Нажмите на клетку или зажмите левую кнопку мыши и ведите по карте. Объекты появятся по пути
              курсора. Занятые клетки пропускаются.</p>
            <p v-if="buildingBrush">Курсор указывает на центр здания. Красная рамка показывает, где строить нельзя.</p>
          </fieldset>
          <fieldset class="map-editor__group">
            <legend>Нации и начальные запасы</legend>
            <label class="map-editor__field map-editor__field--stacked">Играть за
              <select v-model.number="draft.player" class="map-editor__select">
                <option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option>
              </select>
            </label>
            <details v-for="(side, i) in draft.sides" :key="i" class="map-editor__nation" :open="i === 0">
              <summary class="map-editor__summary" :style="{ color: groupColor(i + 1) }">{{ groupName(i + 1) }} ·
                {{ i + 1 === draft.player ? 'свои' : 'враги' }}
              </summary>
              <label class="map-editor__field">
                <input v-model="side.aggressive" type="checkbox"> Автоатака
              </label>
              <label v-for="(name, key) in resourceNames" :key="key" class="map-editor__field">{{ name }}
                <input v-model.number="side.stock[key]" class="map-editor__number" type="number" min="0">
              </label>
            </details>
            <button v-if="draft.sides.length < nationCount" class="map-editor__button"
                    @click="() => addNation()">Добавить нацию
            </button>
          </fieldset>
        </aside>
        <div class="map-editor__scroll">
          <div class="map-editor__grid" :class="{ 'map-editor__grid--drawing': terrainBrush }"
               :style="{ gridTemplateColumns: 'repeat(' + draft.size + ', 2.4rem)' }"
               @pointerdown="(e) => startDrawing(e)"
               @pointermove="(e) => moveDrawing(e)"
               @pointerup="(e) => finishDrawing(e)"
               @contextmenu="(e) => terrainBrush && e.preventDefault()"
               @pointerleave="() => { hoverCell = null }"
               @focusout="() => { hoverCell = null }"
               @lostpointercapture="(e) => cancelDrawing(e)"
               @pointercancel="(e) => cancelDrawing(e)"
               @keydown.esc="() => { drawing = null }">
            <button v-for="(wet, cell) in draft.water" :key="cell" class="map-editor__cell"
                    :data-cell="cell"
                    @pointerenter="() => previewCell(cell)" @focus="() => previewCell(cell)"
                    :class="{ 'map-editor__cell--water': wet }" :style="{ color: occupantColor(cell) }"
                    :title="cellLabel(cell)" :aria-label="cellLabel(cell)"
                    @click="(e) => onCellClick(e, cell)">
              {{ occupants[cell] ? signs[occupants[cell].kind] : wet ? '≈' : '' }}
            </button>
            <div v-if="buildingPreview" class="map-editor__preview map-editor__preview--building"
                 :class="{ 'map-editor__preview--blocked': !buildingPreview.valid }"
                 :style="{ left: buildingPreview.x * 100 / draft.size + '%', top: buildingPreview.y * 100 / draft.size + '%',
                         width: buildingPreview.visibleSize * 100 / draft.size + '%', height: buildingPreview.visibleSize * 100 / draft.size + '%' }">
              <span class="map-editor__caption">
                {{ buildingPreview.valid ? '✓' : '×' }} {{ pieces[buildingPreview.p.kind] }} {{ span }}×{{ span }}
              </span>
            </div>
            <div v-if="area" class="map-editor__preview" :class="{ 'map-editor__preview--water': brush === 'water' }"
                 :style="{ left: area.x * 100 / draft.size + '%', top: area.y * 100 / draft.size + '%',
                         width: area.width * 100 / draft.size + '%', height: area.height * 100 / draft.size + '%' }">
              <span class="map-editor__caption">{{ area.width }}×{{ area.height }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>
    <p role="status" aria-live="polite">{{ message }}</p>
  </main>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {onBeforeRouteLeave, useRouter} from 'vue-router'
import {useStore} from 'vuex'
import {groupColor, groupName, nationCount} from '@/game/groups'
import {resourceNames} from '@/game/resources'
import {startingStock} from '@/game/economy'
import {roleNames} from '@/game/Unit'
import {buildingSizes} from '@/game/occupancy'
import {refreshScenarios, scenarios} from '@/game/scenarios'
import {
  deleteDraft,
  type Draft,
  footprint,
  isBuildingKind,
  newDraft,
  type Piece,
  pieces,
  type Placement,
  readDrafts,
  rectangleCells,
  stockValid,
  strokeCells,
  writeDraft
} from '@/game/editor'

import VictorySettings from './VictorySettings.vue'
import {defaultRule, validRule} from '@/game/victory'

const MAX_MAP_SIZE = 80
const DEFAULT_MAP_SIZE = 16
const DEFAULT_RESOURCE_AMOUNT = 25
const LEFT_BUTTON = 0
const RIGHT_BUTTON = 2

const launchRule = ref(defaultRule())
const router = useRouter()
const store = useStore()
const draft = ref<Draft | null>(null)
const library = ref<Draft[]>([])
const message = ref('')
try {
  library.value = readDrafts()
} catch {
  message.value = 'Не удалось прочитать сохранённые карты.'
}
const size = ref(DEFAULT_MAP_SIZE)
const owner = ref(1)
const span = ref(1)
const amount = ref(DEFAULT_RESOURCE_AMOUNT)
const brush = ref<Piece | 'land' | 'water' | 'erase'>('land')
const terrainBrush = computed(() => brush.value === 'land' || brush.value === 'water')
const buildingBrush = computed(() => isBuildingKind(brush.value))
const hoverCell = ref<number | null>(null)
type Drawing = {
  pointer: number
  mode: 'stroke' | 'fill' | 'tap'
  first: number
  last: number | null
}

const drawing = ref<Drawing | null>(null)
const area = computed(() => {
  if (drawing.value?.mode !== 'fill' || drawing.value.last === null || !draft.value) return null
  const {first, last} = drawing.value
  const n = draft.value.size
  const x1 = first % n, x2 = last % n
  const y1 = Math.floor(first / n), y2 = Math.floor(last / n)
  return {x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x1 - x2) + 1, height: Math.abs(y1 - y2) + 1}
})

const addNation = () => {
  draft.value?.sides.push({stock: startingStock(), aggressive: true})
}

const previewCell = (cell: number) => {
  if (buildingBrush.value) hoverCell.value = cell
}

const drawingMode = (event: PointerEvent): Drawing['mode'] | null => {
  if (event.button === RIGHT_BUTTON && terrainBrush.value) return 'fill'
  if (event.button !== LEFT_BUTTON) return null
  if (event.pointerType === 'touch') return terrainBrush.value ? 'fill' : 'tap'
  return 'stroke'
}

const startDrawing = (event: PointerEvent) => {
  if (drawing.value || !event.isPrimary || !(event.target instanceof HTMLButtonElement)) return
  const mode = drawingMode(event)
  if (!mode) return
  const cell = Number(event.target.dataset.cell)
  if (event.button === RIGHT_BUTTON) event.target.focus({preventScroll: true})
  event.target.setPointerCapture(event.pointerId)
  drawing.value = {pointer: event.pointerId, mode, first: cell, last: cell}
  if (mode === 'stroke') paint(cell)
}

const moveDrawing = (event: PointerEvent) => {
  const stroke = drawing.value
  if (!stroke || stroke.pointer !== event.pointerId || stroke.mode === 'tap' || !draft.value) return
  const grid = event.currentTarget as HTMLElement
  const n = draft.value.size

  if (stroke.mode === 'stroke') {
    // После захвата указателя event.target остаётся первой кнопкой.
    const target = document.elementFromPoint(event.clientX, event.clientY)
    if (!(target instanceof HTMLButtonElement) || !grid.contains(target)) {
      stroke.last = null
      hoverCell.value = null
      return
    }
    const cell = Number(target.dataset.cell)
    if (cell === stroke.last) return
    previewCell(cell)
    const cells = stroke.last === null ? [cell] : strokeCells(n, stroke.last, cell)
    cells.forEach(index => paint(index, true))
    stroke.last = cell
    return
  }

  const bounds = grid.getBoundingClientRect()
  const viewport = grid.parentElement!.getBoundingClientRect()
  const tile = (pos: number, start: number, length: number) =>
      Math.max(0, Math.min(n - 1, Math.floor((pos - start) * n / length)))
  const x = Math.max(viewport.left, Math.min(viewport.left + grid.parentElement!.clientWidth - 1, event.clientX))
  const y = Math.max(viewport.top, Math.min(viewport.top + grid.parentElement!.clientHeight - 1, event.clientY))
  stroke.last = tile(y, bounds.top, bounds.height) * n + tile(x, bounds.left, bounds.width)
}

const cancelDrawing = (event: PointerEvent) => {
  if (drawing.value?.pointer === event.pointerId) drawing.value = null
}

const finishDrawing = (event: PointerEvent) => {
  const map = draft.value
  const stroke = drawing.value
  if (!stroke || stroke.pointer !== event.pointerId || !map) return
  moveDrawing(event)
  const rect = area.value
  drawing.value = null
  if (stroke.mode === 'tap') paint(stroke.first)
  if (!rect) return
  const water = brush.value === 'water'
  const first = rect.y * map.size + rect.x
  let skipped = 0
  rectangleCells(map.size, first, rect.width, rect.height).forEach(cell => {
    if (allowsTerrain(cell, water)) map.water[cell] = water
    else skipped++
  })
  message.value = skipped ? 'Пропущено занятых клеток: ' + skipped : ''
}

const allowsTerrain = (cell: number, water: boolean) => {
  const existing = occupants.value[cell]
  return !existing || (existing.kind === 'boat') === water
}

const signs: Record<Piece, string> = {
  fighter: 'Мч', archer: 'Лч', worker: 'Рб', boat: 'Лд', building: 'Зд',
  warehouse: 'Ск', market: 'Рн', forest: 'Др', stone: 'Км', ore: 'Рд', gold: 'Зл'
}
const snapshot = ref('')
const dirty = () => draft.value && JSON.stringify(draft.value) !== snapshot.value
const canLeave = () => !dirty() || window.confirm('Выйти без сохранения изменений карты?')
onBeforeRouteLeave(() => canLeave())

const openDraft = (item: Draft) => {
  hoverCell.value = null
  draft.value = JSON.parse(JSON.stringify(item))
  snapshot.value = JSON.stringify(item)
  owner.value = item.player
  brush.value = 'land'
  message.value = ''
}

const create = () => {
  if (Number.isInteger(size.value) && size.value >= 1 && size.value <= MAX_MAP_SIZE) openDraft(newDraft(size.value))
}

const close = () => {
  if (canLeave()) {
    draft.value = null
    message.value = ''
  }
}

const occupants = computed(() => {
  const result: Record<number, Placement> = {}
  const map = draft.value
  if (!map) return result
  map.placements.forEach(placement => {
    footprint(map.size, placement).forEach(cell => {
      result[cell] = placement
    })
  })
  return result
})

const occupantColor = (cell: number) => {
  const p = occupants.value[cell]
  return p && !(p.kind in resourceNames) ? groupColor(p.group) : '#fff'
}

const cellLabel = (cell: number) => {
  const d = draft.value!
  const p = occupants.value[cell]
  const detail = p ? pieces[p.kind] + (p.kind in resourceNames ? ' · ' + p.amount : ' · ' + groupName(p.group)) : ''
  return [cell % d.size + 1, Math.floor(cell / d.size) + 1].join(', ') + ' · ' + (d.water[cell] ? 'Вода' : 'Суша') + ' ' + detail
}

const placementAt = (cell: number, kind: Piece) => {
  const d = draft.value!
  const size = isBuildingKind(kind) ? span.value : 1
  const origin = (coordinate: number) => Math.max(0, Math.min(d.size - size, coordinate - Math.floor(size / 2)))
  const x = origin(cell % d.size), y = origin(Math.floor(cell / d.size))
  const p = {cell: y * d.size + x, kind, group: owner.value, size, amount: amount.value}
  const cells = footprint(d.size, p)
  const valid = cells.length > 0 && cells.every(i => !occupants.value[i] && d.water[i] === (kind === 'boat'))
  return {p, x, y, valid, visibleSize: Math.min(size, d.size)}
}

const buildingPreview = computed(() => {
  const kind = brush.value
  if (!draft.value || hoverCell.value === null || !isBuildingKind(kind)) return null
  return placementAt(hoverCell.value, kind)
})

const paint = (cell: number, dragging = false) => {
  const d = draft.value!
  const kind = brush.value
  const existing = occupants.value[cell]
  message.value = ''
  if (kind === 'erase') {
    if (existing) d.placements = d.placements.filter(p => p !== existing)
    return
  }
  if (kind === 'land' || kind === 'water') {
    if (!allowsTerrain(cell, kind === 'water')) {
      message.value = 'Сначала уберите объект с клетки.'
      return
    }
    d.water[cell] = kind === 'water'
    return
  }
  if (kind in resourceNames && (!Number.isSafeInteger(amount.value) || amount.value < 1)) {
    message.value = 'Укажите положительное целое количество ресурса.'
    return
  }
  const {p, valid} = placementAt(cell, kind)
  if (!valid) {
    if (dragging) return
    message.value = kind === 'boat' ? 'Для лодки нужна свободная клетка воды.' : 'Нужны свободные клетки суши в пределах карты.'
    return
  }
  d.placements.push(p)
}

const onCellClick = (event: MouseEvent, cell: number) => {
  if (event.detail === 0) paint(cell)
}

const save = (play: boolean) => {
  const d = draft.value!
  if (!d.name || d.sides.some(side => !stockValid(side.stock))) {
    message.value = 'Укажите название и целые неотрицательные запасы для каждой группы.'
    return
  }
  try {
    library.value = writeDraft(d)
    refreshScenarios(library.value)
    snapshot.value = JSON.stringify(d)
    message.value = 'Карта сохранена в этом браузере.'
    if (play) launch(d)
  } catch {
    message.value = 'Не удалось сохранить карту в хранилище браузера.'
  }
}

const remove = (item: Draft) => {
  if (!window.confirm('Удалить сохранённую карту «' + item.name + '»?')) return
  try {
    library.value = deleteDraft(item.id)
    refreshScenarios(library.value)
    message.value = 'Карта «' + item.name + '» удалена.'
  } catch {
    message.value = 'Не удалось удалить карту из хранилища браузера.'
  }
}

const launch = (item: Draft) => {
  refreshScenarios(library.value)
  const index = scenarios.length - library.value.length + library.value.findIndex(d => d.id === item.id)
  store.commit('commandQueue/reset')
  store.commit('game/loadScenario', {index, rule: launchRule.value})
  router.push('/')
}
</script>

<style scoped lang="scss">
.map-editor {
  $highlight: #ffe08a;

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
    padding: .8rem;
  }

  &__field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .5rem;
    margin: .4rem 0;

    &--stacked {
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
  &__select,
  &__summary,
  &__cell {
    cursor: pointer;
  }

  &__nation {
    margin: .6rem 0;
  }

  &__scroll {
    overflow: auto;
    max-height: 72vh;
    align-self: start;
  }

  &__grid {
    position: relative;
    display: grid;
    width: max-content;
    user-select: none;

    &--drawing .map-editor__cell {
      cursor: crosshair;
      touch-action: pinch-zoom;
    }
  }

  &__preview {
    position: absolute;
    pointer-events: none;
    background: #98ce654d;
    border: 2px solid $highlight;

    &--water {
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

  &__caption {
    display: inline-block;
    vertical-align: top;
    background: #203326;
    color: white;
    padding: 0 .2rem;
    font-size: .75rem;
  }

  &__cell {
    height: 2.4rem;
    border: 1px solid #78916c;
    background: #395633;
    font-weight: bold;

    &--water {
      background: #325f79;
      border-color: #709bad;
    }

    &:hover,
    &:focus-visible {
      outline: 2px solid $highlight;
      outline-offset: -2px;
    }
  }
}
</style>
