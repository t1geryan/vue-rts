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

const createMap = (size = 9) => {
  store.dispatch('editor/tools', { size })
  store.dispatch('editor/create')
}

const place = (cell, brush, owner = 1) => {
  store.dispatch('editor/tools', { brush, owner })
  store.dispatch('editor/paint', cell)
}

const saveAndLaunch = () =>
  store.dispatch('editor/save').then((saved) => {
    assert.equal(saved, true)
    return store.dispatch('editor/launch', store.state.editor.draft.id)
  })

const advance = (frames) => {
  for (let frame = 0; frame < frames; frame++) {
    store.dispatch('game/nextFrame', 0.05)
  }
}

test('Черновик и игровая карта независимы, заливка пропускает занятые клетки', () => {
  const { dispatch, state, getters } = store
  createMap()
  place(0, 'fighter')
  dispatch('editor/tools', { brush: 'water' })
  dispatch('editor/fill', { x: 8, y: 8, width: 2, height: 2 })
  assert.equal(state.editor.draft.water.length, 81)
  assert.equal(state.editor.draft.water[80], false)
  dispatch('editor/fill', { x: 0, y: 0, width: 2, height: 2 })
  assert.equal(state.editor.draft.water[0], false)
  assert.equal(state.editor.draft.water.filter(Boolean).length, 3)
  assert.equal(getters['editor/dirty'], true)
  assert.equal(getters['game/world'].width, 3200)
  return saveAndLaunch()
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
        dispatch('game/selectUnits', [1])
        dispatch('game/destroySelected')
        assert.equal(state.game.units.length, 0)
        dispatch('game/restartScenario')
        assert.equal(state.game.scenario.draftId, id)
        assert.equal(state.game.units.length, 1)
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
      dispatch('game/loadScenario', { index: 1, rule: state.game.victory })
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
  createMap()
  place(40, 'fighter')
  place(41, 'archer', 2)
  place(39, 'worker')
  return saveAndLaunch().then((launched) => {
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
    assert.deepEqual(state.game.attacks, [{ unitId: 1, target }])
    assert.equal(state.gameUi.mode, null)
    dispatch('game/destroySelected')
    assert.deepEqual(
      state.game.units.map((unit) => unit.id),
      [2],
    )
    assert.deepEqual(state.game.winners, [2])
  })
})

test('Успешное сохранение без запуска возвращает true и не перезапускает игру', () => {
  const { dispatch, state } = store
  const scenario = state.game.scenario
  createMap()
  return dispatch('editor/save')
    .then((saved) => {
      assert.equal(saved, true)
      assert.equal(state.game.scenario, scenario)
      assert.equal(state.scenarios.library.length, 1)
      dispatch('editor/edit', { name: '' })
      return dispatch('editor/save')
    })
    .then((saved) => assert.equal(saved, false))
})

test('Повторный приказ и остановка не сбрасывают перезарядку мечника', () => {
  const { dispatch, state } = store
  createMap()
  place(40, 'fighter')
  place(41, 'fighter', 2)
  dispatch('editor/editSide', { index: 1, aggressive: false })
  return saveAndLaunch().then(() => {
    dispatch('game/selectUnits', [1])
    const target = { kind: 'unit', id: 2 }
    for (let i = 0; i < 5; i++) {
      dispatch('game/stopSelected')
      dispatch('game/interactWithTarget', { target, queue: false })
      advance(2)
    }
    assert.equal(state.game.units[1].health, 88)
    advance(11)
    assert.equal(state.game.units[1].health, 76)
  })
})

test('После недоступной точки выполняется следующая команда в очереди', () => {
  const { dispatch, state } = store
  createMap()
  place(37, 'fighter')
  dispatch('editor/tools', { brush: 'water' })
  dispatch('editor/fill', { x: 4, y: 0, width: 1, height: 9 })
  return saveAndLaunch().then(() => {
    dispatch('game/selectUnits', [1])
    dispatch('game/commandPoint', { x: -80, y: 0, queue: false })
    dispatch('game/commandPoint', { x: 80, y: 0, queue: true })
    dispatch('game/commandPoint', { x: -80, y: 80, queue: true })
    advance(60)
    assert.equal(state.game.units[0].y, 80)
    assert.deepEqual(state.commandQueue.byUnit, {})
  })
})

test('Приказы в одну точку не заставляют двух юнитов бесконечно толкаться', () => {
  const { dispatch, state } = store
  createMap()
  place(37, 'fighter')
  place(43, 'fighter')
  return saveAndLaunch().then(() => {
    for (const id of [1, 2]) {
      dispatch('game/selectUnits', [id])
      dispatch('game/commandPoint', { x: 0, y: 0, queue: false })
    }
    advance(100)
    assert.equal(state.game.events.length, 0)
    assert.ok(state.game.units.some((unit) => unit.x === 0 && unit.y === 0))
  })
})

test('При перестроении маршрута сохраняется режим разведки', () => {
  const { dispatch, state } = store
  createMap(15)
  place(107, 'fighter')
  place(118, 'fighter', 2)
  return saveAndLaunch().then(() => {
    advance(11)
    assert.equal(state.game.events[0].scouting, true)
    dispatch('gameUi/startBuild', { kind: 'building', size: 1 })
    dispatch('game/backgroundClick', { x: -200, y: 80, queue: false })
    assert.equal(state.game.objects.length, 1)
    assert.equal(state.game.events[0].scouting, true)
    advance(50)
    assert.equal(state.game.attacks[0].unitId, 2)
  })
})

