import {createRouter, createWebHistory} from 'vue-router'

import IndexPage from './../components/pages/IndexPage.vue'
import ExamplePage from './../components/pages/ExamplePage.vue'

export const ROUTES = {
    EXAMPLE: 'EXAMPLE',
    INDEX: 'INDEX',
}

const routes = [
    {path: '/editor', component: () => import('@/components/pages/MapEditor.vue')},
    {
        name: ROUTES.EXAMPLE,
        path: '/example',
        component: ExamplePage
    },
    {
        name: ROUTES.INDEX,
        path: '/',
        component: IndexPage
    },
]

export const router = createRouter({
    history: createWebHistory('/'),
    routes,
})