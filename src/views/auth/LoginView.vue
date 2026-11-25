<script setup>
import { ref } from "vue"
import { loginschema } from '../../schemas/AuthSchemas'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'vue-router'

const email = ref("")
const password = ref("")
const errors = ref()
const authError = ref("")
const isSubmitting = ref(false)
const router = useRouter()

const roleRoutes = {
  collaborateur: '/collaborateur',
  rh: '/rh',
}

const handlelogin = async () => {
  errors.value = {}
  authError.value = ''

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

  const { data, error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  })

  isSubmitting.value = false

  if (error) {
    authError.value = error.message
    return
  }

  // Le rôle vient de la même propriété que dans le garde du routeur ; on retire les espaces
  // superflus et on le met en minuscules pour que les deux vérifications l'interprètent pareil.
  let role = ''
  if (data.user && data.user.role) {
    role = String(data.user.role).trim().toLowerCase()
  }

  // N'accepte que les rôles explicitement associés à une destination.
  let destination = null
  if (Object.prototype.hasOwnProperty.call(roleRoutes, role)) {
    destination = roleRoutes[role]
  }

  if (!destination) {
    authError.value = 'Votre compte ne possède pas un rôle valide.'
    await supabase.auth.signOut()
    return
  }

 await router.push(destination)
}
</script>

<template>
  <div>
    <div>
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" color="red" fill="currentColor"
        class="bi bi-person" viewBox="0 0 16 16">
        <path
          d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z" />
      </svg>
      <h1>Bienvenue</h1>
      <p>Connectez-vous pour accéder à votre espace.</p>
    </div>

    <form @submit.prevent="handlelogin">
      <p v-if="authError" role="alert">
        {{ authError }}
      </p>

      <div>
        <label for="email">Email</label>
        <input id="email" v-model="email" type="email" placeholder="prenom.nom@gmail.com" />

        <p v-if="errors?.email">
          {{ errors.email }}
        </p>
      </div>

      <div>
        <label for="password">Mot de passe</label>
        <input id="password" v-model="password" type="password" placeholder="Votre mot de passe" />
        <p v-if="errors?.password">
          {{ errors.password }}
        </p>
      </div>

      <button type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? 'Connexion…' : 'Se connecter' }}
      </button>
    </form>
  </div>
</template>

<style scoped></style>
