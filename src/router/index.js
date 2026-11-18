import { createRouter, createWebHistory } from "vue-router"

import LoginView from "@/views/auth/LoginView.vue"
import Dashboard from "@/components/Dashboard.vue"
import FormulaireRealisation from "@/components/FormulaireRealisation.vue"

const router = createRouter({
    history: createWebHistory(),

    routes: [
        // Auth
        {
            path: '/',
            redirect: "/login",
        },
        {
            path: "/login",
            name: "login",
            component: LoginView,
        },
        {
            path: '/rh',
            name: 'dashboard',
            component: Dashboard
        },
          {
            path: '/collaborateur',
            name: 'dashboard',
            component: Dashboard
        },
        {
            path: '/realisations',
            name: 'realisations',
            component: FormulaireRealisation
        }
    ]
})

export default router