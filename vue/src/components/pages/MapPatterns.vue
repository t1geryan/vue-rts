<template>
  <defs>
    <linearGradient id="hp-gloss" x2="0" y2="1">
      <stop stop-color="#fff" stop-opacity=".5" />
      <stop offset=".48" stop-color="#fff" stop-opacity="0" />
      <stop offset=".52" stop-opacity=".12" />
      <stop offset="1" stop-opacity=".32" />
    </linearGradient>
    <linearGradient id="meadow" x2="0.5" y2="1">
      <stop stop-color="#476f4e" />
      <stop offset=".46" stop-color="#799354" />
      <stop offset="1" stop-color="#52794c" />
    </linearGradient>
    <pattern id="grass" width="384" height="224" patternUnits="userSpaceOnUse">
      <path d="M0 64 96 16l64 32-32 48-64 8zM196 178l96-20 92 34-64 32H192z" fill="#c6cc62" opacity=".085" />
      <path
        d="m140 118 96-36 80 38-105 34zM32 170l28-28 48 32-27 21zM245 5l28 12 77-8-30 53z"
        fill="#305f42"
        opacity=".11"
      />
      <g v-for="([x, y, scale], i) in grass" :key="i" :transform="`translate(${x} ${y}) scale(${scale})`">
        <path d="M-7 0 0-3 9 0 0 2Z" fill="#3b623b" opacity=".34" />
        <path d="M-4 0-8-6-2-2 0-9 2 0 7-5 4 0Z" fill="#486d36" opacity=".72" />
        <path d="M-2 0 0-7 0 0 7-5 3 0Z" fill="#d0d66b" opacity=".63" />
      </g>
      <path
        d="M44 76h3m86 110h4m-71-25h3m173-86h4m94 109h4M10 15h3m119 29h3m118 147h3"
        stroke="#e6df87"
        stroke-width="1.8"
        opacity=".48"
      />
    </pattern>
    <pattern id="lake" width="128" height="64" patternUnits="userSpaceOnUse">
      <rect width="128" height="64" fill="#408b99" />
      <path d="M0 0h64L0 32zm128 32L64 64h64z" fill="#43849a" />
      <path
        d="M8 36q5-2 10 0t10 0m55-21q7-3 14 0t14 0M48 54h9m48-13h12M16 19h8"
        fill="none"
        stroke="#81ced0"
        stroke-width="1.5"
        opacity=".65"
      />
    </pattern>
  </defs>
</template>

<script setup lang="ts">
const grass = [
  [15, 47, 0.9],
  [28, 54, 0.52],
  [82, 176, 1.1],
  [136, 166, 0.55],
  [116, 22, 0.58],
  [194, 80, 0.9],
  [259, 203, 0.8],
  [275, 198, 0.46],
  [310, 48, 1],
  [346, 144, 0.72],
  [48, 118, 0.55],
  [171, 130, 0.67],
  [228, 15, 0.55],
  [172, 206, 0.45],
  [290, 115, 0.45],
]
</script>
