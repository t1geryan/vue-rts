<template>
  <main class="editor">
    <header class="editor__header">
      <h1>Редактор карты</h1>
      <RouterLink class="app-link editor__link" to="/">К игре</RouterLink>
    </header>
    <VictorySettings v-model="launchRule" />
    <template v-if="!draft">
      <form class="editor__bar" @submit.prevent="() => create()">
        <label>Секций на сторону <input class="editor__number" v-model.number="size" type="number" min="1" max="80" required></label>
        <button class="editor__button">Создать карту {{ size }} × {{ size }}</button>
      </form>
      <section v-if="library.length">
        <h2>Сохранённые карты</h2>
        <div v-for="item in library" :key="item.id" class="editor__bar">
          <strong>{{ item.name }}</strong><span>{{ item.size }} × {{ item.size }}</span>
          <button class="editor__button" @click="() => openDraft(item)">Редактировать</button>
          <button class="editor__button" :disabled="!validRule(launchRule)" @click="() => launch(item)">Запустить</button>
          <button class="editor__button" @click="() => remove(item)">Удалить</button>
        </div>
      </section>
    </template>
    <template v-else>
      <div class="editor__bar">
        <label>Название <input v-model.trim="draft.name" maxlength="80"></label>
        <strong>{{ draft.size }} × {{ draft.size }}</strong>
        <button class="editor__button" @click="() => save(false)">Сохранить</button>
        <button class="editor__button" :disabled="!validRule(launchRule)" @click="() => save(true)">Сохранить и играть</button>
        <button class="editor__button" @click="() => close()">К списку карт</button>
      </div>
      <div class="editor__layout">
        <aside class="editor__sidebar">
          <fieldset class="editor__group">
            <legend>Размещение</legend>
            <label class="editor__label editor__label--stacked">Инструмент
              <select class="editor__select" v-model="brush">
                <option value="land">Суша</option><option value="water">Вода</option>
                <option v-for="(label, kind) in pieces" :key="kind" :value="kind">{{ label }}</option>
                <option value="erase">Убрать объект или персонажа</option>
              </select>
            </label>
            <label class="editor__label editor__label--stacked" v-if="brush in roleNames || brush === 'boat' || buildingBrush">Владелец
              <select class="editor__select" v-model.number="owner"><option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option></select>
            </label>
            <label class="editor__label editor__label--stacked" v-if="buildingBrush">Сторона здания
              <select class="editor__select" v-model.number="span"><option v-for="n in 4" :key="n" :value="n">{{ n }}</option></select>
            </label>
            <label class="editor__label" v-if="brush in resourceNames">Количество ресурса <input class="editor__number" v-model.number="amount" type="number" min="1"></label>
            <p v-if="terrainBrush">Протяните от одного угла до другого и отпустите, чтобы залить область. Клик меняет одну клетку.</p>
            <p v-else-if="buildingBrush">Наведите на центр здания и нажмите, чтобы разместить. Красная рамка показывает, где строительство невозможно.</p>
            <p v-else>Нажмите клетку для размещения.</p>
          </fieldset>
          <fieldset class="editor__group">
            <legend>Нации и начальные запасы</legend>
            <label class="editor__label editor__label--stacked">Играть за
              <select class="editor__select" v-model.number="draft.player"><option v-for="(_, i) in draft.sides" :key="i" :value="i + 1">{{ groupName(i + 1) }}</option></select>
            </label>
            <details class="editor__nation" v-for="(side, i) in draft.sides" :key="i" :open="i === 0">
              <summary class="editor__summary" :style="{ color: groupColor(i + 1) }">{{ groupName(i + 1) }} · {{ i + 1 === draft.player ? 'свои' : 'враги' }}</summary>
              <label class="editor__label"><input v-model="side.aggressive" type="checkbox"> Автоатака</label>
              <label class="editor__label" v-for="(name, key) in resourceNames" :key="key">{{ name }}
                <input class="editor__number" v-model.number="side.stock[key]" type="number" min="0">
              </label>
            </details>
            <button class="editor__button" v-if="draft.sides.length < nationCount"
              @click="() => draft.sides.push({ stock: startingStock(), aggressive: true })">Добавить нацию</button>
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
            @pointerleave="() => hoverCell = null"
            @focusout="() => hoverCell = null"
            @lostpointercapture="(event) => cancelFill(event)"
            @pointercancel="(event) => cancelFill(event)"
            @keydown.esc="() => selection = null"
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
              @click="(event) => (!terrainBrush || event.detail === 0) && paint(cell)"
            >
              {{ occupants[cell] ? signs[occupants[cell].kind] : wet ? '≈' : '' }}
            </button>
            <div
              v-if="buildingPreview"
              class="editor__preview editor__preview--building"
              :class="{ 'editor__preview--blocked': !buildingPreview.valid }"
              :style="{
                '--x': buildingPreview.x, '--y': buildingPreview.y,
                '--width': buildingPreview.visibleSize, '--height': buildingPreview.visibleSize
              }"
            >
              <span class="editor__preview-label">{{ buildingPreview.valid ? '✓' : '×' }} {{ pieces[buildingPreview.p.kind] }} {{ span }}×{{ span }}</span>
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
import { computed, ref } from 'vue'
import { useRouter, onBeforeRouteLeave } from 'vue-router'
import { useStore } from 'vuex'
import { groupColor, groupName, nationCount } from '@/game/groups'
import { resourceNames } from '@/game/resources'
import { startingStock } from '@/game/economy'
import { roleNames } from '@/game/Unit'
import { pieces, isBuildingKind, footprint, newDraft, stockValid, type Draft, type Placement, type Piece } from '@/game/editor'

