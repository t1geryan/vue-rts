<template>
  <GameDialog class="game-menu" title="Меню игры" @close="() => emit('close')">
    <nav class="game-menu__tabs">
      <button v-for="name in tabs" :key="name" class="game-menu__tab hud-control"
              :class="{ 'hud-control--active': tab === name }" @click="() => { tab = name }">
        {{ name }}
      </button>
    </nav>
    <section v-if="tab === 'Настройки'" class="game-menu__section">
      <label class="game-menu__field">Скорость камеры
        <input v-model.number="speed" class="game-menu__control" type="range"
               :min="cameraSpeed.min" :max="cameraSpeed.max" :step="cameraSpeed.step">
        <output>{{ speed }}</output>
      </label>
      <label class="game-menu__field">
        <input v-model="grid" class="game-menu__checkbox" type="checkbox"> Сетка карты
      </label>
      <label class="game-menu__field">
        <input v-model="axes" class="game-menu__checkbox" type="checkbox"> Оси координат
      </label>
      <label class="game-menu__field">
        <input v-model="health" class="game-menu__checkbox" type="checkbox"> Полосы здоровья
      </label>
      <small>{{ scenario.name }} · {{ world.width / gridSize }} × {{ world.height / gridSize }} секций · Шаг сетки
        {{ gridSize }}</small>
    </section>
    <section v-else-if="tab === 'Сценарии'" class="game-menu__section">
      <label class="game-menu__field">Сценарий
        <select v-model="chosen" class="game-menu__control hud-field">
          <option v-for="(item, i) in scenarios" :key="i" :value="i">{{ item.name }}</option>
        </select>
      </label>
      <p>{{ scenarios[chosen].description }}</p>
      <VictorySettings v-model="rule"/>
      <button class="hud-control hud-control--gold" :disabled="!validRule(rule)"
              @click="() => emit('scenario', chosen, rule)">
        Запустить сценарий
      </button>
    </section>
    <SessionSlots v-else-if="tab === 'Сохранения'" :camera="camera" @loaded="(view) => emit('loaded', view)"/>
    <section v-else class="game-menu__section">
      <dl class="game-menu__keys">
        <template v-for="(detail, key) in help" :key="key">
          <dt><kbd>{{ key }}</kbd></dt>
          <dd>{{ detail }}</dd>
        </template>
      </dl>
      <p>Для приказа кнопкой выберите действие внизу, затем нажмите ЛКМ на цель. Для добычи можно сразу нажать ПКМ по
        ресурсу. Рабочий отвезёт груз на склад. Для обмена выберите свой рынок.</p>
      <p>Выберите постройку справа внизу, затем нажмите ЛКМ на свободной земле. ПКМ отменяет строительство.</p>
      <RouterLink class="game-menu__link app-link" to="/example">Пример Vuex</RouterLink>
    </section>
    <footer class="game-menu__footer">
      <RouterLink class="app-link hud-control" to="/editor">
        <HudIcon name="map"/>
        Редактор карты
      </RouterLink>
      <button class="hud-control" @click="() => emit('close')">К игре</button>
    </footer>
  </GameDialog>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {type Scenario, scenarios} from '@/game/scenarios'
import {cameraSpeed, gridSize, world} from '@/game/map'
import HudIcon from './HudIcon.vue'
import VictorySettings from './VictorySettings.vue'
import {validRule, type VictoryRule} from '@/game/victory'
import SessionSlots from './SessionSlots.vue'
import type {Camera} from '@/game/session'
import GameDialog from './GameDialog.vue'

const props = defineProps<{ scenario: Scenario; scenarioIndex: number; victory: VictoryRule; camera: () => Camera }>()
const emit = defineEmits<{ close: []; loaded: [view: Camera]; scenario: [index: number, rule: VictoryRule] }>()
const grid = defineModel<boolean>('grid', {required: true})
const axes = defineModel<boolean>('axes', {required: true})
const health = defineModel<boolean>('health', {required: true})
const speed = defineModel<number>('speed', {required: true})
const rule = ref({...props.victory})
const chosen = ref(props.scenarioIndex)
const tabs = ['Настройки', 'Сценарии', 'Сохранения', 'Управление']
const tab = ref(tabs[0])
const help = {
  'WASD / Стрелки': 'Двигать камеру',
  'Колесо мыши': 'Изменить масштаб карты',
  'Мини-карта': 'Нажмите или перетащите рамку для перехода к нужному участку.',
  'ЛКМ': 'Выбрать юнита или здание. Чужие доступны только для просмотра. Рамка выделяет своих юнитов.',
  'ПКМ': 'Идти, атаковать врага или добывать ресурс',
  'Shift + ЛКМ': 'Добавить к выбору одного юнита или целую группу рамкой',
  'Shift + ПКМ': 'Добавить точку маршрута в очередь',
  'P': 'Пауза или продолжение игры',
  'Esc': 'Отменить действие, снять выделение, закрыть окно или открыть меню',
}
</script>

<style scoped lang="scss">
.game-menu {
  &__tabs,
  &__footer,
  &__field {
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

  &__field {
    cursor: pointer;
  }

  &__control {
    flex: 1;
    min-width: 0;
  }

  &__checkbox {
    width: 18px;
    height: 18px;
  }

  &__keys {
    display: grid;
    grid-template-columns: max-content auto;
    gap: 12px;
  }

  &__link {
    color: var(--gold);
  }

  &__footer {
    justify-content: space-between;
    border-top: 1px solid var(--rule);
    padding-top: 16px;
  }
}
</style>
