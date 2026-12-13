<template>
  <form class="market" aria-label="Обмен ресурсов" @submit.prevent="() => exchange()">
    <div class="market__trade">
      <div v-for="{ side, other, title } in sides" :key="side">
        <label>
          {{ title }}
          <span class="market__resource">
            <svg width="24" height="24" viewBox="-24 -36 48 52" aria-hidden="true">
              <GameModel :model="trade[side]" />
            </svg>
            <select v-model="trade[side]">
              <option v-for="(label, type) in resourceNames" :key="type" :value="type"
                :disabled="type === trade[other]">
                {{ label }}
              </option>
            </select>
          </span>
        </label>
        <input v-if="side === 'from'" v-model.number="trade.amount" type="number" aria-label="Количество для обмена"
          min="2" :max="stock[trade.from]" required>
        <output v-else>{{ quote?.received ?? '—' }}</output>
        <small>В запасе {{ stock[trade[side]] }}</small>
      </div>
      <button class="market__swap" type="button" aria-label="Поменять ресурсы местами" @click="() => swap()">⇄</button>
    </div>
    <div class="market__result">
      <p title="Округление вверх">Комиссия {{ MARKET_FEE_PERCENT }}% · {{ quote?.fee ?? '—' }} ед.</p>
      <button class="gold market__submit" :disabled="!!error">Обменять</button>
      <p role="status">{{ confirmation || error }}</p>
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
.market, .market__resource, .market__trade {
  display: flex;
  align-items: center;
  gap: 8px;
}

.market {
  font-size: 13px;
  max-width: 100%;

  &__resource {
    margin: 3px 0;
    gap: 3px;
  }
}

.market__resource svg {
  flex: none;
  filter: brightness(1.3);
}

.market select, .market input, output {
  width: 100%;
  padding: 4px;
  min-width: 0;
  display: block;
}

.market input {
  background: #16212a;
  cursor: text;
}

output {
  color: var(--gold);
  font-weight: bold;
  font-size: 16px;
}

.market__trade > div {
  width: clamp(110px, 10vw, 150px);
}

.market__trade .market__swap {
  order: 1;
  padding: 4px;
  font-size: 18px;
}

.market__trade div:nth-child(2) {
  order: 2;
}

.market {
  &__result {
    width: 162px;
    text-align: center;
    font-size: 12px;
    color: var(--muted);

    button {
      margin: 7px 0;
      width: 100%;
      font-size: 14px;
    }
  }
}

@media (max-width: 1200px) {
  .market__result {
    width: 130px;
  }

  .market__resource svg {
    display: none;
  }
}

@media (max-width: 835px) {
  .market__result {
    width: 110px;
  }

  .market {
    font-size: 12px;
  }

  .market__trade > div {
    width: 95px;
  }
}

@media (max-width: 760px), (max-height: 550px) {
  .market {
    flex-wrap: wrap;
    justify-content: center;
  }

  .market__result {
    width: 100%;
  }

  .market__result p {
    display: inline-block;
    margin-right: 7px;
  }

  .market__result button {
    margin: 0;
    max-width: 110px;
  }

  .market__result [role="status"]:not(:empty) {
    display: block;
    margin-top: 4px;
  }
}
</style>