import VictorySettings from './VictorySettings.vue'
import { defaultRule, validRule } from '@/game/victory'

const launchRule = ref(defaultRule())
const router = useRouter()
const store = useStore()
const draft = ref<Draft | null>(null)
const library = ref<Draft[]>([])
const message = ref('')
const refreshLibrary = () => Promise.resolve()
  .then(() => store.dispatch('readDrafts'))
  .then((drafts: Draft[]) => {
    library.value = drafts
  })
  .catch(() => {
    message.value = 'Не удалось прочитать сохранённые карты.'
  })
refreshLibrary()
const size = ref(16)
const owner = ref(1)
const span = ref(1)
const amount = ref(25)
const brush = ref<Piece | 'land' | 'water' | 'erase'>('land')
const terrainBrush = computed(() => brush.value === 'land' || brush.value === 'water')
const buildingBrush = computed(() => isBuildingKind(brush.value))
const hoverCell = ref<number | null>(null)
const selection = ref<{ pointer: number; first: number; last: number } | null>(null)
const area = computed(() => {
  if (!selection.value || !draft.value) {
    return null
  }
  const { first, last } = selection.value
  const n = draft.value.size
  const x1 = first % n, x2 = last % n
  const y1 = Math.floor(first / n), y2 = Math.floor(last / n)
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x1 - x2) + 1, height: Math.abs(y1 - y2) + 1 }
})

const startFill = (event: PointerEvent) => {
  if (!terrainBrush.value || !event.isPrimary || event.button !== 0 || !(event.target instanceof HTMLButtonElement)) {
    return
  }
  const cell = Number(event.target.dataset.cell)
  event.target.setPointerCapture(event.pointerId)
  selection.value = { pointer: event.pointerId, first: cell, last: cell }
}

const moveFill = (event: PointerEvent) => {
  if (!selection.value || event.pointerId !== selection.value.pointer || !draft.value) {
    return
  }
  const grid = event.currentTarget as HTMLElement
  const bounds = grid.getBoundingClientRect()
  const viewport = grid.parentElement!.getBoundingClientRect()
  const n = draft.value.size
  const tile = (pos: number, start: number, length: number) =>
    Math.max(0, Math.min(n - 1, Math.floor((pos - start) * n / length)))
  const x = Math.max(viewport.left, Math.min(viewport.left + grid.parentElement!.clientWidth - 1, event.clientX))
  const y = Math.max(viewport.top, Math.min(viewport.top + grid.parentElement!.clientHeight - 1, event.clientY))
  selection.value.last = tile(y, bounds.top, bounds.height) * n + tile(x, bounds.left, bounds.width)
}

