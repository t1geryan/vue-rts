<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="hud-icon"
  >
    <path :d="icons[name]" />
  </svg>
</template>

<script setup lang="ts">
const icons = {
  settings:
    'M10 2h4l.6 2.5 2 .9 2.3-1.3 2.6 3.2-1.6 2 .5 2.2 2.2 1.3-1 4-2.6.1-1.4 1.7.4 2.4-3.7 1.5-1.6-2h-2L9 22.4l-3.5-1.9.6-2.5-1.4-1.6-2.5-.3-.8-4 2.3-1.1.5-2.1-1.5-2.1L5.5 4l2.2 1.3 1.8-.8z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  pause: 'M6 4h3v16H6z M15 4h3v16h-3z',
  play: 'M6 4l13 8-13 8z',
  close: 'M5 5l14 14M19 5 5 19',
  down: 'M5 9l7 7 7-7',
  flag: 'M5 22V3m0 1c6-4 9 4 15 0v10c-6 4-9-4-15 0',
  swords:
    'M20 20 4 4m-1 4L2 2l6 1 10 11-4 4z M13 19l6-6m0 8 2-2 M4 20l5-5m-4-2 6 6m-8 0 2 2M14 7l3-4 5-1-1 6-4 3',
  people:
    'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1zM17 5a3.5 3.5 0 0 1 0 6.5M19 14q4 1 3 6h-3',
  build: 'M14 5 8 11l-2-2 6-6h5l4 4-3 3-2-2-3 3M10 10l4 4-8 8-4-4z',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  stop: 'M5 5h14v14H5z',
  gather: 'M5 21 18 5m-9-3q11 1 13 13L9 2zM3 19l3 3',
  target: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 12h5m10 0h5M12 2v5m0 10v5M12 11v2',
  skull:
    'M8 21v-4a8 8 0 1 1 8 0v4zM10 10a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0M17.2 10a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0M12 14v1m0 4v2',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  politics: 'M12 3v18M6 21h12M3 7l9-2 9 2M5 7l-4 8h8zm14 0-4 8h8zM1 15q4 5 8 0m6 0q4 5 8 0',
  arrow: 'M9 5l7 7-7 7',
}
defineProps<{ name: keyof typeof icons }>()
</script>

<style scoped lang="scss">
:where(.hud-icon) {
  width: 20px;
  height: 20px;
  flex: none;
}
</style>
