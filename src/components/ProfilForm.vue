<!-- Partie Visuelle -->
<template> 
    <div class="profil-card">
        <h2>Modifier mon profil</h2>

        <!-- Affichage pdt que la bdd charge les info -->
        <p v-if="chargement" class="info">Chargement des données en cours...</p>

        <!-- Affiche une fois la bdd chargé -->
        <form v-else @submit.prevent="sauvegarderModification" class="profil-form">

            <!-- Champ Nom -->
             <div class="champ">
                <label for="nom">Nom</label>

                <input
                id="nom"
                v-model="formulaire.nom"
                type="text"
                required
                placeholder="Entrez votre nom"
                />
             </div>

             <!-- Champ Prénom -->
              <div class="champ">
              <label for="prenom">Prénom</label>
              <input
              id="prenom"
              v-model="formulaire.prenom"
              type="text"
              required
              placeholder="Entrez votre prénom"
              />
              </div>

              <!-- Champ Mot de passe -->
               <div class="champ">
                <label for="mdp">Nouveau mot de passe</label>
                <input
                id="mdp"
                v-model="formulaire.MDP"
                type="passeword"
                placeholder="Laisser vide pour conserver l'actuel"
                />
               </div>

               <!-- Message de confirmation -->
                <p v-if="messageSucces" class="succes">{{messageSucces}}</p>
                <p v-if="messageErreur" class="erreur">{{messageErreur}}</p>

                <!-- Bouton de Validation (Désactiver durant l'envoie) -->
                <button type="submit" :disabled="enCoursDeSauvegarde">
                    {{enCoursDeSauvegarde ? 'Enregistrement en cours...' : 'Enregistrer les modification.'}}
                </button>

            </form>
        </div>
    </template>


    <!-- Partie Logique -->


<script setup>
// ref, crée une variable réactive CaD l'écran se met à jour quand se valeur change
// OnMounted, éxécute le code automatiquement dès que le composant apparaît à l'écran
import { ref, onMounted } from 'vue'

// Importation des fonctions Supabase
import { getUtilisateurById, updateProfilUtilisateur } from '../services/utilisateurService'

// Définition des paramètres (props) reçu depuis App.vue
const props = defineProps({
    idUtilisateur: {
        type:Number,
        required: true
    }
})

// Variable réactives contenant les valeur remplie dans le formulaire
const formulaire = ref({
    nom: '',
    prenom: '',
    mdp: ''
})

// Variable réactives de l'état de l'interface
const chargement = ref(true) // Vrai tant qu'on récup les infos initiale
const enCoursDeSauvegarde = ref(false) // Vrai pendant l'envoie du formulaire
const messageSucces = ref('') // Message vert pour réussite
const messageErreur = ref('') // Message rouge en cas d'echec


// Au chargement de la page, on pré-remplis avec les info actuelle
onMounted(async () => {
    try {
        const utilisateur = await getUtilisateurById(props.idUtilisateur)
        formulaire.value.nom = utilisateur.nom
        formulaire.value.prenom = utilisateur.prenom
    } catch (erreur) {
        messageErreur.value = "Impossible de récupérer les informations du profil."
        console.error("Erreur lors du chargement :", erreur)
    } finally {
        //  erreur ou non, le chargement est fini
        chargement.value = false
    }
})


// Utilisateur enregistre les modif
async function sauvegarderModifications() {
    enCoursDeSauvegarde.value = true
    messageSucces.value = ''
    messageErreur.value = ''
    
    try { 
        // appel au service pour mettre à jour la BDD
        await updateProfilUtilisateur(props.idUtilisateur, formulaire.value)
        // on vide le champ mdp par sécurité une fois enregistrer
        formulaire.value.MDP = ''
        messageSucces.value = "Votre profil à été mis à jour avec succès !"
    } catch (erreur) {
        messageErreur.value = "Une erreur est survenue lors de la sauvegarde."
        console.error("Erreur lors de la sauvegarde :", erreur)
    } finally {
        enCoursDeSauvegarde.value = false
    }
}

</script>