const cancelFill = (event: PointerEvent) => {
  if (selection.value?.pointer === event.pointerId) {
    selection.value = null
  }
}

const finishFill = (event: PointerEvent) => {
  if (selection.value?.pointer !== event.pointerId || !draft.value) {
    return
  }
  moveFill(event)
  const rect = area.value!
  selection.value = null
  if (!terrainBrush.value) {
    return
  }
  const water = brush.value === 'water'
  let skipped = 0
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      const cell = y * draft.value.size + x
      if (allowsTerrain(cell, water)) draft.value.water[cell] = water
      else skipped++
    }
  }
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
onBeforeRouteLeave(canLeave)

const openDraft = (item: Draft) => {
  hoverCell.value = null
  draft.value = JSON.parse(JSON.stringify(item))
  snapshot.value = JSON.stringify(item)
  owner.value = item.player
  brush.value = 'land'
  message.value = ''
}

const create = () => {
  if (Number.isInteger(size.value) && size.value >= 1 && size.value <= 80) {
    openDraft(newDraft(size.value))
  }
}

const close = () => {
  if (canLeave()) { draft.value = null; message.value = '' }
}

const occupants = computed(() => {
  const result: Record<number, Placement> = {}
  const current = draft.value
  if (current) {
    current.placements.forEach(placement => {
      footprint(current.size, placement).forEach(cell => { result[cell] = placement })
    })
  }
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
  const p = { cell: y * d.size + x, kind, group: owner.value, size, amount: amount.value }
  const cells = footprint(d.size, p)
  const valid = cells.length > 0 && cells.every(i => !occupants.value[i] && d.water[i] === (kind === 'boat'))
  return { p, x, y, valid, visibleSize: Math.min(size, d.size) }
}

const buildingPreview = computed(() => {
  const kind = brush.value
  if (!draft.value || hoverCell.value === null || !isBuildingKind(kind)) {
    return null
  }
  return placementAt(hoverCell.value, kind)
})
const paint = (cell: number) => {
  const d = draft.value!
  const kind = brush.value
  const existing = occupants.value[cell]
  message.value = ''
  if (kind === 'erase') {
    if (existing) {
      d.placements = d.placements.filter(p => p !== existing)
    }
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
  const { p, valid } = placementAt(cell, kind)
  if (!valid) {
    message.value = kind === 'boat' ? 'Для лодки нужна свободная клетка воды.' : 'Нужны свободные клетки суши в пределах карты.'
    return
  }
  d.placements.push(p)
}

const save = (play: boolean) => {
  const d = draft.value!
  if (!d.name || d.sides.some(side => !stockValid(side.stock))) {
    message.value = 'Укажите название и целые неотрицательные запасы для каждой группы.'
    return Promise.resolve()
  }
  return Promise.resolve()
    .then(() => store.dispatch('writeDraft', d))
    .then((drafts: Draft[]) => {
      library.value = drafts
      snapshot.value = JSON.stringify(d)
      message.value = 'Карта сохранена в этом браузере.'
      if (play) {
        return launch(d)
      }
    })
    .catch(() => {
      message.value = 'Не удалось сохранить карту в хранилище браузера.'
    })
}

const remove = (item: Draft) => {
  if (!window.confirm('Удалить сохранённую карту «' + item.name + '»?')) {
    return Promise.resolve()
  }
  return Promise.resolve()
    .then(() => store.dispatch('deleteDraft', item.id))
    .then((drafts: Draft[]) => {
      library.value = drafts
      message.value = 'Карта «' + item.name + '» удалена.'
    })
    .catch(() => {
      message.value = 'Не удалось удалить карту из хранилища браузера.'
    })
}

const launch = (item: Draft) => Promise.resolve()
  .then(() => store.dispatch('launchDraft', { id: item.id, drafts: library.value, rule: launchRule.value }))
  .then((launched: boolean) => {
    if (launched) {
      return router.push('/').then(() => {})
    }
  })
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

$cell-size: 2.4rem;

.editor {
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
    padding: 0.8rem;
  }

  &__label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0.4rem 0;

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
