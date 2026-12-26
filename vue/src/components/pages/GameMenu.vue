<template>
  <GameDialog title="Меню игры" @close="emit('close')">
    <nav>
      <button v-for="name in tabs" :key="name" :class="{ active: tab === name }" @click="tab = name">{{ name }}</button>
    </nav>
    <section v-if="tab === 'Настройки'">
      <label>Скорость камеры
        <input v-model.number="speed" type="range" min="200" max="1200" step="100">
        <output>{{ speed }}</output>
      </label>
      <label><input v-model="grid" type="checkbox"> Сетка карты</label>
      <label><input v-model="axes" type="checkbox"> Оси координат</label>
      <label><input v-model="health" type="checkbox"> Полосы здоровья</label>
      <small>{{ scenario.name }} · {{ world.width / gridSize }} × {{ world.height / gridSize }} секций · Шаг сетки
        {{ gridSize }}</small>
    </section>
    <section v-else-if="tab === 'Сценарии'">
      <label>Сценарий
        <select v-model="chosen">
          <option v-for="(item, i) in scenarios" :key="i" :value="i">{{ item.name }}</option>
        </select>
      </label>
      <p>{{ scenarios[chosen].description }}</p>
      <VictorySettings v-model="rule"/>
      <button class="gold" :disabled="!validRule(rule)" @click="emit('scenario', chosen, rule)">Запустить сценарий
      </button>
    </section>
    <SessionSlots v-else-if="tab === 'Сохранения'" :camera="camera" @loaded="view => emit('loaded', view)"/>
    <section v-else>
      <dl>
        <template v-for="(detail, key) in help" :key="key">
          <dt><kbd>{{ key }}</kbd></dt>
          <dd>{{ detail }}</dd>
        </template>
      </dl>
      <p>Для приказа кнопкой выберите действие внизу, затем нажмите ЛКМ на цель. Для добычи можно сразу нажать ПКМ по
        ресурсу. Рабочий отвезёт груз на склад. Для обмена выберите свой рынок.</p>
      <p>Выберите постройку справа внизу, затем нажмите ЛКМ на свободной земле. ПКМ отменяет строительство.</p>
      <RouterLink to="/example">Пример Vuex</RouterLink>
    </section>
    <footer>
      <RouterLink class="menu-link" to="/editor">
        <HudIcon name="map"/>
        Редактор карты
      </RouterLink>
      <button @click="emit('close')">К игре</button>
    </footer>
  </GameDialog>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {type Scenario, scenarios} from '@/game/scenarios'
import {gridSize, world} from '@/game/map'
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
nav, footer, label {
  display: flex;
  align-items: center;
  gap: 8px;
}

nav {
  flex-wrap: wrap;
}

nav button {
  flex: 1;
  padding-inline: 5px;
}

section {
  display: grid;
  gap: 15px;
  margin-block: 22px;
}

section label {
  cursor: pointer;
}

select, input[type="range"] {
  flex: 1;
  min-width: 0;
}

input[type="checkbox"] {
  width: 18px;
  height: 18px;
}

dl {
  display: grid;
  grid-template-columns: max-content auto;
  gap: 12px;
}

footer {
  justify-content: space-between;
  border-top: 1px solid var(--rule);
  padding-top: 16px;
}
</style>
