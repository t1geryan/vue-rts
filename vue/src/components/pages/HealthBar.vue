<template>
  <div class="health-bar" role="progressbar" aria-label="Здоровье" :aria-valuenow="health" :aria-valuemax="max">
    <div class="health-bar__fill"
         :class="{
           'health-bar__fill--low': percent <= LOW_HEALTH_PERCENT,
           'health-bar__fill--critical': percent <= CRITICAL_HEALTH_PERCENT
         }"
         :style="{ width: percent + '%' }"/>
    <b class="health-bar__label">{{ health }} / {{ max }}</b>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

const LOW_HEALTH_PERCENT = 50
const CRITICAL_HEALTH_PERCENT = 25

const props = defineProps<{ health: number; max: number }>()
const percent = computed(() => props.health / props.max * 100)
</script>

<style scoped lang="scss">
.health-bar {
  position: relative;
  margin-top: 7px;
  width: clamp(110px, 9.5vw, 156px);
  height: 21px;
  padding: 2px;
  background: #100f12;
  border: 1px solid #af9364;
  border-radius: 4px;
  box-shadow: 0 2px 2px #0e1219, inset 0 0 0 1px #050809;

  &__fill {
    height: 100%;
    border-radius: 1px;
    background: linear-gradient(#ffffff46, transparent 48%, #0003 52%, #0002), #528c42;
    box-shadow: inset 0 1px #f4ffd679, inset 0 -2px #15201066;

    &--low {
      background-color: #b67724;
    }

    &--critical {
      background-color: #ba4236;
    }
  }

  &__label {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font: bold 12px 'Trebuchet MS', Arial, sans-serif;
    color: #fffbe6;
    text-shadow: 0 1px 2px #000, 0 0 4px #000;
  }
}
</style>
