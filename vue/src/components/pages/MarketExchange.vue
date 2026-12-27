<template>
  <form class="market-exchange" aria-label="Обмен ресурсов" @submit.prevent="() => exchange()">
    <div class="market-exchange__trade">
      <div v-for="{ side, other, title } in sides" :key="side" class="market-exchange__side"
           :class="{ 'market-exchange__side--receive': side === 'to' }">
        <label>
          {{ title }}
          <span class="market-exchange__resource">
            <svg class="market-exchange__icon" width="24" height="24" viewBox="-24 -36 48 52" aria-hidden="true">
              <GameModel :model="trade[side]"/>
            </svg>
            <select v-model="trade[side]" class="market-exchange__select hud-field">
              <option v-for="(label, type) in resourceNames" :key="type" :value="type"
                      :disabled="type === trade[other]">
                {{ label }}
              </option>
            </select>
          </span>
        </label>
        <input v-if="side === 'from'" v-model.number="trade.amount" class="market-exchange__amount hud-field"
               type="number" aria-label="Количество для обмена"
               :min="MIN_EXCHANGE_AMOUNT" :max="stock[trade.from]" required>
        <output v-else class="market-exchange__output">{{ quote?.received ?? '—' }}</output>
        <small>В запасе {{ stock[trade[side]] }}</small>
      </div>
      <button class="market-exchange__swap hud-control" type="button"
              aria-label="Поменять ресурсы местами" @click="() => swap()">⇄</button>
    </div>
    <div class="market-exchange__result">
      <p class="market-exchange__fee" title="Округление вверх">
        Комиссия {{ MARKET_FEE_PERCENT }}% · {{ quote?.fee ?? '—' }} ед.
      </p>
      <button class="market-exchange__submit hud-control hud-control--gold" :disabled="!!error">Обменять</button>
      <p class="market-exchange__status" role="status">{{ confirmation || error }}</p>
    </div>
  </form>
</template>

<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue'
import {type Exchange, exchangeQuote, MARKET_FEE_PERCENT, MIN_EXCHANGE_AMOUNT} from '@/game/economy'
import {resourceNames, type ResourceStock} from '@/game/resources'
import GameModel from './GameModel.vue'

const props = defineProps<{ stock: ResourceStock }>()
const emit = defineEmits<{ exchange: [trade: Exchange] }>()
const sides = [
  {side: 'from', other: 'to', title: 'Отдаёте'},
  {side: 'to', other: 'from', title: 'Получаете'},
] as const
const trade = reactive<Exchange>({from: 'forest', to: 'gold', amount: 10})
const quote = computed(() => exchangeQuote(trade))
const error = computed(() => {
  if (!quote.value) return 'Введите целое число от ' + MIN_EXCHANGE_AMOUNT
  if (trade.amount > props.stock[trade.from]) return 'Недостаточно ресурсов'
  if (!Number.isSafeInteger(props.stock[trade.to] + quote.value.received)) return 'Превышен лимит запасов'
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
  if (error.value || !quote.value) return
  emit('exchange', {...trade})
  confirmation.value = `Обмен выполнен · ${resourceNames[trade.to]} +${quote.value.received}`
}
</script>

<style scoped lang="scss">
.market-exchange {
  font-size: 13px;
  max-width: 100%;

  &,
  &__resource,
  &__trade {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__resource {
    margin: 3px 0;
    gap: 3px;
  }

  &__icon {
    flex: none;
    filter: brightness(1.3);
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
    color: var(--gold);
    font-weight: bold;
    font-size: 16px;
  }

  &__side {
    width: clamp(110px, 10vw, 150px);

    &--receive {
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
    color: var(--muted);
  }

  &__submit {
    margin: 7px 0;
    width: 100%;
    font-size: 14px;
  }

  @media (max-width: 1200px) {
    &__result {
      width: 130px;
    }

    &__icon {
      display: none;
    }
  }

  @media (max-width: 835px) {
    font-size: 12px;

    &__result {
      width: 110px;
    }

    &__side {
      width: 95px;
    }
  }

  @media (max-width: 760px), (max-height: 550px) {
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

    &__submit {
      margin: 0;
      max-width: 110px;
    }

    &__status:not(:empty) {
      display: block;
      margin-top: 4px;
    }
  }
}
</style>
