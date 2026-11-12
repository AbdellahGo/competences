<template>
  <div class="profil-card">
    <h2>Modifier mon profil</h2>

    <p v-if="chargement" class="info">Chargement des données en cours...</p>

    <form v-else @submit.prevent="sauvegarderModifications" class="profil-form">
      
      <div class="champ">
        <label for="nom">Nom</label>
        <input id="nom" v-model="formulaire.nom" type="text" required />
      </div>

      <div class="champ">
        <label for="prenom">Prénom</label>
        <input id="prenom" v-model="formulaire.prenom" type="text" required />
      </div>

      <div class="champ">
        <label for="authentification">Identifiant / Email</label>
        <input id="authentification" v-model="formulaire.authentification" type="text" required />
      </div>

      <div class="champ">
        <label for="role">Rôle</label>
        <!-- disabled empêche l'utilisateur de modifier son propre rôle -->
        <input id="role" v-model="formulaire.role" type="text" disabled />
      </div>

      <div class="champ">
        <label for="mdp">Nouveau mot de passe (optionnel)</label>
        <input 
          id="mdp" 
          v-model="formulaire.MDP" 
          type="password" 
          placeholder="Laisser vide pour conserver l'actuel" 
        />
      </div>

      <p v-if="messageSucces" class="succes">{{ messageSucces }}</p>
      <p v-if="messageErreur" class="erreur">{{ messageErreur }}</p>

      <button type="submit" :disabled="enCoursDeSauvegarde">
        {{ enCoursDeSauvegarde ? 'Enregistrement en cours...' : 'Enregistrer les modifications' }}
      </button>

    </form>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getUtilisateurById, updateProfilUtilisateur } from '../services/utilisateurService'

// L'ID est bien un Number (INT) comme dans ta table SQL
const props = defineProps({
  idUtilisateur: {
    type: Number,
    required: true
  }
})

const formulaire = ref({
  nom: '',
  prenom: '',
  authentification: '',
  role: '',
  MDP: ''
})

const chargement = ref(true)
const enCoursDeSauvegarde = ref(false)
const messageSucces = ref('')
const messageErreur = ref('')

onMounted(async () => {
  try {
    const utilisateur = await getUtilisateurById(props.idUtilisateur)
    formulaire.value.nom = utilisateur.nom
    formulaire.value.prenom = utilisateur.prenom
    formulaire.value.authentification = utilisateur.authentification
    formulaire.value.role = utilisateur.role
  } catch (erreur) {
    messageErreur.value = "Impossible de récupérer les informations du profil."
    console.error("Erreur lors du chargement :", erreur)
  } finally {
    chargement.value = false
  }
})

async function sauvegarderModifications() {
  enCoursDeSauvegarde.value = true
  messageSucces.value = ''
  messageErreur.value = ''

  try {
    await updateProfilUtilisateur(props.idUtilisateur, formulaire.value)
    formulaire.value.MDP = ''
    messageSucces.value = "Votre profil a été mis à jour avec succès !"
  } catch (erreur) {
    messageErreur.value = "Une erreur est survenue lors de la sauvegarde."
    console.error("Erreur lors de la sauvegarde :", erreur)
  } finally {
    enCoursDeSauvegarde.value = false
  }
}
</script>
