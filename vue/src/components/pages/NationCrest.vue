<template>
  <svg viewBox="0 0 48 56" :style="{ color: groupColor(group) }" aria-hidden="true" class="crest">
    <path d="M1 5 24 1l23 4v19q0 18-23 31Q1 42 1 24Z" fill="#141720" />
    <path d="M3 6 24 2l21 4v18q0 17-21 29Q3 41 3 24Z" fill="currentColor" />
    <path d="M24 2 3 6v18q0 17 21 29Z" fill="#fff" opacity=".22" />
    <path d="M24 2 45 6v18q0 17-21 29Z" fill="#361d15" opacity=".22" />
    <path d="M6 9 24 6l18 3v15q0 15-18 25Q6 39 6 24Z" stroke="#382617" opacity=".45" fill="none" />
    <g v-if="group === 5" fill="#262332">
      <!-- Нарды и борода -->
      <rect x="9" y="10" width="30" height="15" rx="1" fill="#ffdfa1" stroke="#262332" stroke-width="2" />
      <path d="M24 10v15" stroke="#262332" stroke-width="2" />
      <g v-for="x in [10, 16, 25, 31]" :key="x" :transform="`translate(${x} 11)`">
        <path d="M0 0h3L1.5 6ZM3 13h3L4.5 7Z" />
        <path d="M3 0h3L4.5 6ZM0 13h3L1.5 7Z" fill="#b34626" />
      </g>
      <circle cx="13" cy="17.5" r="2" fill="#fffbea" stroke="#493124" />
      <circle cx="35" cy="17.5" r="2" />
      <path d="M24 28c-6-5-8 5-14 0q3 8 14 2 11 6 14-2c-6 5-8-5-14 0Z" />
      <path d="M12 32q4 4 12 0 8 4 12 0-1 6-7 10l1-4-6 8-6-8 1 4q-6-4-7-10Z" />
    </g>
    <path v-else :d="marks[group - 1]" fill="#2b2730" fill-rule="evenodd" />
  </svg>
</template>

<script setup lang="ts">
import { groupColor } from '@/game/groups'

defineProps<{ group: number }>()
const marks = [
  'M24 11l5 11 8-6-4 14H15l-4-14 8 6zm-9 21h18v3H15z',
  'M21 11h6v9h9v6h-9v12h-6V26h-9v-6h9z',
  'M28 11a13 13 0 1 0 9 20 11 11 0 0 1-9-20M31 16l2 4 4 1-4 2-2 4-1-4-4-2 4-1z',
  'M24 11 35 25 24 39 13 25zm0 7-5 7 5 7 5-7z',
]
</script>

<style scoped lang="scss">
:where(.crest) {
  width: 22px;
  height: 26px;
  flex: none;
  filter: drop-shadow(0 2px 1px #0e11159c);
}
</style>
