import './assets/main.scss'

import { createApp } from 'vue'

import App from './App.vue'
import { router } from './router'
import { createGameStore } from './store'

createApp(App).use(router).use(createGameStore()).mount('#project')
