<script setup>
import { ref } from 'vue'
import { loginschema } from '../../schemas/AuthSchemas'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'vue-router'
import Icone from '@/components/Icone.vue'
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
  <div class="connexion">
    <div class="connexion__colonne">
      <img class="connexion__logo" src="../../assets/logo_SC.png" alt="Suivi Compétences" />

      <div class="sc-carte sc-pile sc-pile--large">
        <div>
          <h1 class="sc-h2">Bienvenue</h1>
          <p class="sc-texte-2 connexion__intro">Connectez-vous pour accéder à votre espace.</p>
        </div>

        <form class="sc-pile" @submit.prevent="handleLogin">
          <div v-if="authError" class="sc-alerte sc-alerte--erreur" role="alert">
            <Icone nom="erreur" />
            <div>{{ authError }}</div>
          </div>

          <div class="sc-champ">
            <label class="sc-label" for="email">Email</label>
            <input
              id="email"
              v-model="email"
              class="sc-input"
              :class="{ 'est-invalide': errors?.email }"
              type="email"
              autocomplete="email"
              placeholder="prenom.nom@gmail.com"
            />
            <p v-if="errors?.email" class="sc-erreur">
              <Icone nom="erreur" taille="petite" />
              {{ errors.email }}
            </p>
          </div>

          <div class="sc-champ">
            <label class="sc-label" for="password">Mot de passe</label>
            <input
              id="password"
              v-model="password"
              class="sc-input"
              :class="{ 'est-invalide': errors?.password }"
              type="password"
              autocomplete="current-password"
              placeholder="Votre mot de passe"
            />
            <p v-if="errors?.password" class="sc-erreur">
              <Icone nom="erreur" taille="petite" />
              {{ errors.password }}
            </p>
          </div>

          <button class="sc-btn sc-btn--principal sc-btn--grand sc-btn--bloc" type="submit" :disabled="isSubmitting">
            <span v-if="isSubmitting" class="sc-chargement"></span>
            {{ isSubmitting ? 'Connexion…' : 'Se connecter' }}
          </button>

          <!-- Boutons de test (ajoutés par Abdellah) -->
          <template v-if="true">
            <div class="sc-ligne connexion__tests">
              <button
                type="button"
                class="sc-btn sc-btn--contour sc-btn--petit"
                :disabled="isSubmitting"
                @click="quickLogin('a@a.com', '12345678')"
              >
                Se connecter collaborateur
              </button>

              <button
                type="button"
                class="sc-btn sc-btn--contour sc-btn--petit"
                :disabled="isSubmitting"
                @click="quickLogin('a@a1.com', '12345678')"
              >
                Se connecter RH
              </button>
            </div>
          </template>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Mise en page propre à cette page (utilisée une seule fois, donc pas dans Socle) */
.connexion {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--sc-6) var(--sc-4);
  background-color: var(--sc-papier);
  background-image: radial-gradient(rgba(22, 26, 51, .08) 1px, transparent 1px);
  background-size: 18px 18px;
}
.connexion__colonne { width: 100%; max-width: 420px; display: grid; gap: var(--sc-4); }
/* Logo de Justin, en noir, au-dessus du formulaire */
.connexion__logo { display: block; width: 220px; max-width: 70%; height: auto; margin: 0 auto var(--sc-2); }
.connexion__intro { margin: 4px 0 0; }
.connexion__tests { justify-content: center; }
</style>
