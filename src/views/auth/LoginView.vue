<script setup>
import { ref } from "vue"
import { loginschema } from '../../schemas/AuthSchemas'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'vue-router'
import { userIcon } from '@/assets/svg'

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
      <span v-html="userIcon"></span>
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
