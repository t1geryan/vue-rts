import { computed, ref, type Ref } from 'vue'

import type { Draft } from '@/game/editor'

export const useTerrainFill = (
  draft: Ref<Draft | null>,
  terrainBrush: Readonly<Ref<boolean>>,
  applyFill: (area: { x: number; y: number; width: number; height: number }) => void,
) => {
  const selection = ref<{ pointer: number; first: number; last: number } | null>(null)
  const area = computed(() => {
    if (!selection.value || !draft.value) {
      return null
    }
    const { first, last } = selection.value
    const size = draft.value.size
    const x1 = first % size,
      x2 = last % size
    const y1 = Math.floor(first / size),
      y2 = Math.floor(last / size)
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x1 - x2) + 1,
      height: Math.abs(y1 - y2) + 1,
    }
  })

  const startFill = (event: PointerEvent) => {
    if (
      !terrainBrush.value ||
      !event.isPrimary ||
      event.button !== 0 ||
      !(event.target instanceof HTMLButtonElement)
    ) {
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
    const container = grid.parentElement
    if (!container) {
      return
    }
    const viewport = container.getBoundingClientRect()
    const size = draft.value.size
    const tile = (pos: number, start: number, length: number) =>
      Math.max(0, Math.min(size - 1, Math.floor(((pos - start) * size) / length)))
    const x = Math.max(viewport.left, Math.min(viewport.left + container.clientWidth - 1, event.clientX))
    const y = Math.max(viewport.top, Math.min(viewport.top + container.clientHeight - 1, event.clientY))
    selection.value.last = tile(y, bounds.top, bounds.height) * size + tile(x, bounds.left, bounds.width)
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
    const rect = area.value
    selection.value = null
    if (!rect || !terrainBrush.value) {
      return
    }
    applyFill(rect)
  }

  return { selection, area, startFill, moveFill, cancelFill, finishFill }
}
