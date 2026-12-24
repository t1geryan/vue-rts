import type { GameState } from '@/store/game'

import { aliveGroups, isEnemy } from './diplomacy'
import { groupStores } from './economy'

export const modeNames = { units: 'Уничтожение', destruction: 'Разрушение', economy: 'Экономика' }
export type VictoryRule = { mode: keyof typeof modeNames; goldTarget: number }
export const defaultRule = (): VictoryRule => ({ mode: 'destruction', goldTarget: 25 })
export const validRule = (rule: VictoryRule) =>
  Object.hasOwn(modeNames, rule?.mode) &&
  (rule.mode !== 'economy' || (Number.isSafeInteger(rule.goldTarget) && rule.goldTarget > 0))

export const objective = (rule: VictoryRule) => {
  if (rule.mode === 'units') {
    return 'Уничтожить всех вражеских персонажей'
  }
  if (rule.mode === 'destruction') {
    return 'Уничтожить всех вражеских персонажей и здания'
  }
  return 'Накопить ' + rule.goldTarget + ' золота в запасах нации'
}

// null — игра продолжается, пустой список — ничья.
export const determineWinners = (state: GameState): number[] | null => {
  const { mode, goldTarget } = state.victory
  if (mode === 'economy') {
    const winners = Object.keys(state.reserves)
      .map(Number)
      .filter((group) => {
        const stores = groupStores(state.reserves[group], state.objects, group)
        return stores.reduce((sum, stock) => sum + stock.gold, 0) >= goldTarget
      })
    return winners.length ? winners : null
  }
  if (state.startGroupCount < 2) {
    return null
  }
  const remaining =
    mode === 'units' ? [...new Set(state.units.map((unit) => unit.group))] : aliveGroups(state)
  const hasEnemies = remaining.some((a) => remaining.some((b) => isEnemy(state.alliances, a, b)))
  return hasEnemies ? null : remaining
}
