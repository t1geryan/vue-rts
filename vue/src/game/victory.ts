export const modeNames = { units: 'Уничтожение', destruction: 'Разрушение', economy: 'Экономика' }
export type VictoryRule = { mode: keyof typeof modeNames; goldTarget: number }
export const defaultRule = (): VictoryRule => ({ mode: 'destruction', goldTarget: 25 })
export const validRule = (rule: VictoryRule) =>
  Object.hasOwn(modeNames, rule.mode) &&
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
