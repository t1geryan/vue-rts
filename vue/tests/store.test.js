import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath, URL } from 'node:url'

import { createServer } from 'vite'

let server
let createStore
let store
const storage = new Map()

before(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  })
  return createServer({
    configFile: false,
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
    .then((vite) => {
      server = vite
      return server.ssrLoadModule('/src/store/index.ts')
    })
    .then((module) => {
      createStore = module.createGameStore
    })
})

after(() => server?.close())
beforeEach(() => {
  storage.clear()
  store = createStore(true)
})

test('Черновик и игровая карта независимы, заливка пропускает занятые клетки', () => {
  const { dispatch, state, getters } = store
  dispatch('editor/tools', { size: 9 })
  dispatch('editor/create')
  dispatch('editor/tools', { brush: 'fighter' })
  dispatch('editor/paint', 0)
  dispatch('editor/tools', { brush: 'water' })
  dispatch('editor/fill', { x: 8, y: 8, width: 2, height: 2 })
  assert.equal(state.editor.draft.water.length, 81)
  assert.equal(state.editor.draft.water[80], false)
  dispatch('editor/fill', { x: 0, y: 0, width: 2, height: 2 })
  assert.equal(state.editor.draft.water[0], false)
  assert.equal(state.editor.draft.water.filter(Boolean).length, 3)
  assert.equal(getters['editor/dirty'], true)
  assert.equal(getters['game/world'].width, 3200)
  return dispatch('editor/save', true)
    .then((launched) => {
      assert.equal(launched, true)
      assert.equal(getters['editor/dirty'], false)
      assert.equal(getters['game/world'].width, 360)
      assert.equal(state.game.vision[1].tiles.length, 81)
      assert.equal(createStore().getters['game/world'].width, 3200)
      dispatch('editor/paint', 8)
      assert.equal(state.scenarios.library[0].water[8], false)
      assert.equal(state.game.scenario.map.water[8], false)
      const id = state.editor.draft.id
      return dispatch('editor/remove', id).then(() => {
        assert.equal(state.scenarios.library.length, 0)
        assert.equal(state.game.scenario.draftId, id)
        assert.equal(getters['game/world'].width, 360)
        return dispatch('editor/launch', id)
      })
    })
    .then((launched) => assert.equal(launched, false))
})

test('Загрузка возвращает карту, камеру, активный маршрут и очередь', () => {
  const { dispatch, state, getters } = store
  const camera = { x: 123, y: 45, zoom: 1.3 }
  dispatch('settings/update', { grid: false, speed: 900 })
  dispatch('game/selectUnits', [1])
  dispatch('game/commandPoint', { x: 60, y: 260, queue: false })
  dispatch('game/commandPoint', { x: 120, y: 260, queue: true })
  assert.equal(state.game.events.length, 1)
  assert.equal(state.commandQueue.byUnit[1].length, 1)
  return dispatch('sessions/save', { slot: 1, camera })
    .then((ok) => {
      assert.equal(ok, true)
      dispatch('game/loadScenario', 1)
      assert.equal(getters['game/world'].height, 2400)
      assert.deepEqual(state.commandQueue.byUnit, {})
      dispatch('gameUi/startBuild', { size: 1, kind: 'building' })
      return dispatch('sessions/load', 1)
    })
    .then((status) => {
      assert.equal(status, 'loaded')
      assert.deepEqual(state.sessions.camera, camera)
      assert.equal(getters['game/world'].height, 3200)
      assert.equal(state.gameUi.build, null)
      assert.equal(state.settings.grid, false)
      assert.equal(state.settings.speed, 900)
      assert.equal(state.commandQueue.byUnit[1].length, 1)
      const unit = state.game.units[0]
      const y = unit.y
      dispatch('game/nextFrame', 0.05)
      assert.notEqual(unit.y, y)
    })
})

test('Обмен подтверждается только после успешного списания', () => {
  const { dispatch, getters } = store
  const trade = { from: 'forest', to: 'gold', amount: 10 }
  const market = getters['game/ownBuildings'].find((item) => item.kind === 'market')
  const before = getters['game/stock']
  return dispatch('game/exchange', trade)
    .then((quote) => {
      assert.equal(quote, null)
      dispatch('game/selectTarget', { target: { kind: 'object', id: market.id } })
      return dispatch('game/exchange', trade)
    })
    .then((quote) => {
      assert.equal(quote.received, 9)
      assert.equal(getters['game/stock'].gold, before.gold + 9)
      assert.equal(getters['game/stock'].forest, before.forest - 10)
      return dispatch('game/exchange', trade)
    })
    .then((quote) => {
      assert.equal(quote, null)
      assert.equal(getters['game/stock'].gold, before.gold + 9)
    })
})

test('Ресурс получает только рабочий, отмена строительства не прерывает его задание', () => {
  const { dispatch, state, getters } = store
  const source = getters['game/visibleEntities'].find((entity) => entity.item.kind === 'resource')
  const worker = getters['game/ownUnits'].find((unit) => unit.role === 'worker')
  dispatch('game/selectUnits', [1, worker.id])
  dispatch('gameUi/toggleOrder', 'gather')
  dispatch('game/gatherSelected', source.item.id)
  assert.deepEqual(
    state.game.gathering.map((job) => job.unitId),
    [worker.id],
  )
  assert.equal(state.gameUi.mode, null)
  dispatch('gameUi/startBuild', { kind: 'building', size: 1 })
  dispatch('game/commandPoint', { x: 0, y: 0, queue: false })
  assert.equal(state.gameUi.build, null)
  assert.equal(state.game.gathering.length, 1)
  dispatch('game/stopSelected')
  assert.equal(state.game.gathering.length, 0)
})

test('Можно осмотреть врага, но приказы получают только свои юниты подходящей роли', () => {
  const { dispatch, getters, state } = store
  dispatch('editor/tools', { size: 9 })
  dispatch('editor/create')
  dispatch('editor/tools', { brush: 'fighter', owner: 1 })
  dispatch('editor/paint', 40)
  dispatch('editor/tools', { brush: 'archer', owner: 2 })
  dispatch('editor/paint', 41)
  dispatch('editor/tools', { brush: 'worker', owner: 1 })
  dispatch('editor/paint', 39)
  return dispatch('editor/save', true).then((launched) => {
    assert.equal(launched, true)
    dispatch('game/selectUnits', [1, 2, 3])
    assert.equal(getters['game/selection'].length, 3)
    assert.deepEqual(
      getters['game/selectedUnits'].map((unit) => unit.id),
      [1, 3],
    )
    dispatch('gameUi/toggleOrder', 'attack')
    const target = { kind: 'unit', id: 2 }
    dispatch('game/selectTarget', { target })
    assert.deepEqual(state.game.attacks, [{ unitId: 1, target, cooldown: 0 }])
    assert.equal(state.gameUi.mode, null)
    dispatch('game/destroySelected')
    assert.deepEqual(
      state.game.units.map((unit) => unit.id),
      [2],
    )
    assert.deepEqual(state.game.winners, [2])
  })
})
