<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '@/lib/supabase'

const nom = ref('')
const prenom = ref('')
const email = ref('')
const motDePasse = ref('')
const enCours = ref(false)
const messageSucces = ref('')
const messageErreur = ref('')

async function creerCollaborateur() {
  enCours.value = true
  messageSucces.value = ''
  messageErreur.value = ''

  try {
    const { error } = await supabase.functions.invoke('create-collaborateur', {
      body: {
        nom: nom.value.trim(),
        prenom: prenom.value.trim(),
        email: email.value.trim(),
        password: motDePasse.value
      }
    })

    if (error) {
      const response = error.context && typeof error.context.json === 'function'
        ? await error.context.json().catch(() => null)
        : null
      const status = error.context && typeof error.context.status === 'number'
        ? error.context.status
        : null
      messageErreur.value = response?.error
        || response?.message
        || (status === 404
          ? 'La fonction create-collaborateur n’est pas déployée sur Supabase.'
          : error.message)
      return
    }

    messageSucces.value = 'Le compte collaborateur a été créé.'
    nom.value = ''
    prenom.value = ''
    email.value = ''
    motDePasse.value = ''
  } catch (error) {
    messageErreur.value = error.message || 'Impossible de contacter le service de création.'
    console.error('Erreur lors de la création du collaborateur :', error)
  } finally {
    enCours.value = false
  }
}
</script>

<template>
  <main>
    <p><RouterLink to="/rh">Retour au tableau de bord RH</RouterLink></p>

    <h1>Créer un collaborateur</h1>
    <p>
      Le RH choisit un mot de passe initial. Le compte recevra automatiquement le rôle
      collaborateur.
    </p>

    <form @submit.prevent="creerCollaborateur">
      <div>
        <label for="prenom">Prénom</label>
        <input id="prenom" v-model="prenom" type="text" autocomplete="given-name" required />
      </div>

      <div>
        <label for="nom">Nom</label>
        <input id="nom" v-model="nom" type="text" autocomplete="family-name" required />
      </div>

      <div>
        <label for="email">Adresse e-mail</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required />
      </div>

      <div>
        <label for="mot-de-passe">Mot de passe initial (8 caractères minimum)</label>
        <input
          id="mot-de-passe"
          v-model="motDePasse"
          type="password"
          autocomplete="new-password"
          minlength="8"
          required
        />
      </div>

      <p v-if="messageErreur" role="alert">{{ messageErreur }}</p>
      <p v-if="messageSucces" role="status">{{ messageSucces }}</p>

      <button type="submit" :disabled="enCours">
        {{ enCours ? 'Création en cours…' : 'Créer le collaborateur' }}
      </button>
    </form>
  </main>
</template>
