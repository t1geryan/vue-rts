<template>
  <table class="game-stats">
    <caption>Статистика игры</caption>
    <thead>
      <tr>
        <th scope="col">Нация</th>
        <th v-for="(label, type) in resourceNames" :key="type" scope="col">{{ label }}</th>
        <th scope="col">Всего ресурсов</th>
        <th scope="col">Уничтожено персонажей</th>
        <th scope="col">Уничтожено зданий</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, group) in stats" :key="group">
        <th scope="row">
          <span class="game-stats__swatch" :style="{ background: groupColor(Number(group)) }" />
          {{ groupName(Number(group)) }}
        </th>
        <td v-for="(_, type) in resourceNames" :key="type">{{ row.gathered[type] }}</td>
        <td>{{ stockAmount(row.gathered) }}</td>
        <td>{{ row.units }}</td>
        <td>{{ row.buildings }}</td>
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

  caption {
    margin-bottom: 10px;
    font: bold 18px ui.$title-font;
    color: ui.$gold;
  }

  thead {
    background: #10172177;
  }

  th,
  td {
    padding: 3px 8px;
    border: ui.$rule;
    text-align: center;
  }

  th[scope="row"] {
    text-align: left;
    white-space: nowrap;
  }

  &__swatch {
    @include ui.square(10px);
    display: inline-block;
    border-radius: 50%;
  }
}
</style>
