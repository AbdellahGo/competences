<script setup>
import { ref, onMounted } from 'vue'
import { getUtilisateurConnecte, updateProfilUtilisateur } from '../services/utilisateurService'
import Icone from './Icone.vue'
import { profilSchema } from '../schemas/ProfilSchemas'

const formulaire = ref({
  nom: '',
  prenom: '',
  email: '',
  role: '',
  MDP: ''
})

const chargement = ref(true)
const enCoursDeSauvegarde = ref(false)
const messageSucces = ref('')
const messageErreur = ref('')

onMounted(async () => {
  try {
    const utilisateur = await getUtilisateurConnecte()
    formulaire.value.nom = utilisateur.nom
    formulaire.value.prenom = utilisateur.prenom
    formulaire.value.email = utilisateur.email
    formulaire.value.role = utilisateur.role
  } catch (erreur) {
    messageErreur.value = "Impossible de récupérer le profil (assure-toi d'être connecté)."
    console.error("Erreur lors du chargement :", erreur)
  } finally {
    chargement.value = false
  }
})

async function sauvegarderModifications() {
  messageSucces.value = ''
  messageErreur.value = ''

  const validation = profilSchema.safeParse({
    prenom: formulaire.value.prenom,
    nom: formulaire.value.nom,
    email: formulaire.value.email.trim(),
    MDP: formulaire.value.MDP
  })

  if (!validation.success) {
    messageErreur.value = validation.error.issues[0].message
    return
  }

  enCoursDeSauvegarde.value = true

  try {
    await updateProfilUtilisateur({
      ...formulaire.value,
      prenom: validation.data.prenom,
      nom: validation.data.nom,
      email: validation.data.email,
      MDP: validation.data.MDP
    })
    formulaire.value.MDP = ''
    messageSucces.value = "Votre profil a été mis à jour avec succès !"
  } catch (erreur) {
    messageErreur.value = erreur.message || "Une erreur est survenue lors de la sauvegarde."
    console.error("Erreur lors de la sauvegarde :", erreur)
  } finally {
    enCoursDeSauvegarde.value = false
  }
}
</script>

<template>
  <div>
    <div class="sc-entete-page">
      <div>
        <p class="sc-surtitre">Mon compte</p>
        <h1 class="sc-h1">Mon profil</h1>
        <p class="sc-texte-2">Modifiez vos informations personnelles et votre mot de passe.</p>
      </div>
    </div>

    <p v-if="chargement" class="sc-texte-2">Chargement des données en cours…</p>

    <form v-else class="sc-carte" novalidate @submit.prevent="sauvegarderModifications">

      <!-- 01 · Identité -->
      <section class="sc-form-section">
        <div>
          <p class="sc-form-section__num">01</p>
          <h2 class="sc-h3">Identité</h2>
          <p class="sc-form-section__aide">Ces informations apparaissent sur vos réalisations.</p>
        </div>

        <div class="sc-form-section__champs">
          <div class="sc-grille">
            <div class="sc-champ">
              <label class="sc-label" for="prenom">Prénom</label>
              <input id="prenom" v-model="formulaire.prenom" class="sc-input" type="text" autocomplete="given-name" required />
            </div>

            <div class="sc-champ">
              <label class="sc-label" for="nom">Nom</label>
              <input id="nom" v-model="formulaire.nom" class="sc-input" type="text" autocomplete="family-name" required />
            </div>
          </div>

          <div class="sc-champ">
            <label class="sc-label" for="email">Email</label>
            <input id="email" v-model="formulaire.email" class="sc-input" type="email" autocomplete="email" required />
          </div>

          <div class="sc-champ">
            <label class="sc-label" for="role">Rôle <span class="sc-label__note">non modifiable</span></label>
            <input id="role" v-model="formulaire.role" class="sc-input" type="text" disabled />
          </div>
        </div>
      </section>

      <!-- 02 · Sécurité -->
      <section class="sc-form-section">
        <div>
          <p class="sc-form-section__num">02</p>
          <h2 class="sc-h3">Sécurité</h2>
          <p class="sc-form-section__aide">Laissez vide pour conserver votre mot de passe actuel.</p>
        </div>

        <div class="sc-form-section__champs">
          <div class="sc-champ">
            <label class="sc-label" for="mdp">Nouveau mot de passe <span class="sc-label__note">optionnel</span></label>
            <input id="mdp" v-model="formulaire.MDP" class="sc-input" type="password" autocomplete="new-password" />
          </div>

          <div v-if="messageSucces" class="sc-alerte sc-alerte--succes" role="status">
            <Icone nom="valide" />
            <div>{{ messageSucces }}</div>
          </div>
          <div v-if="messageErreur" class="sc-alerte sc-alerte--erreur" role="alert">
            <Icone nom="erreur" />
            <div>{{ messageErreur }}</div>
          </div>

          <div class="sc-ligne">
            <button class="sc-btn sc-btn--principal" type="submit" :disabled="enCoursDeSauvegarde">
              <span v-if="enCoursDeSauvegarde" class="sc-chargement"></span>
              {{ enCoursDeSauvegarde ? 'Enregistrement en cours…' : 'Enregistrer les modifications' }}
            </button>
          </div>
        </div>
      </section>

    </form>
  </div>
</template>
