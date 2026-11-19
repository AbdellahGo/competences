import { createRouter, createWebHistory } from "vue-router"
import { supabase } from "@/lib/supabase"

import LoginView from "@/views/auth/LoginView.vue"
import Dashboard from "@/components/Dashboard.vue"
import FormulaireRealisation from "@/components/FormulaireRealisation.vue"
<<<<<<< HEAD


// Replace these imports with your real components
=======
>>>>>>> main
import Competences from "@/components/Competences.vue"
import Profil from "@/components/Profil.vue"

const routes = [
  {
    path: '/',
    redirect: '/login'
  },

  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: {
      guestOnly: true
    }
  },

  {
    path: '/collaborateur',
    name: 'collaborateur-dashboard',
    component: Dashboard,
    meta: {
      requiresAuth: true,
      roles: ['collaborateur']
    }
  },

  {
    path: '/rh',
    name: 'rh-dashboard',
    component: Dashboard,
    meta: {
      requiresAuth: true,
      roles: ['rh']
    }
  },

  {
    path: '/competences',
    name: 'competences',
    component: Competences,
    meta: {
      requiresAuth: true
    }
  },

  {
    path: '/collaborateur/newrealisations',
    name: 'newrealisations',
    component: FormulaireRealisation,
    meta: {
      requiresAuth: true,
      roles: ['collaborateur']
    }
  },

  {
    path: '/profil',
    name: 'profil',
    component: Profil,
    meta: {
      requiresAuth: true
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to) => {
  const {
    data: { session }
  } = await supabase.auth.getSession()

  if (to.meta.guestOnly && session) {
    return '/collaborateur'
  }

  if (to.meta.requiresAuth && !session) {
    return '/login'
  }

  return true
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