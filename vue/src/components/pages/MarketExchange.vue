<template>
  <form class="market" aria-label="Обмен ресурсов" @submit.prevent="() => exchange()">
    <div class="market__trade">
      <div
        class="market__side"
        :class="{ 'market__side--received': side === 'to' }"
        v-for="{ side, other, title } in sides"
        :key="side"
      >
        <label>
          {{ title }}
          <span class="market__resource">
            <svg class="market__icon" width="24" height="24" viewBox="-24 -36 48 52" aria-hidden="true">
              <GameModel :model="trade[side]" />
            </svg>
            <select class="hud-field market__select" v-model="trade[side]">
              <option
                v-for="(label, type) in resourceNames"
                :key="type"
                :value="type"
                :disabled="type === trade[other]"
              >
                {{ label }}
              </option>
            </select>
          </span>
        </label>
        <input
          class="hud-field market__amount"
          v-if="side === 'from'"
          v-model.number="trade.amount"
          type="number"
          aria-label="Количество для обмена"
          min="2"
          :max="stock[trade.from]"
          required
        />
        <output class="market__output" v-else>{{ quote?.received ?? '—' }}</output>
        <small class="hud-note">В запасе {{ stock[trade[side]] }}</small>
      </div>
      <button
        class="hud-button market__swap"
        type="button"
        aria-label="Поменять ресурсы местами"
        @click="() => swap()"
      >
        ⇄
      </button>
    </div>
    <div class="market__result">
      <p class="market__fee" title="Округление вверх">
        Комиссия {{ MARKET_FEE_PERCENT }}% · {{ quote?.fee ?? '—' }} ед.
      </p>
      <button class="hud-button hud-button--primary market__submit" :disabled="!!error">Обменять</button>
      <p class="market__message" role="status">{{ confirmation || error }}</p>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import { MARKET_FEE_PERCENT, type Exchange } from '@/game/economy'
import { resourceNames } from '@/game/resources'
import { useStore, useGameGetter } from '@/store/useStore'

import GameModel from './GameModel.vue'

const stock = useGameGetter('stock')
const preview = useGameGetter('exchangePreview')
const store = useStore()
const sides = [
  { side: 'from', other: 'to', title: 'Отдаёте' },
  { side: 'to', other: 'from', title: 'Получаете' },
] as const
const trade = reactive<Exchange>({ from: 'forest', to: 'gold', amount: 10 })
const exchangeResult = computed(() => preview.value(trade))
const quote = computed(() => exchangeResult.value.quote)
const error = computed(() => exchangeResult.value.error)
const confirmation = ref('')
watch(trade, () => (confirmation.value = ''))

const swap = () => {
  const previous = trade.from
  trade.from = trade.to
  trade.to = previous
}

const exchange = () => {
  if (error.value || !quote.value) {
    return
  }
  const request = { ...trade }
  return store.dispatch('game/exchange', request).then((result) => {
    confirmation.value = result
      ? 'Обмен выполнен · ' + resourceNames[request.to] + ' +' + result.received
      : 'Обмен не выполнен.'
  })
}
</script>

<style scoped lang="scss">
@use '@/assets/styles' as ui;

.market {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  font-size: 13px;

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
    color: ui.$color-gold;
    font-weight: bold;
    font-size: 16px;
  }

  &__resource {
    display: flex;
    align-items: center;
    gap: 3px;
    margin: 3px 0;
  }
  &__icon {
    flex: none;
    filter: brightness(1.3);
  }

  &__trade {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  &__side {
    width: clamp(110px, 10vw, 150px);

    &--received {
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
    color: ui.$color-muted;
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

  @media (max-width: ui.$compact-width), (max-height: ui.$compact-height) {
    flex-wrap: wrap;
    justify-content: center;

    &__result {
      width: 100%;
    }

    &__fee,
    &__message {
      display: inline-block;
      margin-right: 7px;
    }

    &__message:not(:empty) {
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
