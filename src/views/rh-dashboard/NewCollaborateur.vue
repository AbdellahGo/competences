<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { newCollaborateurSchema } from '@/schemas/CollaborateurSchemas'

const supabaseCreation = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
)

const nom = ref('')
const prenom = ref('')
const email = ref('')
const motDePasse = ref('')
const enCours = ref(false)
const messageSucces = ref('')
const messageErreur = ref('')
const erreursChamps = ref({})

async function creerCollaborateur() {
  messageSucces.value = ''
  messageErreur.value = ''
  erreursChamps.value = {}

  // Validation avec Zod avant tout appel réseau
  const validation = newCollaborateurSchema.safeParse({
    prenom: prenom.value,
    nom: nom.value,
    email: email.value.trim(),
    motDePasse: motDePasse.value
  })

  if (!validation.success) {
    validation.error.issues.forEach((issue) => {
      const champ = issue.path[0]
      if (champ && !erreursChamps.value[champ]) {
        erreursChamps.value[champ] = issue.message
      }
    })
    return
  }

  enCours.value = true

  try {
    // 1. Création du compte via GoTrue (sans déconnecter le RH)
    const { data, error } = await supabaseCreation.auth.signUp({
      email: validation.data.email,
      password: validation.data.motDePasse,
      options: {
        data: {
          nom: validation.data.nom,
          prenom: validation.data.prenom
        }
      }
    })

    if (error) {
      messageErreur.value = error.message
      return
    }

    if (!data?.user?.id) {
      messageErreur.value = 'Utilisateur créé mais identifiant introuvable.'
      return
    }

    // 2. Attribution du rôle PostgreSQL 'collaborateur' dans auth.users
    const { error: roleError } = await supabase.rpc('definir_role_collaborateur', {
      user_uuid: data.user.id
    })

    if (roleError) {
      messageErreur.value = roleError.message
      return
    }

    messageSucces.value = 'Le compte collaborateur a été créé.'
    nom.value = ''
    prenom.value = ''
    email.value = ''
    motDePasse.value = ''
  } catch (error) {
    messageErreur.value = error.message || 'Impossible de créer le collaborateur.'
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

    <form novalidate @submit.prevent="creerCollaborateur">
      <div>
        <label for="prenom">Prénom</label>
        <input id="prenom" v-model="prenom" type="text" autocomplete="given-name" />
        <p v-if="erreursChamps.prenom" role="alert">{{ erreursChamps.prenom }}</p>
      </div>

      <div>
        <label for="nom">Nom</label>
        <input id="nom" v-model="nom" type="text" autocomplete="family-name" />
        <p v-if="erreursChamps.nom" role="alert">{{ erreursChamps.nom }}</p>
      </div>

      <div>
        <label for="email">Adresse e-mail</label>
        <input id="email" v-model="email" type="email" autocomplete="email" />
        <p v-if="erreursChamps.email" role="alert">{{ erreursChamps.email }}</p>
      </div>

      <div>
        <label for="mot-de-passe">Mot de passe initial (8 caractères minimum)</label>
        <input
          id="mot-de-passe"
          v-model="motDePasse"
          type="password"
          autocomplete="new-password"
        />
        <p v-if="erreursChamps.motDePasse" role="alert">{{ erreursChamps.motDePasse }}</p>
      </div>

      <p v-if="messageErreur" role="alert">{{ messageErreur }}</p>
      <p v-if="messageSucces" role="status">{{ messageSucces }}</p>

      <button type="submit" :disabled="enCours">
        {{ enCours ? 'Création en cours…' : 'Créer le collaborateur' }}
      </button>
    </form>
  </main>
</template>