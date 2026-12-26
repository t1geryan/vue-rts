<template>
  <form class="market" aria-label="Обмен ресурсов" @submit.prevent="() => exchange()">
    <div class="market__trade">
      <div v-for="{ side, other, title } in sides" :key="side"
        class="market__side" :class="{ 'market__side--to': side === 'to' }">
        <label>
          {{ title }}
          <span class="market__resource">
            <svg class="market__icon" width="24" height="24" viewBox="-24 -36 48 52" aria-hidden="true">
              <GameModel :model="trade[side]" />
            </svg>
            <select class="hud-field hud-field--select market__select" v-model="trade[side]">
              <option v-for="(label, type) in resourceNames" :key="type" :value="type"
                :disabled="type === trade[other]">
                {{ label }}
              </option>
            </select>
          </span>
        </label>
        <input class="hud-field market__amount" v-if="side === 'from'" v-model.number="trade.amount" type="number" aria-label="Количество для обмена"
          min="2" :max="stock[trade.from]" required>
        <output class="market__output" v-else>{{ quote?.received ?? '—' }}</output>
        <small class="hud-note">В запасе {{ stock[trade[side]] }}</small>
      </div>
      <button class="hud-button market__swap" type="button" aria-label="Поменять ресурсы местами" @click="() => swap()">⇄</button>
    </div>
    <div class="market__result">
      <p class="market__fee" title="Округление вверх">Комиссия {{ MARKET_FEE_PERCENT }}% · {{ quote?.fee ?? '—' }} ед.</p>
      <button class="hud-button hud-button--primary market__submit" :disabled="!!error">Обменять</button>
      <p class="market__status" role="status">{{ confirmation || error }}</p>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { exchangeQuote, MARKET_FEE_PERCENT, type Exchange } from '@/game/economy'
import { resourceNames, type ResourceStock } from '@/game/resources'
import GameModel from './GameModel.vue'

const props = defineProps<{ stock: ResourceStock }>()
const emit = defineEmits<{ exchange: [trade: Exchange] }>()
const sides = [
  { side: 'from', other: 'to', title: 'Отдаёте' },
  { side: 'to', other: 'from', title: 'Получаете' },
] as const
const trade = reactive<Exchange>({ from: 'forest', to: 'gold', amount: 10 })
const quote = computed(() => exchangeQuote(trade))
const error = computed(() => {
  if (!quote.value) {
    return 'Введите целое число от 2'
  }
  if (trade.amount > props.stock[trade.from]) {
    return 'Недостаточно ресурсов'
  }
  if (!Number.isSafeInteger(props.stock[trade.to] + quote.value.received)) {
    return 'Превышен лимит запасов'
  }
  return ''
})
const confirmation = ref('')
watch(trade, () => confirmation.value = '')

const swap = () => {
  const previous = trade.from
  trade.from = trade.to
  trade.to = previous
}

const exchange = () => {
  if (error.value || !quote.value) {
    return
  }
  emit('exchange', { ...trade })
  confirmation.value = `Обмен выполнен · ${resourceNames[trade.to]} +${quote.value.received}`
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables' as ui;

.market {
  max-width: 100%;
  font-size: 13px;

  &,
  &__trade,
  &__resource {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__select,
  &__amount,
  &__output {
    width: 100%;
    min-width: 0;
  }

  &__select,
  &__output {
    display: block;
    padding: 4px;
  }

  &__output {
    color: ui.$gold;
    font-weight: bold;
    font-size: 16px;
  }

  &__resource {
    gap: 3px;
    margin: 3px 0;
  }

  &__icon {
    flex: none;
    filter: brightness(1.3);
  }

  &__side {
    width: clamp(110px, 10vw, 150px);

    &--to {
      order: 2;
    }
  }

  &__swap {
    order: 1;
    padding: 4px;
    font-size: 18px;
  }

  &__result {
    width: 162px;
    text-align: center;
    font-size: 12px;
    color: ui.$muted;
  }

  &__submit {
    margin: 7px 0;
    width: 100%;
    font-size: 14px;
  }

  @media (max-width: ui.$panel-wide) {
    &__result {
      width: 130px;
    }

    &__icon {
      display: none;
    }
  }

  @media (max-width: ui.$panel-narrow) {
    font-size: 12px;

    &__result {
      width: 110px;
    }

    &__side {
      width: 95px;
    }
  }

  @media #{ui.$compact-screen} {
    flex-wrap: wrap;
    justify-content: center;

    &__result {
      width: 100%;
    }

    &__fee,
    &__status {
      display: inline-block;
      margin-right: 7px;
    }

    &__status:not(:empty) {
      display: block;
      margin-top: 4px;
    }

    &__submit {
      margin: 0;
      max-width: 110px;
    }
  }
}
</style>