test('Повреждённое сохранение не подменяет текущую партию', () => {
  const { dispatch, state } = store
  const game = state.game
  return dispatch('sessions/save', { slot: 1, camera: { x: 0, y: 0, zoom: 1 } })
    .then(() => {
      const [key, json] = storage.entries().next().value
      const saved = JSON.parse(json)
      delete saved.game.objects
      storage.set(key, JSON.stringify(saved))
      return dispatch('sessions/load', 1)
    })
    .then((status) => {
      assert.equal(status, 'error')
      assert.equal(state.game, game)
    })
})

test('В покое массивы событий сохраняют свои ссылки', () => {
  const { game } = store.state
  const { events, attacks, gathering } = game
  advance(2)
  assert.equal(game.events, events)
  assert.equal(game.attacks, attacks)
  assert.equal(game.gathering, gathering)
})

test('Рабочий обходит воду, исчерпывает залежь и доставляет всё на склад', () => {
  const { dispatch, state } = store
  createMap()
  place(38, 'worker')
  dispatch('editor/tools', { amount: 3 })
  place(42, 'forest')
  place(20, 'warehouse')
  place(40, 'water')
  return saveAndLaunch().then(() => {
    dispatch('game/selectUnits', [1])
    dispatch('game/gatherSelected', 1)
    advance(200)
    assert.equal(state.game.objects.length, 1)
    assert.equal(state.game.objects[0].stock.forest, 3)
    assert.equal(state.game.stats[1].gathered.forest, 3)
    assert.equal(state.game.units[0].cargo, null)
    assert.equal(state.game.gathering.length, 0)
  })
})

test('При загрузке старой партии перезарядка переносится из приказа к юниту', () => {
  const { dispatch, state } = store
  createMap()
  place(40, 'fighter')
  place(41, 'fighter', 2)
  return saveAndLaunch()
    .then(() => {
      dispatch('game/selectUnits', [1])
      dispatch('game/interactWithTarget', { target: { kind: 'unit', id: 2 }, queue: false })
      advance(2)
      return dispatch('sessions/save', { slot: 1, camera: { x: 0, y: 0, zoom: 1 } })
    })
    .then(() => {
      const key = 'vue-rts.session.v2.1'
      const saved = JSON.parse(storage.get(key))
      saved.game.attacks[0].cooldown = 0.75
      for (const unit of saved.game.units) {
        delete unit.attackCooldown
      }
      storage.set(key, JSON.stringify(saved))
      return dispatch('sessions/load', 1)
    })
    .then((status) => {
      assert.equal(status, 'loaded')
      assert.equal(state.game.units[0].attackCooldown, 0.75)
      advance(10)
      assert.equal(state.game.units[1].health, 88)
      advance(5)
      assert.equal(state.game.units[1].health, 76)
    })
})

test('Некорректная запись не затирает библиотеку карт', () => {
  const key = 'vue-rts.editor.v2'
  const broken = JSON.stringify([{ id: 'broken', name: 'Без данных карты' }])
  storage.set(key, broken)
  const { dispatch, getters } = store
  const presets = getters['scenarios/list'].length
  createMap()
  return dispatch('editor/save').then((saved) => {
    assert.equal(saved, false)
    assert.equal(storage.get(key), broken)
    assert.equal(getters['scenarios/list'].length, presets)
  })
})

test('Золото на складе засчитывается в экономическую победу', () => {
  const { dispatch, state } = store
  createMap()
  dispatch('editor/tools', { launchRule: { mode: 'economy', goldTarget: 10 }, amount: 2 })
  place(40, 'worker')
  place(41, 'gold')
  place(39, 'warehouse')
  return saveAndLaunch().then(() => {
    assert.equal(state.game.winners, null)
    dispatch('game/selectUnits', [1])
    dispatch('game/gatherSelected', 1)
    advance(60)
    assert.deepEqual(state.game.winners, [1])
    assert.equal(state.game.events.length, 0)
    assert.equal(state.game.gathering.length, 0)
  })
})

test('На встроенной карте юнит обходит озеро без помощи зданий', () => {
  const { commit, dispatch, state } = store
  const scenario = {
    name: 'Озеро',
    description: '',
    units: [{ x: -500, y: 300, group: 1 }],
    objects: [],
    aggressiveGroups: [],
  }
  commit('game/LOAD_SCENARIO', { scenario, rule: state.game.victory })
  dispatch('game/selectUnits', [1])
  dispatch('game/commandPoint', { x: 100, y: 300, queue: false })
  assert.ok(state.game.events[0].waypoints.length > 1)
  advance(160)
  assert.equal(state.game.units[0].x, 100)
  assert.equal(state.game.units[0].y, 300)
})

test('После пропуска недоступного пункта новые команды не обгоняют старые', () => {
  const { dispatch, state } = store
  createMap()
  place(37, 'fighter')
  dispatch('editor/tools', { brush: 'water' })
  dispatch('editor/fill', { x: 4, y: 0, width: 1, height: 9 })
  return saveAndLaunch().then(() => {
    dispatch('game/selectUnits', [1])
    dispatch('game/commandPoint', { x: -120, y: 0, queue: false })
    dispatch('game/commandPoint', { x: 80, y: 0, queue: true })
    dispatch('game/commandPoint', { x: -80, y: 80, queue: true })
    advance(1)
    dispatch('game/commandPoint', { x: -120, y: 40, queue: true })
    advance(60)
    assert.equal(state.game.units[0].x, -120)
    assert.equal(state.game.units[0].y, 40)
    assert.deepEqual(state.commandQueue.byUnit, {})
  })
})
