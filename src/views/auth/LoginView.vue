<script setup>
import { ref } from 'vue'
import { loginschema } from '../../schemas/AuthSchemas'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'vue-router'
import { userIcon } from '@/assets/svg'

const email = ref('')
const password = ref('')
const errors = ref({})
const authError = ref('')
const isSubmitting = ref(false)
const router = useRouter()

const roleRoutes = {
  collaborateur: '/collaborateur',
  rh: '/rh',
}

const handleLogin = async () => {
  if (isSubmitting.value) return

  errors.value = {}
  authError.value = ''

  // Validation des données avec Zod
  const result = loginschema.safeParse({
    email: email.value,
    password: password.value
  })

  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors

    errors.value = {
      email: fieldErrors.email?.[0],
      password: fieldErrors.password?.[0]
    }

    return
  }

  isSubmitting.value = true

  try {
    // Connexion avec Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email: result.data.email,
      password: result.data.password
    })

    if (error) {
      authError.value = error.message
      return
    }

    // Récupération du rôle
    const role = String(data.user?.role ?? '')
      .trim()
      .toLowerCase()

    const destination = Object.hasOwn(roleRoutes, role)
      ? roleRoutes[role]
      : null

    // Vérification du rôle
    if (!destination) {
      authError.value = 'Votre compte ne possède pas un rôle valide.'
      await supabase.auth.signOut()
      return
    }

    // Redirection vers le dashboard
    await router.push(destination)

  } catch (error) {
    authError.value = 'Une erreur est survenue lors de la connexion.'
    console.error(error)

  } finally {
    isSubmitting.value = false
  }
}

// Connexion rapide pour les tests
const quickLogin = async (testEmail, testPassword) => {
  email.value = testEmail
  password.value = testPassword

  await handleLogin()
}
</script>

<template>
  <div>
    <div>
      <span v-html="userIcon"></span>

      <h1>Bienvenue</h1>

      <p>Connectez-vous pour accéder à votre espace.</p>
    </div>

    <form @submit.prevent="handleLogin">

      <p v-if="authError" role="alert">
        {{ authError }}
      </p>

      <div>
        <label for="email">Email</label>

        <input
          id="email"
          v-model="email"
          type="email"
          placeholder="prenom.nom@gmail.com"
        />

        <p v-if="errors.email">
          {{ errors.email }}
        </p>
      </div>

      <div>
        <label for="password">Mot de passe</label>

        <input
          id="password"
          v-model="password"
          type="password"
          placeholder="Votre mot de passe"
        />

        <p v-if="errors.password">
          {{ errors.password }}
        </p>
      </div>

      <button
        type="submit"
        :disabled="isSubmitting"
      >
        {{ isSubmitting ? 'Connexion…' : 'Se connecter' }}
      </button>

      <!-- Boutons de test -->
      <template v-if="isDev">
        <button
          type="button"
          :disabled="isSubmitting"
          @click="quickLogin('a@a.com', '12345678')"
        >
          Se connecter collaborateur
        </button>

        <button
          type="button"
          :disabled="isSubmitting"
          @click="quickLogin('a@a1.com', '12345678')"
        >
          Se connecter RH
        </button>
      </template>

    </form>
  </div>
</template>