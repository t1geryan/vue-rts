<template>
  <table class="game-stats">
    <caption class="game-stats__caption">Статистика игры</caption>
    <thead class="game-stats__head">
      <tr>
        <th class="game-stats__cell" scope="col">Нация</th>
        <th class="game-stats__cell" v-for="(label, type) in resourceNames" :key="type" scope="col">{{ label }}</th>
        <th class="game-stats__cell" scope="col">Всего ресурсов</th>
        <th class="game-stats__cell" scope="col">Уничтожено персонажей</th>
        <th class="game-stats__cell" scope="col">Уничтожено зданий</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, group) in stats" :key="group">
        <th class="game-stats__cell game-stats__cell--nation" scope="row">
          <span class="game-stats__swatch" :style="{ background: groupColor(Number(group)) }" />
          {{ groupName(Number(group)) }}
        </th>
        <td class="game-stats__cell" v-for="(_, type) in resourceNames" :key="type">{{ row.gathered[type] }}</td>
        <td class="game-stats__cell">{{ stockAmount(row.gathered) }}</td>
        <td class="game-stats__cell">{{ row.units }}</td>
        <td class="game-stats__cell">{{ row.buildings }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import { resourceNames, stockAmount } from '@/game/resources'
import { groupColor, groupName } from '@/game/groups'
import type { Stats } from '@/game/stats'

const store = useStore()
const stats = computed(() => store.state.game.stats as Stats)
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.game-stats {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  &__caption {
    margin-bottom: 10px;
    font: bold 18px ui.$title-font;
    color: ui.$gold;
  }

  &__head {
    background: #10172177;
  }

  &__cell {
    padding: 3px 8px;
    border: ui.$rule;
    text-align: center;
  }

  &__cell--nation {
    text-align: left;
    white-space: nowrap;
  }

  &__swatch {
    width: 10px;
    height: 10px;
    display: inline-block;
    border-radius: 50%;
  }
}
</style>
