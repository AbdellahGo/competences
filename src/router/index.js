import { createRouter, createWebHistory } from "vue-router"

import LoginView from "@/views/auth/LoginView.vue"
import Dashboard from "@/components/Dashboard.vue"
import FormulaireRealisation from "@/components/FormulaireRealisation.vue"
import { supabase } from "@/lib/supabase"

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
            meta: { guestOnly: true },
        },
        {
            path: '/rh',
            name: 'dashboard',
            component: Dashboard,
            meta: { requiresAuth: true },
        },
          {
            path: '/collaborateur',
            name: 'collaborateur',
            component: Dashboard,
            meta: { requiresAuth: true },
        },
        {
            path: '/newrealisations',
            name: 'newrealisations',
            component: FormulaireRealisation,
            meta: { requiresAuth: true },
        }
    ]
})

router.beforeEach(async (to) => {
    const { data: { session } } = await supabase.auth.getSession()

    if (to.meta.requiresAuth && !session) {
        return { name: 'login' }
    }

    if (to.meta.guestOnly && session) {
        const destination = session.user.role === 'rh' ? 'dashboard' : 'collaborateur'
        return { name: destination }
    }
})

export default router