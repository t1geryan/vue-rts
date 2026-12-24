<template>
  <GameDialog class="game-menu" title="Меню игры" @close="() => emit('close')">
    <nav class="game-menu__tabs">
      <button
        v-for="name in tabs"
        :key="name"
        class="hud-button game-menu__tab"
        :class="{ 'hud-button--active': tab === name }"
        @click="() => (tab = name)"
      >
        {{ name }}
      </button>
    </nav>
    <section class="game-menu__section" v-if="tab === 'Настройки'">
      <label class="game-menu__label">
        Скорость камеры
        <input
          class="game-menu__control"
          v-model.number="speed"
          type="range"
          min="200"
          max="1200"
          step="100"
        />
        <output>{{ speed }}</output>
      </label>
      <label class="game-menu__label">
        <input class="game-menu__checkbox" v-model="grid" type="checkbox" />
        Сетка карты
      </label>
      <label class="game-menu__label">
        <input class="game-menu__checkbox" v-model="axes" type="checkbox" />
        Оси координат
      </label>
      <label class="game-menu__label">
        <input class="game-menu__checkbox" v-model="health" type="checkbox" />
        Полосы здоровья
      </label>
      <small class="hud-note">
        {{ scenario.name }} · {{ world.width / gridSize }} × {{ world.height / gridSize }} секций · Шаг сетки
        {{ gridSize }}
      </small>
    </section>
    <section class="game-menu__section" v-else-if="tab === 'Сценарии'">
      <label class="game-menu__label">
        Сценарий
        <select class="hud-field game-menu__control" v-model="chosen">
          <option v-for="(item, i) in scenarios" :key="i" :value="i">{{ item.name }}</option>
        </select>
      </label>
      <p>{{ scenarios[chosen].description }}</p>
      <VictorySettings hud v-model="rule" />
      <button
        class="hud-button hud-button--primary"
        :disabled="!validRule(rule)"
        @click="() => emit('scenario', chosen, rule)"
      >
        Запустить сценарий
      </button>
    </section>
    <SessionSlots v-else-if="tab === 'Сохранения'" :camera="camera" @loaded="() => emit('loaded')" />
    <section class="game-menu__section" v-else>
      <dl class="game-menu__help">
        <template v-for="(detail, key) in help" :key="key">
          <dt>
            <kbd class="game-menu__key">{{ key }}</kbd>
          </dt>
          <dd>{{ detail }}</dd>
        </template>
      </dl>
      <p>
        Для приказа кнопкой выберите действие внизу, затем нажмите ЛКМ на цель. Для добычи можно сразу нажать
        ПКМ по ресурсу. Рабочий отвезёт груз на склад. Для обмена выберите свой рынок.
      </p>
      <p>
        Выберите постройку справа внизу, затем нажмите ЛКМ на свободной земле. ПКМ отменяет строительство.
      </p>
      <RouterLink class="game-menu__link" to="/example">Пример Vuex</RouterLink>
    </section>
    <footer class="game-menu__footer">
      <RouterLink class="hud-button game-menu__editor" to="/editor">
        <HudIcon name="map" />
        Редактор карты
      </RouterLink>
      <button class="hud-button" @click="() => emit('close')">К игре</button>
    </footer>
  </GameDialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

import { gridSize } from '@/game/map'
import type { Scenario } from '@/game/scenarios'
import type { Camera } from '@/game/session'
import { validRule, type VictoryRule } from '@/game/victory'
import type { SettingsState } from '@/store/settings'
import { useStore, useGameGetter } from '@/store/useStore'

import GameDialog from './GameDialog.vue'
import HudIcon from './HudIcon.vue'
import SessionSlots from './SessionSlots.vue'
import VictorySettings from './VictorySettings.vue'

const store = useStore()
const world = useGameGetter('world')
const scenarios = computed<Scenario[]>(() => store.getters['scenarios/list'])
const scenario = computed(() => store.state.game.scenario)
defineProps<{ camera: () => Camera }>()
const emit = defineEmits<{
  close: []
  loaded: []
  scenario: [index: number, rule: VictoryRule]
}>()
const setting = <K extends keyof SettingsState>(key: K) =>
  computed({
    get: () => store.state.settings[key],
    set: (value: SettingsState[K]) => {
      store.dispatch('settings/update', { [key]: value })
    },
  })
const grid = setting('grid')
const axes = setting('axes')
const health = setting('health')
const speed = setting('speed')
const rule = ref({ ...store.state.game.victory })
const chosen = ref<number>(store.getters['scenarios/activeIndex'])
const tabs = ['Настройки', 'Сценарии', 'Сохранения', 'Управление']
const tab = ref(tabs[0])
const help = {
  'WASD / Стрелки': 'Двигать камеру',
  'Колесо мыши': 'Изменить масштаб карты',
  'Мини-карта': 'Нажмите или перетащите рамку для перехода к нужному участку.',
  ЛКМ: 'Выбрать юнита или здание. Чужие доступны только для просмотра. Рамка выделяет своих юнитов.',
  ПКМ: 'Идти, атаковать врага или добывать ресурс',
  'Shift + ЛКМ': 'Добавить к выбору одного юнита или целую группу рамкой',
  'Shift + ПКМ': 'Добавить точку маршрута в очередь',
  P: 'Пауза или продолжение игры',
  Esc: 'Отменить действие, снять выделение, закрыть окно или открыть меню',
}
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.game-menu {
  &__tabs,
  &__label,
  &__footer {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__tabs {
    flex-wrap: wrap;
  }
  &__tab {
    flex: 1;
    padding-inline: 5px;
  }

  &__section {
    display: grid;
    gap: 15px;
    margin-block: 22px;
  }

  &__label {
    cursor: pointer;
  }

  &__control {
    flex: 1;
    min-width: 0;
    accent-color: ui.$color-gold;
  }

  &__checkbox {
    width: 18px;
    height: 18px;
    accent-color: ui.$color-gold;
  }

  &__key {
    border: 1px solid ui.$control-border;
    border-bottom-width: 2px;
    border-radius: 4px;
    padding: 2px 6px;
    background: #141d23;
    color: ui.$color-ivory;
    font: 12px ui.$font;
  }

  &__link,
  &__editor {
    color: ui.$color-gold;
  }

  &__help {
    display: grid;
    grid-template-columns: max-content auto;
    gap: 12px;
  }

  &__footer {
    justify-content: space-between;
    border-top: ui.$rule;
    padding-top: 16px;
  }
}
</style>
